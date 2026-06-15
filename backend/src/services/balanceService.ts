import { prisma } from './db.js';
import { getExchangeRate } from './currencyService.js';

export interface MemberBalanceInfo {
  userId: string;
  name: string;
  email: string;
  totalPaid: number;          // Total amount paid for expenses (converted)
  totalShare: number;         // Total share of expenses owed (converted)
  totalPaidSettlements: number; // Total settlements paid out (converted)
  totalReceivedSettlements: number; // Total settlements received (converted)
  netBalance: number;         // (totalPaid - totalShare) + (totalPaidSettlements - totalReceivedSettlements)
}

export interface BreakdownItem {
  id: string;
  type: 'expense_paid' | 'expense_share' | 'settlement_paid' | 'settlement_received';
  description: string;
  date: Date;
  amount: number;             // Converted amount (positive for credit, negative for debit)
  originalAmount: number;
  originalCurrency: string;
  notes?: string | null;
}

export interface SimplifiedDebt {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amount: number;
  currency: string;
}

export interface GroupBalanceSummary {
  baseCurrency: string;
  balances: MemberBalanceInfo[];
  breakdowns: Record<string, BreakdownItem[]>;
  debts: SimplifiedDebt[];
}

export const calculateGroupBalances = async (groupId: string): Promise<GroupBalanceSummary> => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      expenses: {
        include: {
          participants: true,
          paidBy: { select: { id: true, name: true } },
        },
      },
      settlements: {
        include: {
          payer: { select: { id: true, name: true } },
          payee: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!group) {
    throw new Error('Group not found');
  }

  const baseCurrency = group.baseCurrency;
  const balancesMap: Record<string, MemberBalanceInfo> = {};
  const breakdownsMap: Record<string, BreakdownItem[]> = {};

  // Initialize balances map for all group members (historical and current)
  group.members.forEach((member) => {
    const user = member.user;
    balancesMap[user.id] = {
      userId: user.id,
      name: user.name,
      email: user.email,
      totalPaid: 0,
      totalShare: 0,
      totalPaidSettlements: 0,
      totalReceivedSettlements: 0,
      netBalance: 0,
    };
    breakdownsMap[user.id] = [];
  });

  // helper to safely round numbers
  const round2 = (val: number) => Math.round(val * 100) / 100;

  // Process Expenses
  for (const exp of group.expenses) {
    const rate = await getExchangeRate(exp.currency, baseCurrency);
    const convertedTotal = round2(exp.amount * rate);

    // 1. Credit the payer
    if (balancesMap[exp.paidById]) {
      balancesMap[exp.paidById].totalPaid = round2(balancesMap[exp.paidById].totalPaid + convertedTotal);
      breakdownsMap[exp.paidById].push({
        id: exp.id,
        type: 'expense_paid',
        description: `Paid for "${exp.title}"`,
        date: exp.date,
        amount: convertedTotal,
        originalAmount: exp.amount,
        originalCurrency: exp.currency,
        notes: exp.notes,
      });
    }

    // 2. Debit the participants
    for (const part of exp.participants) {
      const partRate = await getExchangeRate(exp.currency, baseCurrency);
      const convertedPartAmount = round2(part.amount * partRate);

      if (balancesMap[part.userId]) {
        balancesMap[part.userId].totalShare = round2(balancesMap[part.userId].totalShare + convertedPartAmount);
        breakdownsMap[part.userId].push({
          id: `${exp.id}-${part.userId}`,
          type: 'expense_share',
          description: `Share of "${exp.title}"`,
          date: exp.date,
          amount: -convertedPartAmount,
          originalAmount: part.amount,
          originalCurrency: exp.currency,
          notes: exp.notes,
        });
      }
    }
  }

  // Process Settlements
  for (const set of group.settlements) {
    const rate = await getExchangeRate(set.currency, baseCurrency);
    const convertedAmount = round2(set.amount * rate);

    // Payer paid settlement
    if (balancesMap[set.payerId]) {
      balancesMap[set.payerId].totalPaidSettlements = round2(
        balancesMap[set.payerId].totalPaidSettlements + convertedAmount
      );
      breakdownsMap[set.payerId].push({
        id: set.id,
        type: 'settlement_paid',
        description: `Paid settlement to ${set.payee.name}`,
        date: set.date,
        amount: convertedAmount,
        originalAmount: set.amount,
        originalCurrency: set.currency,
        notes: set.notes,
      });
    }

    // Payee received settlement
    if (balancesMap[set.payeeId]) {
      balancesMap[set.payeeId].totalReceivedSettlements = round2(
        balancesMap[set.payeeId].totalReceivedSettlements + convertedAmount
      );
      breakdownsMap[set.payeeId].push({
        id: set.id,
        type: 'settlement_received',
        description: `Received settlement from ${set.payer.name}`,
        date: set.date,
        amount: -convertedAmount,
        originalAmount: set.amount,
        originalCurrency: set.currency,
        notes: set.notes,
      });
    }
  }

  // Compute final net balances
  const balancesList = Object.values(balancesMap).map((bal) => {
    // Formula: netBalance = (TotalPaid - TotalShare) + (TotalPaidSettlements - TotalReceivedSettlements)
    bal.netBalance = round2(
      (bal.totalPaid - bal.totalShare) + (bal.totalPaidSettlements - bal.totalReceivedSettlements)
    );
    return bal;
  });

  // Debt minimization algorithm
  // Clone balances for state manipulation during greedy matching
  const debtors = balancesList
    .filter((b) => b.netBalance < -0.009)
    .map((b) => ({ userId: b.userId, name: b.name, netBalance: b.netBalance }));
    
  const creditors = balancesList
    .filter((b) => b.netBalance > 0.009)
    .map((b) => ({ userId: b.userId, name: b.name, netBalance: b.netBalance }));

  const debts: SimplifiedDebt[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    // Sort debtors (most negative first) and creditors (most positive first)
    debtors.sort((a, b) => a.netBalance - b.netBalance);
    creditors.sort((a, b) => b.netBalance - a.netBalance);

    const debtor = debtors[0];
    const creditor = creditors[0];

    const amountToSettle = round2(Math.min(Math.abs(debtor.netBalance), creditor.netBalance));

    if (amountToSettle > 0) {
      debts.push({
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amount: amountToSettle,
        currency: baseCurrency,
      });

      debtor.netBalance = round2(debtor.netBalance + amountToSettle);
      creditor.netBalance = round2(creditor.netBalance - amountToSettle);
    }

    // Filter out settled users
    if (Math.abs(debtor.netBalance) < 0.01) {
      debtors.shift();
    }
    if (Math.abs(creditor.netBalance) < 0.01) {
      creditors.shift();
    }
  }

  // Sort breakdowns chronologically for presentation
  Object.keys(breakdownsMap).forEach((userId) => {
    breakdownsMap[userId].sort((a, b) => b.date.getTime() - a.date.getTime());
  });

  return {
    baseCurrency,
    balances: balancesList,
    breakdowns: breakdownsMap,
    debts,
  };
};

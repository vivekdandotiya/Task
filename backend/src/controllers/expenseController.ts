import { Response } from 'express';
import { prisma } from '../services/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';

export const createExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const {
      title,
      description,
      amount,
      currency,
      date,
      paidById,
      splitType,
      notes,
      participants, // Array of { userId: string, shareValue?: number }
    } = req.body;

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!title || amount === undefined || !date || !paidById || !splitType || !participants || participants.length === 0) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const parsedDate = new Date(date);

    // Verify paidById user is active in group on expense date
    const payerMembership = await prisma.groupMember.findFirst({
      where: {
        groupId,
        userId: paidById,
      },
    });

    if (!payerMembership) {
      return res.status(400).json({ error: 'Payer is not a member of the group' });
    }

    if (payerMembership.leftAt && parsedDate > payerMembership.leftAt) {
      return res.status(400).json({ error: 'Payer was inactive on the expense date' });
    }

    if (payerMembership.joinedAt && parsedDate < payerMembership.joinedAt) {
      return res.status(400).json({ error: 'Payer had not joined the group yet on the expense date' });
    }

    // Verify all participants are active in the group on the expense date
    for (const part of participants) {
      const partMembership = await prisma.groupMember.findFirst({
        where: {
          groupId,
          userId: part.userId,
        },
      });

      if (!partMembership) {
        return res.status(400).json({ error: `Participant ${part.userId} is not a member of the group` });
      }

      if (partMembership.leftAt && parsedDate > partMembership.leftAt) {
        return res.status(400).json({ error: `Participant was inactive on the expense date` });
      }

      if (partMembership.joinedAt && parsedDate < partMembership.joinedAt) {
        return res.status(400).json({ error: `Participant had not joined yet on the expense date` });
      }
    }

    // Stub for split calculations (will be implemented in Commit 11)
    // We will calculate a simple equal split for now, but save raw values
    const splitCount = participants.length;
    const computedParticipants = participants.map((p: any) => {
      const shareValue = p.shareValue !== undefined ? p.shareValue : 1;
      return {
        userId: p.userId,
        amount: amount / splitCount, // Default fallback
        shareValue,
      };
    });

    const expense = await prisma.expense.create({
      data: {
        groupId,
        title,
        description,
        amount: parseFloat(amount.toString()),
        currency: currency || 'INR',
        date: parsedDate,
        paidById,
        splitType,
        notes,
        participants: {
          createMany: {
            data: computedParticipants.map((p) => ({
              userId: p.userId,
              amount: p.amount,
              shareValue: p.shareValue,
            })),
          },
        },
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    res.status(201).json(expense);
  } catch (error: any) {
    console.error('Create expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getExpenses = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const expenses = await prisma.expense.findMany({
      where: { groupId },
      include: {
        paidBy: { select: { id: true, name: true, email: true } },
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    res.json(expenses);
  } catch (error: any) {
    console.error('Get expenses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getExpenseById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const expense = await prisma.expense.findUnique({
      where: { id },
      include: {
        paidBy: { select: { id: true, name: true, email: true } },
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    res.json(expense);
  } catch (error: any) {
    console.error('Get expense by ID error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      amount,
      currency,
      date,
      paidById,
      splitType,
      notes,
      participants,
    } = req.body;

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const existingExpense = await prisma.expense.findUnique({
      where: { id },
      include: { participants: true },
    });

    if (!existingExpense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    const updatedDate = date ? new Date(date) : existingExpense.date;
    const updatedPaidById = paidById || existingExpense.paidById;
    const updatedSplitType = splitType || existingExpense.splitType;
    const updatedAmount = amount !== undefined ? parseFloat(amount.toString()) : existingExpense.amount;

    // Delete existing participants and recreate if participants are provided
    if (participants && participants.length > 0) {
      await prisma.expenseParticipant.deleteMany({
        where: { expenseId: id },
      });

      const splitCount = participants.length;
      const computedParticipants = participants.map((p: any) => {
        const shareValue = p.shareValue !== undefined ? p.shareValue : 1;
        return {
          userId: p.userId,
          amount: updatedAmount / splitCount, // Default fallback
          shareValue,
        };
      });

      await prisma.expenseParticipant.createMany({
        data: computedParticipants.map((p) => ({
          expenseId: id,
          userId: p.userId,
          amount: p.amount,
          shareValue: p.shareValue,
        })),
      });
    }

    const updatedExpense = await prisma.expense.update({
      where: { id },
      data: {
        title: title || existingExpense.title,
        description: description !== undefined ? description : existingExpense.description,
        amount: updatedAmount,
        currency: currency || existingExpense.currency,
        date: updatedDate,
        paidById: updatedPaidById,
        splitType: updatedSplitType,
        notes: notes !== undefined ? notes : existingExpense.notes,
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    res.json(updatedExpense);
  } catch (error: any) {
    console.error('Update expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const expense = await prisma.expense.findUnique({
      where: { id },
    });

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    await prisma.expense.delete({
      where: { id },
    });

    res.json({ message: 'Expense deleted successfully' });
  } catch (error: any) {
    console.error('Delete expense error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

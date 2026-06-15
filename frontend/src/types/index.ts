export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  baseCurrency: string;
  createdAt: string;
  updatedAt: string;
  members?: GroupMember[];
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string;
  role: 'OWNER' | 'MEMBER';
  joinedAt: string;
  leftAt?: string | null;
  user: User;
}

export interface ExpenseParticipant {
  id: string;
  expenseId: string;
  userId: string;
  amount: number;
  shareValue?: number | null;
  user: User;
}

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  description?: string | null;
  amount: number;
  currency: string;
  date: string;
  paidById: string;
  splitType: 'equal' | 'unequal' | 'percentage' | 'share';
  notes?: string | null;
  isImported: boolean;
  importLogId?: string | null;
  paidBy: User;
  participants: ExpenseParticipant[];
  createdAt: string;
}

export interface Settlement {
  id: string;
  groupId: string;
  payerId: string;
  payeeId: string;
  amount: number;
  currency: string;
  date: string;
  notes?: string | null;
  isImported: boolean;
  payer: User;
  payee: User;
  createdAt: string;
}

export interface ImportLog {
  id: string;
  groupId: string;
  filename: string;
  totalRows: number;
  importedRows: number;
  rejectedRows: number;
  duplicatesCount: number;
  currencyIssuesCount: number;
  invalidRecordsCount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  createdAt: string;
}

export interface ImportLogDetail {
  id: string;
  importLogId: string;
  rowIndex: number;
  rawData: string;
  status: 'IMPORTED' | 'REJECTED' | 'AUTO_RESOLVED' | 'PENDING_REVIEW';
  anomalyType?: string | null;
  details?: string | null;
  actionTaken?: string | null;
  createdAt: string;
}

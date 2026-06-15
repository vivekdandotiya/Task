import React, { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { Group, GroupMember, Expense, Settlement, ImportLog } from '../types/index.js';
import { 
  ArrowLeft, CreditCard, DollarSign, FileSpreadsheet, History, 
  ListFilter, Plus, Trash, UserPlus, Users, Sparkles, Check, AlertTriangle, X 
} from 'lucide-react';

interface GroupDetailsProps {
  groupId: string;
  onBack: () => void;
}

export const GroupDetails: React.FC<GroupDetailsProps> = ({ groupId, onBack }) => {
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'expenses' | 'settlements' | 'balances' | 'csv' | 'members'>('expenses');
  
  // Data lists
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [membersHistory, setMembersHistory] = useState<GroupMember[]>([]);
  const [balancesSummary, setBalancesSummary] = useState<any>(null);
  
  // Modals and form state
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  
  // Expense Form State
  const [expTitle, setExpTitle] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCurrency, setExpCurrency] = useState('INR');
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expPaidBy, setExpPaidBy] = useState('');
  const [expSplitType, setExpSplitType] = useState<'equal' | 'unequal' | 'percentage' | 'share'>('equal');
  const [expSplits, setExpSplits] = useState<Record<string, string>>({}); // userId -> split value (amount, %, share)
  const [expenseError, setExpenseError] = useState('');

  // Settlement Form State
  const [setAmount, setSetAmount] = useState('');
  const [setCurrency, setSetCurrency] = useState('INR');
  const [setPaidBy, setSetPaidBy] = useState('');
  const [setPaidTo, setSetPaidTo] = useState('');
  const [setDate, setSetDate] = useState(new Date().toISOString().split('T')[0]);
  const [setNotes, setSetNotes] = useState('');
  const [settlementError, setSettlementError] = useState('');

  // Member Form State
  const [memEmail, setMemEmail] = useState('');
  const [memRole, setMemRole] = useState<'OWNER' | 'MEMBER'>('MEMBER');
  const [memJoinedAt, setMemJoinedAt] = useState(new Date().toISOString().split('T')[0]);
  const [memberError, setMemberError] = useState('');

  // CSV State
  const [csvContent, setCsvContent] = useState('');
  const [csvFilename, setCsvFilename] = useState('');
  const [csvAnalysis, setCsvAnalysis] = useState<any>(null);
  const [csvAnomalies, setCsvAnomalies] = useState<any[]>([]);
  const [csvRows, setCsvRows] = useState<any[]>([]);
  const [selectedImportRows, setSelectedImportRows] = useState<Record<number, boolean>>({}); // rowIndex -> boolean
  const [importing, setImporting] = useState(false);
  const [csvMessage, setCsvMessage] = useState('');
  const [importLogs, setImportLogs] = useState<ImportLog[]>([]);
  const [activeReportDetail, setActiveReportDetail] = useState<any>(null);

  // Selected member for balance details (Rohan's "No magic numbers" breakdown)
  const [selectedBreakdownUser, setSelectedBreakdownUser] = useState<string>('');

  const loadData = async () => {
    try {
      setLoading(true);
      const groupDetails = await api.getGroupById(groupId);
      setGroup(groupDetails);

      const expList = await api.getExpenses(groupId);
      setExpenses(expList);

      const setList = await api.getSettlements(groupId);
      setSettlements(setList);

      const members = await api.getMembershipHistory(groupId);
      setMembersHistory(members);

      const summary = await api.getGroupBalances(groupId);
      setBalancesSummary(summary);

      const reports = await api.getImportReports(groupId);
      setImportLogs(reports);

      if (members.length > 0) {
        setExpPaidBy(members[0].userId);
        setSetPaidBy(members[0].userId);
        setSetPaidTo(members[0].userId !== members[1]?.userId ? members[1]?.userId : members[0].userId);
      }
    } catch (err) {
      console.error('Error loading group details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [groupId]);

  // Sync splits inputs when splitType or participants change
  useEffect(() => {
    if (!membersHistory.length) return;
    const initialSplits: Record<string, string> = {};
    membersHistory.forEach((m) => {
      if (!m.leftAt) {
        initialSplits[m.userId] = expSplitType === 'percentage' ? '0' : expSplitType === 'share' ? '1' : '0';
      }
    });
    setExpSplits(initialSplits);
  }, [expSplitType, membersHistory]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpenseError('');

    const activeParticipants = Object.keys(expSplits).filter((uid) => {
      // For equal, all members split. For others, check if they have a non-zero/non-empty value
      if (expSplitType === 'equal') return true;
      const val = parseFloat(expSplits[uid]);
      return val > 0;
    });

    if (activeParticipants.length === 0) {
      setExpenseError('At least one participant must be included in the split');
      return;
    }

    const participantsPayload = activeParticipants.map((uid) => ({
      userId: uid,
      shareValue: parseFloat(expSplits[uid] || '1'),
    }));

    try {
      await api.createExpense(groupId, {
        title: expTitle,
        description: expDesc,
        amount: parseFloat(expAmount),
        currency: expCurrency,
        date: expDate,
        paidById: expPaidBy,
        splitType: expSplitType,
        participants: participantsPayload,
      });

      setExpTitle('');
      setExpDesc('');
      setExpAmount('');
      setShowExpenseModal(false);
      loadData();
    } catch (err: any) {
      setExpenseError(err.message || 'Failed to create expense');
    }
  };

  const handleCreateSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettlementError('');

    if (setPaidBy === setPaidTo) {
      setSettlementError('Payer and payee must be different members');
      return;
    }

    try {
      await api.createSettlement(groupId, {
        payerId: setPaidBy,
        payeeId: setSetPaidTo,
        amount: parseFloat(setAmount),
        currency: setCurrency,
        date: setDate,
        notes: setNotes,
      });

      setSetAmount('');
      setSetNotes('');
      setShowSettlementModal(false);
      loadData();
    } catch (err: any) {
      setSettlementError(err.message || 'Failed to record settlement');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberError('');

    try {
      await api.addMember(groupId, {
        email: memEmail,
        role: memRole,
        joinedAt: memJoinedAt,
      });

      setMemEmail('');
      setShowMemberModal(false);
      loadData();
    } catch (err: any) {
      setMemberError(err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (memberUserId: string) => {
    if (!confirm('Are you sure you want to mark this member as inactive?')) return;
    const leaveDate = prompt('Enter leave date (YYYY-MM-DD) or leave blank for today:');
    
    try {
      await api.removeMember(groupId, memberUserId, leaveDate || undefined);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to remove member');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    try {
      await api.deleteExpense(id);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense');
    }
  };

  const handleDeleteSettlement = async (id: string) => {
    if (!confirm('Are you sure you want to delete this settlement record?')) return;
    try {
      await api.deleteSettlement(id);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete settlement');
    }
  };

  // CSV File Handler
  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFilename(file.name);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
      
      // Analyze immediately
      try {
        setCsvMessage('Analyzing CSV content for data quality...');
        const report = await api.analyzeImport(groupId, text);
        setCsvAnalysis(report);
        setCsvAnomalies(report.anomalies);
        setCsvRows(report.rows);

        // Pre-select all rows except duplicates
        const initialSelection: Record<number, boolean> = {};
        report.rows.forEach((r: any, idx: number) => {
          const rowIndex = idx + 1;
          const isDup = report.anomalies.some((a: any) => a.rowIndex === rowIndex && a.anomalyType === 'DUPLICATE');
          const isErr = report.anomalies.some((a: any) => a.rowIndex === rowIndex && a.severity === 'ERROR');
          initialSelection[rowIndex] = !isDup && !isErr;
        });
        setSelectedImportRows(initialSelection);
        setCsvMessage('');
      } catch (err: any) {
        setCsvMessage(`Analysis failed: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const handleCommitImport = async () => {
    if (csvRows.length === 0) return;
    setImporting(true);
    setCsvMessage('Importing transactions and establishing group membership history...');

    // Filter approved rows based on checkbox selection
    const approvedRows = csvRows.filter((r, idx) => selectedImportRows[idx + 1]);

    try {
      const res = await api.commitImport(groupId, {
        rows: approvedRows,
        anomalies: csvAnomalies,
        filename: csvFilename,
      });
      setCsvMessage(`Successfully committed import. Log ID: ${res.importLog.id}`);
      setCsvAnalysis(null);
      setCsvRows([]);
      setCsvAnomalies([]);
      loadData();
    } catch (err: any) {
      setCsvMessage(`Import commit failed: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  const handleViewReportDetail = async (id: string) => {
    try {
      const details = await api.getImportReportById(id);
      setActiveReportDetail(details);
    } catch (err: any) {
      alert(`Failed to load details: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-850">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBack}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center">
              {group?.name}
              <span className="ml-3 text-xs px-2 py-0.5 rounded-md bg-slate-950 text-slate-400 border border-slate-850">
                Base: {group?.baseCurrency}
              </span>
            </h1>
            <p className="text-slate-400 text-sm mt-1">{group?.description || 'No description'}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 p-1 bg-slate-950 border border-slate-850 rounded-2xl w-fit">
        {(['expenses', 'settlements', 'balances', 'csv', 'members'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
              activeTab === tab 
                ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-lg shadow-brand-500/10' 
                : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}

      {!loading && (
        <div className="space-y-6">
          {/* EXPENSES TAB */}
          {activeTab === 'expenses' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">Expenses Ledger</h2>
                <button
                  onClick={() => setShowExpenseModal(true)}
                  className="flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-550 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add Expense
                </button>
              </div>

              <div className="bg-slate-900/20 border border-slate-850 rounded-2xl overflow-hidden backdrop-blur-xl">
                {expenses.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-12">No expenses recorded. Log one to start splitting!</p>
                ) : (
                  <table className="min-w-full divide-y divide-slate-850">
                    <thead className="bg-slate-950/40">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Description</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Paid By</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Split Type</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Amount</th>
                        <th className="px-6 py-4 text-right text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {expenses.map((exp) => (
                        <tr key={exp.id} className="hover:bg-slate-950/20 transition">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                            {new Date(exp.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-semibold text-white">{exp.title}</div>
                            {exp.description && <div className="text-xs text-slate-400 mt-0.5">{exp.description}</div>}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                            {exp.paidBy?.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                            <span className="px-2 py-0.5 rounded bg-slate-950 text-xs text-slate-400 border border-slate-850">
                              {exp.splitType}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-white">
                            {exp.currency === 'USD' ? '$' : '₹'}{exp.amount.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="text-slate-500 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-950/60 transition cursor-pointer"
                            >
                              <Trash className="w-4.5 h-4.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* SETTLEMENTS TAB */}
          {activeTab === 'settlements' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">Settlements</h2>
                <button
                  onClick={() => setShowSettlementModal(true)}
                  className="flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-550 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Record Repayment
                </button>
              </div>

              <div className="bg-slate-900/20 border border-slate-850 rounded-2xl overflow-hidden backdrop-blur-xl">
                {settlements.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-12">No settlements recorded yet.</p>
                ) : (
                  <table className="min-w-full divide-y divide-slate-850">
                    <thead className="bg-slate-950/40">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Payer</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Payee</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Amount</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</th>
                        <th className="px-6 py-4 text-right text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {settlements.map((set) => (
                        <tr key={set.id} className="hover:bg-slate-950/20 transition">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                            {new Date(set.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-white">
                            {set.payer?.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-white">
                            {set.payee?.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-emerald-400">
                            {set.currency === 'USD' ? '$' : '₹'}{set.amount.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-400">
                            {set.notes || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                            <button
                              onClick={() => handleDeleteSettlement(set.id)}
                              className="text-slate-500 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-950/60 transition cursor-pointer"
                            >
                              <Trash className="w-4.5 h-4.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* BALANCES TAB */}
          {activeTab === 'balances' && balancesSummary && (
            <div className="space-y-6">
              {/* Final Settlement Summary */}
              <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                <h3 className="text-lg font-bold text-white flex items-center mb-4">
                  <Sparkles className="w-5 h-5 text-amber-400 mr-2" />
                  Debt Simplification (Final Settlement)
                </h3>
                <div className="space-y-3">
                  {balancesSummary.debts.length === 0 ? (
                    <p className="text-slate-400 text-sm">All debts are perfectly settled! No transfers needed.</p>
                  ) : (
                    balancesSummary.debts.map((debt: any, idx: number) => (
                      <div key={idx} className="flex items-center space-x-3 p-4 bg-slate-950/60 border border-slate-850 rounded-xl">
                        <span className="font-semibold text-white text-sm">{debt.fromName}</span>
                        <span className="text-slate-400 text-xs">owes</span>
                        <span className="font-semibold text-white text-sm">{debt.toName}</span>
                        <span className="ml-auto font-bold text-rose-400 text-sm">
                          ₹{debt.amount.toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Members Net Balances */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                  <h3 className="text-lg font-bold text-white mb-4">Member Balances</h3>
                  <div className="space-y-4">
                    {balancesSummary.balances.map((bal: any) => (
                      <div
                        key={bal.userId}
                        onClick={() => setSelectedBreakdownUser(bal.userId)}
                        className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition ${
                          selectedBreakdownUser === bal.userId
                            ? 'bg-brand-500/10 border-brand-500 text-white'
                            : 'bg-slate-950/40 border-slate-850 hover:bg-slate-950/70 text-slate-300'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-sm">{bal.name}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Click for expense breakdown</p>
                        </div>
                        <p className={`font-bold text-sm ${bal.netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {bal.netBalance >= 0 ? '+' : ''}₹{bal.netBalance.toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Individual Ledger Breakdown (Rohan's Requirement) */}
                <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                  <h3 className="text-lg font-bold text-white mb-4">
                    {selectedBreakdownUser 
                      ? `${balancesSummary.balances.find((b: any) => b.userId === selectedBreakdownUser)?.name}'s Ledger Breakdown`
                      : 'Select a Member to inspect breakdown'}
                  </h3>
                  
                  {selectedBreakdownUser ? (
                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                      {balancesSummary.breakdowns[selectedBreakdownUser]?.length === 0 ? (
                        <p className="text-slate-500 text-sm">No ledger entries.</p>
                      ) : (
                        balancesSummary.breakdowns[selectedBreakdownUser]?.map((item: any) => (
                          <div key={item.id} className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl flex items-center justify-between">
                            <div>
                              <p className="text-sm font-semibold text-white">{item.description}</p>
                              <p className="text-[10px] text-slate-400 mt-1">
                                {new Date(item.date).toLocaleDateString()} 
                                {item.notes && ` • ${item.notes}`}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className={`text-sm font-bold ${item.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {item.amount >= 0 ? '+' : ''}₹{item.amount.toLocaleString()}
                              </p>
                              <span className="text-[9px] text-slate-500">
                                Original: {item.originalCurrency === 'USD' ? '$' : '₹'}{item.originalAmount}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-500 text-sm">Select a flatmate from the left panel to display which specific transactions and settlements sum up to their net balance.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CSV IMPORT TAB */}
          {activeTab === 'csv' && (
            <div className="space-y-6">
              <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                <h3 className="text-lg font-bold text-white mb-2">CSV Upload Engine</h3>
                <p className="text-sm text-slate-400 mb-4">Select the `expenses_export.csv` file from your device. The engine will automatically parse rows, validate dates, currencies, and match member lifetimes.</p>

                <div className="flex items-center justify-center p-6 border-2 border-dashed border-slate-800 rounded-xl hover:bg-slate-950/20 transition">
                  <label className="flex flex-col items-center justify-center cursor-pointer space-y-2">
                    <FileSpreadsheet className="h-10 w-10 text-brand-400 animate-pulse" />
                    <span className="text-sm text-slate-200 font-medium">Click to select export file</span>
                    <span className="text-xs text-slate-500">Only .csv files supported</span>
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCSVFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
                {csvFilename && (
                  <p className="text-xs text-slate-400 mt-3">Selected file: <span className="font-semibold text-white">{csvFilename}</span></p>
                )}
                {csvMessage && (
                  <p className="text-sm text-brand-400 mt-3 flex items-center font-medium animate-pulse">
                    <Activity className="h-4 w-4 mr-2" />
                    {csvMessage}
                  </p>
                )}
              </div>

              {/* CSV Analysis Report (Meera's Approval Panel) */}
              {csvAnalysis && (
                <div className="space-y-6">
                  {/* Summary info */}
                  <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-white">CSV Pre-Import Analysis</h3>
                        <p className="text-xs text-slate-400 mt-1">Review the anomalies detected below. Uncheck any duplicate or erroneous rows to prevent them from importing.</p>
                      </div>
                      <button
                        onClick={handleCommitImport}
                        disabled={importing}
                        className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-semibold rounded-xl text-sm transition shadow-lg shadow-emerald-500/10 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="h-4.5 w-4.5 inline mr-1.5" />
                        Approve & Ingest CSV
                      </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 bg-slate-950/60 border border-slate-850 rounded-xl">
                        <span className="text-xs text-slate-400 block uppercase font-medium">Total Rows</span>
                        <span className="text-2xl font-bold text-white block mt-1">{csvAnalysis.totalRows}</span>
                      </div>
                      <div className="p-4 bg-slate-950/60 border border-slate-850 rounded-xl">
                        <span className="text-xs text-slate-400 block uppercase font-medium">Anomalies Found</span>
                        <span className="text-2xl font-bold text-amber-400 block mt-1">{csvAnalysis.anomalies.length}</span>
                      </div>
                      <div className="p-4 bg-emerald-950/20 border border-emerald-900/50 rounded-xl">
                        <span className="text-xs text-emerald-400 block uppercase font-medium">Safe to Import</span>
                        <span className="text-2xl font-bold text-emerald-400 block mt-1">
                          {Object.values(selectedImportRows).filter(Boolean).length}
                        </span>
                      </div>
                      <div className="p-4 bg-rose-950/20 border border-rose-900/50 rounded-xl">
                        <span className="text-xs text-rose-400 block uppercase font-medium">Skipped/Errors</span>
                        <span className="text-2xl font-bold text-rose-400 block mt-1">
                          {csvAnalysis.totalRows - Object.values(selectedImportRows).filter(Boolean).length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Anomalies List */}
                  <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                    <h3 className="text-lg font-bold text-white flex items-center mb-4">
                      <AlertTriangle className="h-5 w-5 text-amber-400 mr-2" />
                      Detected Anomalies Engine Logs
                    </h3>
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                      {csvAnomalies.map((anom: any, idx: number) => (
                        <div
                          key={idx}
                          className={`p-4 border rounded-xl flex items-start space-x-3 text-xs ${
                            anom.severity === 'ERROR' 
                              ? 'bg-rose-950/25 border-rose-900/60 text-rose-200' 
                              : 'bg-amber-950/20 border-amber-900/50 text-amber-200'
                          }`}
                        >
                          <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">Row {anom.rowIndex}: {anom.anomalyType}</p>
                            <p className="mt-1 text-slate-300">{anom.details}</p>
                            <p className="mt-2 text-slate-400 font-mono">Suggested Action: {anom.suggestedAction}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* CSV Rows Table */}
                  <div className="bg-slate-900/20 border border-slate-850 rounded-2xl overflow-hidden backdrop-blur-xl">
                    <div className="px-6 py-4 border-b border-slate-850">
                      <h3 className="text-sm font-semibold text-white">Detailed CSV Row Selector</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-850">
                        <thead className="bg-slate-950/40">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Import?</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Row</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Date</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Description</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Paid By</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Amount</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-400 uppercase">Split Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-850">
                          {csvRows.map((row, idx) => {
                            const rIndex = idx + 1;
                            const isSelected = selectedImportRows[rIndex];
                            return (
                              <tr key={idx} className={`text-xs ${isSelected ? 'hover:bg-slate-950/10' : 'bg-slate-950/30 opacity-60'}`}>
                                <td className="px-6 py-3">
                                  <input
                                    type="checkbox"
                                    checked={!!isSelected}
                                    onChange={(e) => {
                                      setSelectedImportRows({
                                        ...selectedImportRows,
                                        [rIndex]: e.target.checked,
                                      });
                                    }}
                                    className="rounded border-slate-800 text-brand-500 focus:ring-brand-500 bg-slate-950"
                                  />
                                </td>
                                <td className="px-6 py-3 text-slate-400">{rIndex}</td>
                                <td className="px-6 py-3 text-slate-300 font-mono">{row.date}</td>
                                <td className="px-6 py-3">
                                  <p className="font-semibold text-white">{row.description}</p>
                                  {row.notes && <p className="text-[10px] text-slate-500 mt-0.5">{row.notes}</p>}
                                </td>
                                <td className="px-6 py-3 text-slate-300">{row.paid_by}</td>
                                <td className="px-6 py-3 text-slate-200 font-semibold">{row.currency} {row.amount}</td>
                                <td className="px-6 py-3 text-slate-400">{row.split_type || 'settlement'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Import Reports List */}
              <div className="bg-slate-900/30 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
                <h3 className="text-lg font-bold text-white mb-4">Historical Import Reports</h3>
                <div className="space-y-4">
                  {importLogs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => handleViewReportDetail(log.id)}
                      className="p-4 bg-slate-950/60 border border-slate-850 hover:bg-slate-900/60 rounded-xl cursor-pointer transition flex items-center justify-between"
                    >
                      <div>
                        <h4 className="font-semibold text-white text-sm">{log.filename}</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Total rows: {log.totalRows} • Imported: {log.importedRows} • Rejected: {log.rejectedRows}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 text-xs rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                          {log.status}
                        </span>
                        <span className="text-[10px] text-slate-500 block mt-1">{new Date(log.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Import Log Detail Modal */}
              {activeReportDetail && (
                <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
                  <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" onClick={() => setActiveReportDetail(null)}></div>
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transform transition-all sm:max-w-4xl sm:w-full z-10">
                    <div className="px-6 py-5 border-b border-slate-850 flex justify-between items-center">
                      <h3 className="text-lg font-bold text-white">Import Report Audit Log: {activeReportDetail.filename}</h3>
                      <button onClick={() => setActiveReportDetail(null)} className="text-slate-400 hover:text-white transition">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="p-6 max-h-[500px] overflow-y-auto space-y-4">
                      {activeReportDetail.details.map((detail: any) => (
                        <div key={detail.id} className="p-4 bg-slate-950/60 border border-slate-850 rounded-xl text-xs space-y-2">
                          <div className="flex justify-between font-semibold">
                            <span className="text-slate-300">Row {detail.rowIndex}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] ${
                              detail.status === 'IMPORTED' ? 'bg-emerald-500/10 text-emerald-400' :
                              detail.status === 'AUTO_RESOLVED' ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-400'
                            }`}>
                              {detail.status}
                            </span>
                          </div>
                          <p className="text-slate-400 font-mono mt-1">Raw CSV: {detail.rawData}</p>
                          {detail.details && <p className="text-amber-200 mt-1"><span className="font-semibold">Anomalies:</span> {detail.details}</p>}
                          {detail.actionTaken && <p className="text-emerald-300 mt-1"><span className="font-semibold">Action:</span> {detail.actionTaken}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MEMBERS HISTORICAL TAB */}
          {activeTab === 'members' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">Group Membership History</h2>
                <button
                  onClick={() => setShowMemberModal(true)}
                  className="flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-550 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 mr-1.5" />
                  Add Member
                </button>
              </div>

              <div className="bg-slate-900/20 border border-slate-850 rounded-2xl overflow-hidden backdrop-blur-xl">
                <table className="min-w-full divide-y divide-slate-850">
                  <thead className="bg-slate-950/40">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Member Name</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Email</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Role</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Join Date</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Leave Date</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-right text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {membersHistory.map((member) => (
                      <tr key={member.id} className="hover:bg-slate-950/20 transition">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-white">
                          {member.user.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                          {member.user.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                          <span className="px-2 py-0.5 rounded text-xs bg-slate-950 text-slate-400 border border-slate-850">
                            {member.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                          {new Date(member.joinedAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">
                          {member.leftAt ? new Date(member.leftAt).toLocaleDateString() : 'Active Member'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            !member.leftAt ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-500 border border-slate-700/50'
                          }`}>
                            {!member.leftAt ? 'Active' : 'Left'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                          {!member.leftAt && member.role !== 'OWNER' && (
                            <button
                              onClick={() => handleRemoveMember(member.userId)}
                              className="text-slate-400 hover:text-rose-400 px-2.5 py-1 bg-slate-950 hover:bg-rose-950/20 border border-slate-850 rounded-lg text-xs font-medium transition cursor-pointer"
                            >
                              Leave Group
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EXPENSE MODAL */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowExpenseModal(false)}></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transform transition-all sm:max-w-xl sm:w-full z-10">
            <div className="px-6 py-5 border-b border-slate-850">
              <h3 className="text-lg font-bold text-white">Log Expense</h3>
            </div>
            <form onSubmit={handleCreateExpense}>
              <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto">
                {expenseError && (
                  <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-sm rounded-xl p-3">
                    {expenseError}
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Title</label>
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                      placeholder="Groceries, Rent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Description</label>
                    <input
                      type="text"
                      value={expDesc}
                      onChange={(e) => setExpDesc(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                      placeholder="BigBasket, Feb rent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-300">Amount</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Currency</label>
                    <select
                      value={expCurrency}
                      onChange={(e) => setExpCurrency(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Paid By</label>
                    <select
                      value={expPaidBy}
                      onChange={(e) => setExpPaidBy(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    >
                      {membersHistory.filter((m) => !m.leftAt).map((m) => (
                        <option key={m.userId} value={m.userId}>{m.user.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Date</label>
                    <input
                      type="date"
                      required
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300">Split Type</label>
                  <select
                    value={expSplitType}
                    onChange={(e) => setExpSplitType(e.target.value as any)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  >
                    <option value="equal">Split Equally</option>
                    <option value="unequal">Split Unequally (Exact amounts)</option>
                    <option value="percentage">Split by Percentages (%)</option>
                    <option value="share">Split by Shares</option>
                  </select>
                </div>

                {expSplitType !== 'equal' && (
                  <div className="space-y-3 pt-3 border-t border-slate-850">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Split Details</p>
                    {membersHistory.filter((m) => !m.leftAt).map((m) => (
                      <div key={m.userId} className="flex items-center justify-between">
                        <span className="text-sm text-slate-300">{m.user.name}</span>
                        <div className="relative w-32 rounded-md shadow-sm">
                          <input
                            type="number"
                            step="any"
                            value={expSplits[m.userId] || '0'}
                            onChange={(e) => {
                              setExpSplits({
                                ...expSplits,
                                [m.userId]: e.target.value,
                              });
                            }}
                            className="block w-full px-3 py-1.5 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm text-right pr-8"
                          />
                          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500 text-xs">
                            {expSplitType === 'percentage' ? '%' : expSplitType === 'share' ? 'sh' : '₹'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-6 py-4 bg-slate-950 border-t border-slate-850 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Log Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTLEMENT MODAL */}
      {showSettlementModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowSettlementModal(false)}></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transform transition-all sm:max-w-md sm:w-full z-10">
            <div className="px-6 py-5 border-b border-slate-850">
              <h3 className="text-lg font-bold text-white">Record Repayment</h3>
            </div>
            <form onSubmit={handleCreateSettlement}>
              <div className="p-6 space-y-4">
                {settlementError && (
                  <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-sm rounded-xl p-3">
                    {settlementError}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-300">Who Paid?</label>
                  <select
                    value={setPaidBy}
                    onChange={(e) => setSetPaidBy(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  >
                    {membersHistory.filter((m) => !m.leftAt).map((m) => (
                      <option key={m.userId} value={m.userId}>{m.user.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300">Who was Paid?</label>
                  <select
                    value={setPaidTo}
                    onChange={(e) => setSetPaidTo(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  >
                    {membersHistory.filter((m) => !m.leftAt).map((m) => (
                      <option key={m.userId} value={m.userId}>{m.user.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-300">Amount</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={setAmount}
                      onChange={(e) => setSetAmount(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300">Currency</label>
                    <select
                      value={setCurrency}
                      onChange={(e) => setSetCurrency(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-300">Date</label>
                    <input
                      type="date"
                      required
                      value={setDate}
                      onChange={(e) => setSetDate(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300">Notes</label>
                  <input
                    type="text"
                    value={setNotes}
                    onChange={(e) => setSetNotes(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    placeholder="e.g. Settle January rent"
                  />
                </div>
              </div>
              <div className="px-6 py-4 bg-slate-950 border-t border-slate-850 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowSettlementModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-550 hover:to-emerald-450 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MEMBER MODAL */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowMemberModal(false)}></div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transform transition-all sm:max-w-md sm:w-full z-10">
            <div className="px-6 py-5 border-b border-slate-850">
              <h3 className="text-lg font-bold text-white">Add Member</h3>
            </div>
            <form onSubmit={handleAddMember}>
              <div className="p-6 space-y-4">
                {memberError && (
                  <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-sm rounded-xl p-3">
                    {memberError}
                  </div>
                )}
                
                <div>
                  <label htmlFor="member-email" className="block text-sm font-medium text-slate-300">
                    Email address
                  </label>
                  <input
                    type="email"
                    id="member-email"
                    required
                    value={memEmail}
                    onChange={(e) => setMemEmail(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    placeholder="name@spreetail.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300">Role</label>
                  <select
                    value={memRole}
                    onChange={(e) => setMemRole(e.target.value as any)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  >
                    <option value="MEMBER">Standard Member</option>
                    <option value="OWNER">Group Owner (Can edit settings)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300">Join Date</label>
                  <input
                    type="date"
                    required
                    value={memJoinedAt}
                    onChange={(e) => setMemJoinedAt(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-950 border-t border-slate-850 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Add Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

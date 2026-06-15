import React, { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { Group, Expense, Settlement, ImportLog } from '../types/index.js';
import { DollarSign, Users, CreditCard, Clock, Activity, FileSpreadsheet, CheckCircle } from 'lucide-react';

interface DashboardProps {
  onNavigateToGroup: (groupId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigateToGroup }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalExpenses: 0,
    totalMembers: 0,
    userNetBalance: 0,
  });
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [recentSettlements, setRecentSettlements] = useState<Settlement[]>([]);
  const [importReports, setImportReports] = useState<ImportLog[]>([]);
  const [groupBalances, setGroupBalances] = useState<Record<string, number>>({});

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const userGroups = await api.getGroups();
        setGroups(userGroups);

        let totalExp = 0;
        const uniqueMembers = new Set<string>();
        let userNet = 0;
        const allExpenses: Expense[] = [];
        const allSettlements: Settlement[] = [];
        const allReports: ImportLog[] = [];
        const balancesMap: Record<string, number> = {};

        // Fetch details for each group
        for (const g of userGroups) {
          // Get group members
          if (g.members) {
            g.members.forEach((m: any) => uniqueMembers.add(m.userId));
          }

          // Get balances
          const balSummary = await api.getGroupBalances(g.id);
          const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
          const myBalance = balSummary.balances.find((b: any) => b.userId === currentUser.id);
          if (myBalance) {
            userNet += myBalance.netBalance;
            balancesMap[g.id] = myBalance.netBalance;
          }

          // Get expenses
          const expList = await api.getExpenses(g.id);
          allExpenses.push(...expList);
          totalExp += expList.reduce((sum: number, e: any) => sum + e.amount, 0);

          // Get settlements
          const setList = await api.getSettlements(g.id);
          allSettlements.push(...setList);

          // Get reports
          const repList = await api.getImportReports(g.id);
          allReports.push(...repList);
        }

        // Sort and slice
        allExpenses.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        allSettlements.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        allReports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        setStats({
          totalExpenses: totalExp,
          totalMembers: uniqueMembers.size,
          userNetBalance: userNet,
        });

        setRecentExpenses(allExpenses.slice(0, 5));
        setRecentSettlements(allSettlements.slice(0, 5));
        setImportReports(allReports.slice(0, 5));
        setGroupBalances(balancesMap);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Overview</h1>
        <p className="text-slate-400 mt-1 text-sm">Real-time statistics across all your shared groups.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {/* Total Expenses */}
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Total Group Expenses</p>
              <h3 className="text-3xl font-bold text-white mt-2">₹{stats.totalExpenses.toLocaleString()}</h3>
            </div>
            <div className="h-12 w-12 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
              <DollarSign className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* Total Members */}
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Total Members Involved</p>
              <h3 className="text-3xl font-bold text-white mt-2">{stats.totalMembers}</h3>
            </div>
            <div className="h-12 w-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <Users className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* Net Balance */}
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 relative overflow-hidden backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Your Net Balance</p>
              <h3 className={`text-3xl font-bold mt-2 ${stats.userNetBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.userNetBalance >= 0 ? '+' : ''}₹{stats.userNetBalance.toLocaleString()}
              </h3>
            </div>
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center border ${
              stats.userNetBalance >= 0 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <CreditCard className="h-6 w-6" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Group Balances */}
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl flex flex-col">
          <h2 className="text-lg font-bold text-white flex items-center mb-4">
            <Activity className="h-5 w-5 text-brand-400 mr-2" />
            Group Wise Balances
          </h2>
          <div className="space-y-4 flex-1">
            {groups.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">No groups created yet. Create a group to get started!</p>
            ) : (
              groups.map((group) => {
                const bal = groupBalances[group.id] || 0;
                return (
                  <div
                    key={group.id}
                    onClick={() => onNavigateToGroup(group.id)}
                    className="flex items-center justify-between p-4 bg-slate-950/60 hover:bg-slate-900/60 border border-slate-850 rounded-xl cursor-pointer transition"
                  >
                    <div>
                      <h4 className="font-semibold text-white text-sm">{group.name}</h4>
                      <p className="text-xs text-slate-400 mt-1">{group.description || 'No description'}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${bal >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {bal >= 0 ? 'Owed to you: ' : 'You owe: '}₹{Math.abs(bal).toLocaleString()}
                      </p>
                      <span className="text-[10px] text-slate-500 mt-1 block">Base currency: {group.baseCurrency}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl flex flex-col">
          <h2 className="text-lg font-bold text-white flex items-center mb-4">
            <Clock className="h-5 w-5 text-teal-400 mr-2" />
            Recent Expenses
          </h2>
          <div className="space-y-3 flex-1">
            {recentExpenses.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">No recent expenses logged.</p>
            ) : (
              recentExpenses.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between p-3.5 bg-slate-950/40 border border-slate-850 rounded-xl">
                  <div>
                    <h4 className="font-medium text-white text-sm">{exp.title}</h4>
                    <p className="text-xs text-slate-400 mt-1">Paid by {exp.paidBy?.name} • {new Date(exp.date).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-white text-sm">
                      {exp.currency === 'USD' ? '$' : '₹'}{exp.amount.toLocaleString()}
                    </p>
                    {exp.currency !== 'INR' && (
                      <span className="text-[10px] text-slate-500">Multicurrency</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Settlements */}
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl">
          <h2 className="text-lg font-bold text-white flex items-center mb-4">
            <CheckCircle className="h-5 w-5 text-emerald-400 mr-2" />
            Recent Settlements
          </h2>
          <div className="space-y-3">
            {recentSettlements.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">No recent settlements recorded.</p>
            ) : (
              recentSettlements.map((set) => (
                <div key={set.id} className="flex items-center justify-between p-3.5 bg-slate-950/40 border border-slate-850 rounded-xl">
                  <div>
                    <p className="text-sm text-slate-200">
                      <span className="font-semibold text-white">{set.payer?.name}</span> paid{' '}
                      <span className="font-semibold text-white">{set.payee?.name}</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{new Date(set.date).toLocaleDateString()} • {set.notes || 'Settlement'}</p>
                  </div>
                  <p className="font-bold text-emerald-400 text-sm">
                    {set.currency === 'USD' ? '$' : '₹'}{set.amount.toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* CSV Import Reports */}
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl">
          <h2 className="text-lg font-bold text-white flex items-center mb-4">
            <FileSpreadsheet className="h-5 w-5 text-amber-400 mr-2" />
            Recent CSV Imports
          </h2>
          <div className="space-y-3">
            {importReports.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">No files imported yet.</p>
            ) : (
              importReports.map((report) => (
                <div key={report.id} className="flex items-center justify-between p-3.5 bg-slate-950/40 border border-slate-850 rounded-xl">
                  <div>
                    <h4 className="font-medium text-white text-sm">{report.filename}</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Rows: {report.totalRows} • Imported: {report.importedRows} • Rejected: {report.rejectedRows}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      report.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {report.status}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-1">{new Date(report.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

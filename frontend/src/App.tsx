import React, { useEffect, useState } from 'react';
import { api } from './services/api.js';
import { Login } from './pages/Login.js';
import { Register } from './pages/Register.js';
import { Dashboard } from './pages/Dashboard.js';
import { Groups } from './pages/Groups.js';
import { GroupDetails } from './pages/GroupDetails.js';
import { 
  LogOut, LayoutDashboard, FolderOpen, Globe, User, 
  Menu, X, Sparkles, RefreshCw 
} from 'lucide-react';

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'groups' | 'groupDetails' | 'settings'>('dashboard');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');

  // Exchange rate settings state
  const [rates, setRates] = useState<Record<string, number>>({});
  const [usdToInrRate, setUsdToInrRate] = useState<string>('83.0');
  const [updatingRate, setUpdatingRate] = useState(false);
  const [rateMessage, setRateMessage] = useState('');

  const verifyUser = async () => {
    if (!token) {
      setAuthLoading(false);
      return;
    }
    try {
      const userData = await api.getMe();
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
    } catch (err) {
      console.error('Session verification failed, logging out:', err);
      handleLogout();
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    verifyUser();
  }, [token]);

  const handleLoginSuccess = (newToken: string, loggedInUser: any) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(loggedInUser));
    setToken(newToken);
    setUser(loggedInUser);
    setAuthView('login');
    setCurrentScreen('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setCurrentScreen('dashboard');
  };

  const handleNavigateToGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setCurrentScreen('groupDetails');
  };

  // Load Exchange Rates
  const loadRates = async () => {
    try {
      const data = await api.getExchangeRates();
      setRates(data);
      if (data.USD_INR) {
        setUsdToInrRate(data.USD_INR.toString());
      }
    } catch (err) {
      console.error('Error loading rates:', err);
    }
  };

  useEffect(() => {
    if (token) {
      loadRates();
    }
  }, [token, currentScreen]);

  const handleUpdateExchangeRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingRate(true);
    setRateMessage('');

    try {
      await api.updateExchangeRate({
        fromCurrency: 'USD',
        toCurrency: 'INR',
        rate: parseFloat(usdToInrRate),
      });
      setRateMessage('Exchange rate updated successfully!');
      loadRates();
    } catch (err: any) {
      setRateMessage(`Update failed: ${err.message}`);
    } finally {
      setUpdatingRate(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Not authenticated
  if (!token || !user) {
    if (authView === 'register') {
      return (
        <Register
          onRegisterSuccess={handleLoginSuccess}
          onNavigateToLogin={() => setAuthView('login')}
        />
      );
    }
    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        onNavigateToRegister={() => setAuthView('register')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-0 -left-10 w-[500px] h-[500px] bg-brand-700/5 rounded-full mix-blend-multiply filter blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 -right-10 w-[500px] h-[500px] bg-teal-700/5 rounded-full mix-blend-multiply filter blur-3xl pointer-events-none"></div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setCurrentScreen('dashboard')}>
          <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-brand-600 to-teal-400 flex items-center justify-center shadow-lg shadow-brand-500/10">
            <span className="text-white font-extrabold text-sm">S</span>
          </div>
          <span className="text-lg font-bold tracking-tight text-white">Spreetail Share</span>
        </div>

        <nav className="hidden md:flex items-center space-x-1">
          <button
            onClick={() => setCurrentScreen('dashboard')}
            className={`flex items-center px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
              currentScreen === 'dashboard' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 mr-2" />
            Dashboard
          </button>
          <button
            onClick={() => setCurrentScreen('groups')}
            className={`flex items-center px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
              currentScreen === 'groups' || currentScreen === 'groupDetails' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FolderOpen className="w-4 h-4 mr-2" />
            Groups
          </button>
          <button
            onClick={() => setCurrentScreen('settings')}
            className={`flex items-center px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
              currentScreen === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4 mr-2" />
            Currencies
          </button>
        </nav>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-slate-900/60 border border-slate-850 px-3 py-1.5 rounded-xl text-sm">
            <User className="w-4 h-4 text-slate-400" />
            <span className="text-slate-200 font-medium">{user.name}</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center px-3.5 py-2 bg-slate-900 border border-slate-800 hover:bg-rose-950/20 hover:border-rose-900 hover:text-rose-400 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 mr-1.5" />
            Log Out
          </button>
        </div>
      </header>

      {/* Main body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 relative z-10">
        {currentScreen === 'dashboard' && (
          <Dashboard onNavigateToGroup={handleNavigateToGroup} />
        )}

        {(currentScreen === 'groups') && (
          <Groups onNavigateToGroup={handleNavigateToGroup} />
        )}

        {currentScreen === 'groupDetails' && selectedGroupId && (
          <GroupDetails
            groupId={selectedGroupId}
            onBack={() => setCurrentScreen('groups')}
          />
        )}

        {currentScreen === 'settings' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">Currency Conversion Settings</h1>
              <p className="text-slate-400 mt-1 text-sm">Configure exchange rates used for calculations when expenses are logged in alternative currencies.</p>
            </div>

            <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl space-y-6">
              <h3 className="text-lg font-bold text-white flex items-center">
                <Sparkles className="w-5 h-5 text-amber-400 mr-2" />
                Configure Exchange Rates
              </h3>

              {rateMessage && (
                <div className={`p-3 rounded-xl border text-sm ${
                  rateMessage.includes('successfully')
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                    : 'bg-red-950/50 border-red-500/50 text-red-200'
                }`}>
                  {rateMessage}
                </div>
              )}

              <form onSubmit={handleUpdateExchangeRate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300">
                    1 USD ($) = ? INR (₹)
                  </label>
                  <div className="mt-1 flex space-x-3">
                    <input
                      type="number"
                      step="any"
                      required
                      value={usdToInrRate}
                      onChange={(e) => setUsdToInrRate(e.target.value)}
                      className="block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    />
                    <button
                      type="submit"
                      disabled={updatingRate}
                      className="px-5 py-2 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-550 hover:to-brand-450 text-white text-sm font-semibold rounded-xl transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {updatingRate ? 'Updating...' : 'Update Rate'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Current rates display */}
              <div className="pt-4 border-t border-slate-850">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Active Conversion Table</p>
                <div className="space-y-2">
                  {Object.entries(rates).map(([key, value]) => (
                    <div key={key} className="flex justify-between items-center p-3 bg-slate-950/60 border border-slate-850 rounded-xl text-sm">
                      <span className="font-medium text-slate-300">{key.replace('_', ' to ')}</span>
                      <span className="font-bold text-white">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
export default App;

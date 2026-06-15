const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const api = {
  // Auth
  register: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Registration failed');
    return json;
  },

  login: async (data: any) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Login failed');
    return json;
  },

  getMe: async () => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Authentication failed');
    return json.user;
  },

  // Groups
  getGroups: async () => {
    const res = await fetch(`${API_BASE}/groups`, { headers: getHeaders() });
    return res.json();
  },

  getGroupById: async (id: string) => {
    const res = await fetch(`${API_BASE}/groups/${id}`, { headers: getHeaders() });
    return res.json();
  },

  createGroup: async (data: any) => {
    const res = await fetch(`${API_BASE}/groups`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  updateGroup: async (id: string, data: any) => {
    const res = await fetch(`${API_BASE}/groups/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return res.json();
  },

  deleteGroup: async (id: string) => {
    const res = await fetch(`${API_BASE}/groups/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return res.json();
  },

  addMember: async (groupId: string, data: any) => {
    const res = await fetch(`${API_BASE}/groups/${groupId}/members`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to add member');
    return json;
  },

  removeMember: async (groupId: string, memberId: string, leftAt?: string) => {
    const res = await fetch(`${API_BASE}/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ leftAt }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to remove member');
    return json;
  },

  getMembershipHistory: async (groupId: string) => {
    const res = await fetch(`${API_BASE}/groups/${groupId}/members/history`, { headers: getHeaders() });
    return res.json();
  },

  getGroupBalances: async (groupId: string) => {
    const res = await fetch(`${API_BASE}/groups/${groupId}/balances`, { headers: getHeaders() });
    return res.json();
  },

  // Expenses
  getExpenses: async (groupId: string) => {
    const res = await fetch(`${API_BASE}/groups/${groupId}/expenses`, { headers: getHeaders() });
    return res.json();
  },

  createExpense: async (groupId: string, data: any) => {
    const res = await fetch(`${API_BASE}/${groupId}/expenses`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to create expense');
    return json;
  },

  updateExpense: async (id: string, data: any) => {
    const res = await fetch(`${API_BASE}/expenses/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to update expense');
    return json;
  },

  deleteExpense: async (id: string) => {
    const res = await fetch(`${API_BASE}/expenses/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return res.json();
  },

  // Settlements
  getSettlements: async (groupId: string) => {
    const res = await fetch(`${API_BASE}/${groupId}/settlements`, { headers: getHeaders() });
    return res.json();
  },

  createSettlement: async (groupId: string, data: any) => {
    const res = await fetch(`${API_BASE}/${groupId}/settlements`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to record settlement');
    return json;
  },

  deleteSettlement: async (id: string) => {
    const res = await fetch(`${API_BASE}/settlements/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return res.json();
  },

  // Imports
  analyzeImport: async (groupId: string, csvContent: string) => {
    const res = await fetch(`${API_BASE}/${groupId}/import/analyze`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ csvContent }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'CSV analysis failed');
    return json;
  },

  commitImport: async (groupId: string, data: any) => {
    const res = await fetch(`${API_BASE}/${groupId}/import/commit`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to commit import');
    return json;
  },

  getImportReports: async (groupId: string) => {
    const res = await fetch(`${API_BASE}/${groupId}/import/reports`, { headers: getHeaders() });
    return res.json();
  },

  getImportReportById: async (id: string) => {
    const res = await fetch(`${API_BASE}/import/reports/${id}`, { headers: getHeaders() });
    return res.json();
  },

  // Currency Exchange Rates
  getExchangeRates: async () => {
    const res = await fetch(`${API_BASE}/currencies/rates`, { headers: getHeaders() });
    return res.json();
  },

  updateExchangeRate: async (data: any) => {
    const res = await fetch(`${API_BASE}/currencies/rates`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to update rate');
    return json;
  },
};

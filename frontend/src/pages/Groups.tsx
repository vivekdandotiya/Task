import React, { useState, useEffect } from 'react';
import { api } from '../services/api.js';
import { Group } from '../types/index.js';
import { FolderPlus, Layers, Calendar, ChevronRight } from 'lucide-react';

interface GroupsProps {
  onNavigateToGroup: (id: string) => void;
}

export const Groups: React.FC<GroupsProps> = ({ onNavigateToGroup }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [baseCurrency, setBaseCurrency] = useState('INR');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const data = await api.getGroups();
      setGroups(data);
    } catch (err) {
      console.error('Error fetching groups:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    
    setError('');
    setCreating(true);

    try {
      await api.createGroup({ name, description, baseCurrency });
      setName('');
      setDescription('');
      setBaseCurrency('INR');
      setShowCreateModal(false);
      fetchGroups();
    } catch (err: any) {
      setError(err.message || 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Your Groups</h1>
          <p className="text-slate-400 mt-1 text-sm">Manage and share expenses with flatmates or travel groups.</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center px-4 py-2.5 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white font-semibold rounded-xl text-sm transition shadow-lg shadow-brand-500/10 cursor-pointer"
        >
          <FolderPlus className="w-4.5 h-4.5 mr-2" />
          Create Group
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : groups.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/10 border border-dashed border-slate-800 rounded-2xl">
          <Layers className="mx-auto h-12 w-12 text-slate-650" />
          <h3 className="mt-4 text-sm font-semibold text-white">No groups found</h3>
          <p className="mt-1 text-sm text-slate-400">Get started by creating a new shared expense group.</p>
          <div className="mt-6">
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-xl text-white bg-brand-600 hover:bg-brand-550 cursor-pointer"
            >
              <FolderPlus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
              New Group
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <div
              key={group.id}
              onClick={() => onNavigateToGroup(group.id)}
              className="bg-slate-900/30 hover:bg-slate-900/60 border border-slate-850 hover:border-slate-800 rounded-2xl p-6 cursor-pointer transition flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white group-hover:text-brand-400 transition">
                    {group.name}
                  </h3>
                  <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-brand-400 group-hover:translate-x-1 transition" />
                </div>
                <p className="text-sm text-slate-400 mt-2 line-clamp-2">
                  {group.description || 'No description provided.'}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-850 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  {new Date(group.createdAt).toLocaleDateString()}
                </span>
                <span className="font-semibold px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-850">
                  {group.baseCurrency}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" onClick={() => setShowCreateModal(false)}></div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl transform transition-all sm:max-w-lg sm:w-full z-10">
            <div className="px-6 py-5 border-b border-slate-850">
              <h3 className="text-lg font-bold text-white">Create New Group</h3>
            </div>
            
            <form onSubmit={handleCreateGroup}>
              <div className="p-6 space-y-4">
                {error && (
                  <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-sm rounded-xl p-3">
                    {error}
                  </div>
                )}
                
                <div>
                  <label htmlFor="group-name" className="block text-sm font-medium text-slate-300">
                    Group Name
                  </label>
                  <input
                    type="text"
                    id="group-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    placeholder="e.g. Flatmates, Goa Trip 2026"
                  />
                </div>

                <div>
                  <label htmlFor="group-desc" className="block text-sm font-medium text-slate-300">
                    Description
                  </label>
                  <textarea
                    id="group-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                    placeholder="What is this group for?"
                  />
                </div>

                <div>
                  <label htmlFor="group-currency" className="block text-sm font-medium text-slate-300">
                    Base Currency
                  </label>
                  <select
                    id="group-currency"
                    value={baseCurrency}
                    onChange={(e) => setBaseCurrency(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-950 border-t border-slate-850 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 text-sm font-semibold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white text-sm font-semibold rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

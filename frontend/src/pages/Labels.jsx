import { useState, useMemo } from 'react';
import { Trash2, Link2, Unlink, Info, Search, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useLabels, useUpdateLabel, useDeleteLabel } from '../hooks/useLabels';
import { useActivities } from '../hooks/useActivities';

export default function Labels() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterUnmapped, setFilterUnmapped] = useState(false);

  const { data: labels, isLoading: labelsLoading } = useLabels();
  const { data: activities } = useActivities();
  const updateLabel = useUpdateLabel();
  const deleteLabel = useDeleteLabel();

  // Filter labels based on search and "unmapped" toggle
  const filteredLabels = useMemo(() => {
    if (!labels) return [];
    return labels.filter(label => {
      const matchesSearch = label.raw_label.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesUnmapped = filterUnmapped ? !label.activity_id : true;
      return matchesSearch && matchesUnmapped;
    });
  }, [labels, searchTerm, filterUnmapped]);

  const unmappedCount = useMemo(() => {
    if (!labels) return 0;
    return labels.filter(l => !l.activity_id).length;
  }, [labels]);

  const handleUpdate = (labelId, activityId) => {
    updateLabel.mutate({ id: labelId, activity_id: parseInt(activityId, 10) || null });
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this label mapping? This will not delete the sessions associated with it.')) {
      deleteLabel.mutate(id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Label Manager</h1>
          <p className="text-slate-400 mt-1">
            Map raw CSV descriptions to your activities for automatic categorization.
          </p>
        </div>

        {/* Info Card */}
        {unmappedCount > 0 && (
          <div className="mb-6 bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center flex-shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-amber-400 font-medium">You have {unmappedCount} unmapped labels</p>
              <p className="text-xs text-amber-500/80">
                These labels were found in CSV imports but aren't mapped to any activity. Map them to improve your analytics.
              </p>
            </div>
            <button
              onClick={() => setFilterUnmapped(true)}
              className="px-3 py-1.5 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg hover:bg-amber-400 transition-colors"
            >
              Filter Unmapped
            </button>
          </div>
        )}

        {/* Filters & Controls */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search labels..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
            <label className="text-sm text-slate-400 cursor-pointer flex items-center gap-2">
              <input
                type="checkbox"
                checked={filterUnmapped}
                onChange={(e) => setFilterUnmapped(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
              />
              Show only unmapped
            </label>
          </div>
        </div>

        {/* Table */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/30">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Raw CSV Label</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Mapped Activity</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {labelsLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="4" className="px-6 py-4">
                        <div className="h-4 bg-slate-800 rounded w-full" />
                      </td>
                    </tr>
                  ))
                ) : filteredLabels.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-20 text-center text-slate-500">
                      {searchTerm || filterUnmapped ? 'No labels match your filters.' : 'No labels found yet. Import a CSV to see labels here.'}
                    </td>
                  </tr>
                ) : (
                  filteredLabels.map((label) => (
                    <tr key={label.id} className="hover:bg-slate-800/20 transition-colors group">
                      <td className="px-6 py-4">
                        <span className="text-sm text-white font-medium">{label.raw_label}</span>
                      </td>
                      <td className="px-6 py-4">
                        {!label.activity_id ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-bold uppercase tracking-wider">
                            <Unlink className="w-3 h-3" /> Unmapped
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider">
                            <Link2 className="w-3 h-3" /> Mapped
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <select
                          value={label.activity_id || ''}
                          onChange={(e) => handleUpdate(label.id, e.target.value)}
                          className={`text-sm rounded-lg px-3 py-1.5 bg-slate-800 border focus:ring-2 focus:ring-indigo-500 outline-none w-full max-w-[240px] ${
                            !label.activity_id ? 'border-amber-500/30 text-slate-400' : 'border-slate-700 text-white'
                          }`}
                        >
                          <option value="">Select Activity...</option>
                          {activities?.map(a => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleDelete(label.id)}
                          className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                          title="Delete label mapping"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Help footer */}
        <div className="mt-8 flex items-start gap-3 p-4 bg-slate-900/40 rounded-xl border border-slate-800">
          <Info className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-slate-500">
            <p className="font-medium text-slate-300 mb-1">How Label Mapping Works</p>
            <p>
              When you import a CSV, the system tries to match the "Description" or "Project" column to an activity name.
              If it doesn't find a direct match, it checks this mapping table. If there's still no match, it creates an "Unmapped" label.
              Mapping labels here ensures future imports of the same description will be automatically categorized.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

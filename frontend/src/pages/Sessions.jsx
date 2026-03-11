import { useState, useMemo } from 'react';
import {
  format,
  subDays,
  startOfMonth,
  endOfMonth,
  parseISO,
  isWithinInterval,
} from 'date-fns';
import {
  Plus,
  Upload,
  Trash2,
  Filter,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import { useSessions, useCreateSession, useDeleteSession, useImportCSV } from '../hooks/useSessions';
import { useActivities } from '../hooks/useActivities';
import { formatTime, formatDuration } from '../utils/dateHelpers';

// ─── Sub-components ─────────────────────────────────────────────────────────

/**
 * Modal for manual session logging.
 */
function LogSessionModal({ isOpen, onClose, activities }) {
  const createSession = useCreateSession();
  const [formData, setFormData] = useState({
    activity_id: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    start_time: '',
    end_time: '',
    label: '',
  });
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!formData.activity_id) return setError('Please select an activity.');
    if (!formData.start_time || !formData.end_time) return setError('Please set times.');

    // Compute duration
    const [sh, sm] = formData.start_time.split(':').map(Number);
    const [eh, em] = formData.end_time.split(':').map(Number);
    const duration = (eh * 60 + em) - (sh * 60 + sm);

    if (duration <= 0) return setError('End time must be after start time.');

    createSession.mutate(
      {
        ...formData,
        activity_id: parseInt(formData.activity_id, 10),
        duration_minutes: duration,
        start_time: formData.start_time + ':00',
        end_time: formData.end_time + ':00',
        source: 'manual',
      },
      {
        onSuccess: () => {
          onClose();
          setFormData({
            activity_id: '',
            date: format(new Date(), 'yyyy-MM-dd'),
            start_time: '',
            end_time: '',
            label: '',
          });
        },
        onError: (err) => setError(err?.response?.data?.detail || 'Failed to log session.'),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white">Log Session</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Activity</label>
            <select
              required
              value={formData.activity_id}
              onChange={(e) => setFormData({ ...formData, activity_id: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="">Select activity...</option>
              {activities?.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none [color-scheme:dark]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Start Time</label>
              <input
                type="time"
                required
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">End Time</label>
              <input
                type="time"
                required
                value={formData.end_time}
                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none [color-scheme:dark]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Label (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Working on Project X"
              value={formData.label}
              onChange={(e) => setFormData({ ...formData, label: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {error && <p className="text-red-400 text-sm flex items-center gap-1"><AlertCircle className="w-4 h-4" /> {error}</p>}

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-slate-700 text-slate-300 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSession.isPending}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-50"
            >
              {createSession.isPending ? 'Logging...' : 'Log Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Modal for CSV importing.
 */
function ImportCSVModal({ isOpen, onClose }) {
  const importCSV = useImportCSV();
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleImport = () => {
    if (!file) return;
    setError('');
    setResult(null);

    importCSV.mutate(file, {
      onSuccess: (data) => setResult(data),
      onError: (err) => setError(err?.response?.data?.detail || 'Failed to import CSV.'),
    });
  };

  const handleClose = () => {
    setFile(null);
    setResult(null);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white">Import Sessions (CSV)</h2>
          <button onClick={handleClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!result ? (
            <div className="space-y-6">
              <div className="bg-slate-800/50 border border-dashed border-slate-600 rounded-xl p-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center mb-4">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-slate-300 font-medium mb-1">
                  {file ? file.name : 'Select a Toggl-style CSV file'}
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  CSV must have columns like Description, Start date, Start time, End time, Duration
                </p>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  id="csv-upload"
                  onChange={(e) => setFile(e.target.files[0])}
                />
                <label
                  htmlFor="csv-upload"
                  className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg cursor-pointer hover:bg-slate-700 transition-colors text-sm"
                >
                  Choose File
                </label>
              </div>

              {error && <p className="text-red-400 text-sm flex items-center gap-1 justify-center"><AlertCircle className="w-4 h-4" /> {error}</p>}

              <div className="flex gap-3">
                <button
                  onClick={handleClose}
                  className="flex-1 px-4 py-2 border border-slate-700 text-slate-300 rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImport}
                  disabled={!file || importCSV.isPending}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-50"
                >
                  {importCSV.isPending ? 'Importing...' : 'Start Import'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <div>
                  <p className="text-emerald-400 font-bold">Import Completed</p>
                  <p className="text-xs text-emerald-500/80">Successfully processed the file.</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-800 p-4 rounded-xl text-center">
                  <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Total Rows</p>
                  <p className="text-2xl font-bold text-white">{result.total_rows}</p>
                </div>
                <div className="bg-slate-800 p-4 rounded-xl text-center">
                  <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Imported</p>
                  <p className="text-2xl font-bold text-emerald-400">{result.imported}</p>
                </div>
                <div className="bg-slate-800 p-4 rounded-xl text-center">
                  <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Skipped</p>
                  <p className="text-2xl font-bold text-amber-400">{result.skipped}</p>
                </div>
              </div>

              {result.errors?.length > 0 && (
                <div className="max-h-40 overflow-y-auto bg-slate-950/50 border border-slate-800 rounded-lg p-3">
                  <p className="text-xs font-bold text-slate-400 mb-2 sticky top-0 bg-slate-950/80">Import Log:</p>
                  {result.errors.map((err, i) => (
                    <p key={i} className="text-[11px] text-slate-500 mb-1 border-b border-slate-900 pb-1">{err}</p>
                  ))}
                </div>
              )}

              <button
                onClick={handleClose}
                className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function Sessions() {
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Filters
  const [dateRange, setDateRange] = useState({
    start: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd'),
  });
  const [activityFilter, setActivityFilter] = useState('all');

  // Data
  const { data: sessions, isLoading: sessionsLoading } = useSessions(dateRange);
  const { data: activities } = useActivities();
  const deleteSession = useDeleteSession();

  // Derived data
  const filteredSessions = useMemo(() => {
    if (!sessions) return [];
    if (activityFilter === 'all') return sessions;
    return sessions.filter(s => s.activity_id === parseInt(activityFilter, 10));
  }, [sessions, activityFilter]);

  const summary = useMemo(() => {
    if (!filteredSessions.length) return { total: 0, hours: 0, count: 0 };
    const totalMinutes = filteredSessions.reduce((acc, s) => acc + s.duration_minutes, 0);
    return {
      total: filteredSessions.length,
      hours: totalMinutes,
    };
  }, [filteredSessions]);

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this session?')) {
      deleteSession.mutate(id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Sessions</h1>
            <p className="text-slate-400">Manage and review your recorded time</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setIsImportOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg hover:bg-slate-700 transition-colors"
            >
              <Upload className="w-4 h-4" /> Import CSV
            </button>
            <button
              onClick={() => setIsLogOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
            >
              <Plus className="w-4 h-4" /> Log Session
            </button>
          </div>
        </div>

        {/* Filters & Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
          {/* Filters Card */}
          <div className="lg:col-span-3 bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
            <div className="flex flex-wrap gap-6 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Start Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                    className="pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">End Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                    className="pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none [color-scheme:dark]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Activity</label>
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <select
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    className="pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none appearance-none min-w-[160px]"
                  >
                    <option value="all">All Activities</option>
                    {activities?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Mini Summary */}
          <div className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-6 flex flex-col justify-center">
            <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">Selected Period</p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white">{summary.total}</span>
              <span className="text-sm text-slate-400">sessions</span>
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-slate-300">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-lg font-semibold">{formatDuration(summary.hours)}</span>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/30">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Activity</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Time</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Duration</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Source</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {sessionsLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="6" className="px-6 py-4">
                        <div className="h-4 bg-slate-800 rounded w-full" />
                      </td>
                    </tr>
                  ))
                ) : filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-20 text-center text-slate-500">
                      No sessions found for the selected period.
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((session) => (
                    <tr key={session.id} className="hover:bg-slate-800/30 transition-colors group">
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-300 font-medium">
                          {format(parseISO(session.date), 'MMM d, yyyy')}
                        </span>
                        <p className="text-[10px] text-slate-500">{format(parseISO(session.date), 'EEEE')}</p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: session.activity?.color_hex || '#6366f1' }}
                          />
                          <div>
                            <span className="text-sm text-white font-medium">{session.activity?.name}</span>
                            {session.label && (
                              <p className="text-xs text-slate-500 truncate max-w-[200px]" title={session.label}>
                                {session.label}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-slate-400">
                          {formatTime(session.start_time)} – {formatTime(session.end_time)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-bold text-slate-200">
                          {formatDuration(session.duration_minutes)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tighter ${
                          session.source === 'csv_import'
                            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                            : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                        }`}>
                          {session.source === 'csv_import' ? 'CSV' : 'Manual'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleDelete(session.id)}
                          className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                          title="Delete session"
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
      </div>

      {/* Modals */}
      <LogSessionModal
        isOpen={isLogOpen}
        onClose={() => setIsLogOpen(false)}
        activities={activities}
      />
      <ImportCSVModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
      />
    </div>
  );
}

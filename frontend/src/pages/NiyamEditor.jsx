import { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Check,
  Calendar,
  Clock,
  ChevronRight,
  ChevronLeft,
  X,
  Activity as ActivityIcon,
  AlertCircle,
  Save,
} from 'lucide-react';
import {
  useNiyams,
  useCreateNiyam,
  useActivateNiyam,
  useNiyamBlocks,
  useCreateNiyamBlock,
  useDeleteNiyamBlock,
} from '../hooks/useNiyam';
import { useActivities } from '../hooks/useActivities';
import { formatTime, DAY_NAMES, HOURS } from '../utils/dateHelpers';

// ─── Constants ───────────────────────────────────────────────────────────────

const START_HOUR = 0;
const END_HOUR = 23;
const HOUR_HEIGHT = 60; // pixels per hour

// ─── Helpers ─────────────────────────────────────────────────────────────────

const timeToDecimal = (timeStr) => {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return h + m / 60;
};

// ─── Sub-components ─────────────────────────────────────────────────────────

/**
 * Modal to add a new block to the selected Niyam.
 */
function AddBlockModal({ isOpen, onClose, onAdd, activities, initialDay, initialHour }) {
  const [formData, setFormData] = useState({
    activity_id: '',
    day_of_week: initialDay ?? 0,
    start_time: `${String(initialHour ?? 9).padStart(2, '0')}:00`,
    end_time: `${String((initialHour ?? 9) + 1).padStart(2, '0')}:00`,
  });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.activity_id) return;
    onAdd({
      ...formData,
      activity_id: parseInt(formData.activity_id, 10),
      day_of_week: parseInt(formData.day_of_week, 10),
      start_time: formData.start_time + ':00',
      end_time: formData.end_time + ':00',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white">Add Time Block</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Activity</label>
            <select
              required
              autoFocus
              value={formData.activity_id}
              onChange={(e) => setFormData({ ...formData, activity_id: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select activity...</option>
              {activities?.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Day of Week</label>
            <select
              value={formData.day_of_week}
              onChange={(e) => setFormData({ ...formData, day_of_week: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none"
            >
              {DAY_NAMES.map((name, i) => (
                <option key={i} value={i}>{name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Start Time</label>
              <input
                type="time"
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">End Time</label>
              <input
                type="time"
                value={formData.end_time}
                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white outline-none [color-scheme:dark]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-500 transition-colors mt-2"
          >
            Add to Schedule
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function NiyamEditor() {
  const [selectedNiyamId, setSelectedNiyamId] = useState(null);
  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [clickedSlot, setClickedSlot] = useState({ day: 0, hour: 9 });

  const { data: niyams, isLoading: niyamsLoading } = useNiyams();
  const { data: activities } = useActivities();
  const { data: blocks, isLoading: blocksLoading } = useNiyamBlocks(selectedNiyamId);

  const createNiyam = useCreateNiyam();
  const activateNiyam = useActivateNiyam();
  const createBlock = useCreateNiyamBlock();
  const deleteBlock = useDeleteNiyamBlock();

  // Set first niyam as default if none selected
  useMemo(() => {
    if (!selectedNiyamId && niyams?.length > 0) {
      setSelectedNiyamId(niyams[0].id);
    }
  }, [niyams, selectedNiyamId]);

  const handleCreateNiyam = () => {
    const name = window.prompt('Enter name for the new schedule (e.g. Standard Week, Exam Mode):');
    if (name) {
      createNiyam.mutate({ name, is_active: false }, {
        onSuccess: (data) => setSelectedNiyamId(data.id)
      });
    }
  };

  const handleAddBlock = (blockData) => {
    createBlock.mutate({ niyamId: selectedNiyamId, ...blockData });
  };

  const handleDeleteBlock = (blockId) => {
    deleteBlock.mutate({ niyamId: selectedNiyamId, blockId });
  };

  const handleSlotClick = (day, hour) => {
    setClickedSlot({ day, hour });
    setIsAddBlockOpen(true);
  };

  const selectedNiyam = niyams?.find(n => n.id === selectedNiyamId);
  const activitiesMap = useMemo(() => {
    const map = {};
    activities?.forEach(a => map[a.id] = a);
    return map;
  }, [activities]);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row">
      {/* ── Sidebar: List of Niyams ───────────────────────────────────── */}
      <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-900/50 p-6 flex flex-col">
        <h2 className="text-xl font-bold text-white mb-6">Schedules</h2>

        <div className="flex-1 space-y-2 overflow-y-auto">
          {niyamsLoading ? (
            <div className="animate-pulse space-y-2">
              <div className="h-10 bg-slate-800 rounded-lg w-full" />
              <div className="h-10 bg-slate-800 rounded-lg w-full" />
            </div>
          ) : (
            niyams?.map((n) => (
              <button
                key={n.id}
                onClick={() => setSelectedNiyamId(n.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  selectedNiyamId === n.id
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <Calendar className="w-4 h-4 flex-shrink-0" />
                  <span className="text-sm font-medium truncate">{n.name}</span>
                </div>
                {n.is_active && (
                  <Check className={`w-4 h-4 flex-shrink-0 ${selectedNiyamId === n.id ? 'text-white' : 'text-emerald-500'}`} />
                )}
              </button>
            ))
          )}
        </div>

        <button
          onClick={handleCreateNiyam}
          className="mt-6 flex items-center justify-center gap-2 w-full py-2.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-xl hover:bg-slate-700 transition-colors text-sm font-bold"
        >
          <Plus className="w-4 h-4" /> New Schedule
        </button>
      </div>

      {/* ── Main: Visual Grid Editor ──────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950 overflow-hidden">
        {selectedNiyam ? (
          <>
            {/* Header / Actions */}
            <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-white">{selectedNiyam.name}</h1>
                  {selectedNiyam.is_active && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500 mt-1">Design your weekly blueprint below.</p>
              </div>

              {!selectedNiyam.is_active && (
                <button
                  onClick={() => activateNiyam.mutate(selectedNiyam.id)}
                  disabled={activateNiyam.isPending}
                  className="flex items-center gap-2 px-6 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-500 transition-colors font-bold text-sm shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> Activate This Schedule
                </button>
              )}
            </div>

            {/* The Grid */}
            <div className="flex-1 overflow-auto p-6">
              <div className="min-w-[800px] relative">
                {/* Day Labels */}
                <div className="flex mb-4">
                  <div className="w-16 flex-shrink-0" /> {/* Time gutter */}
                  {DAY_NAMES.map((day, i) => (
                    <div key={i} className="flex-1 text-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Grid Content */}
                <div className="relative flex" style={{ height: `${24 * HOUR_HEIGHT}px` }}>
                  {/* Time Gutter Labels */}
                  <div className="w-16 flex-shrink-0 relative">
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="absolute left-0 right-4 text-right text-[10px] font-bold text-slate-600 -translate-y-1/2"
                        style={{ top: `${h * HOUR_HEIGHT}px` }}
                      >
                        {h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`}
                      </div>
                    ))}
                  </div>

                  {/* Day Columns */}
                  <div className="flex-1 flex gap-px bg-slate-800/20">
                    {DAY_NAMES.map((_, dayIdx) => (
                      <div key={dayIdx} className="flex-1 relative bg-slate-950 group/col">
                        {/* Hour lines */}
                        {HOURS.map((h) => (
                          <div
                            key={h}
                            onClick={() => handleSlotClick(dayIdx, h)}
                            className="absolute left-0 right-0 border-t border-slate-800/40 cursor-cell hover:bg-indigo-500/5 transition-colors"
                            style={{ top: `${h * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                          />
                        ))}

                        {/* Blocks in this day */}
                        {blocksLoading ? null : (
                          blocks?.filter(b => b.day_of_week === dayIdx).map((block) => {
                            const start = timeToDecimal(block.start_time);
                            const end = timeToDecimal(block.end_time);
                            const top = start * HOUR_HEIGHT;
                            const height = (end - start) * HOUR_HEIGHT;
                            const activity = activitiesMap[block.activity_id];

                            return (
                              <div
                                key={block.id}
                                className="absolute left-1 right-1 rounded-lg p-2 overflow-hidden border border-white/10 shadow-lg group/block"
                                style={{
                                  top: `${top}px`,
                                  height: `${height}px`,
                                  backgroundColor: activity?.color_hex || '#6366f1',
                                }}
                              >
                                <div className="flex items-start justify-between">
                                  <div className="min-w-0">
                                    <p className="text-[10px] font-black text-white/90 leading-tight truncate">
                                      {activity?.name || 'Loading...'}
                                    </p>
                                    <p className="text-[9px] text-white/70 font-bold">
                                      {formatTime(block.start_time)} - {formatTime(block.end_time)}
                                    </p>
                                  </div>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleDeleteBlock(block.id); }}
                                    className="p-1 rounded-md bg-black/20 hover:bg-black/40 text-white/0 group-hover/block:text-white transition-all"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-12 text-center">
            <div className="max-w-md">
              <div className="w-16 h-16 bg-slate-900 text-slate-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <Calendar className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No Schedule Selected</h3>
              <p className="text-slate-500 mb-6">Create your first schedule blueprint to start planning your time coherence.</p>
              <button
                onClick={handleCreateNiyam}
                className="px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 transition-colors font-bold shadow-lg shadow-indigo-500/20"
              >
                Create New Schedule
              </button>
            </div>
          </div>
        )}
      </div>

      <AddBlockModal
        isOpen={isAddBlockOpen}
        onClose={() => setIsAddBlockOpen(false)}
        onAdd={handleAddBlock}
        activities={activities}
        initialDay={clickedSlot.day}
        initialHour={clickedSlot.hour}
      />
    </div>
  );
}

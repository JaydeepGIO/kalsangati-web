import { useState } from 'react';
import { format } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useTodayAnalytics, useWeekAnalytics } from '../hooks/useAnalytics';
import { useActivities } from '../hooks/useActivities';
import { useCreateSession } from '../hooks/useSessions';
import { formatTime, formatDuration, DAY_NAMES } from '../utils/dateHelpers';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const HOURS = Array.from({ length: 24 }, (_, i) => i);

/** Convert "HH:MM:SS" or "HH:MM" to fractional hours (e.g. "09:30" → 9.5) */
function timeToHours(timeStr) {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  return parseInt(parts[0], 10) + parseInt(parts[1] || 0, 10) / 60;
}

/** Compute duration in minutes between two "HH:MM" strings */
function computeDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

/** Get adherence color class based on percentage */
function adherenceColor(score) {
  if (score >= 80) return '#22c55e'; // green-500
  if (score >= 50) return '#f59e0b'; // amber-500
  return '#ef4444'; // red-500
}

function adherenceTextClass(score) {
  if (score >= 80) return 'text-green-400';
  if (score >= 50) return 'text-amber-400';
  return 'text-red-400';
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** A single colored bar on the 24-hour timeline */
function TimelineBar({ startTime, endTime, colorHex, label }) {
  const startH = timeToHours(startTime);
  const endH = timeToHours(endTime);
  const left = (startH / 24) * 100;
  const width = ((endH - startH) / 24) * 100;

  if (width <= 0) return null;

  return (
    <div
      className="absolute top-0 bottom-0 rounded-sm opacity-85 hover:opacity-100 transition-opacity cursor-default group"
      style={{
        left: `${left}%`,
        width: `${width}%`,
        backgroundColor: colorHex || '#6366f1',
      }}
      title={`${label}: ${formatTime(startTime)} – ${formatTime(endTime)}`}
    >
      {width > 4 && (
        <span className="text-[9px] text-white font-medium px-1 truncate block leading-tight mt-0.5">
          {label}
        </span>
      )}
    </div>
  );
}

/** 24-hour timeline showing planned blocks and actual sessions */
function TodayTimeline({ blocks, sessions }) {
  const hasBlocks = blocks && blocks.length > 0;
  const hasSessions = sessions && sessions.length > 0;
  const isEmpty = !hasBlocks && !hasSessions;

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-slate-100 mb-4">Today's Timeline</h2>

      {isEmpty ? (
        <div className="text-center py-8 text-slate-400">
          <p className="text-sm">No planned blocks or sessions for today yet.</p>
          <p className="text-xs mt-1">Add a niyam schedule or log a session to see your timeline.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Planned (Niyam) row */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">Planned (Niyam)</span>
            <div className="relative h-7 bg-slate-700/40 rounded-md overflow-hidden">
              {hasBlocks ? (
                blocks.map((block) => (
                  <TimelineBar
                    key={`block-${block.id}`}
                    startTime={block.start_time}
                    endTime={block.end_time}
                    colorHex={block.color_hex}
                    label={block.activity_name}
                  />
                ))
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                  No plan set
                </span>
              )}
            </div>
          </div>

          {/* Actual sessions row */}
          <div>
            <span className="text-xs text-slate-400 font-medium block mb-1">Actual</span>
            <div className="relative h-7 bg-slate-700/40 rounded-md overflow-hidden">
              {hasSessions ? (
                sessions.map((session) => (
                  <TimelineBar
                    key={`session-${session.id}`}
                    startTime={session.start_time}
                    endTime={session.end_time}
                    colorHex={session.color_hex}
                    label={session.activity_name}
                  />
                ))
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                  No sessions logged
                </span>
              )}
            </div>
          </div>

          {/* Hour markers */}
          <div className="relative h-5 mt-1">
            {HOURS.filter((h) => h % 3 === 0).map((h) => (
              <span
                key={h}
                className="absolute text-[10px] text-slate-500 -translate-x-1/2"
                style={{ left: `${(h / 24) * 100}%` }}
              >
                {h.toString().padStart(2, '0')}
              </span>
            ))}
            <span
              className="absolute text-[10px] text-slate-500"
              style={{ right: 0 }}
            >
              24
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Circular SVG progress ring for adherence score */
function AdherenceScore({ score }) {
  const radius = 60;
  const stroke = 8;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const clampedScore = Math.min(100, Math.max(0, score));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;
  const color = adherenceColor(clampedScore);
  const textClass = adherenceTextClass(clampedScore);

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-slate-100 mb-4">Today's Adherence</h2>
      <div className="flex flex-col items-center">
        <div className="relative">
          <svg height={radius * 2} width={radius * 2} className="-rotate-90">
            {/* Background circle */}
            <circle
              stroke="#334155"
              fill="transparent"
              strokeWidth={stroke}
              r={normalizedRadius}
              cx={radius}
              cy={radius}
            />
            {/* Progress circle */}
            <circle
              stroke={color}
              fill="transparent"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={strokeDashoffset}
              r={normalizedRadius}
              cx={radius}
              cy={radius}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          {/* Percentage text in center */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-2xl font-bold ${textClass}`}>
              {Math.round(clampedScore)}%
            </span>
          </div>
        </div>
        <p className="text-sm text-slate-400 mt-3">
          {clampedScore >= 80
            ? 'Great job! You\'re on track.'
            : clampedScore >= 50
            ? 'Decent progress. Keep pushing!'
            : clampedScore > 0
            ? 'Falling behind. Time to focus!'
            : 'No plan set for today.'}
        </p>
      </div>
    </div>
  );
}

/** Quick session logging form */
function QuickLogForm({ activities }) {
  const createSession = useCreateSession();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [activityId, setActivityId] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!activityId) {
      setError('Please select an activity.');
      return;
    }
    if (!startTime || !endTime) {
      setError('Please set start and end times.');
      return;
    }

    const durationMins = computeDurationMinutes(startTime, endTime);
    if (durationMins <= 0) {
      setError('End time must be after start time.');
      return;
    }

    createSession.mutate(
      {
        activity_id: parseInt(activityId, 10),
        date,
        start_time: startTime + ':00',
        end_time: endTime + ':00',
        duration_minutes: durationMins,
        source: 'manual',
      },
      {
        onSuccess: () => {
          // Reset form
          setActivityId('');
          setStartTime('');
          setEndTime('');
          setError('');
        },
        onError: (err) => {
          setError(err?.response?.data?.detail || 'Failed to log session.');
        },
      }
    );
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-slate-100 mb-4">Quick Log Session</h2>

      {(!activities || activities.length === 0) ? (
        <p className="text-sm text-slate-400">
          No activities found. Create an activity first to log sessions.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Activity dropdown */}
          <div>
            <label className="block text-sm text-slate-400 mb-1">Activity</label>
            <select
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">Select activity…</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm text-slate-400 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent [color-scheme:dark]"
            />
          </div>

          {/* Start / End time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent [color-scheme:dark]"
              />
            </div>
          </div>

          {/* Duration preview */}
          {startTime && endTime && computeDurationMinutes(startTime, endTime) > 0 && (
            <p className="text-xs text-slate-400">
              Duration: {formatDuration(computeDurationMinutes(startTime, endTime))}
            </p>
          )}

          {/* Error message */}
          {error && (
            <p className="text-xs text-red-400">{error}</p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={createSession.isPending}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors text-sm"
          >
            {createSession.isPending ? 'Logging…' : 'Log Session'}
          </button>

          {/* Success feedback */}
          {createSession.isSuccess && !error && (
            <p className="text-xs text-green-400 text-center">Session logged successfully!</p>
          )}
        </form>
      )}
    </div>
  );
}

/** Week at a glance bar chart using Recharts */
function WeekAtAGlance({ weekData, isLoading }) {
  // Build chart data: one entry per day of the week
  const chartData = DAY_NAMES.map((day) => ({ day, minutes: 0 }));

  if (weekData?.daily_actual) {
    for (const entry of weekData.daily_actual) {
      const d = new Date(entry.date);
      // getDay(): 0=Sun, we need Mon=0 index
      const dayIndex = (d.getDay() + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
      if (dayIndex >= 0 && dayIndex < 7) {
        chartData[dayIndex].minutes += entry.minutes || 0;
      }
    }
  }

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-slate-100 mb-4">This Week at a Glance</h2>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <span className="text-slate-400 text-sm">Loading…</span>
        </div>
      ) : chartData.every((d) => d.minutes === 0) ? (
        <div className="text-center py-8 text-slate-400">
          <p className="text-sm">No sessions recorded this week yet.</p>
          <p className="text-xs mt-1">Log your first session to see weekly trends.</p>
        </div>
      ) : (
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: -15 }}>
              <XAxis
                dataKey="day"
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                axisLine={{ stroke: '#475569' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatDuration(v)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f1f5f9',
                  fontSize: '13px',
                }}
                formatter={(value) => [formatDuration(value), 'Time']}
                cursor={{ fill: 'rgba(99,102,241,0.1)' }}
              />
              <Bar
                dataKey="minutes"
                fill="#6366f1"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Dashboard Component
// ---------------------------------------------------------------------------

export default function Dashboard() {
  const todayDate = new Date();
  const todayFormatted = format(todayDate, 'EEEE, MMMM d, yyyy');
  const todayISO = format(todayDate, 'yyyy-MM-dd');

  // Data hooks
  const {
    data: todayData,
    isLoading: todayLoading,
    isError: todayError,
  } = useTodayAnalytics();

  const {
    data: weekData,
    isLoading: weekLoading,
  } = useWeekAnalytics(todayISO);

  const {
    data: activities,
    isLoading: activitiesLoading,
  } = useActivities();

  // Loading state
  if (todayLoading || activitiesLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-slate-400 text-sm">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  // Error state
  if (todayError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 text-sm">Failed to load today's data.</p>
          <p className="text-slate-500 text-xs mt-1">Please check your connection and try again.</p>
        </div>
      </div>
    );
  }

  const blocks = todayData?.blocks || [];
  const sessions = todayData?.sessions || [];
  const adherenceScore = todayData?.adherence_score ?? 0;

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* ── Page Header ────────────────────────────────────────────── */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100">Dashboard</h1>
          <p className="text-slate-400 mt-1">{todayFormatted}</p>
        </div>

        {/* ── Today's Timeline ───────────────────────────────────────── */}
        <div className="mb-6">
          <TodayTimeline blocks={blocks} sessions={sessions} />
        </div>

        {/* ── Middle row: Adherence + Quick Log ──────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <AdherenceScore score={adherenceScore} />
          <QuickLogForm activities={activities || []} />
        </div>

        {/* ── This Week at a Glance ──────────────────────────────────── */}
        <div>
          <WeekAtAGlance weekData={weekData} isLoading={weekLoading} />
        </div>
      </div>
    </div>
  );
}

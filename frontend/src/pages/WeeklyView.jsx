import { useState } from 'react';
import { format, addWeeks, subWeeks, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useWeekAnalytics } from '../hooks/useAnalytics';
import { useNiyams } from '../hooks/useNiyam';
import { useActivities } from '../hooks/useActivities';
import { getWeekDays, formatDate, formatTime, DAY_NAMES } from '../utils/dateHelpers';

const START_HOUR = 6;
const END_HOUR = 22;
const TOTAL_HOURS = END_HOUR - START_HOUR; // 16 hours

/**
 * Convert a time string (HH:MM or HH:MM:SS) into a decimal hour value.
 */
const timeToHour = (timeStr) => {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  return parseInt(parts[0], 10) + parseInt(parts[1] || 0, 10) / 60;
};

/**
 * Calculate the top offset (%) and height (%) for a time block
 * within the visible hour range (START_HOUR to END_HOUR).
 */
const getBlockPosition = (startTime, endTime) => {
  const startHour = Math.max(timeToHour(startTime), START_HOUR);
  const endHour = Math.min(timeToHour(endTime), END_HOUR);

  if (startHour >= END_HOUR || endHour <= START_HOUR) return null;

  const top = ((startHour - START_HOUR) / TOTAL_HOURS) * 100;
  const height = ((endHour - startHour) / TOTAL_HOURS) * 100;

  return { top: `${top}%`, height: `${Math.max(height, 0.5)}%` };
};

/**
 * Hour labels displayed on the left gutter.
 */
const HourLabels = () => (
  <div className="relative w-12 flex-shrink-0" style={{ height: '100%' }}>
    {Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => {
      const hour = START_HOUR + i;
      return (
        <div
          key={hour}
          className="absolute left-0 right-0 text-xs text-slate-500 -translate-y-1/2"
          style={{ top: `${(i / TOTAL_HOURS) * 100}%` }}
        >
          {hour === 0
            ? '12am'
            : hour < 12
            ? `${hour}am`
            : hour === 12
            ? '12pm'
            : `${hour - 12}pm`}
        </div>
      );
    })}
  </div>
);

/**
 * A single day column in the weekly grid.
 */
const DayColumn = ({ day, niyamBlocks, sessions, activitiesMap }) => {
  const dayStr = formatDate(day);
  const highlighted = isToday(day);

  // Filter niyam blocks for this day of week (0=Mon...6=Sun)
  const dayOfWeek = day.getDay(); // 0=Sun, 1=Mon...
  const backendDay = (dayOfWeek + 6) % 7; // Convert to 0=Mon, 6=Sun

  const dayNiyamBlocks = (niyamBlocks || []).filter(
    (block) => block.day_of_week === backendDay
  );

  const daySessions = (sessions || []).filter(
    (session) => session.date === dayStr
  );

  return (
    <div
      className={`flex flex-col flex-1 min-w-0 rounded-lg border ${
        highlighted
          ? 'border-indigo-500/50 bg-slate-800/70'
          : 'border-slate-700/50 bg-slate-800/50'
      }`}
    >
      {/* Column header */}
      <div
        className={`text-center py-2 border-b ${
          highlighted ? 'border-indigo-500/50' : 'border-slate-700/50'
        }`}
      >
        <div className="text-xs font-medium text-slate-400">
          {DAY_NAMES[backendDay]}
        </div>
        <div
          className={`text-sm font-semibold ${
            highlighted ? 'text-indigo-400' : 'text-slate-200'
          }`}
        >
          {format(day, 'd')}
        </div>
      </div>

      {/* Time blocks area */}
      <div className="relative flex-1" style={{ minHeight: '480px' }}>
        {/* Hour grid lines */}
        {Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => (
          <div
            key={i}
            className="absolute left-0 right-0 border-t border-slate-700/30"
            style={{ top: `${(i / TOTAL_HOURS) * 100}%` }}
          />
        ))}

        {/* Niyam (planned) blocks — semi-transparent */}
        {dayNiyamBlocks.map((block, idx) => {
          const pos = getBlockPosition(block.start_time, block.end_time);
          if (!pos) return null;
          const activity = activitiesMap[block.activity_id] || activitiesMap[block.activity] || {};
          const color = activity.color_hex || '#6366f1';

          return (
            <div
              key={`niyam-${block.id || idx}`}
              className="absolute left-1 right-1 rounded-sm px-1 overflow-hidden pointer-events-none"
              style={{
                top: pos.top,
                height: pos.height,
                backgroundColor: color,
                opacity: 0.3,
              }}
              title={`Planned: ${activity.name || 'Activity'} ${formatTime(block.start_time)} - ${formatTime(block.end_time)}`}
            >
              <span className="text-[10px] text-white font-medium truncate block leading-tight mt-0.5">
                {activity.name || ''}
              </span>
            </div>
          );
        })}

        {/* Actual session blocks — solid */}
        {daySessions.map((session, idx) => {
          const pos = getBlockPosition(session.start_time, session.end_time);
          if (!pos) return null;
          const activity = activitiesMap[session.activity_id] || activitiesMap[session.activity] || {};
          const color = activity.color_hex || '#6366f1';

          return (
            <div
              key={`session-${session.id || idx}`}
              className="absolute left-1 right-1 rounded-sm px-1 overflow-hidden"
              style={{
                top: pos.top,
                height: pos.height,
                backgroundColor: color,
                opacity: 0.8,
              }}
              title={`Actual: ${activity.name || 'Activity'} ${formatTime(session.start_time)} - ${formatTime(session.end_time)}`}
            >
              <span className="text-[10px] text-white font-medium truncate block leading-tight mt-0.5">
                {activity.name || ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * WeeklyView — the main page component at /week.
 * Shows a 7-column Mon–Sun grid with planned (niyam) vs actual (session) time blocks.
 */
const WeeklyView = () => {
  const [currentWeek, setCurrentWeek] = useState(new Date());

  const weekDays = getWeekDays(currentWeek);
  const weekStart = weekDays[0];
  const weekEnd = weekDays[weekDays.length - 1];
  const dateParam = formatDate(weekStart);

  // Data hooks
  const { data: weekAnalytics, isLoading: analyticsLoading } = useWeekAnalytics(dateParam);
  const { data: niyams, isLoading: niyamsLoading } = useNiyams();
  const { data: activities, isLoading: activitiesLoading } = useActivities();

  const isLoading = analyticsLoading || niyamsLoading || activitiesLoading;

  // Build a lookup map: activity id -> activity object
  const activitiesMap = {};
  if (activities) {
    (Array.isArray(activities) ? activities : activities.results || []).forEach(
      (act) => {
        activitiesMap[act.id] = act;
      }
    );
  }

  // Extract niyam blocks from all niyams
  const allNiyamBlocks = [];
  if (niyams) {
    const niyamList = Array.isArray(niyams) ? niyams : niyams.results || [];
    niyamList.forEach((niyam) => {
      if (niyam.is_active !== false && niyam.blocks) {
        niyam.blocks.forEach((block) => {
          allNiyamBlocks.push({
            ...block,
            activity_id: block.activity_id || block.activity || niyam.activity_id || niyam.activity,
          });
        });
      }
    });
  }

  // Extract sessions from analytics data
  const sessions = weekAnalytics?.sessions || weekAnalytics?.data?.sessions || [];

  // Navigation handlers
  const goToPreviousWeek = () => setCurrentWeek((prev) => subWeeks(prev, 1));
  const goToNextWeek = () => setCurrentWeek((prev) => addWeeks(prev, 1));
  const goToCurrentWeek = () => setCurrentWeek(new Date());

  // Unique activities that appear in blocks or sessions for the legend
  const legendActivityIds = new Set();
  allNiyamBlocks.forEach((b) => legendActivityIds.add(b.activity_id));
  sessions.forEach((s) => legendActivityIds.add(s.activity_id || s.activity));
  const legendActivities = [...legendActivityIds]
    .map((id) => activitiesMap[id])
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      {/* Header */}
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-100">Weekly View</h1>

          {/* Week navigation */}
          <div className="flex items-center gap-3">
            <button
              onClick={goToPreviousWeek}
              className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:bg-slate-700/50 transition-colors"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-5 h-5 text-slate-300" />
            </button>

            <button
              onClick={goToCurrentWeek}
              className="px-4 py-2 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:bg-slate-700/50 transition-colors text-sm font-medium text-slate-200"
            >
              {format(weekStart, 'MMM d')} — {format(weekEnd, 'MMM d, yyyy')}
            </button>

            <button
              onClick={goToNextWeek}
              className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:bg-slate-700/50 transition-colors"
              aria-label="Next week"
            >
              <ChevronRight className="w-5 h-5 text-slate-300" />
            </button>
          </div>
        </div>

        {/* Legend */}
        {legendActivities.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">
              Legend:
            </span>
            {legendActivities.map((activity) => (
              <div key={activity.id} className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-sm"
                  style={{ backgroundColor: activity.color_hex || '#6366f1' }}
                />
                <span className="text-xs text-slate-300">{activity.name}</span>
              </div>
            ))}
            <div className="flex items-center gap-3 ml-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-sm bg-indigo-500 opacity-30" />
                Planned
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-sm bg-indigo-500 opacity-80" />
                Actual
              </span>
            </div>
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
              <span className="text-sm text-slate-400">Loading week data…</span>
            </div>
          </div>
        )}

        {/* Weekly grid */}
        {!isLoading && (
          <div className="flex gap-1">
            {/* Hour labels gutter */}
            <HourLabels />

            {/* 7 day columns */}
            <div className="flex flex-1 gap-1">
              {weekDays.map((day) => (
                <DayColumn
                  key={formatDate(day)}
                  day={day}
                  niyamBlocks={allNiyamBlocks}
                  sessions={sessions}
                  activitiesMap={activitiesMap}
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!isLoading &&
          allNiyamBlocks.length === 0 &&
          sessions.length === 0 && (
            <div className="text-center py-16">
              <p className="text-slate-400 text-sm">
                No planned blocks or recorded sessions for this week.
              </p>
              <p className="text-slate-500 text-xs mt-1">
                Create a Niyam or log a session to see it here.
              </p>
            </div>
          )}
      </div>
    </div>
  );
};

export default WeeklyView;

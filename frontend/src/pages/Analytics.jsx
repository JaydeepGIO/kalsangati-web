import { useState, useMemo } from 'react';
import { format, subWeeks } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, ReferenceLine, CartesianGrid, Legend,
  Cell
} from 'recharts';
import { useWeekAnalytics, useStreaks } from '../hooks/useAnalytics';
import { formatDuration, formatDate } from '../utils/dateHelpers';

// ─── Constants ───────────────────────────────────────────────────────────────
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CHART_COLORS = {
  planned: '#6366f1',
  actual: '#f59e0b',
  target: '#94a3b8',
};

// ─── Custom Tooltip ──────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-slate-300 text-sm font-medium mb-1">{label}</p>
      {payload.map((entry, idx) => (
        <p key={idx} className="text-xs" style={{ color: entry.color || entry.fill }}>
          {entry.name}: {formatDuration(Math.round(entry.value))}
        </p>
      ))}
    </div>
  );
};

const DailyTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-slate-300 text-sm font-medium mb-1">{label}</p>
      {payload
        .filter((entry) => entry.value > 0)
        .map((entry, idx) => (
          <p key={idx} className="text-xs" style={{ color: entry.color || entry.fill }}>
            {entry.name}: {formatDuration(Math.round(entry.value))}
          </p>
        ))}
    </div>
  );
};

const AdherenceTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-slate-300 text-sm font-medium mb-1">{label}</p>
      {payload.map((entry, idx) => (
        <p key={idx} className="text-xs" style={{ color: entry.color || entry.stroke }}>
          {entry.name}: {entry.value}%
        </p>
      ))}
    </div>
  );
};

// ─── Summary Card ────────────────────────────────────────────────────────────
const SummaryCard = ({ title, value, subtitle, icon, color = 'text-white' }) => (
  <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
    <div className="flex items-center justify-between mb-2">
      <p className="text-sm text-slate-400">{title}</p>
      {icon && <span className="text-lg">{icon}</span>}
    </div>
    <p className={`text-2xl font-bold ${color}`}>{value}</p>
    {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
  </div>
);

// ─── Section Wrapper ─────────────────────────────────────────────────────────
const ChartCard = ({ title, subtitle, children }) => (
  <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
    <div className="mb-4">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
    </div>
    {children}
  </div>
);

// ─── Loading Skeleton ────────────────────────────────────────────────────────
const ChartSkeleton = () => (
  <div className="animate-pulse">
    <div className="h-4 w-32 bg-slate-700 rounded mb-4" />
    <div className="h-64 bg-slate-700/50 rounded" />
  </div>
);

// ─── Gap Color Helper ────────────────────────────────────────────────────────
const getGapColor = (gapPct) => {
  const absGap = Math.abs(gapPct);
  if (absGap <= 10) return '#10b981'; // green — on track
  if (absGap <= 20) return '#f59e0b'; // amber — slight deviation
  return '#ef4444'; // red — significant gap
};

// ═════════════════════════════════════════════════════════════════════════════
// Main Component
// ═════════════════════════════════════════════════════════════════════════════
export default function Analytics() {
  const [currentDate] = useState(() => formatDate(new Date()));

  // ── Data Fetching ──────────────────────────────────────────────────────
  const {
    data: weekData,
    isLoading: weekLoading,
    isError: weekError,
  } = useWeekAnalytics(currentDate);

  const {
    data: streaksData,
    isLoading: streaksLoading,
    isError: streaksError,
  } = useStreaks();

  const isLoading = weekLoading || streaksLoading;

  // ── Derived Data ───────────────────────────────────────────────────────

  // 1. Planned vs Actual bar chart data
  const plannedVsActualData = useMemo(() => {
    if (!weekData) return [];
    const planned = weekData.planned_by_activity || [];
    const actual = weekData.actual_by_activity || [];
    const actMap = {};

    planned.forEach((p) => {
      actMap[p.activity_id] = {
        name: p.activity_name,
        planned_minutes: p.planned_minutes,
        actual_minutes: 0,
      };
    });

    actual.forEach((a) => {
      if (actMap[a.activity_id]) {
        actMap[a.activity_id].actual_minutes = a.actual_minutes;
      } else {
        actMap[a.activity_id] = {
          name: a.activity_name,
          planned_minutes: 0,
          actual_minutes: a.actual_minutes,
        };
      }
    });

    return Object.values(actMap);
  }, [weekData]);

  // 2. Daily time distribution (stacked bar chart) data
  const { dailyDistributionData, dailyActivityKeys } = useMemo(() => {
    if (!weekData?.daily_actual?.length) {
      return { dailyDistributionData: [], dailyActivityKeys: [] };
    }

    const dailyActual = weekData.daily_actual;

    // Collect unique activities with colors
    const activityColorMap = {};
    dailyActual.forEach((d) => {
      activityColorMap[d.activity_name] = d.color_hex;
    });

    // Group by date → day label
    const dayBuckets = {};
    DAY_LABELS.forEach((label) => {
      dayBuckets[label] = { day: label };
    });

    dailyActual.forEach((entry) => {
      const entryDate = new Date(entry.date);
      const dayIdx = entryDate.getDay(); // 0 = Sun, 1 = Mon ...
      const mappedIdx = dayIdx === 0 ? 6 : dayIdx - 1; // Convert to Mon=0
      const dayLabel = DAY_LABELS[mappedIdx];
      if (dayBuckets[dayLabel]) {
        dayBuckets[dayLabel][entry.activity_name] =
          (dayBuckets[dayLabel][entry.activity_name] || 0) + entry.minutes;
      }
    });

    const keys = Object.keys(activityColorMap);
    return {
      dailyDistributionData: Object.values(dayBuckets),
      dailyActivityKeys: keys.map((name) => ({
        name,
        color: activityColorMap[name],
      })),
    };
  }, [weekData]);

  // 3. Adherence score trend (single week for now)
  const adherenceTrendData = useMemo(() => {
    if (!weekData) return [];
    return [
      { name: 'Week 1', score: weekData.adherence_score || 0 },
    ];
  }, [weekData]);

  // 4. Gap analysis data
  const gapData = useMemo(() => {
    if (!weekData?.gap_by_activity?.length) return [];
    return weekData.gap_by_activity.map((g) => ({
      name: g.activity_name,
      gap_minutes: g.gap_minutes,
      gap_pct: g.gap_pct,
    }));
  }, [weekData]);

  // Summary card values
  const totalPlannedHours = useMemo(() => {
    if (!weekData?.planned_by_activity?.length) return 0;
    const totalMins = weekData.planned_by_activity.reduce(
      (acc, p) => acc + p.planned_minutes,
      0,
    );
    return totalMins;
  }, [weekData]);

  const totalActualHours = useMemo(() => {
    if (!weekData?.actual_by_activity?.length) return 0;
    const totalMins = weekData.actual_by_activity.reduce(
      (acc, a) => acc + a.actual_minutes,
      0,
    );
    return totalMins;
  }, [weekData]);

  const adherenceScore = weekData?.adherence_score ?? 0;

  const mostConsistentActivity = useMemo(() => {
    if (!streaksData?.length) return null;
    return streaksData.reduce(
      (best, curr) => (curr.streak_days > (best?.streak_days || 0) ? curr : best),
      null,
    );
  }, [streaksData]);

  // ── Empty state ────────────────────────────────────────────────────────
  const isEmpty =
    !isLoading &&
    !plannedVsActualData.length &&
    !gapData.length &&
    !dailyDistributionData.some((d) =>
      Object.keys(d).some((k) => k !== 'day' && d[k] > 0),
    );

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Analytics</h1>
          <p className="text-slate-400 mt-1">
            Week of{' '}
            {weekData
              ? `${weekData.week_start} — ${weekData.week_end}`
              : '...'}
          </p>
        </div>

        {/* ── Summary Cards ───────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 animate-pulse"
              >
                <div className="h-3 w-20 bg-slate-700 rounded mb-3" />
                <div className="h-7 w-24 bg-slate-700 rounded" />
              </div>
            ))
          ) : (
            <>
              <SummaryCard
                title="Planned This Week"
                value={formatDuration(Math.round(totalPlannedHours))}
                icon="📋"
                color="text-indigo-400"
              />
              <SummaryCard
                title="Actual This Week"
                value={formatDuration(Math.round(totalActualHours))}
                icon="⏱️"
                color="text-amber-400"
              />
              <SummaryCard
                title="Adherence Score"
                value={`${adherenceScore}%`}
                subtitle={
                  adherenceScore >= 80
                    ? 'Great consistency!'
                    : adherenceScore >= 50
                      ? 'Room for improvement'
                      : 'Needs attention'
                }
                icon="🎯"
                color={
                  adherenceScore >= 80
                    ? 'text-emerald-400'
                    : adherenceScore >= 50
                      ? 'text-amber-400'
                      : 'text-red-400'
                }
              />
              <SummaryCard
                title="Most Consistent"
                value={
                  mostConsistentActivity?.activity_name || 'No data'
                }
                subtitle={
                  mostConsistentActivity
                    ? `${mostConsistentActivity.streak_days} day streak 🔥`
                    : 'Start logging sessions'
                }
                icon="🏆"
                color="text-emerald-400"
              />
            </>
          )}
        </div>

        {/* ── Error State ─────────────────────────────────────────────── */}
        {(weekError || streaksError) && (
          <div className="bg-red-900/20 border border-red-700/50 rounded-xl p-6 mb-8 text-center">
            <p className="text-red-400 font-medium">
              Failed to load analytics data. Please try again later.
            </p>
          </div>
        )}

        {/* ── Empty State ─────────────────────────────────────────────── */}
        {isEmpty && !weekError && (
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-12 text-center mb-8">
            <p className="text-4xl mb-4">📊</p>
            <h3 className="text-xl font-semibold text-white mb-2">
              No analytics data yet
            </h3>
            <p className="text-slate-400 max-w-md mx-auto">
              Start by creating a Niyam (schedule) and logging sessions to see
              your planned-vs-actual breakdown, daily distribution, and more.
            </p>
          </div>
        )}

        {/* ── Charts Grid ─────────────────────────────────────────────── */}
        {!isEmpty && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1️⃣  Planned vs Actual — Grouped Bar Chart */}
            <ChartCard
              title="Planned vs Actual"
              subtitle="Weekly comparison by activity"
            >
              {isLoading ? (
                <ChartSkeleton />
              ) : plannedVsActualData.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={plannedVsActualData}
                    margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                    />
                    <YAxis
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                      tickFormatter={(v) => formatDuration(v)}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      wrapperStyle={{ color: '#94a3b8', fontSize: 12 }}
                    />
                    <Bar
                      dataKey="planned_minutes"
                      name="Planned"
                      fill={CHART_COLORS.planned}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="actual_minutes"
                      name="Actual"
                      fill={CHART_COLORS.actual}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-center py-16">
                  No planned or actual data this week.
                </p>
              )}
            </ChartCard>

            {/* 2️⃣  Daily Time Distribution — Stacked Bar Chart */}
            <ChartCard
              title="Daily Time Distribution"
              subtitle="Breakdown by activity per day"
            >
              {isLoading ? (
                <ChartSkeleton />
              ) : dailyActivityKeys.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={dailyDistributionData}
                    margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                    />
                    <YAxis
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                      tickFormatter={(v) => formatDuration(v)}
                    />
                    <Tooltip content={<DailyTooltip />} />
                    <Legend
                      wrapperStyle={{ color: '#94a3b8', fontSize: 12 }}
                    />
                    {dailyActivityKeys.map(({ name, color }) => (
                      <Bar
                        key={name}
                        dataKey={name}
                        name={name}
                        stackId="daily"
                        fill={color}
                        radius={[0, 0, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-center py-16">
                  No sessions logged this week.
                </p>
              )}
            </ChartCard>

            {/* 3️⃣  Adherence Score Trend — Line Chart */}
            <ChartCard
              title="Adherence Score Trend"
              subtitle="Weekly adherence score over time"
            >
              {isLoading ? (
                <ChartSkeleton />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart
                    data={adherenceTrendData}
                    margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip content={<AdherenceTooltip />} />
                    <Legend
                      wrapperStyle={{ color: '#94a3b8', fontSize: 12 }}
                    />
                    <ReferenceLine
                      y={80}
                      stroke={CHART_COLORS.target}
                      strokeDasharray="6 4"
                      label={{
                        value: 'Target (80%)',
                        fill: '#94a3b8',
                        fontSize: 11,
                        position: 'right',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Adherence"
                      stroke={CHART_COLORS.planned}
                      strokeWidth={2}
                      dot={{
                        r: 6,
                        fill: CHART_COLORS.planned,
                        stroke: '#1e293b',
                        strokeWidth: 2,
                      }}
                      activeDot={{ r: 8 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* 4️⃣  Gap Analysis — Horizontal Bar Chart */}
            <ChartCard
              title="Gap Analysis"
              subtitle="Difference between planned and actual (positive = under-tracked)"
            >
              {isLoading ? (
                <ChartSkeleton />
              ) : gapData.length ? (
                <ResponsiveContainer width="100%" height={Math.max(300, gapData.length * 50 + 40)}>
                  <BarChart
                    data={gapData}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#334155"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                      tickFormatter={(v) => formatDuration(Math.abs(Math.round(v)))}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      axisLine={{ stroke: '#475569' }}
                      tickLine={{ stroke: '#475569' }}
                      width={100}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
                            <p className="text-slate-300 text-sm font-medium mb-1">
                              {label}
                            </p>
                            <p className="text-xs text-slate-400">
                              Gap: {formatDuration(Math.abs(Math.round(item.gap_minutes)))}
                              {item.gap_minutes > 0 ? ' under' : item.gap_minutes < 0 ? ' over' : ''}
                            </p>
                            <p className="text-xs text-slate-400">
                              Deviation: {Math.abs(item.gap_pct).toFixed(1)}%
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="gap_minutes" name="Gap" radius={[0, 4, 4, 0]}>
                      {gapData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={getGapColor(entry.gap_pct)}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-center py-16">
                  No gap data available.
                </p>
              )}
            </ChartCard>
          </div>
        )}

        {/* ── Streaks Table ───────────────────────────────────────────── */}
        {!isLoading && streaksData?.length > 0 && (
          <div className="mt-6">
            <ChartCard title="Activity Streaks" subtitle="Consecutive days with sessions">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {streaksData
                  .sort((a, b) => b.streak_days - a.streak_days)
                  .map((s) => (
                    <div
                      key={s.activity_id}
                      className="flex items-center gap-3 bg-slate-700/30 rounded-lg p-3"
                    >
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: s.color_hex }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">
                          {s.activity_name}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-lg font-bold text-white">
                          {s.streak_days}
                        </span>
                        <span className="text-xs text-slate-400 ml-1">
                          {s.streak_days === 1 ? 'day' : 'days'}
                        </span>
                        {s.streak_days >= 3 && (
                          <span className="ml-1">🔥</span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </ChartCard>
          </div>
        )}
      </div>
    </div>
  );
}

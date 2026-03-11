import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, eachDayOfInterval, isToday, parseISO } from 'date-fns';

export const formatDate = (date) => format(new Date(date), 'yyyy-MM-dd');
export const formatTime = (time) => {
  if (!time) return '';
  return time.substring(0, 5);
};
export const formatDuration = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};
export const getWeekRange = (date) => {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  const end = endOfWeek(date, { weekStartsOn: 1 });
  return { start, end };
};
export const getWeekDays = (date) => {
  const { start, end } = getWeekRange(date);
  return eachDayOfInterval({ start, end });
};
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HOURS = Array.from({ length: 24 }, (_, i) => i);
export { format, addWeeks, subWeeks, isToday, parseISO };

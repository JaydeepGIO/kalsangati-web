import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchWeekAnalytics, fetchTodayAnalytics, fetchStreaks } from '../api/endpoints';

export const useWeekAnalytics = (date) => {
  return useQuery({
    queryKey: ['analytics', 'week', date],
    queryFn: () => fetchWeekAnalytics(date),
    staleTime: 30000,
  });
};

export const useTodayAnalytics = () => {
  return useQuery({
    queryKey: ['analytics', 'today'],
    queryFn: fetchTodayAnalytics,
    staleTime: 30000,
  });
};

export const useStreaks = () => {
  return useQuery({
    queryKey: ['streaks'],
    queryFn: fetchStreaks,
    staleTime: 30000,
  });
};

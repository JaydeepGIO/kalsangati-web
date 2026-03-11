import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchSessions, createSession, deleteSession, importCSV } from '../api/endpoints';

export const useSessions = (params) => {
  return useQuery({
    queryKey: ['sessions', params?.start, params?.end],
    queryFn: () => fetchSessions(params),
  });
};

export const useCreateSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['streaks'] });
    },
  });
};

export const useDeleteSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['streaks'] });
    },
  });
};

export const useImportCSV = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importCSV,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['streaks'] });
    },
  });
};

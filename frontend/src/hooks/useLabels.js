import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchLabels, updateLabel, deleteLabel } from '../api/endpoints';

export const useLabels = () => {
  return useQuery({
    queryKey: ['labels'],
    queryFn: fetchLabels,
  });
};

export const useUpdateLabel = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateLabel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels'] });
    },
  });
};

export const useDeleteLabel = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteLabel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels'] });
    },
  });
};

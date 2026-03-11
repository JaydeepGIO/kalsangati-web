import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchNiyams,
  createNiyam,
  activateNiyam,
  fetchNiyamBlocks,
  createNiyamBlock,
  deleteNiyamBlock,
} from '../api/endpoints';

export const useNiyams = () => {
  return useQuery({
    queryKey: ['niyams'],
    queryFn: fetchNiyams,
  });
};

export const useCreateNiyam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createNiyam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['niyams'] });
    },
  });
};

export const useActivateNiyam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: activateNiyam,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['niyams'] });
    },
  });
};

export const useNiyamBlocks = (niyamId) => {
  return useQuery({
    queryKey: ['niyamBlocks', niyamId],
    queryFn: () => fetchNiyamBlocks(niyamId),
    enabled: !!niyamId,
  });
};

export const useCreateNiyamBlock = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createNiyamBlock,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['niyamBlocks'] });
    },
  });
};

export const useDeleteNiyamBlock = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteNiyamBlock,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['niyamBlocks'] });
    },
  });
};

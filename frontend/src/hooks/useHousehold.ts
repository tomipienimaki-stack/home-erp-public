import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HouseholdAPI } from '../lib/api';

const KEY = ['household'] as const;

export function useHousehold() {
  return useQuery({ queryKey: KEY, queryFn: () => HouseholdAPI.get() });
}

export function useAddHouseholdMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: HouseholdAPI.addMember,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoveHouseholdMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: HouseholdAPI.removeMember,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

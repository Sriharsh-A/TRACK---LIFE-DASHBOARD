import { QueryClient, useQuery } from '@tanstack/react-query';
import { onLocalChange, readCached } from './local';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 2, networkMode: 'offlineFirst' },
    mutations: { networkMode: 'offlineFirst' },
  },
});

/** Live view of one table on this phone. Works offline; refreshes after every local or downloaded change. */
export function useTable<T>(table: string) {
  return useQuery({ queryKey: ['local', table], queryFn: () => readCached<T>(table), networkMode: 'always', staleTime: Infinity });
}
onLocalChange((tables) => tables.forEach((t) => void queryClient.invalidateQueries({ queryKey: ['local', t] })));

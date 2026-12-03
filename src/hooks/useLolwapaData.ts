// src/hooks/useLolwapaData.ts
// Reactive data loading hook + optimistic mutation helper with automatic rollback toast.

import { useCallback, useEffect, useRef, useState } from 'react';
import { lolwapaApi } from '../../packages/core/api-client/lolwapa';
import { useToast } from '../../packages/ui';

export function useLolwapaQuery<T>(fetcher: () => Promise<T>, deps: React.DependencyList = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const res = await fetcherRef.current();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load data. Check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    return lolwapaApi.subscribe(() => {
      load(false);
    });
  }, [load]);

  return { data, setData, loading, error, reload: () => load(true) };
}

export function useOptimisticMutation() {
  const { pushToast } = useToast();

  return useCallback(
    async <T,>(opts: {
      applyOptimistic: () => () => void; // returns rollback function
      mutation: () => Promise<T>;
      successTitle?: string;
      successDescription?: string;
      errorTitle: string;
    }): Promise<T | null> => {
      const rollback = opts.applyOptimistic();
      try {
        const result = await opts.mutation();
        if (opts.successTitle) {
          pushToast({
            variant: 'success',
            title: opts.successTitle,
            description: opts.successDescription,
          });
        }
        return result;
      } catch (err) {
        rollback();
        pushToast({
          variant: 'error',
          title: opts.errorTitle,
          description:
            err instanceof Error
              ? `${err.message} Your change was reverted.`
              : 'Request failed and your change was reverted. Try again.',
          actionLabel: 'Retry',
          onAction: () => {
            void (async () => {
              const retryRollback = opts.applyOptimistic();
              try {
                await opts.mutation();
                if (opts.successTitle) {
                  pushToast({
                    variant: 'success',
                    title: opts.successTitle,
                    description: opts.successDescription,
                  });
                }
              } catch (retryErr) {
                retryRollback();
                pushToast({
                  variant: 'error',
                  title: opts.errorTitle,
                  description:
                    retryErr instanceof Error
                      ? retryErr.message
                      : 'Retry failed. Please check your connection.',
                });
              }
            })();
          },
        });
        return null;
      }
    },
    [pushToast]
  );
}

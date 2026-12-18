import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState} from 'react';

import {useQueries, useQueryClient} from '@tanstack/react-query';
import {jobsApi} from './api/jobs.api';
import {jobsKeys} from './jobs.keys';
import type {CandidateJobCard} from './jobs.types';

type SavedJobsContextValue = {
  hydrated: boolean;
  savedJobs: CandidateJobCard[];
  savedCount: number;
  refreshSaved: () => Promise<void>;
  statusError: boolean;
  isSaved: (key: string) => boolean;
  toggleSaved: (job: CandidateJobCard) => void;
};

const SAVED_JOBS_STORAGE_KEY = 'hireloop:candidate:saved-jobs:v1';

const SavedJobsContext = createContext<SavedJobsContextValue | null>(null);

export function SavedJobsProvider({children}: PropsWithChildren) {
  const [savedByKey, setSavedByKey] = useState<Map<string, CandidateJobCard>>(() => new Map());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(SAVED_JOBS_STORAGE_KEY)
      .then(value => {
        if (!active || !value) return;
        const parsed: unknown = JSON.parse(value);
        if (!Array.isArray(parsed)) return;
        const entries = parsed
          .filter((job): job is CandidateJobCard => Boolean(job && typeof job === 'object' && 'key' in job && typeof job.key === 'string'))
          .map(job => [job.key, job] as const);
        setSavedByKey(new Map(entries));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(Array.from(savedByKey.values())))
      .catch(() => undefined);
  }, [hydrated, savedByKey]);

  const toggleSaved = useCallback((job: CandidateJobCard) => {
    setSavedByKey(current => {
      const next = new Map(current);
      if (next.has(job.key)) next.delete(job.key);
      else next.set(job.key, job);
      return next;
    });
  }, []);

  // Keep bookmarks in storage even while a project is hidden from public listings.
  const client = useQueryClient();
  const projects = useMemo(() => Array.from(savedByKey.values()).filter(job => job.source === 'project-lowongan'), [savedByKey]);
  const statuses = useQueries({
    queries: projects.map(job => ({
      queryKey: jobsKeys.detail(job.source, job.id),
      queryFn: () => jobsApi.detail(job.source, job.id),
      retry: 1,
    })),
    combine: results => ({
      pending: results.some(result => result.isPending),
      error: results.some(result => result.isError),
      jobs: results.map(result => result.isError ? undefined : result.data),
    }),
  });
  const refreshSaved = useCallback(async () => {
    await client.refetchQueries({
      queryKey: [...jobsKeys.all, 'detail', 'project-lowongan'],
      type: 'active',
      predicate: query => savedByKey.has('project-lowongan:' + query.queryKey[3]),
    }, {cancelRefetch: false});
  }, [client, savedByKey]);
  const savedJobs = useMemo(() => {
    const latest = new Map(statuses.jobs.map(job => [job?.key, job]));
    return Array.from(savedByKey.values()).flatMap(saved => {
      const job = saved.source === 'project-lowongan' ? latest.get(saved.key) : saved;
      return job && !job.selectionOnly ? [job] : [];
    });
  }, [savedByKey, statuses.jobs]);
  const value = useMemo(() => ({
    hydrated: hydrated && !statuses.pending,
    savedJobs,
    savedCount: savedJobs.length,
    refreshSaved,
    statusError: statuses.error,
    isSaved: (key: string) => savedByKey.has(key),
    toggleSaved,
  }), [hydrated, savedByKey, savedJobs, refreshSaved, statuses.error, statuses.pending, toggleSaved]);

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

export function useSavedJobs(): SavedJobsContextValue {
  const context = useContext(SavedJobsContext);
  if (!context) throw new Error('useSavedJobs harus digunakan di dalam SavedJobsProvider.');
  return context;
}

import React, {useState} from 'react';
import {ActionOverlayModal} from '../../../shared/components/ActionOverlayModal';
import {ageError} from '../../identity';
import type {CandidateJobCard} from '../jobs.types';

export type RefreshCandidate = () => Promise<{isError: boolean; data?: {birth_date?: string | null}}>;

export function useApplicationAge() {
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  function blocks(job: CandidateJobCard, birthDate?: string | null) {
    if (job.source !== 'project-lowongan') return false;
    const reason = ageError(birthDate, job);
    if (!reason) return false;
    setMessage(reason);
    return true;
  }

  async function checkAndOpen(job: CandidateJobCard, refresh: RefreshCandidate | undefined, birthDate: string | null | undefined, open: () => void) {
    if (checking) return;
    if (job.source !== 'project-lowongan') return open();
    setFailed(false);
    if (refresh) {
      setChecking(true);
      try {
        const latest = await refresh();
        if (latest.isError || !latest.data) throw new Error();
        birthDate = latest.data.birth_date ?? null;
      } catch {
        setFailed(true);
        setMessage('Tanggal lahir belum dapat diperiksa. Silakan coba lagi.');
        return;
      } finally {
        setChecking(false);
      }
    }
    if (birthDate === undefined || !blocks(job, birthDate)) open();
  }

  const popup = message ? (
    <ActionOverlayModal
      overlay={{kind: 'error', title: failed ? 'Gagal Memeriksa Profil' : 'Persyaratan Usia', message}}
      onClose={() => setMessage('')}
    />
  ) : null;
  return {blocks, popup, checking, checkAndOpen};
}

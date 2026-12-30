import React, {useState} from 'react';
import {ActionOverlayModal} from '../../../shared/components/ActionOverlayModal';
import {ageError} from '../../identity';
import type {CandidateJobCard} from '../jobs.types';

export function useApplicationAge() {
  const [message, setMessage] = useState('');
  function blocks(job: CandidateJobCard, birthDate?: string | null) {
    if (job.source !== 'project-lowongan') return false;
    const reason = ageError(birthDate, job);
    if (!reason) return false;
    setMessage(reason);
    return true;
  }

  const popup = message ? (
    <ActionOverlayModal
      overlay={{kind: 'error', title: 'Persyaratan Usia', message}}
      onClose={() => setMessage('')}
    />
  ) : null;
  return {blocks, popup};
}

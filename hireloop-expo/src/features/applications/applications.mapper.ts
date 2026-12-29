import {rawApplicationSchema, type RawApplication, type RawRecruitmentProcess} from './applications.schemas';
import type {ApplicationStage, ApplicationUiState, CandidateApplication, RecruitmentProcess} from './applications.types';

const DEFAULT_STAGES = [
  {label: 'Applied', value: 'applied'},
  {label: 'Screening', value: 'screening'},
  {label: 'Interview', value: 'interview'},
  {label: 'Offering', value: 'offering'},
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function asText(...values: unknown[]): string {
  const result = values.find(value => typeof value === 'string' && value.trim());
  return typeof result === 'string' ? result.trim() : '';
}

function parseStageSnapshot(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.map(asRecord);
  if (!value || typeof value !== 'string') return [];

  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(asRecord) : [asRecord(parsed)].filter(item => Object.keys(item).length > 0);
  } catch {
    return [];
  }
}

export function normalizeApplicationStatus(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('cancel') || raw.includes('batal') || raw.includes('withdraw')) return 'canceled';
  if (raw.includes('reject') || raw.includes('ditolak') || raw.includes('tidak lolos') || raw.includes('not complete') || raw.includes('failed')) return 'rejected';
  if (/\b(locked|terkunci)\b/.test(raw)) return 'locked';
  if (raw.includes('hired') || raw.includes('diterima') || raw === 'accepted') return 'hired';
  if (raw.includes('closed') || raw.includes('ditutup')) return 'closed';
  if (raw.includes('screen')) return 'screening';
  if (raw.includes('medical') || raw.includes('mcu')) return 'medical';
  if (raw.includes('offer')) return 'offering';
  if (raw.includes('interview')) return raw.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (raw.includes('test') || raw.includes('tes') || raw.includes('psikotes')) return 'test';
  if (raw.includes('applied') || raw.includes('lamaran') || raw === 'pending') return 'applied';
  return raw.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function stateFromApplication(raw: RawApplication, currentValue: string): ApplicationUiState {
  const combined = [
    raw.application_status,
    raw.status,
    raw.status_key,
    raw.status_label,
    raw.stage_status,
    raw.current_stage_value,
    raw.current_stage_name,
    raw.current_stage_label,
  ].filter(Boolean).join(' ');

  if (raw.deleted_at || raw.canceled_at || raw.cancelled_at || normalizeApplicationStatus(combined) === 'canceled') return 'canceled';
  if (raw.is_temporary) return 'temporary';
  if (
    combined.toLowerCase().includes('moved to')
    || combined.toLowerCase().includes('dialihkan')
  ) return 'transferred';

  const normalized = normalizeApplicationStatus(combined || currentValue);
  if (normalized === 'locked') {
    const decision = [raw.application_status, raw.status, raw.status_key, raw.current_stage_value]
      .map(normalizeApplicationStatus).find(value => value === 'hired' || value === 'rejected');
    return decision ?? 'locked';
  }
  if (normalized === 'rejected') return 'rejected';
  if (normalized === 'hired') return 'hired';
  if (normalized === 'closed') return 'closed';
  if (normalized === 'applied' || !normalized) return 'applied';
  return 'in-progress';
}

function stagesFromApplication(raw: RawApplication, currentValue: string, state: ApplicationUiState): ApplicationStage[] {
  const snapshot = parseStageSnapshot(raw.application_stage_snapshot ?? raw.stage_snapshot);
  const definitionSource: Record<string, unknown>[] = snapshot.length
    ? snapshot
    : DEFAULT_STAGES.map(item => ({...item}));
  const definitions = definitionSource.map((item, index) => {
    const label = asText(item.nama, item.label, item.title) || `Tahap ${index + 1}`;
    const value = asText(item.value) || normalizeApplicationStatus(label) || `stage-${index}`;
    return {label, value};
  });

  if (!definitions.some(stage => normalizeApplicationStatus(stage.value || stage.label) === 'applied')) {
    definitions.unshift(DEFAULT_STAGES[0]);
  }

  let currentIndex = Number.isInteger(raw.current_stage_index) ? Number(raw.current_stage_index) : -1;
  if (currentIndex < 0 || currentIndex >= definitions.length) {
    currentIndex = definitions.findIndex(stage => normalizeApplicationStatus(stage.value || stage.label) === currentValue);
  }
  if (currentIndex < 0) currentIndex = state === 'applied' ? 0 : Math.min(1, definitions.length - 1);

  const stages: ApplicationStage[] = definitions.map((stage, index) => ({
    index,
    value: stage.value,
    label: stage.label,
    type: null,
    status: index < currentIndex ? 'Completed' : index === currentIndex ? (state === 'locked' ? 'Terkunci' : raw.stage_status || 'In Progress') : 'Pending',
    isCurrent: index === currentIndex,
    isCompleted: index < currentIndex,
    startedAt: index === 0 ? raw.submitted_at ?? raw.created_at ?? null : null,
    completedAt: null,
    note: null,
    icon: null,
    color: null,
    histories: [],
    results: [],
    schedules: [],
    offerings: [],
  }));

  if (['canceled', 'rejected', 'closed', 'hired'].includes(state)) {
    const labelByState = {canceled: 'Dibatalkan', rejected: 'Rejected', closed: 'Ditutup', hired: 'Hired'} as const;
    stages.forEach(stage => { stage.isCurrent = false; });
    stages.push({
      index: stages.length,
      value: state,
      label: labelByState[state as keyof typeof labelByState],
      type: 'terminal',
      status: state,
      isCurrent: true,
      isCompleted: true,
      startedAt: raw.deleted_at ?? raw.canceled_at ?? raw.cancelled_at ?? raw.updated_at ?? null,
      completedAt: raw.deleted_at ?? raw.canceled_at ?? raw.cancelled_at ?? raw.updated_at ?? null,
      note: null,
      icon: null,
      color: null,
      histories: [],
      results: [],
      schedules: [],
      offerings: [],
    });
  }

  return stages;
}

export function mapApplication(raw: RawApplication): CandidateApplication | null {
  const storageKind = raw.job_reference_type ? 'applicant-data' : 'legacy-job-applicant';
  const source = raw.job_reference_type === 'project-lowongan' ? 'project-lowongan' : 'job-posting';
  const referenceId = Number(raw.job_reference_id ?? raw.job_posting_id);
  if (!Number.isInteger(referenceId) || referenceId <= 0) return null;

  const currentRaw = asText(
    raw.current_stage_value,
    raw.current_stage_name,
    raw.current_stage_label,
    raw.application_status,
    raw.status,
  );
  const currentStageValue = normalizeApplicationStatus(currentRaw) || 'applied';
  const state = stateFromApplication(raw, currentStageValue);
  const stages = stagesFromApplication(raw, currentStageValue, state);
  const currentStage = stages.find(stage => stage.isCurrent) ?? stages[0];

  return {
    applicationId: raw.id,
    source,
    referenceId,
    storageKind,
    title: asText(raw.job_title) || 'Lowongan Pekerjaan',
    company: asText(raw.company_name) || 'Perusahaan HireLoop',
    location: asText(raw.location) || 'Lokasi tidak tersedia',
    applicationStatus: asText(raw.application_status, raw.status) || 'Applied',
    stageStatus: asText(raw.stage_status) || 'In Progress',
    currentStageIndex: currentStage?.index ?? 0,
    currentStageValue: currentStage?.value ?? currentStageValue,
    currentStageLabel: currentStage?.label ?? (currentRaw || 'Applied'),
    stages,
    state,
    submittedAt: raw.submitted_at ?? raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
    canceledAt: raw.canceled_at ?? raw.cancelled_at ?? raw.deleted_at ?? null,
    isTemporary: Boolean(raw.is_temporary),
    isTransferred: state === 'transferred',
    transferNote: raw.transfer_note ?? null,
  };
}

export function mapApplications(raw: RawApplication[]): CandidateApplication[] {
  return raw.map(mapApplication).filter((item): item is CandidateApplication => item !== null);
}

export function mapUserApplications(items: readonly unknown[]): CandidateApplication[] {
  const records = items.flatMap(item => {
    const parsed = rawApplicationSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  return mapApplications(records);
}

export function mapRecruitmentProcess(raw: RawRecruitmentProcess): RecruitmentProcess {
  return {
    applicationId: raw.application_id,
    offer: raw.pending_approval_offer?.is_active || raw.direct_hire_status === 'pending' ? {
      direct: !!raw.pending_approval_offer?.is_direct_hire || raw.direct_hire_status === 'pending',
      deadline: raw.pending_approval_offer?.approval_deadline_date,
      start: raw.pending_approval_offer?.start_working_date,
      end: raw.pending_approval_offer?.end_working_date,
      note: raw.pending_approval_offer?.note,
    } : undefined,
    currentStage: {
      index: raw.current_stage.index,
      value: raw.current_stage.value,
      label: raw.current_stage.label,
      status: raw.current_stage.status,
    },
    finalDecision: raw.final_decision ? {
      value: raw.final_decision.value,
      label: raw.final_decision.label,
      status: raw.final_decision.status,
      note: raw.final_decision.note ?? null,
      decidedAt: raw.final_decision.decided_at ?? null,
    } : null,
    stages: raw.stages.map(stage => ({
      index: stage.index,
      value: stage.value,
      label: stage.label,
      type: stage.type ?? null,
      status: stage.status,
      isCurrent: stage.is_current,
      isCompleted: stage.is_completed,
      startedAt: stage.started_at ?? null,
      completedAt: stage.completed_at ?? null,
      note: stage.note ?? null,
      icon: stage.icon ?? null,
      color: stage.color ?? null,
      histories: stage.histories.map(history => ({
        id: history.id,
        actionType: history.action_type,
        fromStage: {
          index: history.from_stage.index ?? null,
          value: history.from_stage.value ?? null,
          label: history.from_stage.label ?? null,
          status: history.from_stage.status ?? null,
        },
        toStage: {
          index: history.to_stage.index ?? null,
          value: history.to_stage.value ?? null,
          label: history.to_stage.label ?? null,
          status: history.to_stage.status ?? null,
        },
        note: history.note ?? null,
        metadata: history.metadata ?? {},
        occurredAt: history.occurred_at ?? null,
      })),
      results: stage.results.map(result => ({
        id: result.id,
        stageIndex: result.stage_index ?? null,
        stageValue: result.stage_value ?? null,
        stageLabel: result.stage_label ?? null,
        type: result.type ?? null,
        executionStatus: result.execution_status ?? null,
        status: result.status ?? null,
        score: result.score ?? null,
        scorecard: result.scorecard ?? {},
        note: result.note ?? null,
        attachmentPath: result.attachment_path ?? null,
        createdAt: result.created_at ?? null,
        updatedAt: result.updated_at ?? null,
      })),
      schedules: stage.schedules.map(schedule => ({
        id: schedule.id,
        stageIndex: schedule.stage_index ?? null,
        stageValue: schedule.stage_value ?? null,
        stageLabel: schedule.stage_label ?? null,
        type: schedule.type ?? null,
        agenda: schedule.agenda ?? null,
        date: schedule.date ?? null,
        startTime: schedule.start_time ?? null,
        endTime: schedule.end_time ?? null,
        method: schedule.method ?? null,
        locationPlatform: schedule.location_platform ?? null,
        addressLink: schedule.address_link ?? null,
        addressMapsUrl: schedule.address_maps_url ?? null,
        sessionId: schedule.session_id ?? null,
        note: schedule.note ?? null,
        status: schedule.status ?? null,
        rescheduleCount: schedule.reschedule_count,
        medicalResult: schedule.medical_result ?? null,
        cancellationReason: schedule.cancellation_reason ?? null,
        cancellationAfterAction: schedule.cancellation_after_action ?? null,
        cancellationNote: schedule.cancellation_note ?? null,
        createdAt: schedule.created_at ?? null,
        updatedAt: schedule.updated_at ?? null,
      })),
      offerings: stage.offerings.map(offering => ({
        id: offering.id,
        status: offering.status ?? null,
        effectiveDate: offering.effective_date ?? null,
        note: offering.note ?? null,
        confirmationSource: offering.confirmation_source ?? null,
        createdAt: offering.created_at ?? null,
        updatedAt: offering.updated_at ?? null,
      })),
    })),
  };
}

export function mergeRecruitmentProcess(application: CandidateApplication, process: RecruitmentProcess): CandidateApplication {
  if (application.isTemporary || application.isTransferred || application.state === 'canceled') return application;

  const current = process.stages.find(stage => stage.isCurrent)
    ?? process.stages.find(stage => stage.index === process.currentStage.index)
    ?? process.stages[process.currentStage.index];
  const terminalState = [
    process.finalDecision?.value,
    process.currentStage.value,
    process.currentStage.label,
    process.currentStage.status,
    current?.type,
  ].map(normalizeApplicationStatus);
  const decision = terminalState.find(status =>
    status === 'hired' || status === 'rejected' || status === 'canceled',
  );
  if (!decision && ['hired', 'rejected'].includes(application.state)) return application;
  const locked = application.state === 'locked' || terminalState.includes('locked');
  if (!decision && !locked && application.state === 'closed') return application;
  const state: ApplicationUiState = decision
    ?? (locked ? 'locked' : terminalState.includes('closed') ? 'closed' : undefined)
    ?? (normalizeApplicationStatus(process.currentStage.value) === 'applied' ? 'applied' : 'in-progress');

  return {
    ...application,
    state,
    stages: state === 'locked' ? (process.stages.length ? process.stages : application.stages).map(stage =>
      stage === current || (!current && stage.isCurrent) ? {...stage, status: 'Terkunci'} : stage,
    ) : process.stages,
    currentStageIndex: process.currentStage.index,
    currentStageValue: process.currentStage.value,
    currentStageLabel: current?.label ?? process.currentStage.label,
    stageStatus: state === 'locked' ? 'Locked' : process.currentStage.status,
  };
}

export function canCompleteApplicationRequirements(application: CandidateApplication): boolean {
  return application.source === 'project-lowongan'
    && application.storageKind === 'applicant-data'
    && application.state === 'temporary';
}

export function canCancelApplication(application: CandidateApplication): boolean {
  if (application.isTemporary || application.isTransferred) return false;
  if (application.state !== 'applied') return false;
  const stageStatus = application.stageStatus.trim().toLowerCase();
  if (['not completed', 'not complete', 'locked'].includes(stageStatus)) return false;
  return normalizeApplicationStatus(application.currentStageValue || application.applicationStatus) === 'applied';
}

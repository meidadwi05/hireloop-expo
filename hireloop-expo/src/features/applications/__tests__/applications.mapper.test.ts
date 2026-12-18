import {
  canCancelApplication,
  canCompleteApplicationRequirements,
  mapApplication,
  mapRecruitmentProcess,
  mergeRecruitmentProcess,
  normalizeApplicationStatus,
} from '../applications.mapper';
import {rawApplicationSchema, recruitmentProcessResponseSchema} from '../applications.schemas';

describe('applications mapper', () => {
  it.each([
    [' Locked ', 'applied'],
    ['In Progress', 'locked'],
  ])('mempertahankan kunci dari status %s atau tahap %s', (status, value) => {
    const application = mapApplication(rawApplicationSchema.parse({
      id: 91, job_reference_type: 'project-lowongan', job_reference_id: 24,
      application_status: 'Applied', stage_status: status,
    }))!;
    const process = mapRecruitmentProcess(recruitmentProcessResponseSchema.parse({
      success: true,
      data: {
        application_id: 91,
        current_stage: {index: 0, value, label: 'Applied', status: 'In Progress'},
        stages: [{index: 0, value: 'applied', label: 'Applied', status: 'In Progress', is_current: true}],
      },
    }).data);
    const result = mergeRecruitmentProcess(application, process);
    expect(result.state).toBe('locked');
    expect(result.stages[0].status).toBe('Terkunci');
    expect(canCancelApplication(result)).toBe(false);
    expect(mergeRecruitmentProcess({...application, state: 'hired'}, process).state).toBe('hired');
    expect(mergeRecruitmentProcess({...application, state: 'rejected'}, process).state).toBe('rejected');
  });

  it('membedakan diterima di posisi lain dari diterima di posisi ini', () => {
    expect(normalizeApplicationStatus('Terkunci (Diterima di Posisi Lain)')).toBe('locked');
    expect(normalizeApplicationStatus('Diterima')).toBe('hired');
  });

  it('membedakan application id dan reference id untuk applicant-data', () => {
    const raw = rawApplicationSchema.parse({
      id: 91,
      job_reference_type: 'project-lowongan',
      job_reference_id: 24,
      job_title: 'Operator Produksi',
      company_name: 'PT Contoh',
      application_status: 'Applied',
      stage_status: 'In Progress',
      submitted_at: '2026-09-30T11:13:00+07:00',
      application_stage_snapshot: [
        {nama: 'Applied', value: 'applied'},
        {nama: 'Screening', value: 'screening'},
        {nama: 'Offering', value: 'offering'},
      ],
    });

    const result = mapApplication(raw);

    expect(result?.applicationId).toBe(91);
    expect(result?.referenceId).toBe(24);
    expect(result?.storageKind).toBe('applicant-data');
    expect(result?.state).toBe('applied');
    expect(result?.stages).toHaveLength(3);
    expect(result && canCancelApplication(result)).toBe(true);
  });

  it('mendeteksi legacy application dan status batal', () => {
    const raw = rawApplicationSchema.parse({
      id: 12,
      job_posting_id: 7,
      status: 'pending',
      deleted_at: '2026-10-01T15:18:00+07:00',
    });

    const result = mapApplication(raw);

    expect(result?.storageKind).toBe('legacy-job-applicant');
    expect(result?.source).toBe('job-posting');
    expect(result?.state).toBe('canceled');
    expect(result && canCancelApplication(result)).toBe(false);
  });

  it('menormalisasi variasi status backend', () => {
    expect(normalizeApplicationStatus('Dibatalkan Kandidat')).toBe('canceled');
    expect(normalizeApplicationStatus('Medical Checkup')).toBe('medical');
    expect(normalizeApplicationStatus('Declined by Company')).toBe('declined-by-company');
    expect(normalizeApplicationStatus('Lamaran dikirim')).toBe('applied');
  });

  it('memetakan proses rekrutmen typed', () => {
    const parsed = recruitmentProcessResponseSchema.parse({
      success: true,
      data: {
        application_id: 91,
        current_stage: {index: 1, value: 'screening', label: 'Screening', status: 'In Progress'},
        final_decision: null,
        stages: [
          {index: 0, value: 'applied', label: 'Applied', status: 'Completed', is_current: false, is_completed: true, started_at: '2026-09-30T11:13:00+07:00'},
          {
            index: 1,
            value: 'interview-hr-user',
            label: 'Interview HR & User',
            type: 'interview',
            status: 'In Progress',
            is_current: true,
            is_completed: false,
            started_at: '2026-09-30T11:14:00+07:00',
            histories: [{
              id: 3,
              action_type: 'STAGE_MOVED',
              from_stage: {index: 0, value: 'applied', label: 'Applied', status: 'Completed'},
              to_stage: {index: 1, value: 'interview-hr-user', label: 'Interview HR & User', status: 'In Progress'},
              note: 'Lanjut interview',
              metadata: {},
              occurred_at: '2026-09-30T11:14:00+07:00',
            }],
            results: [{
              id: 8,
              stage_index: 1,
              type: 'interview',
              execution_status: 'Hadir',
              status: 'Passed',
              score: 88,
              note: 'Komunikasi baik',
              created_at: '2026-10-01T09:00:00+07:00',
            }],
            schedules: [{
              id: 5,
              stage_index: 1,
              type: 'interview',
              agenda: 'Interview HRss',
              date: '2026-12-08',
              start_time: '10:21:00',
              method: 'Online',
              location_platform: 'Zoom',
              address_link: 'https://zoom.example.test',
              status: 'Scheduled',
            }],
            offerings: [],
          },
        ],
      },
    });

    const result = mapRecruitmentProcess(parsed.data);

    expect(result.currentStage.label).toBe('Screening');
    expect(result.stages[0].isCompleted).toBe(true);
    expect(result.stages[1].isCurrent).toBe(true);
    expect(result.stages[1].schedules[0]).toMatchObject({agenda: 'Interview HRss', locationPlatform: 'Zoom'});
    expect(result.stages[1].results[0]).toMatchObject({executionStatus: 'Hadir', score: 88});
    expect(result.stages[1].histories[0]).toMatchObject({actionType: 'STAGE_MOVED', note: 'Lanjut interview'});
  });

  it.each(['screening', 'interview-user', 'medical'])('menandai lamaran ditolak pada tahap %s tanpa final_decision', stage => {
    const application = mapApplication(rawApplicationSchema.parse({
      id: 91,
      job_reference_type: 'project-lowongan',
      job_reference_id: 24,
      current_stage_value: stage,
    }))!;
    const process = mapRecruitmentProcess(recruitmentProcessResponseSchema.parse({
      success: true,
      data: {
        application_id: 91,
        current_stage: {index: 2, value: 'rejected', label: 'Rejected', status: 'Not Completed'},
        final_decision: null,
        stages: [
          {index: 1, value: stage, label: stage, status: 'Not Completed'},
          {index: 2, value: 'rejected', label: 'Rejected', type: 'stage-rejection', status: 'Not Completed', is_current: true},
        ],
      },
    }).data);

    expect(mergeRecruitmentProcess(application, process)).toMatchObject({state: 'rejected', currentStageLabel: 'Rejected'});
  });

  it('membedakan lamaran asal, tujuan sementara, dan tujuan yang sudah diaktifkan', () => {
    const raw = rawApplicationSchema.parse({
      id: 91,
      job_reference_type: 'project-lowongan',
      job_reference_id: 24,
      application_status: 'Applied',
      current_stage_value: 'applied',
      transfer_type: 'switch_position',
      transferred_from_applicant_id: 90,
    });
    const original = mapApplication({...raw, application_status: 'Moved To: Posisi Baru'})!;
    const temporary = mapApplication({...raw, is_temporary: true})!;
    const active = mapApplication(raw)!;

    expect(original.state).toBe('transferred');
    expect(canCompleteApplicationRequirements(original)).toBe(false);
    expect(canCompleteApplicationRequirements(temporary)).toBe(true);
    expect(active.state).toBe('applied');
    expect(canCompleteApplicationRequirements(active)).toBe(false);
  });
});

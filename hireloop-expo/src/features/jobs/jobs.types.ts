export type CandidateJobSource = 'job-posting' | 'project-lowongan';

export type CandidateJobQuery = {
  search?: string;
  priority?: 'all' | 'high';
  page?: number;
  per_page?: number;
};

export type CandidateJobCard = import('../identity').VacancyRules & {
  id: number;
  key: string;
  source: CandidateJobSource;
  shareCode?: string;
  title: string;
  company: string;
  location: string;
  contractType: string;
  workMode: string;
  salaryLabel: string;
  urgent: boolean;
  active: boolean;
  selectionOnly?: boolean;
  skills: string[];
  applicantsCount: number;
  closingDate: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  closingLabel: string;
  publishedLabel: string;
  updatedLabel: string;
  /** Compatibility aliases used by the existing dashboard card. */
  workType: string;
  salary: string;
};

export type JobCardModel = CandidateJobCard;

export type CandidateJobsPage = {
  items: CandidateJobCard[];
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
  hiddenCount?: number;
  from: number | null;
  to: number | null;
};

export type CandidateJobDetail = CandidateJobCard & {
  description: string;
  descriptionItems: string[];
  requirements: string[];
  additionalQualifications: string[];
  benefits: string[];
  education: string;
  experience: string;
  documentRequirements: {label: string; group: 'dokumen' | 'sertifikasi'; required: boolean}[];
  familyDeclarationRequired: boolean;
  familyRequirements: {key: string; label: string; required: boolean}[];
  policies: {key: string; name: string; required: boolean}[];
};

export type CandidateApplicationUpload = {
  label: string;
  group: 'dokumen' | 'sertifikasi';
  required: boolean;
  uri?: string;
  name?: string;
  mimeType?: string;
  file?: Blob;
};

export type ApplyCandidateJobPayload = {
  job_reference_type: CandidateJobSource;
  job_reference_id: number;
  job_title: string;
  company_name: string;
  location: string;
  documents: CandidateApplicationUpload[];
  family_declaration?: Record<string, string>;
  statements?: Record<string, 'Ya' | 'Tidak'>;
  referral?: string;
  agreed: true;
};

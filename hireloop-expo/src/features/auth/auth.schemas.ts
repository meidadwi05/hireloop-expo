import {z} from 'zod';

const candidateBlacklistInfoSchema = z.object({
  id: z.coerce.number().int().positive(),
  tier: z.enum(['tier_1', 'tier_2']),
  status: z.string().default('active'),
  reason: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  evidence_file_url: z.string().nullable().default(null),
  evidence_file_name: z.string().nullable().default(null),
  company_name: z.string().nullable().default(null),
  position_name: z.string().nullable().default(null),
  blacklisted_from: z.string().nullable().default(null),
  blacklisted_at: z.string().nullable().default(null),
  supervisor_validated_at: z.string().nullable().default(null),
  supervisor_notes: z.string().nullable().default(null),
});

const activeContractSchema = z.object({
  id: z.coerce.number().int(),
  position_name: z.string().nullable().default(null),
  project_name: z.string().nullable().default(null),
  start_date: z.string().nullable().default(null),
  end_date: z.string().nullable().default(null),
  status: z.string().nullable().default(null),
  cycle_number: z.coerce.number().nullable().default(null),
});

export const candidateUserSchema = z.object({
  id: z.number(),
  full_name: z.string(),
  email: z.string(),
  birth_date: z.string().nullish(),
  avatar_url: z.string().nullable().default(null),
  cover_url: z.string().nullable().default(null),
  profile_completed_at: z.string().nullable().default(null),
  is_verified: z.boolean(),
  prod_candidate: z.boolean(),
  onboarding_finished: z.boolean(),
  role: z.string().nullable(),
  roles: z.array(z.string()),
  job_applications: z.array(z.record(z.string(), z.unknown())).default([]),
  has_active_contract: z.boolean().optional().default(false),
  active_contract: activeContractSchema.nullable().optional().default(null),
  is_blacklisted: z.boolean().optional().default(false),
  is_banned: z.boolean().optional().default(false),
  blacklist_tier: z.enum(['tier_1', 'tier_2']).nullable().optional().default(null),
  blacklist_info: candidateBlacklistInfoSchema.nullable().optional().default(null),
});

export const loginResponseSchema = z.object({
  success: z.boolean(),
  token: z.string().min(1),
  remember: z.boolean().default(false),
});

export const googleAuthorizationResponseSchema = z.object({
  success: z.literal(true),
  url: z.url(),
});

export const googleExchangeResponseSchema = z.object({
  success: z.literal(true),
  token: z.string().min(1),
  remember: z.boolean().default(false),
});

export const authMessageResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
});

export const verifyOtpResponseSchema = authMessageResponseSchema.extend({
  token: z.string().min(1),
  remember: z.boolean().default(false),
});

export const currentUserResponseSchema = z.object({
  success: z.boolean(),
  data: candidateUserSchema.extend({
    nik: z.unknown().optional(),
    ktp_path: z.unknown().optional(),
    ktp_url: z.unknown().optional(),
    avatar_path: z.unknown().optional(),
    prod_data: z.record(z.string(), z.unknown()).nullish(),
  }).transform(({nik, ktp_path, ktp_url, avatar_path, prod_data, ...user}) => {
    const production = user.prod_candidate ? prod_data : null;
    const present = (value: unknown) => typeof value === 'string' && !!value.trim();
    // Keep only completion flags in the session, never the identity documents.
    return {
      ...user,
      identity: {
        nik: /^\d{16}$/.test(String(production?.nik_ktp || nik || '').trim()),
        ktp: present(production?.ktp_path) || present(ktp_path) || present(ktp_url),
        avatar: present(production?.avatar_path) || present(avatar_path) || (!user.prod_candidate && present(user.avatar_url)),
      },
    };
  }),
});

import { z } from 'zod';

export const Priority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;

export type Priority = typeof Priority[keyof typeof Priority];

export const LeadStatus = {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  PROPOSAL_SENT: 'PROPOSAL_SENT',
  NEGOTIATION: 'NEGOTIATION',
  WON: 'WON',
  LOST: 'LOST',
  ARCHIVED: 'ARCHIVED',
} as const;

export type LeadStatus = typeof LeadStatus[keyof typeof LeadStatus];

export const LeadSchema = z.object({
  id: z.string().optional(),
  businessId: z.string(),
  score: z.number().int().min(0).max(100).default(0),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  dealValue: z.number().int().min(2000).max(5000),
  confidence: z.number().int().min(0).max(100).default(50),
  websiteQuality: z.number().int().min(0).max(100).default(0),
  businessSize: z.number().int().min(0).max(100).default(0),
  industryPotential: z.number().int().min(0).max(100).default(0),
  locationScore: z.number().int().min(0).max(100).default(0),
  status: z.nativeEnum(LeadStatus).default(LeadStatus.NEW),
  assignedTo: z.string().optional(),
  nextFollowUp: z.string().datetime().optional(),
  notes: z.string().optional(),
});

export type Lead = z.infer<typeof LeadSchema>;

export const CreateLeadSchema = LeadSchema.omit({ id: true });
export type CreateLead = z.infer<typeof CreateLeadSchema>;

export const UpdateLeadSchema = LeadSchema.partial().omit({ id: true, businessId: true });
export type UpdateLead = z.infer<typeof UpdateLeadSchema>;

export const LeadScoringParamsSchema = z.object({
  websiteQuality: z.number().int().min(0).max(100),
  businessSize: z.number().int().min(0).max(100),
  industryPotential: z.number().int().min(0).max(100),
  locationScore: z.number().int().min(0).max(100),
  weights: z.object({
    websiteQuality: z.number().min(0).max(1).default(0.3),
    businessSize: z.number().min(0).max(1).default(0.25),
    industryPotential: z.number().min(0).max(1).default(0.25),
    locationScore: z.number().min(0).max(1).default(0.2),
  }).optional(),
});

export type LeadScoringParams = z.infer<typeof LeadScoringParamsSchema>;

export const LeadResponseSchema = z.object({
  success: z.boolean(),
  data: LeadSchema.optional(),
  error: z.string().optional(),
});

export type LeadResponse = z.infer<typeof LeadResponseSchema>;

export const LeadListResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    leads: z.array(LeadSchema),
    total: z.number().int().nonnegative(),
    pipelineValue: z.number().int().nonnegative(),
    avgScore: z.number(),
    conversionRate: z.number(),
  }),
  error: z.string().optional(),
});

export type LeadListResponse = z.infer<typeof LeadListResponseSchema>;
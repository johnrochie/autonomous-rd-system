import { z } from 'zod';

export const BusinessStatus = {
  PENDING: 'PENDING',
  ANALYZED: 'ANALYZED',
  SCORED: 'SCORED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type BusinessStatus = typeof BusinessStatus[keyof typeof BusinessStatus];

export const BusinessType = {
  RESTAURANT: 'restaurant',
  HOTEL: 'hotel',
  RETAIL: 'retail',
  SERVICE: 'service',
  PROFESSIONAL: 'professional',
} as const;

export type BusinessType = typeof BusinessType[keyof typeof BusinessType];

export const BusinessSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Business name is required'),
  address: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  country: z.string().default('Ireland'),
  postalCode: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  website: z.string().url().optional().or(z.literal('')),
  businessType: z.nativeEnum(BusinessType),
  googlePlaceId: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  rating: z.number().min(0).max(5).optional(),
  totalReviews: z.number().int().nonnegative().optional(),
  status: z.nativeEnum(BusinessStatus).default(BusinessStatus.PENDING),
});

export type Business = z.infer<typeof BusinessSchema>;

export const CreateBusinessSchema = BusinessSchema.omit({ id: true, status: true });
export type CreateBusiness = z.infer<typeof CreateBusinessSchema>;

export const UpdateBusinessSchema = BusinessSchema.partial().omit({ id: true });
export type UpdateBusiness = z.infer<typeof UpdateBusinessSchema>;

export const BusinessSearchParamsSchema = z.object({
  city: z.string().optional(),
  businessType: z.nativeEnum(BusinessType).optional(),
  status: z.nativeEnum(BusinessStatus).optional(),
  limit: z.number().int().positive().max(100).default(20),
  offset: z.number().int().nonnegative().default(0),
  sortBy: z.enum(['name', 'city', 'createdAt', 'rating']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type BusinessSearchParams = z.infer<typeof BusinessSearchParamsSchema>;

export const BusinessResponseSchema = z.object({
  success: z.boolean(),
  data: BusinessSchema.optional(),
  error: z.string().optional(),
});

export type BusinessResponse = z.infer<typeof BusinessResponseSchema>;

export const BusinessListResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    businesses: z.array(BusinessSchema),
    total: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
  }),
  error: z.string().optional(),
});

export type BusinessListResponse = z.infer<typeof BusinessListResponseSchema>;
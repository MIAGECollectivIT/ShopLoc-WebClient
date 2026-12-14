import { z } from 'zod';

const optionalPositiveInt = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return undefined;
    if (typeof val === 'number') return Number.isFinite(val) ? Math.trunc(val) : NaN;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : NaN;
  });

export const createCampaignSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Le titre doit contenir au moins 3 caractères.')
      .max(180, 'Le titre ne doit pas dépasser 180 caractères.'),
    subject: z
      .string()
      .trim()
      .min(3, "L'objet du message est obligatoire (3 caractères minimum).")
      .max(255, "L'objet ne doit pas dépasser 255 caractères."),
    htmlContent: z
      .string()
      .trim()
      .min(10, 'Le contenu HTML de la campagne est obligatoire (10 caractères minimum).'),
    category: z.enum([
      'PROMOTION',
      'SATISFACTION_SURVEY',
      'REACTIVATION',
      'VFP_INFO',
      'NEWSLETTER',
    ]),
    channel: z.enum(['EMAIL', 'IN_APP', 'BOTH']),
    segmentType: z.enum([
      'ALL_CLIENTS',
      'VFP_MEMBERS',
      'NEAR_VFP',
      'STORE_CUSTOMERS',
      'INACTIVE_USERS',
    ]),
    targetStoreUid: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    inactiveDays: optionalPositiveInt.pipe(
      z
        .number()
        .int("Le nombre de jours d'inactivité doit être un entier.")
        .min(1, 'Minimum 1 jour.')
        .max(365, 'Maximum 365 jours.')
        .optional()
    ),
    nearVfpMinPurchases: optionalPositiveInt.pipe(
      z
        .number()
        .int("Le seuil d'achats doit être un entier.")
        .min(1, 'Minimum 1 achat.')
        .max(9, 'Maximum 9 achats.')
        .optional()
    ),
    recurrenceType: z.enum(['NONE', 'DAILY', 'WEEKLY', 'MONTHLY']),
    scheduledAt: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    sendNow: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.segmentType === 'STORE_CUSTOMERS' && !data.targetStoreUid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetStoreUid'],
        message: 'Veuillez sélectionner un commerce partenaire cible.',
      });
    }
    if (data.segmentType === 'INACTIVE_USERS' && !data.inactiveDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['inactiveDays'],
        message: "Veuillez indiquer le nombre de jours d'inactivité.",
      });
    }
    if (data.segmentType === 'NEAR_VFP' && !data.nearVfpMinPurchases) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['nearVfpMinPurchases'],
        message: "Veuillez indiquer le nombre minimum d'achats récents (1 à 9).",
      });
    }
    if (!data.sendNow) {
      if (!data.scheduledAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledAt'],
          message: "La date et l'heure de programmation sont obligatoires.",
        });
      } else {
        const parsed = new Date(data.scheduledAt);
        if (Number.isNaN(parsed.getTime())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['scheduledAt'],
            message: 'Date de programmation invalide.',
          });
        } else if (parsed.getTime() < Date.now() - 60_000) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['scheduledAt'],
            message: 'La date de programmation doit être dans le futur.',
          });
        }
      }
    }
  });

export type CreateCampaignFormValues = z.infer<typeof createCampaignSchema>;

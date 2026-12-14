import { z } from 'zod';

/**
 * Validation schema for merchant Click & Collect pickup deadline assignment (SLE-52 / SLE-281).
 * Expects separate date (YYYY-MM-DD) and time (HH:mm) inputs sanitized via trim() and combined
 * into a validated future ISO-8601 timestamp.
 */
export const orderPickupFormSchema = z
  .object({
    date: z
      .string()
      .trim()
      .min(1, 'La date limite de retrait est obligatoire')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (attendu : AAAA-MM-JJ)'),
    time: z
      .string()
      .trim()
      .min(1, "L'heure limite de retrait est obligatoire")
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format d'heure invalide (attendu : HH:MM)"),
  })
  .superRefine((data, ctx) => {
    const parsed = new Date(`${data.date}T${data.time}:00`);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: 'custom',
        path: ['date'],
        message: "La date ou l'heure renseignée est invalide",
      });
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      ctx.addIssue({
        code: 'custom',
        path: ['time'],
        message: "L'échéance de retrait doit être postérieure à l'heure actuelle",
      });
    }
  });

export type OrderPickupFormValues = z.infer<typeof orderPickupFormSchema>;

export function toIsoPickupDeadline(values: OrderPickupFormValues): string {
  const parsed = new Date(`${values.date}T${values.time}:00`);
  return parsed.toISOString();
}

export const confirmPickupCodeSchema = z.object({
  pickupCode: z
    .string()
    .trim()
    .min(1, 'Le code de retrait est obligatoire')
    .transform((val) => val.toUpperCase()),
});

export type ConfirmPickupCodeFormValues = z.infer<typeof confirmPickupCodeSchema>;

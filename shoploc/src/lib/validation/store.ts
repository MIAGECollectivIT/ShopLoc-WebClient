import { z } from 'zod';

export const STORE_CATEGORIES = [
  'Alimentation',
  'Restauration',
  'Prêt-à-porter',
  'Maison et Décoration',
  'Santé',
  'Bien-être',
  'Culture',
  'Artisanat',
  'Services de proximité',
  'Autre',
] as const;

export type StoreCategory = (typeof STORE_CATEGORIES)[number];

/**
 * Supported MIME types accepted by store-service S3 storage (aligned with backend AllowedContentTypes).
 */
export const ACCEPTED_STORE_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type StoreImageMimeType = (typeof ACCEPTED_STORE_IMAGE_TYPES)[number];

/** Maximum file size authorized for store images: 10 MB (aligned with Spring Boot multipart max-file-size). */
export const MAX_STORE_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

/**
 * Validates whether a file MIME type is supported by the store image storage service.
 */
export function isValidStoreImageType(mimeType: string): mimeType is StoreImageMimeType {
  return (ACCEPTED_STORE_IMAGE_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Validates whether the file size does not exceed the statutory limit (10 MB).
 */
export function isValidStoreImageSize(sizeInBytes: number): boolean {
  return sizeInBytes <= MAX_STORE_IMAGE_SIZE_BYTES;
}

/**
 * Official letter-to-digit conversion map for French RIB account numbers.
 * A, J = 1 | B, K, S = 2 | C, L, T = 3 | D, M, U = 4 | E, N, V = 5 | F, O, W = 6 | G, P, X = 7 | H, Q, Y = 8 | I, R, Z = 9
 */
const FRENCH_RIB_LETTER_MAP: Record<string, string> = {
  A: '1',
  B: '2',
  C: '3',
  D: '4',
  E: '5',
  F: '6',
  G: '7',
  H: '8',
  I: '9',
  J: '1',
  K: '2',
  L: '3',
  M: '4',
  N: '5',
  O: '6',
  P: '7',
  Q: '8',
  R: '9',
  S: '2',
  T: '3',
  U: '4',
  V: '5',
  W: '6',
  X: '7',
  Y: '8',
  Z: '9',
};

/**
 * Strips whitespace, dashes, and underscores, returning an uppercase string.
 */
export function cleanRibOrIban(value: string): string {
  if (!value) return '';
  return value.replace(/[\s-_]/g, '').toUpperCase();
}

/**
 * Validates a French RIB against the statutory modulo 97 check algorithm.
 * Format: 5 digits (bank) + 5 digits (branch) + 11 alphanumeric characters (account) + 2 digits (key).
 */
export function isValidFrenchRib(value: string): boolean {
  const cleaned = cleanRibOrIban(value);
  if (!/^[0-9]{10}[A-Z0-9]{11}[0-9]{2}$/.test(cleaned)) {
    return false;
  }

  const bankCode = cleaned.slice(0, 5);
  const counterCode = cleaned.slice(5, 10);
  const rawAccountNumber = cleaned.slice(10, 21);
  const rawKey = cleaned.slice(21, 23);

  // Convert account alphanumeric characters according to the French banking standard
  let convertedAccount = '';
  for (const char of rawAccountNumber) {
    if (/[0-9]/.test(char)) {
      convertedAccount += char;
    } else if (FRENCH_RIB_LETTER_MAP[char]) {
      convertedAccount += FRENCH_RIB_LETTER_MAP[char];
    } else {
      return false;
    }
  }

  try {
    const b = BigInt(bankCode);
    const g = BigInt(counterCode);
    const c = BigInt(convertedAccount);
    const key = BigInt(rawKey);

    // French RIB formula: Key = 97 - ((89 * Bank + 15 * Branch + 3 * Account) % 97)
    const remainder = Number((89n * b + 15n * g + 3n * c) % 97n);
    const calculatedKey = remainder === 0 ? 97 : 97 - remainder;

    return BigInt(calculatedKey) === key;
  } catch {
    return false;
  }
}

/**
 * Validates an IBAN using the ISO 7064 MOD 97-10 checksum algorithm.
 */
export function isValidIban(value: string): boolean {
  const cleaned = cleanRibOrIban(value);
  // An IBAN has 2 letters country code, 2 check digits, and 11 to 30 alphanumeric characters
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(cleaned)) {
    return false;
  }

  // Move first 4 characters (country code + check digits) to the end
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);

  // Convert letters to numerical values (A = 10 ... Z = 35)
  let numericString = '';
  for (const char of rearranged) {
    const code = char.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      numericString += (code - 55).toString();
    } else if (code >= 48 && code <= 57) {
      numericString += char;
    } else {
      return false;
    }
  }

  try {
    // ISO 7064 MOD 97-10 check requires remainder of 1
    return BigInt(numericString) % 97n === 1n;
  } catch {
    return false;
  }
}

/**
 * Validates whether the given string is either a valid French RIB or a valid IBAN.
 */
export function isValidRibOrIban(value: string): boolean {
  if (!value) return false;
  const cleaned = cleanRibOrIban(value);

  // If input starts with a 2-letter country code, prioritize IBAN validation
  if (/^[A-Z]{2}/.test(cleaned)) {
    return isValidIban(cleaned);
  }

  // Otherwise validate as a 23-character French RIB
  if (cleaned.length === 23) {
    return isValidFrenchRib(cleaned);
  }

  return false;
}

/**
 * Formats a raw RIB or IBAN string with grouping spaces for enhanced legibility.
 */
export function formatRibOrIban(value: string): string {
  const cleaned = cleanRibOrIban(value);
  if (!cleaned) return '';

  if (/^[A-Z]{2}/.test(cleaned)) {
    // Format IBAN in 4-character blocks
    return cleaned.replace(/(.{4})/g, '$1 ').trim();
  }

  if (cleaned.length === 23) {
    // Format RIB: BBBBB GGGGG CCCCCCCCCCC KK
    return `${cleaned.slice(0, 5)} ${cleaned.slice(5, 10)} ${cleaned.slice(10, 21)} ${cleaned.slice(21, 23)}`.trim();
  }

  return cleaned.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Validates that an optional store URL starts strictly with http:// or https://
 * and rejects dangerous pseudo-protocols like javascript: or data: to prevent Stored XSS.
 */
export function isValidHttpUrl(val?: string | null): boolean {
  if (!val || val.trim() === '') return true;
  const trimmed = val.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes('javascript:') || lower.includes('data:') || lower.includes('vbscript:')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Standard 8-4-4-4-12 hexadecimal UUID regex compatible with PostgreSQL and Java UUID formats,
 * without RFC 4122 strict variant bit limitations that reject valid database UUIDs.
 */
export const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/**
 * Zod schema for store creation form validation.
 * User-facing validation messages remain strictly in French.
 */
export const createStoreZodSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom de l'établissement est obligatoire")
    .max(255, 'Le nom ne doit pas dépasser 255 caractères'),
  category: z
    .string()
    .trim()
    .min(1, "La catégorie d'activité est obligatoire")
    .max(255, 'La catégorie ne doit pas dépasser 255 caractères'),
  address: z
    .string()
    .trim()
    .min(1, "L'adresse de l'établissement est obligatoire")
    .max(255, "L'adresse ne doit pas dépasser 255 caractères"),
  url: z
    .string()
    .trim()
    .max(500, "L'URL ne doit pas dépasser 500 caractères")
    .refine((val) => isValidHttpUrl(val), {
      message:
        "L'URL doit débuter obligatoirement par http:// ou https:// (ex: https://mon-commerce.fr)",
    })
    .optional()
    .or(z.literal('')),
  rib: z
    .string()
    .trim()
    .min(1, 'Le RIB ou IBAN est obligatoire')
    .refine((val) => Boolean(val && isValidRibOrIban(val)), {
      message:
        'Le format ou la clé algorithmique du RIB/IBAN est invalide (RIB français 23 car. ou IBAN valide)',
    }),
  ownerUid: z
    .string()
    .trim()
    .min(1, 'Veuillez sélectionner un compte partenaire')
    .regex(UUID_REGEX, 'Identifiant de partenaire invalide'),
});

export const createStoreValidationSchema = createStoreZodSchema;
export type CreateStoreFormData = z.infer<typeof createStoreZodSchema>;

/**
 * Edit-mode schema: RIB/IBAN is optional when updating an existing store
 * (validated only if a non-empty value is entered).
 */
export const editStoreZodSchema = createStoreZodSchema.extend({
  rib: z
    .string()
    .trim()
    .refine((val) => !val || isValidRibOrIban(val), {
      message:
        'Le format ou la clé algorithmique du RIB/IBAN est invalide (RIB français 23 car. ou IBAN valide)',
    }),
});

/**
 * Zod schemas for merchant store profile unit patch updates.
 */
export const storeAddressPatchSchema = z.object({
  address: z
    .string()
    .trim()
    .min(1, "L'adresse de l'établissement est obligatoire")
    .max(255, "L'adresse ne doit pas dépasser 255 caractères"),
});
export type StoreAddressPatchData = z.infer<typeof storeAddressPatchSchema>;

export const storeOpeningHoursPatchSchema = z.object({
  openingHours: z
    .string()
    .trim()
    .max(1000, "Les horaires d'ouverture ne doivent pas dépasser 1000 caractères")
    .optional()
    .or(z.literal('')),
});
export type StoreOpeningHoursPatchData = z.infer<typeof storeOpeningHoursPatchSchema>;

export const storeAbsencePatchSchema = z
  .object({
    absenceStartDate: z.string().optional().or(z.literal('')),
    absenceEndDate: z.string().optional().or(z.literal('')),
    absenceReason: z
      .string()
      .trim()
      .max(255, "Le motif d'absence ne doit pas dépasser 255 caractères")
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.absenceStartDate && data.absenceEndDate) {
        return new Date(data.absenceEndDate) >= new Date(data.absenceStartDate);
      }
      return true;
    },
    {
      message: "La date de fin d'absence doit être postérieure ou égale à la date de début",
      path: ['absenceEndDate'],
    }
  );
export type StoreAbsencePatchData = z.infer<typeof storeAbsencePatchSchema>;

export const storeGeneralPatchSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom de l'établissement est obligatoire")
    .max(255, 'Le nom ne doit pas dépasser 255 caractères'),
  category: z
    .string()
    .trim()
    .min(1, "La catégorie d'activité est obligatoire")
    .max(255, 'La catégorie ne doit pas dépasser 255 caractères'),
  url: z
    .string()
    .trim()
    .max(500, "L'URL ne doit pas dépasser 500 caractères")
    .refine((val) => isValidHttpUrl(val), {
      message:
        "L'URL doit débuter obligatoirement par http:// ou https:// (ex: https://mon-commerce.fr)",
    })
    .optional()
    .or(z.literal('')),
  rib: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val || val.trim() === '') return true;
        return isValidRibOrIban(val);
      },
      {
        message: 'Format de RIB ou IBAN invalide avec contrôle modulo 97',
      }
    )
    .or(z.literal('')),
});
export type StoreGeneralPatchData = z.infer<typeof storeGeneralPatchSchema>;

export const adminStoreEditSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom de l'établissement est obligatoire")
    .max(255, 'Le nom ne doit pas dépasser 255 caractères'),
  category: z
    .string()
    .trim()
    .min(1, "La catégorie d'activité est obligatoire")
    .max(255, 'La catégorie ne doit pas dépasser 255 caractères'),
  address: z
    .string()
    .trim()
    .min(1, "L'adresse de l'établissement est obligatoire")
    .max(255, "L'adresse ne doit pas dépasser 255 caractères"),
  url: z
    .string()
    .trim()
    .max(500, "L'URL ne doit pas dépasser 500 caractères")
    .refine((val) => isValidHttpUrl(val), {
      message:
        "L'URL doit débuter obligatoirement par http:// ou https:// (ex: https://mon-commerce.fr)",
    })
    .optional()
    .or(z.literal('')),
  ownerUid: z
    .string()
    .trim()
    .regex(UUID_REGEX, 'Identifiant de partenaire invalide')
    .optional()
    .or(z.literal('')),
  rib: z
    .string()
    .trim()
    .min(1, 'Le RIB ou IBAN est obligatoire')
    .refine((val) => Boolean(val && isValidRibOrIban(val)), {
      message:
        'Le format ou la clé algorithmique du RIB/IBAN est invalide (RIB français 23 car. ou IBAN valide)',
    }),
});
export type AdminStoreEditFormValues = z.infer<typeof adminStoreEditSchema>;

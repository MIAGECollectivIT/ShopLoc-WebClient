/**
 * Extrait un message d'erreur lisible depuis une valeur capturée (`unknown`),
 * avec un message de repli en français si aucun message exploitable n'est présent.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return fallback;
}

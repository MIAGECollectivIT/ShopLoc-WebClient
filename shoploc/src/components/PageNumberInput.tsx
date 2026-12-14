import * as React from 'react';

export interface PageNumberInputProps {
  /** 1-based current page number */
  currentPage: number;
  totalPages: number;
  disabled?: boolean;
  /** Separator displayed between the input and totalPages (e.g. "/" or "sur"). */
  separator?: string;
  /** Called with a validated, clamped 1-based page number. */
  onPageSelect: (pageOneBased: number) => void;
}

export function PageNumberInput({
  currentPage,
  totalPages,
  disabled = false,
  separator = '/',
  onPageSelect,
}: PageNumberInputProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(safeTotalPages, Math.max(1, currentPage));

  const [draft, setDraft] = React.useState<string>(String(safeCurrentPage));

  React.useEffect(() => {
    setDraft(String(safeCurrentPage));
  }, [safeCurrentPage]);

  const commitDraft = React.useCallback(() => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(String(safeCurrentPage));
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(safeCurrentPage));
      return;
    }
    const clamped = Math.min(safeTotalPages, Math.max(1, parsed));
    setDraft(String(clamped));
    if (clamped !== safeCurrentPage) {
      onPageSelect(clamped);
    }
  }, [draft, safeCurrentPage, safeTotalPages, onPageSelect]);

  const isInputDisabled = disabled || safeTotalPages <= 1;
  const maxDigits = Math.max(2, String(safeTotalPages).length);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground tabular-nums px-1">
      <span className="text-muted-foreground font-normal">Page</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft}
        disabled={isInputDisabled}
        aria-label={`Numéro de page actuelle (1 à ${safeTotalPages})`}
        title={
          isInputDisabled
            ? `Page ${safeCurrentPage} sur ${safeTotalPages}`
            : `Saisissez un numéro de page entre 1 et ${safeTotalPages} puis appuyez sur Entrée`
        }
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const digitsOnly = e.target.value.replace(/\D/g, '');
          setDraft(digitsOnly);
        }}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitDraft();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(String(safeCurrentPage));
            e.currentTarget.blur();
          }
        }}
        style={{ width: `${maxDigits + 2}ch` }}
        className="h-7 px-1.5 text-center font-semibold text-xs text-foreground bg-background border border-border rounded-md shadow-xs tabular-nums transition-colors hover:border-primary/60 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-70 disabled:cursor-default disabled:hover:border-border"
      />
      <span className="text-muted-foreground font-normal">{separator}</span>
      <strong className="text-foreground font-semibold">{safeTotalPages}</strong>
    </span>
  );
}

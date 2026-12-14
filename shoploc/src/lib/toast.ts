import { Toast } from '@base-ui/react/toast';
import type { ToastManager } from '@base-ui/react/toast';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info' | 'notification';

export type ToastNotificationIcon = 'pickup' | 'campaign';

export interface ToastAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface ToastData {
  variant: ToastVariant;
  action?: ToastAction;
  icon?: ToastNotificationIcon;
}

export interface ToastOptions {
  id?: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  action?: ToastAction;
  priority?: 'low' | 'high';
  icon?: ToastNotificationIcon;
}

export interface FlashToastPayload {
  id?: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  action?: Pick<ToastAction, 'label' | 'href'>;
  priority?: 'low' | 'high';
  icon?: ToastNotificationIcon;
  createdAt: number;
}

const FLASH_STORAGE_KEY = 'shoploc_flash_toast';
const FLASH_TTL_MS = 15_000;

const DEFAULT_DURATION_BY_VARIANT: Record<ToastVariant, number> = {
  success: 4000,
  info: 4000,
  warning: 5000,
  error: 6000,
  notification: 7000,
};

interface GlobalToastRuntime {
  manager: ToastManager<ToastData>;
  mounted: boolean;
  pending: ToastOptions[];
}

declare global {
  interface Window {
    __shoplocToastRuntime?: GlobalToastRuntime;
  }
}

let serverFallbackManager: ToastManager<ToastData> | null = null;

function getRuntime(): GlobalToastRuntime {
  if (typeof window === 'undefined') {
    if (!serverFallbackManager) {
      serverFallbackManager = Toast.createToastManager<ToastData>();
    }
    return {
      manager: serverFallbackManager,
      mounted: false,
      pending: [],
    };
  }

  if (!window.__shoplocToastRuntime) {
    window.__shoplocToastRuntime = {
      manager: Toast.createToastManager<ToastData>(),
      mounted: false,
      pending: [],
    };
  }
  return window.__shoplocToastRuntime;
}

/**
 * Retourne l'instance globale du ToastManager (partagée entre tous les îlots Astro).
 */
export function getToastManager(): ToastManager<ToastData> {
  return getRuntime().manager;
}

function dispatchToManager(runtime: GlobalToastRuntime, options: ToastOptions): string {
  const variant: ToastVariant = options.variant ?? 'info';
  const timeout = options.duration ?? DEFAULT_DURATION_BY_VARIANT[variant];
  const priority = options.priority ?? (variant === 'error' ? 'high' : 'low');

  return runtime.manager.add({
    id: options.id,
    title: options.title,
    description: options.description,
    type: variant,
    timeout,
    priority,
    data: {
      variant,
      action: options.action,
      icon: options.icon,
    },
  });
}

function enqueueOrAdd(options: ToastOptions): string {
  if (typeof window === 'undefined') {
    return '';
  }

  const runtime = getRuntime();
  if (!runtime.mounted) {
    // Deduplicate pending toasts sharing the same explicit id
    if (options.id) {
      const existingIndex = runtime.pending.findIndex((item) => item.id === options.id);
      if (existingIndex >= 0) {
        runtime.pending[existingIndex] = options;
        return options.id;
      }
    }
    runtime.pending.push(options);
    return options.id ?? '';
  }

  return dispatchToManager(runtime, options);
}

/**
 * Appelé par `<Toaster />` au montage pour activer la réception immédiate,
 * vider les toasts émis avant l'hydratation d'AppShell et consommer un éventuel toast flash.
 */
export function markToasterMounted(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const runtime = getRuntime();
  runtime.mounted = true;

  if (runtime.pending.length > 0) {
    const queued = runtime.pending.splice(0, runtime.pending.length);
    for (const item of queued) {
      dispatchToManager(runtime, item);
    }
  }

  try {
    const rawFlash = sessionStorage.getItem(FLASH_STORAGE_KEY);
    if (rawFlash) {
      sessionStorage.removeItem(FLASH_STORAGE_KEY);
      const parsed = JSON.parse(rawFlash) as FlashToastPayload;
      if (
        parsed &&
        typeof parsed.createdAt === 'number' &&
        Date.now() - parsed.createdAt <= FLASH_TTL_MS
      ) {
        dispatchToManager(runtime, {
          id: parsed.id,
          title: parsed.title,
          description: parsed.description,
          variant: parsed.variant,
          duration: parsed.duration,
          action: parsed.action,
          priority: parsed.priority,
          icon: parsed.icon,
        });
      }
    }
  } catch {
    // Ignore storage access errors
  }

  return () => {
    runtime.mounted = false;
  };
}

function normalizeShorthand(
  variant: ToastVariant,
  messageOrOptions: string | Omit<ToastOptions, 'variant'>,
  extra?: Omit<ToastOptions, 'variant' | 'title'>
): ToastOptions {
  if (typeof messageOrOptions === 'string') {
    return {
      variant,
      title: messageOrOptions,
      ...extra,
    };
  }
  return {
    variant,
    ...messageOrOptions,
  };
}

export const toast = {
  show(options: ToastOptions): string {
    return enqueueOrAdd(options);
  },

  success(
    messageOrOptions: string | Omit<ToastOptions, 'variant'>,
    extra?: Omit<ToastOptions, 'variant' | 'title'>
  ): string {
    return enqueueOrAdd(normalizeShorthand('success', messageOrOptions, extra));
  },

  error(
    messageOrOptions: string | Omit<ToastOptions, 'variant'>,
    extra?: Omit<ToastOptions, 'variant' | 'title'>
  ): string {
    return enqueueOrAdd(normalizeShorthand('error', messageOrOptions, extra));
  },

  warning(
    messageOrOptions: string | Omit<ToastOptions, 'variant'>,
    extra?: Omit<ToastOptions, 'variant' | 'title'>
  ): string {
    return enqueueOrAdd(normalizeShorthand('warning', messageOrOptions, extra));
  },

  info(
    messageOrOptions: string | Omit<ToastOptions, 'variant'>,
    extra?: Omit<ToastOptions, 'variant' | 'title'>
  ): string {
    return enqueueOrAdd(normalizeShorthand('info', messageOrOptions, extra));
  },

  notification(options: Omit<ToastOptions, 'variant'>): string {
    return enqueueOrAdd({
      ...options,
      variant: 'notification',
    });
  },

  dismiss(id?: string): void {
    if (typeof window === 'undefined') return;
    getRuntime().manager.close(id);
  },

  /**
   * Stocke un toast dans sessionStorage pour qu'il soit affiché sur la page suivante
   * après une redirection complète (window.location.href).
   */
  flash(options: Omit<FlashToastPayload, 'createdAt'>): void {
    if (typeof window === 'undefined') return;
    try {
      const payload: FlashToastPayload = {
        ...options,
        createdAt: Date.now(),
      };
      sessionStorage.setItem(FLASH_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private mode errors
    }
  },
};

import { Toast } from '@base-ui/react/toast';
import type { ToastManager } from '@base-ui/react/toast';
import { getErrorMessage } from './errors';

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
const MAX_FLASH_QUEUE = 5;

const DEFAULT_DURATION_BY_VARIANT: Record<ToastVariant, number> = {
  success: 4000,
  info: 4000,
  warning: 5000,
  error: 6000,
  notification: 7000,
};

interface QueuedToastOptions extends ToastOptions {
  id: string;
}

interface GlobalToastRuntime {
  manager: ToastManager<ToastData>;
  mountCount: number;
  pending: QueuedToastOptions[];
  pendingSeq: number;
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
      mountCount: 0,
      pending: [],
      pendingSeq: 0,
    };
  }

  if (!window.__shoplocToastRuntime) {
    window.__shoplocToastRuntime = {
      manager: Toast.createToastManager<ToastData>(),
      mountCount: 0,
      pending: [],
      pendingSeq: 0,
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
  if (runtime.mountCount <= 0) {
    const id = options.id ?? `shoploc-pending-toast-${++runtime.pendingSeq}`;
    const entry: QueuedToastOptions = { ...options, id };

    if (options.id) {
      const existingIndex = runtime.pending.findIndex((item) => item.id === options.id);
      if (existingIndex >= 0) {
        runtime.pending[existingIndex] = entry;
        return id;
      }
    }
    runtime.pending.push(entry);
    return id;
  }

  return dispatchToManager(runtime, options);
}

function isValidFlashPayload(value: unknown, now: number): value is FlashToastPayload {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<FlashToastPayload>;
  return typeof candidate.createdAt === 'number' && now - candidate.createdAt <= FLASH_TTL_MS;
}

function readFlashQueue(): FlashToastPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(FLASH_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const now = Date.now();
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is FlashToastPayload => isValidFlashPayload(item, now));
    }
    if (isValidFlashPayload(parsed, now)) {
      return [parsed];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Appelé par `<Toaster />` au montage pour activer la réception immédiate,
 * vider les toasts émis avant l'hydratation d'AppShell et consommer d'éventuels toasts flash.
 */
export function markToasterMounted(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const runtime = getRuntime();
  runtime.mountCount += 1;

  if (runtime.pending.length > 0) {
    const queued = runtime.pending.splice(0, runtime.pending.length);
    for (const item of queued) {
      dispatchToManager(runtime, item);
    }
  }

  try {
    const flashItems = readFlashQueue();
    sessionStorage.removeItem(FLASH_STORAGE_KEY);
    for (const item of flashItems) {
      dispatchToManager(runtime, {
        id: item.id,
        title: item.title,
        description: item.description,
        variant: item.variant,
        duration: item.duration,
        action: item.action,
        priority: item.priority,
        icon: item.icon,
      });
    }
  } catch {
    // Ignore storage access errors
  }

  return () => {
    runtime.mountCount = Math.max(0, runtime.mountCount - 1);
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

  fromError(
    err: unknown,
    fallback: string,
    extra?: Omit<ToastOptions, 'variant' | 'title'>
  ): string {
    return enqueueOrAdd(normalizeShorthand('error', getErrorMessage(err, fallback), extra));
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
    const runtime = getRuntime();
    if (id) {
      runtime.pending = runtime.pending.filter((item) => item.id !== id);
    } else {
      runtime.pending.length = 0;
    }
    runtime.manager.close(id);
  },

  /**
   * Empile un toast dans sessionStorage (file FIFO) pour qu'il soit affiché sur la page suivante
   * après une redirection complète (window.location.href).
   */
  flash(options: Omit<FlashToastPayload, 'createdAt'>): void {
    if (typeof window === 'undefined') return;
    try {
      const queue = readFlashQueue();
      const payload: FlashToastPayload = {
        ...options,
        createdAt: Date.now(),
      };
      const existingIndex = payload.id ? queue.findIndex((entry) => entry.id === payload.id) : -1;
      if (existingIndex >= 0) {
        queue[existingIndex] = payload;
      } else {
        queue.push(payload);
      }
      const bounded = queue.slice(-MAX_FLASH_QUEUE);
      sessionStorage.setItem(FLASH_STORAGE_KEY, JSON.stringify(bounded));
    } catch {
      // Ignore storage quota or private mode errors
    }
  },
};

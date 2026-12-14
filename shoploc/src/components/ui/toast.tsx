import * as React from 'react';
import { Toast } from '@base-ui/react/toast';
import { cn } from 'cn';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  Megaphone,
  PackageCheck,
  X,
} from 'lucide-react';
import {
  getToastManager,
  markToasterMounted,
  type ToastData,
  type ToastNotificationIcon,
  type ToastVariant,
} from '@/lib/toast';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success:
    'border-emerald-500/35 bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-emerald-500 [&_[data-slot=toast-icon]]:text-emerald-600 dark:[&_[data-slot=toast-icon]]:text-emerald-400',
  error:
    'border-destructive/40 bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-destructive [&_[data-slot=toast-icon]]:text-destructive',
  warning:
    'border-amber-500/40 bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-amber-500 [&_[data-slot=toast-icon]]:text-amber-600 dark:[&_[data-slot=toast-icon]]:text-amber-400',
  info: 'border-border bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-primary [&_[data-slot=toast-icon]]:text-primary',
  notification:
    'border-sky-500/40 bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-sky-500 [&_[data-slot=toast-icon]]:text-sky-600 dark:[&_[data-slot=toast-icon]]:text-sky-400',
};

const NOTIFICATION_PICKUP_STYLES =
  'border-emerald-500/40 bg-popover text-popover-foreground [&_[data-slot=toast-accent]]:bg-emerald-500 [&_[data-slot=toast-icon]]:text-emerald-600 dark:[&_[data-slot=toast-icon]]:text-emerald-400';

function ToastVariantIcon({
  variant,
  icon,
}: {
  variant: ToastVariant;
  icon?: ToastNotificationIcon;
}) {
  const iconClass = 'size-4 shrink-0 mt-0.5';
  if (variant === 'notification') {
    if (icon === 'pickup') {
      return <PackageCheck data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
    }
    if (icon === 'campaign') {
      return <Megaphone data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
    }
    return <Bell data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
  }

  switch (variant) {
    case 'success':
      return <CheckCircle2 data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
    case 'error':
      return <AlertCircle data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
    case 'info':
    default:
      return <Info data-slot="toast-icon" className={iconClass} aria-hidden="true" />;
  }
}

function ToastViewportList() {
  const { toasts, close } = Toast.useToastManager<ToastData>();

  return (
    <Toast.Portal>
      <Toast.Viewport
        data-slot="toast-viewport"
        aria-label="Notifications"
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-[70] flex flex-col-reverse gap-2.5 w-auto sm:w-[390px] max-w-[calc(100vw-2rem)] outline-none pointer-events-none"
      >
        {toasts.map((item) => {
          const variant: ToastVariant =
            item.data?.variant ?? ((item.type as ToastVariant | undefined) || 'info');
          const action = item.data?.action;
          const notifIcon = item.data?.icon;
          const variantClass =
            variant === 'notification' && notifIcon === 'pickup'
              ? NOTIFICATION_PICKUP_STYLES
              : VARIANT_STYLES[variant];

          return (
            <Toast.Root
              key={item.id}
              toast={item}
              swipeDirection={['right', 'down']}
              data-slot="toast-root"
              className={cn(
                'pointer-events-auto relative overflow-hidden rounded-xl border shadow-lg ring-1 ring-foreground/5 select-none transition-all duration-200',
                'data-[limited]:hidden',
                'data-[starting-style]:opacity-0 data-[starting-style]:translate-y-2',
                'data-[ending-style]:opacity-0 data-[ending-style]:translate-x-4',
                'data-[swiping]:transition-none',
                variantClass
              )}
            >
              <span
                data-slot="toast-accent"
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1"
              />
              <Toast.Content
                data-slot="toast-content"
                className="flex items-start gap-3 py-3 pl-4 pr-3"
              >
                <ToastVariantIcon variant={variant} icon={notifIcon} />

                <div className="flex-1 min-w-0 space-y-1">
                  {item.title && (
                    <Toast.Title
                      data-slot="toast-title"
                      className="text-xs sm:text-[13px] font-semibold leading-snug text-foreground break-words"
                    >
                      {item.title}
                    </Toast.Title>
                  )}
                  {item.description && (
                    <Toast.Description
                      data-slot="toast-description"
                      className="text-xs text-muted-foreground leading-relaxed break-words"
                    >
                      {item.description}
                    </Toast.Description>
                  )}
                  {action && (
                    <div className="pt-1">
                      {action.href && !action.onClick ? (
                        <a
                          href={action.href}
                          onClick={() => close(item.id)}
                          className="inline-flex items-center rounded-md border border-border bg-background/80 hover:bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors"
                        >
                          {action.label}
                        </a>
                      ) : (
                        <Toast.Action
                          data-slot="toast-action"
                          type="button"
                          onClick={() => {
                            close(item.id);
                            if (action.onClick) {
                              action.onClick();
                            } else if (action.href) {
                              window.location.href = action.href;
                            }
                          }}
                          className="inline-flex items-center rounded-md border border-border bg-background/80 hover:bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors cursor-pointer"
                        >
                          {action.label}
                        </Toast.Action>
                      )}
                    </div>
                  )}
                </div>

                <Toast.Close
                  data-slot="toast-close"
                  aria-label="Fermer la notification"
                  className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                >
                  <X className="size-3.5" />
                </Toast.Close>
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

/**
 * Composant global de notifications Toast (monté une seule fois dans AppShell).
 */
export function Toaster() {
  const manager = React.useMemo(() => getToastManager(), []);

  React.useEffect(() => {
    return markToasterMounted();
  }, []);

  return (
    <Toast.Provider toastManager={manager} timeout={4500} limit={5}>
      <ToastViewportList />
    </Toast.Provider>
  );
}

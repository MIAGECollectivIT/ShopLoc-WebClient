import * as React from 'react';
import type { OrderPickupNotificationResponse } from '@/types/order';
import type { UserCampaignNotification } from '@/types/campaign';
import {
  getCustomerPickupNotifications,
  getUserCampaignNotifications,
  markAllCampaignNotificationsRead,
  markAllPickupNotificationsRead,
  markCampaignNotificationRead,
  markPickupNotificationRead,
} from '@/lib/api';
import { formatDateTimeFr } from '@/lib/format';
import { sanitizeCampaignHtml } from '@/lib/sanitizeHtml';
import { useAuth } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { ROUTES } from '@/config/routes';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Bell, CalendarClock, CheckCheck, Megaphone, ShoppingBag } from 'lucide-react';

const POLL_INTERVAL_MS = 30_000;
const MAX_INDIVIDUAL_TOASTS = 2;
const MAX_TRACKED_SEEN_IDS = 200;

function getSeenStorageKey(userId: string): string {
  return `shoploc_seen_notifications_${userId}`;
}

function readSeenNotificationIds(storageKey: string): Set<string> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return new Set(parsed.filter((entry): entry is string => typeof entry === 'string'));
  } catch {
    return null;
  }
}

function writeSeenNotificationIds(storageKey: string, ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const bounded = Array.from(ids).slice(-MAX_TRACKED_SEEN_IDS);
    sessionStorage.setItem(storageKey, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function NotificationBellDropdown() {
  const { user } = useAuth();
  const [notifications, setNotifications] = React.useState<OrderPickupNotificationResponse[]>([]);
  const [campaignNotifications, setCampaignNotifications] = React.useState<
    UserCampaignNotification[]
  >([]);
  const [selectedCampaignNotif, setSelectedCampaignNotif] =
    React.useState<UserCampaignNotification | null>(null);
  const [isMarkingAll, setIsMarkingAll] = React.useState(false);

  const handleSelectNotification = React.useCallback(
    async (notif: OrderPickupNotificationResponse) => {
      if (!notif.read) {
        setNotifications((prev) =>
          prev.map((item) => (item.uid === notif.uid ? { ...item, read: true } : item))
        );
        try {
          await markPickupNotificationRead(notif.uid);
        } catch {
          // Proceed with navigation even if read flag update fails
        }
      }
      window.location.href = ROUTES.orderConfirmation.detail(notif.orderReference);
    },
    []
  );

  const handleSelectCampaignNotification = React.useCallback(
    async (notif: UserCampaignNotification) => {
      setSelectedCampaignNotif(notif);
      if (!notif.read) {
        setCampaignNotifications((prev) =>
          prev.map((item) => (item.uid === notif.uid ? { ...item, read: true } : item))
        );
        try {
          await markCampaignNotificationRead(notif.uid);
        } catch {
          // Silent fallback
        }
      }
    },
    []
  );

  const notifyNewItems = React.useCallback(
    (
      fetchedPickup: OrderPickupNotificationResponse[] | null,
      fetchedCampaigns: UserCampaignNotification[] | null
    ) => {
      const userId = user?.id;
      if (!userId) return;

      const storageKey = getSeenStorageKey(userId);
      const existingSeen = readSeenNotificationIds(storageKey);

      const allKeys: string[] = [];
      if (fetchedPickup) {
        for (const n of fetchedPickup) allKeys.push(`pickup:${n.uid}`);
      }
      if (fetchedCampaigns) {
        for (const c of fetchedCampaigns) allKeys.push(`campaign:${c.uid}`);
      }

      // First load in this browser session: seed seen IDs silently to avoid toast spam
      if (existingSeen === null) {
        writeSeenNotificationIds(storageKey, new Set(allKeys));
        return;
      }

      type PendingNotificationToast =
        | { kind: 'pickup'; createdAt: string; item: OrderPickupNotificationResponse }
        | { kind: 'campaign'; createdAt: string; item: UserCampaignNotification };

      const newlyArrived: PendingNotificationToast[] = [];

      if (fetchedPickup) {
        for (const item of fetchedPickup) {
          const key = `pickup:${item.uid}`;
          if (!existingSeen.has(key) && !item.read) {
            newlyArrived.push({ kind: 'pickup', createdAt: item.createdAt, item });
          }
        }
      }

      if (fetchedCampaigns) {
        for (const item of fetchedCampaigns) {
          const key = `campaign:${item.uid}`;
          if (!existingSeen.has(key) && !item.read) {
            newlyArrived.push({ kind: 'campaign', createdAt: item.createdAt, item });
          }
        }
      }

      const nextSeen = new Set(existingSeen);
      for (const key of allKeys) {
        nextSeen.add(key);
      }
      writeSeenNotificationIds(storageKey, nextSeen);

      if (newlyArrived.length === 0) return;

      newlyArrived.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      const toDisplay = newlyArrived.slice(0, MAX_INDIVIDUAL_TOASTS);
      for (const entry of toDisplay) {
        if (entry.kind === 'pickup') {
          const notif = entry.item;
          const formattedDeadline = formatDateTimeFr(notif.pickupDeadline);
          toast.notification({
            id: `notif-pickup-${notif.uid}`,
            icon: 'pickup',
            title: notif.title,
            description: formattedDeadline
              ? `${notif.message} (Limite : ${formattedDeadline})`
              : notif.message,
            action: {
              label: 'Voir la commande',
              onClick: () => {
                void handleSelectNotification(notif);
              },
            },
          });
        } else {
          const cNotif = entry.item;
          toast.notification({
            id: `notif-campaign-${cNotif.uid}`,
            icon: 'campaign',
            title: cNotif.title,
            description: cNotif.message,
            action: {
              label: 'Consulter',
              onClick: () => {
                void handleSelectCampaignNotification(cNotif);
              },
            },
          });
        }
      }

      const remainingCount = newlyArrived.length - toDisplay.length;
      if (remainingCount > 0) {
        toast.notification({
          id: 'notif-summary-batch',
          title: `+${remainingCount} autre${remainingCount > 1 ? 's' : ''} notification${remainingCount > 1 ? 's' : ''}`,
          description: 'Ouvrez la cloche de notifications pour tout consulter.',
        });
      }
    },
    [user?.id, handleSelectNotification, handleSelectCampaignNotification]
  );

  const loadNotifications = React.useCallback(async () => {
    const [pickupRes, campaignRes] = await Promise.allSettled([
      getCustomerPickupNotifications(),
      getUserCampaignNotifications(),
    ]);
    const fetchedPickup = pickupRes.status === 'fulfilled' ? pickupRes.value : null;
    const fetchedCampaigns = campaignRes.status === 'fulfilled' ? campaignRes.value : null;

    if (fetchedPickup) {
      setNotifications(fetchedPickup);
    }
    if (fetchedCampaigns) {
      setCampaignNotifications(fetchedCampaigns);
    }
    if (fetchedPickup || fetchedCampaigns) {
      notifyNewItems(fetchedPickup, fetchedCampaigns);
    }
  }, [notifyNewItems]);

  React.useEffect(() => {
    void loadNotifications();
    const interval = window.setInterval(() => {
      void loadNotifications();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  const unreadCount = React.useMemo(
    () =>
      notifications.filter((n) => !n.read).length +
      campaignNotifications.filter((n) => !n.read).length,
    [notifications, campaignNotifications]
  );

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isMarkingAll || unreadCount === 0) return;
    try {
      setIsMarkingAll(true);
      const results = await Promise.allSettled([
        markAllPickupNotificationsRead(),
        markAllCampaignNotificationsRead(),
      ]);
      const anySucceeded = results.some((r) => r.status === 'fulfilled');
      if (anySucceeded) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setCampaignNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        toast.success('Toutes les notifications ont été marquées comme lues.');
      } else {
        toast.error('Impossible de marquer les notifications comme lues.');
      }
    } catch {
      toast.error('Impossible de marquer les notifications comme lues.');
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
    <>
      <DropdownMenu
        onOpenChange={(open) => {
          if (open) void loadNotifications();
        }}
      >
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              className="relative cursor-pointer"
              aria-label={
                unreadCount > 0
                  ? `Notifications de retrait (${unreadCount} non lue${unreadCount > 1 ? 's' : ''})`
                  : 'Notifications de retrait'
              }
            />
          }
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow-xs">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-80 sm:w-96 p-1.5">
          <DropdownMenuGroup>
            <div className="flex items-center justify-between px-2 py-1.5">
              <DropdownMenuLabel className="p-0 text-xs font-bold text-foreground flex items-center gap-1.5">
                <Bell className="size-3.5 text-primary" />
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0 h-4">
                    {unreadCount}
                  </Badge>
                )}
              </DropdownMenuLabel>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isMarkingAll}
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="size-3" />
                  <span>Tout lire</span>
                </button>
              )}
            </div>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {notifications.length === 0 && campaignNotifications.length === 0 ? (
            <div className="py-6 px-3 text-center space-y-1">
              <CalendarClock className="size-6 text-muted-foreground/60 mx-auto" />
              <p className="text-xs font-medium text-foreground">Aucune notification</p>
              <p className="text-[11px] text-muted-foreground">
                Vous serez alerté ici de vos retraits et offres personnalisées.
              </p>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-1 py-0.5">
              {campaignNotifications.length > 0 && (
                <p className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Offres &amp; communications
                </p>
              )}
              {campaignNotifications.slice(0, 8).map((cNotif) => (
                <DropdownMenuItem
                  key={`camp-${cNotif.uid}`}
                  onClick={() => void handleSelectCampaignNotification(cNotif)}
                  className={`flex flex-col items-start gap-1 p-2.5 rounded-lg cursor-pointer ${
                    !cNotif.read ? 'bg-sky-500/10 border border-sky-500/20' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="text-xs font-semibold text-foreground truncate inline-flex items-center gap-1">
                      <Megaphone className="size-3 text-sky-600 shrink-0" />
                      {cNotif.title}
                    </span>
                    {!cNotif.read && <span className="size-2 rounded-full bg-sky-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                    {cNotif.message}
                  </p>
                </DropdownMenuItem>
              ))}
              {notifications.length > 0 && campaignNotifications.length > 0 && (
                <DropdownMenuSeparator />
              )}
              {notifications.length > 0 && (
                <p className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Retraits Click &amp; Collect
                </p>
              )}
              {notifications.slice(0, 10).map((notif) => {
                const formattedDeadline = formatDateTimeFr(notif.pickupDeadline);
                return (
                  <DropdownMenuItem
                    key={notif.uid}
                    onClick={() => handleSelectNotification(notif)}
                    className={`flex flex-col items-start gap-1 p-2.5 rounded-lg cursor-pointer ${
                      !notif.read ? 'bg-emerald-500/10 border border-emerald-500/20' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {notif.title}
                      </span>
                      {!notif.read && (
                        <span className="size-2 rounded-full bg-emerald-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                      {notif.message}
                    </p>
                    <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      Limite : {formattedDeadline}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={() => {
              window.location.href = ROUTES.orders.path;
            }}
            className="justify-center text-xs font-semibold text-primary py-1.5 cursor-pointer gap-1.5"
          >
            <ShoppingBag className="size-3.5" />
            <span>Voir toutes mes commandes</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={Boolean(selectedCampaignNotif)}
        onOpenChange={(open) => {
          if (!open) setSelectedCampaignNotif(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="size-4 text-primary" />
              {selectedCampaignNotif?.title}
            </DialogTitle>
            <DialogDescription>{selectedCampaignNotif?.message}</DialogDescription>
          </DialogHeader>
          {selectedCampaignNotif?.htmlContent && (
            <div
              className="rounded-lg border bg-white text-slate-900 p-4 text-sm max-h-96 overflow-y-auto"
              dangerouslySetInnerHTML={{
                __html: sanitizeCampaignHtml(selectedCampaignNotif.htmlContent),
              }}
            />
          )}
          <DialogFooter className="flex items-center justify-between sm:justify-between pt-2">
            <a
              href={ROUTES.profile.path}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              Gérer mes préférences de notifications
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedCampaignNotif(null)}
            >
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

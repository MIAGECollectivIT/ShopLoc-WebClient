import * as React from 'react';
import type { OrderPickupNotificationResponse } from '@/types/order';
import {
  getCustomerPickupNotifications,
  markAllPickupNotificationsRead,
  markPickupNotificationRead,
} from '@/lib/api';
import { formatDateTimeFr } from '@/lib/format';
import { ROUTES } from '@/config/routes';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Bell, CalendarClock, CheckCheck, ShoppingBag } from 'lucide-react';

export function NotificationBellDropdown() {
  const [notifications, setNotifications] = React.useState<OrderPickupNotificationResponse[]>([]);
  const [isMarkingAll, setIsMarkingAll] = React.useState(false);

  const loadNotifications = React.useCallback(async () => {
    try {
      const list = await getCustomerPickupNotifications();
      setNotifications(list);
    } catch {
      // Silent graceful degradation in header if sales service is temporarily unreachable
    }
  }, []);

  React.useEffect(() => {
    void loadNotifications();
    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 45000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleSelectNotification = async (notif: OrderPickupNotificationResponse) => {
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
  };

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isMarkingAll || unreadCount === 0) return;
    try {
      setIsMarkingAll(true);
      await markAllPickupNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore transient error
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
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
              <span>Retraits Click &amp; Collect</span>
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

        {notifications.length === 0 ? (
          <div className="py-6 px-3 text-center space-y-1">
            <CalendarClock className="size-6 text-muted-foreground/60 mx-auto" />
            <p className="text-xs font-medium text-foreground">Aucune notification de retrait</p>
            <p className="text-[11px] text-muted-foreground">
              Vous serez alerté ici dès qu’un commerçant aura préparé votre commande.
            </p>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-1 py-0.5">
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
  );
}

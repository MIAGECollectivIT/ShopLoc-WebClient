import * as React from 'react';
import { MainNav } from './MainNav';
import { ModeToggle } from './ModeToggle';
import { SidebarTrigger } from '@/components/ui/sidebar';

const CartDrawer = React.lazy(() =>
  import('./CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const NotificationBellDropdown = React.lazy(() =>
  import('./NotificationBellDropdown').then((m) => ({
    default: m.NotificationBellDropdown,
  }))
);
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/lib/auth';
import { getUserVfpStatus, logoutUser } from '@/lib/api';
import { toast } from '@/lib/toast';
import { VfpBadge } from './VfpBadge';
import { UserPlus, LogIn, LogOut, User as UserIcon } from 'lucide-react';

interface HeaderProps {
  currentPath: string;
}

export function Header({ currentPath }: HeaderProps) {
  const isRegister = currentPath === ROUTES.register.path;
  const isLogin = currentPath === ROUTES.login.path;
  const { user, isAuthenticated, role, isLoading } = useAuth();
  const [mounted, setMounted] = React.useState(false);
  const [isVfp, setIsVfp] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    let active = true;
    if (user?.id && (role === 'CLIENT' || role === 'MERCHANT' || role === 'ADMIN')) {
      getUserVfpStatus(user.id)
        .then((res) => {
          if (active && res) {
            setIsVfp(res.isVfp);
          }
        })
        .catch(() => {
          // Graceful degradation when Loyalty Service is unreachable
        });
    }
    return () => {
      active = false;
    };
  }, [user?.id, role]);

  const getRoleBadge = () => {
    switch (role) {
      case 'ADMIN':
        return (
          <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
            Admin
          </Badge>
        );
      case 'MERCHANT':
        return (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 h-4 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
          >
            Commerçant
          </Badge>
        );
      case 'CLIENT':
      default:
        if (isVfp) {
          return null;
        }
        return (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
            Citoyen
          </Badge>
        );
    }
  };

  const showAuthenticatedState = mounted && !isLoading && isAuthenticated && user;

  return (
    <header className="border-b">
      <div className="max-w-5xl mx-auto flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-6">
          <SidebarTrigger className="size-8" />

          <a href="/" className="flex items-center gap-2 font-semibold">
            <span>ShopLoc</span>
            <span className="text-xs text-muted-foreground font-normal border-l pl-2 hidden sm:inline">
              Collectiv'IT
            </span>
          </a>

          <MainNav currentPath={currentPath} />
        </div>

        <div className="flex items-center gap-2">
          {showAuthenticatedState ? (
            <>
              <a
                href={ROUTES.profile.path}
                data-astro-reload=""
                className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-muted/60 hover:bg-muted border text-xs transition-colors"
                title="Accéder à mon profil"
              >
                <UserIcon className="size-3.5 text-primary" />
                <span className="font-medium max-w-[120px] truncate hidden sm:inline">
                  {user.firstName || user.email}
                </span>
                {getRoleBadge()}
                {isVfp && <VfpBadge isVfp={true} size="sm" />}
              </a>

              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={async () => {
                  await logoutUser();
                  toast.flash({ variant: 'info', title: 'Vous avez été déconnecté.' });
                  window.location.href = '/login';
                }}
                title="Se déconnecter"
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Déconnexion</span>
              </Button>
            </>
          ) : (
            <>
              <a
                href={ROUTES.login.path}
                data-astro-reload=""
                className={buttonVariants({
                  variant: isLogin ? 'default' : 'ghost',
                  size: 'sm',
                  className: 'gap-1.5',
                })}
              >
                <LogIn className="size-3.5" />
                <span className="hidden sm:inline">{ROUTES.login.label}</span>
              </a>

              <a
                href={ROUTES.register.path}
                data-astro-reload=""
                className={buttonVariants({
                  variant: isRegister ? 'default' : 'outline',
                  size: 'sm',
                  className: 'gap-1.5',
                })}
              >
                <UserPlus className="size-3.5" />
                <span className="hidden sm:inline">{ROUTES.register.label}</span>
              </a>
            </>
          )}

          {showAuthenticatedState && (
            <React.Suspense fallback={null}>
              <NotificationBellDropdown />
            </React.Suspense>
          )}

          <React.Suspense fallback={null}>
            <CartDrawer />
          </React.Suspense>
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}

import * as React from 'react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  User,
  Settings,
  Bell,
  Shield,
  ShieldCheck,
  Activity,
  HelpCircle,
  LogOut,
  Moon,
  Sun,
  Laptop,
  Check,
  ShoppingBag,
  Wallet,
  UserPlus,
  LogIn,
  PlusCircle,
  IdCard,
  Megaphone,
  Store as StoreIcon,
  QrCode,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { logoutUser } from '@/lib/api';
import { ROUTES } from '@/config/routes';
import { UserProfileEditDialog } from '@/components/UserProfileEditDialog';
import { EmailNotificationPreferencesCard } from '@/components/EmailNotificationPreferencesCard';
const LookupOrderPickupDialog = React.lazy(() =>
  import('@/components/LookupOrderPickupDialog').then((m) => ({
    default: m.LookupOrderPickupDialog,
  }))
);
const LoyaltyScanDialog = React.lazy(() =>
  import('@/components/LoyaltyScanDialog').then((m) => ({
    default: m.LoyaltyScanDialog,
  }))
);

interface AppSidebarProps {
  currentPath?: string;
}

export function AppSidebar({ currentPath: _currentPath = '/' }: AppSidebarProps) {
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [isWalletOpen, setIsWalletOpen] = React.useState(false);
  const [isPickupLookupOpen, setIsPickupLookupOpen] = React.useState(false);
  const [isLoyaltyScanOpen, setIsLoyaltyScanOpen] = React.useState(false);

  const { user, isAuthenticated, role } = useAuth();

  // Accessibility / notification settings
  const [settings, setSettings] = React.useState({
    emailNotifs: true,
    promoNotifs: true,
    soundFeedback: false,
    theme: 'system' as 'light' | 'dark' | 'system',
  });

  React.useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      setSettings((s) => ({ ...s, theme: 'dark' }));
    } else if (savedTheme === 'light') {
      setSettings((s) => ({ ...s, theme: 'light' }));
    }
  }, []);

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setSettings((s) => ({ ...s, theme: newTheme }));
    const isDark =
      newTheme === 'dark' ||
      (newTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList[isDark ? 'add' : 'remove']('dark');
    if (newTheme === 'system') {
      localStorage.removeItem('theme');
    } else {
      localStorage.setItem('theme', newTheme === 'dark' ? 'dark' : 'light');
    }
  };

  const displayName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email
    : '';

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Administrateur'
      : user?.role === 'MERCHANT'
        ? 'Commerçant'
        : 'Citoyen';

  const userInitials = user
    ? (user.firstName?.[0] || user.email?.[0] || 'U').toUpperCase() +
      (user.lastName?.[0] || '').toUpperCase()
    : 'SL';

  return (
    <>
      <Sidebar collapsible="offcanvas" className="border-r">
        {/* Sidebar Header with avatar and user info */}
        <SidebarHeader className="p-4 border-b">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <Avatar size="lg" className="border">
                <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-xs">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold truncate leading-tight">{displayName}</span>
                <span className="text-xs text-muted-foreground truncate">{user.email}</span>
                <div className="flex items-center gap-1.5 mt-1">
                  {user.clientCode && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-primary/10 text-primary">
                      {user.clientCode}
                    </span>
                  )}
                  <span className="text-[10px] text-muted-foreground font-medium">
                    ({roleLabel})
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Avatar size="lg" className="border">
                <AvatarFallback className="bg-muted text-muted-foreground font-semibold text-xs">
                  SL
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold truncate leading-tight">
                  ShopLoc Collectiv'IT
                </span>
                <span className="text-xs text-muted-foreground truncate">Espace non connecté</span>
              </div>
            </div>
          )}
        </SidebarHeader>

        <SidebarContent>
          {/* Profile & Account section */}
          <SidebarGroup>
            <SidebarGroupLabel>Mon Compte</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {!isAuthenticated ? (
                  <>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href="/register" data-astro-reload="" />}>
                        <UserPlus className="size-4 text-muted-foreground" />
                        <span>Créer un compte</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>

                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href="/login" data-astro-reload="" />}>
                        <LogIn className="size-4 text-muted-foreground" />
                        <span>Se connecter</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </>
                ) : null}

                <SidebarMenuItem>
                  <SidebarMenuButton render={<a href="/profile" data-astro-reload="" />}>
                    {role === 'ADMIN' || role === 'MERCHANT' ? (
                      <User className="size-4 text-muted-foreground" />
                    ) : (
                      <QrCode className="size-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>
                      {role === 'ADMIN' || role === 'MERCHANT'
                        ? 'Mon Profil'
                        : 'Mon Profil & QR Code'}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setIsProfileOpen(true)}>
                    <User className="size-4 text-muted-foreground" />
                    <span>Modifier mes informations</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton render={<a href={ROUTES.orders.path} />}>
                    <ShoppingBag className="size-4 text-muted-foreground" />
                    <span>Mes commandes</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {isAuthenticated && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      render={<a href={ROUTES.wallet.path} data-astro-reload="" />}
                    >
                      <Wallet className="size-4 text-muted-foreground" />
                      <span>Portefeuille & Solde</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}

                <SidebarMenuItem>
                  <SidebarMenuButton render={<a href="/stores" />}>
                    <StoreIcon className="size-4 text-muted-foreground" />
                    <span>Commerces partenaires</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Merchant Management section for merchants and administrators */}
          {isAuthenticated && (role === 'MERCHANT' || role === 'ADMIN') && (
            <>
              <SidebarSeparator />
              <SidebarGroup>
                <SidebarGroupLabel className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Espace Commerçant
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<a href={ROUTES.myStores.path} />}
                        isActive={_currentPath.startsWith(ROUTES.myStores.path)}
                      >
                        <StoreIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium text-foreground">Mes commerces</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setIsPickupLookupOpen(true)}
                        className="cursor-pointer"
                      >
                        <QrCode className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium text-foreground">Valider une commande</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => setIsLoyaltyScanOpen(true)}
                        className="cursor-pointer"
                      >
                        <CreditCard className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium text-foreground">Scanner carte fidélité</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          )}

          {/* Administration section restricted to administrators */}
          {isAuthenticated && role === 'ADMIN' && (
            <>
              <SidebarSeparator />
              <SidebarGroup>
                <SidebarGroupLabel className="text-red-600 dark:text-red-400 font-semibold">
                  Administration
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.adminDashboard.path} />}>
                        <ShieldCheck className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">
                          Comptes &amp; Partenaires
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.adminStores.path} />}>
                        <StoreIcon className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">Gestion Commerces</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.createStore.path} />}>
                        <PlusCircle className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">Nouveau commerce</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.adminSettings.path} />}>
                        <Settings className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">Configuration Système</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.adminCampaigns.path} />}>
                        <Megaphone className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">Campagnes</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href={ROUTES.adminMonitoring.path} />}>
                        <Activity className="size-4 text-red-600 dark:text-red-400" />
                        <span className="font-medium text-foreground">Santé Plateforme</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          )}

          <SidebarSeparator />

          {/* Preferences & Settings section */}
          <SidebarGroup>
            <SidebarGroupLabel>Paramètres</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setIsSettingsOpen(true)}>
                    <Settings className="size-4 text-muted-foreground" />
                    <span>Préférences générales</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setIsSettingsOpen(true)}>
                    <Bell className="size-4 text-muted-foreground" />
                    <span>Notifications & Alertes</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setIsSettingsOpen(true)}>
                    <Shield className="size-4 text-muted-foreground" />
                    <span>Sécurité & Confidentialité</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarSeparator />

          {/* Help & Support section */}
          <SidebarGroup>
            <SidebarGroupLabel>Assistance</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<a href="/stores" />}>
                    <HelpCircle className="size-4 text-muted-foreground" />
                    <span>Centre d'aide & FAQ</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        {/* Sidebar Footer */}
        <SidebarFooter className="p-3 border-t">
          {isAuthenticated ? (
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={async () => {
                if (window.confirm('Voulez-vous vous déconnecter de ShopLoc ?')) {
                  await logoutUser();
                  toast.flash({ variant: 'info', title: 'Vous avez été déconnecté.' });
                  window.location.href = '/login';
                }
              }}
            >
              <LogOut className="size-4 mr-2" />
              <span>Déconnexion</span>
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              className="w-full justify-start"
              render={<a href="/login" data-astro-reload="" />}
            >
              <LogIn className="size-4 mr-2" />
              <span>Se connecter</span>
            </Button>
          )}
        </SidebarFooter>
      </Sidebar>

      {/* Profile Detail & Edit Dialog */}
      <UserProfileEditDialog
        open={isProfileOpen}
        onOpenChange={setIsProfileOpen}
        user={user}
        isAuthenticated={isAuthenticated}
        title="Mon Profil ShopLoc"
        description={
          isAuthenticated
            ? 'Consultez et modifiez les informations de votre compte citoyen.'
            : 'Connectez-vous pour accéder à vos informations personnelles.'
        }
      />

      {/* Settings Dialog */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="size-5 text-primary" />
              <span>Paramètres de l'application</span>
            </DialogTitle>
            <DialogDescription>
              Configurez vos préférences d'affichage et vos notifications.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Theme selection */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Thème d'affichage
              </Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant={settings.theme === 'light' ? 'default' : 'outline'}
                  size="sm"
                  className="w-full flex items-center gap-1.5 text-xs"
                  onClick={() => handleThemeChange('light')}
                >
                  <Sun className="size-3.5" />
                  Clair
                </Button>
                <Button
                  type="button"
                  variant={settings.theme === 'dark' ? 'default' : 'outline'}
                  size="sm"
                  className="w-full flex items-center gap-1.5 text-xs"
                  onClick={() => handleThemeChange('dark')}
                >
                  <Moon className="size-3.5" />
                  Sombre
                </Button>
                <Button
                  type="button"
                  variant={settings.theme === 'system' ? 'default' : 'outline'}
                  size="sm"
                  className="w-full flex items-center gap-1.5 text-xs"
                  onClick={() => handleThemeChange('system')}
                >
                  <Laptop className="size-3.5" />
                  Système
                </Button>
              </div>
            </div>

            <SidebarSeparator />

            {/* Notification preferences */}
            <div className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Notifications
              </Label>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Alertes de commandes</p>
                  <p className="text-xs text-muted-foreground">
                    Recevoir les mises à jour sur l'état de préparation et retrait.
                  </p>
                </div>
                <Switch
                  checked={settings.emailNotifs}
                  onCheckedChange={(checked) =>
                    setSettings((s) => ({ ...s, emailNotifs: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Bons plans & Commerces locaux</p>
                  <p className="text-xs text-muted-foreground">
                    Notifications sur les offres fidélité et nouveaux commerçants.
                  </p>
                </div>
                <Switch
                  checked={settings.promoNotifs}
                  onCheckedChange={(checked) =>
                    setSettings((s) => ({ ...s, promoNotifs: checked }))
                  }
                />
              </div>

              {isAuthenticated && role === 'MERCHANT' && isSettingsOpen && (
                <EmailNotificationPreferencesCard embedded />
              )}
            </div>

            <SidebarSeparator />

            {/* Privacy & Localization */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Confidentialité
              </Label>
              <div className="p-3 bg-muted/40 rounded-lg text-xs space-y-1 text-muted-foreground">
                <p className="font-medium text-foreground">
                  Collectiv'IT & Souveraineté des données
                </p>
                <p>
                  Vos données sont protégées et hébergées localement dans le cadre du réseau de
                  votre commune.
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setIsSettingsOpen(false)}>Terminer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wallet & Loyalty Card Dialog */}
      <Dialog open={isWalletOpen} onOpenChange={setIsWalletOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="size-5 text-primary" />
              <span>Carte Fidélité & Portefeuille Local</span>
            </DialogTitle>
            <DialogDescription>
              Retrouvez votre identifiant citoyen pour vos achats auprès des commerçants adhérents.
            </DialogDescription>
          </DialogHeader>

          {!isAuthenticated || !user ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                <Wallet className="size-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold">Portefeuille Citoyen</h3>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  Connectez-vous pour consulter votre carte de fidélité et votre identifiant
                  commerçant.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button size="sm" render={<a href="/login" data-astro-reload="" />}>
                  Se connecter
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  render={<a href="/register" data-astro-reload="" />}
                >
                  Créer un compte
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {/* Digital Citizen Card */}
              <div className="rounded-xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <IdCard className="size-5 text-primary" />
                    <span className="text-xs font-bold tracking-wider uppercase text-foreground">
                      Collectiv'IT Pass
                    </span>
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-primary text-primary-foreground">
                    Fidélité Active
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Titulaire de la carte</p>
                  <p className="text-lg font-bold text-foreground leading-tight">{displayName}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>

                <div className="pt-2 border-t border-primary/20 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider block">
                      Code Client Commerçant
                    </span>
                    <span className="font-mono text-base font-extrabold text-primary">
                      {user.clientCode || 'Attribué en mairie'}
                    </span>
                  </div>
                  {user.pickupLocation ? (
                    <div className="text-right">
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider block">
                        Point de retrait
                      </span>
                      <span className="text-xs font-medium text-foreground truncate max-w-[140px] inline-block">
                        {user.pickupLocation}
                      </span>
                    </div>
                  ) : (
                    <div className="text-right">
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider block">
                        Format
                      </span>
                      <span className="text-xs font-medium text-emerald-600 inline-block">
                        100% Dématérialisée
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Instructions */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" />
                  Comment utiliser votre carte locale ?
                </p>
                <p>
                  Présentez simplement votre code client lors de votre passage en caisse chez les
                  commerçants partenaires de votre commune pour cumuler et faire valoir vos
                  avantages.
                </p>
              </div>

              <div className="pt-1 space-y-2">
                <Button
                  variant="default"
                  size="sm"
                  className="w-full gap-2 cursor-pointer"
                  render={<a href={ROUTES.wallet.path} data-astro-reload="" />}
                >
                  <Wallet className="size-4" />
                  Accéder à mon portefeuille en ligne
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  render={<a href="/stores" />}
                >
                  <StoreIcon className="size-4 mr-2" />
                  Découvrir les commerces participants
                </Button>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setIsWalletOpen(false)}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isAuthenticated && (role === 'MERCHANT' || role === 'ADMIN') && (
        <React.Suspense fallback={null}>
          {isPickupLookupOpen && (
            <LookupOrderPickupDialog
              open={isPickupLookupOpen}
              onOpenChange={setIsPickupLookupOpen}
            />
          )}
          {isLoyaltyScanOpen && (
            <LoyaltyScanDialog open={isLoyaltyScanOpen} onOpenChange={setIsLoyaltyScanOpen} />
          )}
        </React.Suspense>
      )}
    </>
  );
}

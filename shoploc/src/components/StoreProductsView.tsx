import * as React from 'react';
import { useAuth } from '@/lib/auth';
import { getMerchantStoreOrders } from '@/lib/api';
import type { Store } from '@/types/store';
import { ClientProductCatalog } from '@/components/ClientProductCatalog';
import { StoreLoyaltyBanner } from '@/components/StoreLoyaltyBanner';
import { StoreOffersBanner } from '@/components/StoreOffersBanner';
import { StoreClientGiftsCatalog } from '@/components/StoreClientGiftsCatalog';
import { Skeleton } from '@/components/ui/skeleton';

const MerchantOrdersDashboard = React.lazy(() =>
  import('@/components/MerchantOrdersDashboard').then((m) => ({
    default: m.MerchantOrdersDashboard,
  }))
);
const MerchantCatalogDashboard = React.lazy(() =>
  import('@/components/MerchantCatalogDashboard').then((m) => ({
    default: m.MerchantCatalogDashboard,
  }))
);
const MerchantOffersDashboard = React.lazy(() =>
  import('@/components/MerchantOffersDashboard').then((m) => ({
    default: m.MerchantOffersDashboard,
  }))
);
const MerchantGiftsDashboard = React.lazy(() =>
  import('@/components/MerchantGiftsDashboard').then((m) => ({
    default: m.MerchantGiftsDashboard,
  }))
);
const MerchantLoyaltyRateCard = React.lazy(() =>
  import('@/components/MerchantLoyaltyRateCard').then((m) => ({
    default: m.MerchantLoyaltyRateCard,
  }))
);
const MerchantLoyaltyScanner = React.lazy(() =>
  import('@/components/MerchantLoyaltyScanner').then((m) => ({
    default: m.MerchantLoyaltyScanner,
  }))
);
const MerchantStoreProfileForm = React.lazy(() =>
  import('@/components/MerchantStoreProfileForm').then((m) => ({
    default: m.MerchantStoreProfileForm,
  }))
);
const MerchantBenchmarkDashboard = React.lazy(() =>
  import('@/components/MerchantBenchmarkDashboard').then((m) => ({
    default: m.MerchantBenchmarkDashboard,
  }))
);

const MerchantProfitabilityDashboard = React.lazy(() =>
  import('@/components/MerchantProfitabilityDashboard').then((m) => ({
    default: m.MerchantProfitabilityDashboard,
  }))
);
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { HorizontalSlider } from '@/components/ui/horizontal-slider';
import { ROUTES } from '@/config/routes';
import {
  ShieldCheck,
  Eye,
  Coins,
  Package,
  QrCode,
  Gift,
  Building2,
  Store as StoreIcon,
  Undo2,
  Ban,
  AlertCircle,
  ShoppingBag,
  ClipboardList,
  Crown,
  Tag,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

type MerchantViewMode =
  | 'orders'
  | 'merchant'
  | 'offers'
  | 'gifts'
  | 'loyalty'
  | 'scan'
  | 'profile'
  | 'benchmark'
  | 'profitability'
  | 'client';

interface StoreProductsViewProps {
  store: Store;
}

export function StoreProductsView({ store }: StoreProductsViewProps) {
  const { user, role, isAuthenticated, isLoading } = useAuth();
  const [mounted, setMounted] = React.useState(false);
  const [currentStore, setCurrentStore] = React.useState<Store>(store);
  const [viewMode, setViewMode] = React.useState<MerchantViewMode>('merchant');
  const [pendingOrdersCount, setPendingOrdersCount] = React.useState<number>(0);
  const [clientActiveTab, setClientActiveTab] = React.useState<'products' | 'gifts' | 'vfp-gifts'>(
    'products'
  );
  const tabRefs = React.useRef<Partial<Record<MerchantViewMode, HTMLButtonElement | null>>>({});

  React.useEffect(() => {
    setCurrentStore(store);
  }, [store]);

  React.useEffect(() => {
    if (!mounted) return;
    tabRefs.current[viewMode]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [viewMode, mounted]);

  React.useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'gifts') {
        setClientActiveTab('gifts');
      }
      if (
        param === 'orders' ||
        param === 'merchant' ||
        param === 'offers' ||
        param === 'gifts' ||
        param === 'loyalty' ||
        param === 'scan' ||
        param === 'profile' ||
        param === 'benchmark' ||
        param === 'profitability' ||
        param === 'client'
      ) {
        setViewMode(param);
      }
    }
  }, []);

  const handleTabChange = (mode: MerchantViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', mode);
      window.history.replaceState({}, '', url.toString());
    }
  };

  // Check if current user is either an ADMIN or the MERCHANT owner of this store
  const isOwnerOrAdmin = React.useMemo(() => {
    if (!isAuthenticated || !user) return false;
    if (role === 'ADMIN') return true;

    if (role === 'MERCHANT') {
      return Boolean(store.ownerUid && user.id && store.ownerUid === user.id);
    }
    return false;
  }, [isAuthenticated, user, role, store.ownerUid]);

  const storeUid: string = currentStore.uid;

  // Fetch initial pending Click & Collect orders count for badge indicator
  React.useEffect(() => {
    if (!mounted || isLoading || !isOwnerOrAdmin || !storeUid) return;
    let active = true;
    getMerchantStoreOrders(storeUid, 'PENDING_PREPARATION')
      .then((list) => {
        if (active) setPendingOrdersCount(list.length);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, [mounted, isLoading, isOwnerOrAdmin, storeUid]);

  if (!mounted || isLoading) {
    return (
      <div className="py-8 space-y-4 animate-pulse">
        <div className="h-8 bg-muted rounded w-1/4" />
        <div className="h-40 bg-muted rounded-xl" />
      </div>
    );
  }

  const renderClientStorefront = () => (
    <div className="space-y-6">
      <StoreLoyaltyBanner storeUid={storeUid} onViewGifts={() => setClientActiveTab('gifts')} />
      <StoreOffersBanner storeUid={storeUid} />

      {/* Client view mode switcher (Products vs Gifts) */}
      <div className="flex items-center gap-1.5 p-1 bg-muted/60 rounded-xl border border-border/80 w-fit">
        <button
          type="button"
          onClick={() => setClientActiveTab('products')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            clientActiveTab === 'products'
              ? 'bg-background text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <ShoppingBag className="size-3.5" />
          <span>Articles Click & Collect</span>
        </button>

        <button
          type="button"
          onClick={() => setClientActiveTab('gifts')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            clientActiveTab === 'gifts'
              ? 'bg-background text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <Gift className="size-3.5 text-primary" />
          <span>Cadeaux Fidélité</span>
        </button>

        <button
          type="button"
          onClick={() => setClientActiveTab('vfp-gifts')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            clientActiveTab === 'vfp-gifts'
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold shadow-xs border border-amber-500/30'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <Crown className="size-3.5 text-amber-600 dark:text-amber-400" />
          <span>Privilèges VFP</span>
        </button>
      </div>

      {clientActiveTab === 'products' ? (
        <ClientProductCatalog storeUid={storeUid} storeName={currentStore.name} />
      ) : clientActiveTab === 'vfp-gifts' ? (
        <StoreClientGiftsCatalog
          storeUid={storeUid}
          storeName={currentStore.name}
          catalogMode="vfp"
        />
      ) : (
        <StoreClientGiftsCatalog
          storeUid={storeUid}
          storeName={currentStore.name}
          catalogMode="standard"
        />
      )}
    </div>
  );

  // If citizen or unauthenticated visitor, show the loyalty banner and client storefront directly
  if (!isOwnerOrAdmin) {
    return <div className="pt-6">{renderClientStorefront()}</div>;
  }

  // If merchant owner or admin: show modern management control card & tabs
  return (
    <div className="space-y-6 pt-4">
      {/* Management Control Header & Tabs */}
      <div className="bg-card rounded-2xl border border-border/80 shadow-xs overflow-hidden">
        {/* Top Header info */}
        <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-muted/30 border-b border-border/60">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <StoreIcon className="size-5 text-primary" />
                <span>Espace Gestion Commerce</span>
              </h2>
              {store.status === 'REVOKED' ? (
                <Badge
                  variant="destructive"
                  className="gap-1.5 text-xs py-0.5 px-2.5 font-semibold"
                >
                  <Ban className="size-3.5" />
                  <span>Partenariat révoqué</span>
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="gap-1.5 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 text-xs py-0.5 px-2.5 font-semibold"
                >
                  <ShieldCheck className="size-3.5" />
                  {role === 'ADMIN' ? 'Accès Administrateur' : 'Propriétaire du commerce'}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {store.status === 'REVOKED'
                ? `Ce commerce a été révoqué du programme d'animation locale. Les opérations sont suspendues.`
                : `Pilotez le catalogue d'articles, les cadeaux fidélité, le barème de points et l'encaissement de ${store.name}.`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant={viewMode === 'client' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleTabChange(viewMode === 'client' ? 'merchant' : 'client')}
              className="h-8 text-xs gap-1.5 cursor-pointer"
            >
              <Eye className="size-3.5" />
              <span>{viewMode === 'client' ? 'Quitter aperçu' : 'Aperçu client'}</span>
            </Button>

            {store.status !== 'REVOKED' && (
              <a
                href={ROUTES.storeScan(storeUid)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors"
              >
                <QrCode className="size-3.5" />
                <span>Pass Caisse & Scan</span>
              </a>
            )}
          </div>
        </div>

        {store.status === 'REVOKED' && (
          <div className="p-3.5 bg-destructive/10 border-b border-destructive/20 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>
              Ce commerce est neutralisé (statut REVOKED) : les modifications de catalogue,
              d'horaires et les encaissements sont désactivés.
            </span>
          </div>
        )}

        {/* Modern Segmented Navigation Tabs Slider */}
        <div className="px-3 sm:px-4 py-2 bg-background">
          <HorizontalSlider
            as="nav"
            ariaLabel="Modes de gestion du commerce"
            contentClassName="flex items-center gap-1.5 py-1"
          >
            <button
              ref={(el) => {
                tabRefs.current.orders = el;
              }}
              type="button"
              onClick={() => handleTabChange('orders')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'orders'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <ClipboardList className="size-4 shrink-0" />
              <span>Commandes</span>
              {pendingOrdersCount > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-5 h-4 px-1.5 rounded-full text-[10px] font-bold ${
                    viewMode === 'orders'
                      ? 'bg-primary-foreground text-primary'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {pendingOrdersCount}
                </span>
              )}
            </button>

            <button
              ref={(el) => {
                tabRefs.current.merchant = el;
              }}
              type="button"
              onClick={() => handleTabChange('merchant')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'merchant'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <Package className="size-4 shrink-0" />
              <span>Articles & Stock</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.offers = el;
              }}
              type="button"
              onClick={() => handleTabChange('offers')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'offers'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <Tag className="size-4 shrink-0" />
              <span>Offres &amp; Promos</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.gifts = el;
              }}
              type="button"
              onClick={() => handleTabChange('gifts')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'gifts'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <Gift className="size-4 shrink-0" />
              <span>Catalogue Cadeaux</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.loyalty = el;
              }}
              type="button"
              onClick={() => handleTabChange('loyalty')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'loyalty'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <Coins className="size-4 shrink-0" />
              <span>Barème Fidélité</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.profile = el;
              }}
              type="button"
              onClick={() => handleTabChange('profile')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'profile'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <Building2 className="size-4 shrink-0" />
              <span>Profil & Horaires</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.benchmark = el;
              }}
              type="button"
              onClick={() => handleTabChange('benchmark')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'benchmark'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <BarChart3 className="size-4 shrink-0" />
              <span>Benchmark &amp; Stats</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.profitability = el;
              }}
              type="button"
              onClick={() => handleTabChange('profitability')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'profitability'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <TrendingUp className="size-4 shrink-0" />
              <span>Rentabilité</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.scan = el;
              }}
              type="button"
              onClick={() => handleTabChange('scan')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                viewMode === 'scan'
                  ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <QrCode className="size-4 shrink-0" />
              <span>Scanner Caisse</span>
            </button>
          </HorizontalSlider>
        </div>
      </div>

      {/* Render selected view */}
      <React.Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        {viewMode === 'orders' && (
          <MerchantOrdersDashboard
            store={currentStore}
            onPendingCountChange={setPendingOrdersCount}
          />
        )}

        {viewMode === 'merchant' && (
          <MerchantCatalogDashboard storeUid={storeUid} storeName={store.name} />
        )}

        {viewMode === 'offers' && (
          <MerchantOffersDashboard storeUid={storeUid} storeName={store.name} />
        )}

        {viewMode === 'gifts' && (
          <MerchantGiftsDashboard storeUid={storeUid} storeName={store.name} />
        )}

        {viewMode === 'loyalty' && (
          <MerchantLoyaltyRateCard storeUid={storeUid} storeName={currentStore.name} />
        )}

        {viewMode === 'profile' && (
          <MerchantStoreProfileForm
            store={currentStore}
            onStoreUpdated={(updated) => setCurrentStore((prev) => ({ ...prev, ...updated }))}
          />
        )}

        {viewMode === 'benchmark' && (
          <MerchantBenchmarkDashboard
            storeUid={storeUid}
            storeName={currentStore.name}
            storeCategory={currentStore.category}
            isRevoked={currentStore.status === 'REVOKED'}
          />
        )}

        {viewMode === 'profitability' && (
          <MerchantProfitabilityDashboard storeUid={storeUid} storeName={currentStore.name} />
        )}

        {viewMode === 'scan' && (
          <MerchantLoyaltyScanner storeUid={storeUid} storeName={currentStore.name} />
        )}
      </React.Suspense>

      {viewMode === 'client' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
            <span className="flex items-center gap-1.5">
              <Eye className="size-4" />
              Vous prévisualisez la vitrine telle qu'elle apparaît pour vos clients citoyens.
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleTabChange('merchant')}
              className="h-7 text-xs gap-1 text-primary hover:bg-primary/20 cursor-pointer"
            >
              <Undo2 className="size-3.5" />
              <span>Retour à la gestion</span>
            </Button>
          </div>
          {renderClientStorefront()}
        </div>
      )}
    </div>
  );
}

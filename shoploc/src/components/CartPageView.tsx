import * as React from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductImage } from '@/components/ProductImage';
import { GiftImage } from '@/components/GiftImage';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/lib/auth';
import { getStoreById, getStoreProducts, createOrder, previewOrderOffers } from '@/lib/api';
import { ROUTES } from '@/config/routes';
import type { Store } from '@/types/store';
import type { OfferEvaluationResult } from '@/types/offer';
import {
  ShoppingBag,
  Store as StoreIcon,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  PackageOpen,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  LogIn,
  Lock,
  Coins,
  Gift,
  Tag,
} from 'lucide-react';

interface StoreInfoMap {
  [storeUid: string]: {
    address?: string;
    loading: boolean;
  };
}

interface StockIssue {
  productUid: string;
  storeUid: string;
  productName: string;
  availableStock: number;
  requestedQty: number;
}

export function CartPageView() {
  const [mounted, setMounted] = React.useState(false);
  const { isAuthenticated, user, token } = useAuth();
  const {
    groupedByStore,
    totalItemCount,
    totalPrice,
    totalPointsCost,
    storeCount,
    isEmpty,
    updateQuantity,
    removeItem,
    clearStore,
    clear,
  } = useCart();

  const [storeDetails, setStoreDetails] = React.useState<StoreInfoMap>({});
  const [isValidating, setIsValidating] = React.useState(false);
  const [stockIssues, setStockIssues] = React.useState<StockIssue[]>([]);
  const [validatedSuccess, setValidatedSuccess] = React.useState(false);
  const [authRequiredPrompt, setAuthRequiredPrompt] = React.useState(false);
  const [orderCreationError, setOrderCreationError] = React.useState<string | null>(null);
  const [offerPreview, setOfferPreview] = React.useState<OfferEvaluationResult | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || !isAuthenticated || groupedByStore.length === 0) {
      setOfferPreview(null);
      return;
    }
    const productItems = groupedByStore.flatMap((group) =>
      group.items
        .filter((item) => (item.itemType ?? 'PRODUCT') === 'PRODUCT')
        .map((item) => ({
          storeUid: group.storeUid,
          storeName: group.storeName,
          productUid: item.productUid,
          productName: item.name,
          unitPrice: item.price,
          quantity: item.quantity,
          itemType: item.itemType ?? 'PRODUCT',
        }))
    );
    if (productItems.length === 0) {
      setOfferPreview(null);
      return;
    }
    let cancelled = false;
    previewOrderOffers({ items: productItems }, token ?? undefined)
      .then((res) => {
        if (!cancelled) setOfferPreview(res);
      })
      .catch(() => {
        if (!cancelled) setOfferPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mounted, isAuthenticated, groupedByStore, token]);

  // Fetch store addresses for Click & Collect pickup points
  React.useEffect(() => {
    if (!mounted || groupedByStore.length === 0) return;

    groupedByStore.forEach((group) => {
      if (storeDetails[group.storeUid]) return;

      setStoreDetails((prev) => ({
        ...prev,
        [group.storeUid]: { loading: true },
      }));

      getStoreById(group.storeUid)
        .then((store: Store) => {
          setStoreDetails((prev) => ({
            ...prev,
            [group.storeUid]: {
              address: store.address || undefined,
              loading: false,
            },
          }));
        })
        .catch(() => {
          setStoreDetails((prev) => ({
            ...prev,
            [group.storeUid]: {
              address: undefined,
              loading: false,
            },
          }));
        });
    });
  }, [mounted, groupedByStore]);

  // Real-time stock validation check & order lock creation
  const handleValidateCart = async () => {
    // 1. Enforce authentication: user must be logged in to order (RBAC)
    if (!isAuthenticated || !token) {
      setAuthRequiredPrompt(true);
      return;
    }

    setAuthRequiredPrompt(false);
    setOrderCreationError(null);
    setIsValidating(true);
    setStockIssues([]);

    const storeWithGiftOnly = groupedByStore.find((group) => {
      const hasGift = group.items.some((i) => i.itemType === 'GIFT');
      const hasPaidProduct = group.items.some((i) => (i.itemType ?? 'PRODUCT') === 'PRODUCT');
      return hasGift && !hasPaidProduct;
    });
    if (storeWithGiftOnly) {
      setOrderCreationError(
        `Impossible de prendre un cadeau chez ${storeWithGiftOnly.storeName} sans acheter d'article chez lui.`
      );
      setIsValidating(false);
      return;
    }

    try {
      const issues: StockIssue[] = [];

      for (const group of groupedByStore) {
        const productItems = group.items.filter((i) => (i.itemType ?? 'PRODUCT') === 'PRODUCT');
        if (productItems.length === 0) continue;
        try {
          const liveProducts = await getStoreProducts(group.storeUid);
          const liveMap = new Map(liveProducts.map((p) => [p.uid, p]));

          for (const item of productItems) {
            const liveProduct = liveMap.get(item.productUid);
            if (!liveProduct) {
              issues.push({
                productUid: item.productUid,
                storeUid: item.storeUid,
                productName: item.name,
                availableStock: 0,
                requestedQty: item.quantity,
              });
            } else if (liveProduct.stockQuantity < item.quantity) {
              issues.push({
                productUid: item.productUid,
                storeUid: item.storeUid,
                productName: item.name,
                availableStock: liveProduct.stockQuantity,
                requestedQty: item.quantity,
              });
              // Auto update maxStock in cart
              updateQuantity(
                item.productUid,
                item.storeUid,
                Math.max(1, liveProduct.stockQuantity)
              );
            }
          }
        } catch {
          // If store products cannot be reached, allow proceeding if local stock holds
        }
      }

      if (issues.length > 0) {
        setStockIssues(issues);
        setValidatedSuccess(false);
        return;
      }

      // Stock is validated! Now create the order in Sales Service to lock amounts
      const orderPayloadItems = groupedByStore.flatMap((group) =>
        group.items.map((item) => ({
          storeUid: item.storeUid,
          storeName: item.storeName || 'Boutique partenaire',
          productUid: item.productUid,
          productName: item.name,
          unitPrice: item.itemType === 'GIFT' ? 0 : item.price,
          quantity: item.quantity,
          itemType: item.itemType ?? 'PRODUCT',
        }))
      );

      const createdOrder = await createOrder(
        {
          items: orderPayloadItems,
          clientCode: user?.clientCode || null,
          customerEmail: user?.email || null,
        },
        token
      );

      setValidatedSuccess(true);

      // Forward to checkout summary & payment screen using route path /checkout/:id (like /stores/:id)
      setTimeout(() => {
        window.location.href = ROUTES.checkout.detail(createdOrder.uid);
      }, 1000);
    } catch (err: unknown) {
      setValidatedSuccess(false);
      setOrderCreationError(
        err instanceof Error
          ? err.message
          : 'Impossible de créer la commande. Veuillez vérifier votre connexion et réessayer.'
      );
    } finally {
      setIsValidating(false);
    }
  };

  // SSR skeleton
  if (!mounted) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-muted rounded w-1/3" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-40 bg-muted rounded-xl" />
            <div className="h-40 bg-muted rounded-xl" />
          </div>
          <div className="h-64 bg-muted rounded-xl" />
        </div>
      </div>
    );
  }

  // Empty Cart State
  if (isEmpty || totalItemCount === 0) {
    return (
      <div className="py-16 text-center space-y-5 max-w-md mx-auto">
        <div className="size-20 rounded-full bg-muted/60 flex items-center justify-center mx-auto text-muted-foreground">
          <PackageOpen className="size-10 stroke-1" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-foreground">Votre panier est vide</h2>
          <p className="text-sm text-muted-foreground">
            Vous n'avez pas encore sélectionné d'articles pour votre commande Click & Collect.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            variant="default"
            onClick={() => {
              window.location.href = ROUTES.catalog.path;
            }}
            className="w-full sm:w-auto gap-2"
          >
            <ShoppingBag className="size-4" />
            <span>Parcourir le catalogue</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              window.location.href = ROUTES.stores.path;
            }}
            className="w-full sm:w-auto gap-2"
          >
            <StoreIcon className="size-4" />
            <span>Découvrir les commerces</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header breadcrumb & summary banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2.5">
            <ShoppingBag className="size-6 text-primary" />
            <span>Mon Panier Click & Collect</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {totalItemCount} article{totalItemCount > 1 ? 's' : ''} à retirer dans {storeCount}{' '}
            commerce{storeCount > 1 ? 's' : ''} partenaire{storeCount > 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              window.location.href = ROUTES.catalog.path;
            }}
            className="text-xs gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            <span>Poursuivre mes achats</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (confirm('Êtes-vous sûr de vouloir vider l’ensemble de votre panier ?')) {
                clear();
              }
            }}
            className="text-xs gap-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40"
          >
            <Trash2 className="size-3.5" />
            <span>Vider le panier</span>
          </Button>
        </div>
      </div>

      {/* Stock issue alerts */}
      {stockIssues.length > 0 && (
        <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs space-y-2 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 text-destructive shrink-0" />
            <span>Disponibilité modifiée pour certains articles</span>
          </div>
          <ul className="list-disc list-inside space-y-1 pl-1 text-muted-foreground dark:text-destructive-foreground">
            {stockIssues.map((issue) => (
              <li key={`${issue.storeUid}-${issue.productUid}`}>
                <strong>{issue.productName}</strong> :{' '}
                {issue.availableStock === 0 ? (
                  <span className="text-destructive font-medium">
                    Actuellement en rupture de stock
                  </span>
                ) : (
                  <span>Seulement {issue.availableStock} disponible(s) (quantité ajustée)</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Validated success banner */}
      {validatedSuccess && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 font-medium">
            <CheckCircle2 className="size-5 text-emerald-500 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Disponibilité des stocks confirmée !</p>
              <p className="text-[11px] text-muted-foreground dark:text-emerald-400/80">
                Vos articles sont prêts à être réservés pour le Click & Collect.
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-600 text-white font-semibold">Stocks vérifiés</Badge>
        </div>
      )}

      {/* Main Grid: 2/3 Store groups, 1/3 Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left column: Stores and Items */}
        <div className="lg:col-span-2 space-y-6">
          {groupedByStore.map((group) => {
            const storeInfo = storeDetails[group.storeUid];

            return (
              <Card
                key={group.storeUid}
                className="overflow-hidden border-border bg-card rounded-xl shadow-xs"
              >
                {/* Store Header */}
                <CardHeader className="bg-muted/40 p-4 border-b border-border flex flex-row items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <StoreIcon className="size-4 text-primary shrink-0" />
                      <a
                        href={ROUTES.storeDetail(group.storeUid)}
                        className="font-bold text-base text-foreground hover:underline truncate"
                      >
                        {group.storeName}
                      </a>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                        Click & Collect
                      </Badge>
                    </div>

                    {storeInfo?.address && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                        <MapPin className="size-3 text-muted-foreground shrink-0" />
                        <span>Retrait : {storeInfo.address}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {(() => {
                      const storeOffers =
                        offerPreview?.appliedOffers.filter((o) => o.storeUid === group.storeUid) ??
                        [];
                      const storeDiscount = storeOffers.reduce(
                        (sum, o) => sum + (o.discountAmount || 0),
                        0
                      );
                      const storeFinal = Math.max(0, group.subtotal - storeDiscount);
                      return storeDiscount > 0 ? (
                        <div className="text-right">
                          <span className="text-[11px] line-through text-muted-foreground font-mono block">
                            {group.subtotal.toFixed(2)} €
                          </span>
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">
                            {storeFinal.toFixed(2)} €
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm font-bold text-primary font-mono whitespace-nowrap">
                          {group.subtotal.toFixed(2)} €
                        </span>
                      );
                    })()}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        if (confirm(`Retirer tous les articles de ${group.storeName} ?`)) {
                          clearStore(group.storeUid);
                        }
                      }}
                      title="Vider les articles de cette boutique"
                      aria-label={`Vider les articles de ${group.storeName}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </CardHeader>

                {/* Items list */}
                <CardContent className="p-0 divide-y divide-border/60">
                  {group.items.map((item) => {
                    const isGift = item.itemType === 'GIFT';
                    const isIssue = stockIssues.some(
                      (si) => si.productUid === item.productUid && si.storeUid === item.storeUid
                    );
                    const storeOffers =
                      offerPreview?.appliedOffers.filter((o) => o.storeUid === group.storeUid) ??
                      [];
                    const itemDiscounts = isGift
                      ? []
                      : storeOffers.filter(
                          (o) => o.targetProductUid === item.productUid && o.discountAmount > 0
                        );
                    const itemDiscountTotal = itemDiscounts.reduce(
                      (sum, o) => sum + o.discountAmount,
                      0
                    );
                    const lineRawTotal = item.price * item.quantity;
                    const lineFinalTotal = Math.max(0, lineRawTotal - itemDiscountTotal);

                    return (
                      <div
                        key={`${item.storeUid}-${item.productUid}-${item.itemType ?? 'PRODUCT'}`}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                          isIssue ? 'bg-destructive/5' : 'hover:bg-muted/10'
                        }`}
                      >
                        {/* Thumbnail & Title */}
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <div className="size-16 rounded-lg bg-muted overflow-hidden shrink-0 border border-border">
                            {isGift ? (
                              <GiftImage
                                storeUid={item.storeUid}
                                giftUid={item.productUid}
                                imageUrl={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ProductImage
                                storeUid={item.storeUid}
                                productUid={item.productUid}
                                imageUrl={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>

                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-sm text-foreground truncate">
                                {item.name}
                              </h4>
                              {isGift && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] px-1.5 py-0 h-4 gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                >
                                  <Gift className="size-2.5" />
                                  Cadeau fidélité
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground font-mono">
                              {item.price.toFixed(2)} € / unité
                              {isGift &&
                                typeof item.pointsCost === 'number' &&
                                ` · ${item.pointsCost} pts`}
                            </p>
                            {item.maxStock !== undefined && (
                              <p className="text-[11px] text-muted-foreground">
                                Stock disponible : {item.maxStock}
                              </p>
                            )}
                            {itemDiscounts.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {itemDiscounts.map((offer) => (
                                  <Badge
                                    key={offer.offerUid}
                                    className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[10px] px-2 py-0.5 font-semibold"
                                  >
                                    <Tag className="size-2.5" />
                                    <span>
                                      {offer.title} (-{offer.discountAmount.toFixed(2)} €)
                                    </span>
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Quantity Controls & Line Total */}
                        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                          {/* Stepper +/- */}
                          <div className="inline-flex items-center rounded-lg border border-border bg-background shadow-2xs p-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 rounded"
                              onClick={() =>
                                updateQuantity(
                                  item.productUid,
                                  item.storeUid,
                                  item.quantity - 1,
                                  item.itemType
                                )
                              }
                              disabled={item.quantity <= 1}
                              aria-label="Diminuer la quantité"
                            >
                              <Minus className="size-3.5" />
                            </Button>
                            <span className="w-8 text-center text-xs font-semibold font-mono">
                              {item.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 rounded"
                              onClick={() =>
                                updateQuantity(
                                  item.productUid,
                                  item.storeUid,
                                  item.quantity + 1,
                                  item.itemType
                                )
                              }
                              disabled={
                                item.maxStock !== undefined && item.quantity >= item.maxStock
                              }
                              aria-label="Augmenter la quantité"
                            >
                              <Plus className="size-3.5" />
                            </Button>
                          </div>

                          {/* Line Subtotal */}
                          <div className="w-24 text-right">
                            {itemDiscountTotal > 0 ? (
                              <>
                                <span className="text-[11px] line-through text-muted-foreground font-mono block">
                                  {lineRawTotal.toFixed(2)} €
                                </span>
                                <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 font-mono block">
                                  {lineFinalTotal.toFixed(2)} €
                                </span>
                              </>
                            ) : (
                              <span className="font-bold text-sm text-foreground font-mono block">
                                {lineRawTotal.toFixed(2)} €
                              </span>
                            )}
                            {isGift && typeof item.pointsCost === 'number' && (
                              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono">
                                {item.pointsCost * item.quantity} pts
                              </span>
                            )}
                          </div>

                          {/* Delete Item button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() =>
                              removeItem(item.productUid, item.storeUid, item.itemType)
                            }
                            title="Supprimer l'article"
                            aria-label={`Supprimer ${item.name}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Right column: Sticky Checkout Summary Card */}
        <div className="lg:sticky lg:top-20 space-y-4">
          <Card className="border-border bg-card rounded-xl shadow-xs">
            <CardHeader className="p-5 pb-4 border-b border-border">
              <CardTitle className="text-base font-bold text-foreground">
                Récapitulatif de commande
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Vérification et validation de vos paniers locaux
              </CardDescription>
            </CardHeader>

            <CardContent className="p-5 space-y-3.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Nombre d'articles</span>
                <span className="font-semibold text-foreground font-mono">{totalItemCount}</span>
              </div>

              <div className="flex items-center justify-between text-muted-foreground">
                <span>Commerces partenaires</span>
                <span className="font-semibold text-foreground font-mono">{storeCount}</span>
              </div>

              <div className="flex items-center justify-between text-muted-foreground">
                <span>Retrait en boutique</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Gratuit (Click & Collect)
                </span>
              </div>

              {offerPreview && offerPreview.appliedOffers.length > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1.5">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    Offres appliquées automatiquement
                  </p>
                  {offerPreview.appliedOffers.map((offer) => (
                    <div
                      key={`${offer.offerUid}-${offer.storeUid}`}
                      className="flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-300"
                    >
                      <span className="truncate pr-2">
                        {offer.title}
                        {offer.targetProductName ? ` (sur ${offer.targetProductName})` : ''}
                        {offer.freeProductName ? ` (${offer.freeProductName} offert)` : ''}
                      </span>
                      <span className="font-mono font-semibold shrink-0">
                        {offer.discountAmount > 0
                          ? `-${offer.discountAmount.toFixed(2)} €`
                          : 'Offert'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {offerPreview && offerPreview.totalDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Remise promotions</span>
                  <span className="font-mono">-{offerPreview.totalDiscount.toFixed(2)} €</span>
                </div>
              )}

              <div className="pt-3 border-t border-border flex items-center justify-between text-base">
                <span className="font-bold text-foreground">Total à régler</span>
                <span className="font-extrabold text-primary font-mono text-lg">
                  {(offerPreview ? offerPreview.finalTotal : totalPrice).toFixed(2)} €
                </span>
              </div>

              {totalPointsCost > 0 && (
                <div className="flex items-center justify-between text-xs text-amber-600 dark:text-amber-400">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Coins className="size-3.5" />
                    Points en attente de débit
                  </span>
                  <span className="font-bold font-mono">{totalPointsCost} pts</span>
                </div>
              )}

              {/* Authentication gate warning */}
              {(!isAuthenticated || authRequiredPrompt) && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg space-y-2">
                  <div className="flex items-start gap-2 text-amber-700 dark:text-amber-400 font-medium">
                    <Lock className="size-4 shrink-0 mt-0.5" />
                    <span>Connexion obligatoire</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Vous devez vous connecter à votre compte client pour valider la commande et
                    réserver vos produits.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 text-xs h-8 border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/10"
                    onClick={() => {
                      window.location.href = `${ROUTES.login.path}?redirect=${encodeURIComponent(ROUTES.cart.path)}`;
                    }}
                  >
                    <LogIn className="size-3.5" />
                    <span>Se connecter pour commander</span>
                  </Button>
                </div>
              )}

              {/* Order creation error */}
              {orderCreationError && (
                <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg text-destructive text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="size-3.5" />
                    <span>Erreur de validation</span>
                  </div>
                  <p>{orderCreationError}</p>
                </div>
              )}

              {/* Order creation success */}
              {validatedSuccess && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 animate-pulse" />
                  <span>Commande créée avec succès ! Redirection vers le règlement...</span>
                </div>
              )}
            </CardContent>

            <CardFooter className="p-5 pt-4 flex flex-col gap-3.5">
              {!isAuthenticated ? (
                <Button
                  type="button"
                  className="w-full gap-2 text-sm h-10 shadow-xs"
                  onClick={() => {
                    window.location.href = `${ROUTES.login.path}?redirect=${encodeURIComponent(ROUTES.cart.path)}`;
                  }}
                >
                  <LogIn className="size-4" />
                  <span>Se connecter pour valider</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full gap-2 text-sm h-10 shadow-xs"
                  onClick={handleValidateCart}
                  disabled={isValidating || validatedSuccess}
                >
                  {isValidating ? (
                    <>
                      <RefreshCw className="size-4 animate-spin" />
                      <span>Validation & réservation...</span>
                    </>
                  ) : validatedSuccess ? (
                    <>
                      <CheckCircle2 className="size-4 text-emerald-500" />
                      <span>Commande validée</span>
                    </>
                  ) : (
                    <>
                      <span>Valider mon panier</span>
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground text-center">
                <ShieldCheck className="size-3.5 text-emerald-500" />
                <span>Paiement sécurisé et retrait garanti chez vos commerçants</span>
              </div>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}

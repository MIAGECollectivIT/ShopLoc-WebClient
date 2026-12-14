import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ProductImage';
import { CatalogItemCard, CatalogStockBadge } from '@/components/CatalogItemCard';
import {
  ProductPriceSlot,
  ProductPromoBadges,
  getProductOfferSummary,
} from '@/components/ProductPromoBadges';
import { CatalogPaginationBar } from '@/components/CatalogPaginationBar';
import { getStores, getGlobalProductsPage, getStoreOffers } from '@/lib/api';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import type { Store } from '@/types/store';
import type { StoreOffer } from '@/types/offer';
import { type GlobalCatalogProduct, getStockStatus } from '@/types/product';
import { useCart } from '@/hooks/useCart';
import { ROUTES } from '@/config/routes';
import {
  ShoppingBag,
  Search,
  Package,
  AlertCircle,
  Plus,
  Minus,
  Check,
  Store as StoreIcon,
  ExternalLink,
} from 'lucide-react';

function ProductSkeletonGrid({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="border border-border rounded-xl p-4 space-y-3 bg-card animate-pulse"
        >
          <div className="aspect-4/3 bg-muted rounded-lg" />
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-1/2" />
          <div className="h-9 bg-muted rounded" />
        </div>
      ))}
    </div>
  );
}

export function GlobalProductCatalog() {
  const { addItem, items: cartItems } = useCart();
  const [stores, setStores] = React.useState<Store[]>([]);
  const [offersByStore, setOffersByStore] = React.useState<Record<string, StoreOffer[]>>({});
  const fetchedOfferStoresRef = React.useRef<Set<string>>(new Set());
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedStoreId, setSelectedStoreId] = React.useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<'default' | 'price-asc' | 'price-desc' | 'name'>(
    'default'
  );

  // Cart quantities per product uid
  const [quantities, setQuantities] = React.useState<Record<string, number>>({});
  const [justAddedUid, setJustAddedUid] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Debounce search input by 300ms
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load partner stores once for filter dropdown
  React.useEffect(() => {
    let isMounted = true;
    getStores()
      .then((fetchedStores) => {
        if (isMounted) setStores(fetchedStores);
      })
      .catch(() => {
        // Non-blocking: catalog pagination still works without dropdown list
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const filterKey = React.useMemo(
    () =>
      JSON.stringify({
        query: debouncedSearch,
        storeUid: selectedStoreId,
        inStockOnly,
        sort: sortBy,
      }),
    [debouncedSearch, selectedStoreId, inStockOnly, sortBy]
  );

  const fetchProductsPage = React.useCallback(
    (targetPage: number, targetSize: number) =>
      getGlobalProductsPage({
        page: targetPage,
        size: targetSize,
        storeUid: selectedStoreId !== 'ALL' ? selectedStoreId : undefined,
        query: debouncedSearch || undefined,
        inStockOnly,
        sort: sortBy,
      }),
    [selectedStoreId, debouncedSearch, inStockOnly, sortBy]
  );

  const handlePageLoaded = React.useCallback((batch: GlobalCatalogProduct[]) => {
    if (batch.length === 0) return;

    // Initialize default quantities only for newly loaded products
    setQuantities((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const product of batch) {
        if (next[product.uid] === undefined) {
          next[product.uid] = product.stockQuantity > 0 ? 1 : 0;
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    // Lazily fetch active offers only for stores seen for the first time
    const missingStoreUids = Array.from(
      new Set(
        batch
          .map((p) => p.storeUid)
          .filter((uid) => Boolean(uid) && !fetchedOfferStoresRef.current.has(uid))
      )
    );
    if (missingStoreUids.length === 0) return;

    for (const uid of missingStoreUids) {
      fetchedOfferStoresRef.current.add(uid);
    }

    void Promise.all(
      missingStoreUids.map(async (uid) => ({
        uid,
        offers: await getStoreOffers(uid, false).catch(() => [] as StoreOffer[]),
      }))
    ).then((entries) => {
      setOffersByStore((prev) => {
        const next = { ...prev };
        for (const entry of entries) {
          next[entry.uid] = entry.offers;
        }
        return next;
      });
    });
  }, []);

  const {
    items: products,
    page,
    rowsPerPage,
    pageSize,
    totalElements,
    totalPages,
    isLoading,
    error,
    setPage,
    setRowsPerPage,
    retry,
  } = usePaginatedList<GlobalCatalogProduct>({
    fetchPage: fetchProductsPage,
    filterKey,
    onPageLoaded: handlePageLoaded,
  });

  const handleBottomPageChange = React.useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [setPage]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedStoreId !== 'ALL' || inStockOnly || sortBy !== 'default';

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedStoreId('ALL');
    setInStockOnly(false);
    setSortBy('default');
  };

  const handleQuantityChange = (productUid: string, delta: number, maxStock: number) => {
    setQuantities((prev) => {
      const current = prev[productUid] || 1;
      const next = Math.max(1, Math.min(maxStock, current + delta));
      return { ...prev, [productUid]: next };
    });
  };

  const handleAddToCart = (product: GlobalCatalogProduct, remainingStock: number) => {
    const qty = Math.min(remainingStock, quantities[product.uid] || 1);
    if (qty <= 0 || product.stockQuantity <= 0) return;

    const res = addItem({
      productUid: product.uid,
      storeUid: product.storeUid,
      storeName: product.storeName,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      quantity: qty,
      maxStock: product.stockQuantity,
    });

    if (res.success) {
      setJustAddedUid(product.uid);
      setTimeout(() => setJustAddedUid(null), 1200);
      setQuantities((prev) => ({ ...prev, [product.uid]: 1 }));
      setToastMessage(`${res.quantityAdded ?? qty} × "${product.name}" ajouté au panier !`);
    } else {
      setToastMessage(res.message || 'Article ajouté au panier !');
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  const showPaginationBars = !error && (totalElements > 0 || isLoading);

  return (
    <div className="space-y-6">
      {/* Toast alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-foreground text-background px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-medium animate-in fade-in slide-in-from-bottom-3 duration-200">
          <Check className="size-4 text-emerald-400" />
          <span>{toastMessage}</span>
          <a
            href="/cart"
            className="underline ml-2 text-primary-foreground hover:opacity-80 font-semibold"
          >
            Voir le panier
          </a>
        </div>
      )}

      {/* Filter and search toolbar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-muted/40 p-4 rounded-xl border border-border">
        {/* Search input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Rechercher un produit, un magasin..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 bg-background h-9 text-xs"
          />
        </div>

        {/* Store selector & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="h-9 text-xs px-2.5 py-1 rounded-md border border-border bg-background text-foreground shadow-xs focus:ring-1 focus:ring-ring outline-none"
            title="Filtrer par commerce"
          >
            <option value="ALL">Tous les commerces ({stores.length})</option>
            {stores.map((s) => (
              <option key={s.uid} value={s.uid}>
                {s.name}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant={inStockOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setInStockOnly((v) => !v)}
            className="h-9 text-xs gap-1.5"
          >
            <span
              className={`size-2 rounded-full ${inStockOnly ? 'bg-background' : 'bg-emerald-500'}`}
            />
            <span>En stock</span>
          </Button>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'default' | 'price-asc' | 'price-desc' | 'name')
            }
            className="h-9 text-xs px-2.5 py-1 rounded-md border border-border bg-background text-foreground shadow-xs focus:ring-1 focus:ring-ring outline-none"
            title="Trier"
          >
            <option value="default">Tri par défaut</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="name">Nom (A-Z)</option>
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="h-9 text-xs text-muted-foreground hover:text-foreground"
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      <div ref={listTopRef} className="space-y-6 scroll-mt-4">
        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel="produits"
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}

        {/* Grid */}
        {isLoading ? (
          <ProductSkeletonGrid count={pageSize} />
        ) : error ? (
          <div className="p-8 text-center bg-card border border-destructive/20 rounded-xl space-y-3">
            <AlertCircle className="size-8 text-destructive mx-auto" />
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={retry}>
              Réessayer
            </Button>
          </div>
        ) : products.length === 0 && !hasActiveFilters ? (
          <div className="p-12 text-center bg-card border border-border rounded-xl space-y-4">
            <Package className="size-10 text-muted-foreground mx-auto stroke-1" />
            <h3 className="text-base font-semibold text-foreground">
              Catalogue en cours d'alimentation
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Les commerçants partenaires n'ont pas encore publié d'articles pour la vente en ligne.
            </p>
            <a
              href="/stores"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <StoreIcon className="size-3.5" /> Découvrir les boutiques partenaires
            </a>
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center bg-card border border-border rounded-xl space-y-2">
            <Search className="size-8 text-muted-foreground mx-auto" />
            <h4 className="text-sm font-medium text-foreground">Aucun produit ne correspond</h4>
            <p className="text-xs text-muted-foreground">
              Ajustez vos filtres de recherche ou sélectionnez un autre commerce.
            </p>
            <Button variant="outline" size="sm" onClick={handleResetFilters}>
              Réinitialiser les filtres
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((product) => {
              const status = getStockStatus(product.stockQuantity);
              const inCartItem = cartItems.find(
                (i) => i.productUid === product.uid && i.storeUid === product.storeUid
              );
              const inCartQty = inCartItem?.quantity || 0;
              const remainingStock = Math.max(0, product.stockQuantity - inCartQty);
              const isAvailable = product.stockQuantity > 0;
              const isMaxInCart = isAvailable && remainingStock === 0;
              const selectedQty = Math.min(remainingStock || 1, quantities[product.uid] || 1);
              const storeOffers = offersByStore[product.storeUid] ?? [];
              const { productDiscounts, freeGiftOffers, directPromoPrice } = getProductOfferSummary(
                product,
                storeOffers
              );

              return (
                <CatalogItemCard
                  key={`${product.storeUid}-${product.uid}`}
                  media={
                    <ProductImage
                      storeUid={product.storeUid}
                      productUid={product.uid}
                      imageUrl={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      fallbackText="Visuel indisponible"
                    />
                  }
                  topRightBadge={
                    <CatalogStockBadge status={status} stock={product.stockQuantity} />
                  }
                  eyebrow={
                    <div className="space-y-1.5">
                      <a
                        href={ROUTES.storeDetail(product.storeUid)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline transition-colors"
                        title="Voir le magasin"
                      >
                        <StoreIcon className="size-3 text-primary" />
                        <span className="truncate max-w-[200px]">{product.storeName}</span>
                        <ExternalLink className="size-2.5 opacity-60" />
                      </a>
                      <ProductPromoBadges
                        productDiscounts={productDiscounts}
                        freeGiftOffers={freeGiftOffers}
                      />
                    </div>
                  }
                  title={product.name}
                  valueSlot={
                    <ProductPriceSlot price={product.price} directPromoPrice={directPromoPrice} />
                  }
                  description={product.description}
                  footer={
                    !isAvailable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled
                        className="w-full h-8 text-xs opacity-60 cursor-not-allowed"
                      >
                        Victime de son succès (Rupture)
                      </Button>
                    ) : isMaxInCart ? (
                      <div className="space-y-1">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled
                          className="w-full h-8 text-xs opacity-80 cursor-not-allowed gap-1.5 font-medium border border-border"
                        >
                          <Check className="size-3.5 text-emerald-600" />
                          <span>Stock max au panier ({inCartQty})</span>
                        </Button>
                        <p className="text-[10px] text-center text-muted-foreground">
                          Tout le stock disponible est dans votre panier
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-border bg-background shadow-xs p-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 rounded"
                              onClick={() => handleQuantityChange(product.uid, -1, remainingStock)}
                              disabled={selectedQty <= 1}
                              aria-label="Diminuer la quantité"
                            >
                              <Minus className="size-3.5" />
                            </Button>
                            <span className="w-8 text-center text-xs font-semibold font-mono">
                              {selectedQty}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 rounded"
                              onClick={() => handleQuantityChange(product.uid, 1, remainingStock)}
                              disabled={selectedQty >= remainingStock}
                              aria-label="Augmenter la quantité"
                            >
                              <Plus className="size-3.5" />
                            </Button>
                          </div>

                          <Button
                            type="button"
                            onClick={() => handleAddToCart(product, remainingStock)}
                            className={`flex-1 h-8 text-xs gap-1.5 shadow-xs transition-all ${
                              justAddedUid === product.uid
                                ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                                : ''
                            }`}
                          >
                            {justAddedUid === product.uid ? (
                              <>
                                <Check className="size-3.5 animate-in zoom-in-50" />
                                <span>Ajouté !</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="size-3.5" />
                                <span>Ajouter ({(product.price * selectedQty).toFixed(2)} €)</span>
                              </>
                            )}
                          </Button>
                        </div>
                        {inCartQty > 0 && (
                          <p className="text-[10px] text-muted-foreground flex items-center justify-between px-0.5">
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              ✓ {inCartQty} déjà au panier
                            </span>
                            <span>Reste {remainingStock} dispo</span>
                          </p>
                        )}
                      </div>
                    )
                  }
                />
              );
            })}
          </div>
        )}

        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel="produits"
            onPageChange={handleBottomPageChange}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>
    </div>
  );
}

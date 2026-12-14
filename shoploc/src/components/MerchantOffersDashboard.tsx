import * as React from 'react';
import {
  createStoreOffer,
  deleteStoreOffer,
  getStoreOffers,
  getStoreProducts,
  updateStoreOffer,
} from '@/lib/api/stores';
import type { OfferTargetProfile, OfferType, StoreOffer, StoreOfferRequest } from '@/types/offer';
import type { Product } from '@/types/product';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Crown,
  Gift,
  Percent,
  Plus,
  Tag,
  Trash2,
  Pencil,
  CheckCircle2,
  Users,
  X,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { LoadErrorState } from '@/components/ui/load-error-state';
import { getErrorMessage } from '@/lib/errors';

interface MerchantOffersDashboardProps {
  storeUid: string;
  storeName: string;
}

const EMPTY_FORM: StoreOfferRequest = {
  title: '',
  description: '',
  offerType: 'PERCENTAGE_DISCOUNT',
  discountValue: 10,
  freeProductUid: null,
  targetProductUid: null,
  minCartAmount: null,
  minItemsCount: null,
  targetProfile: 'ALL',
  active: true,
  startsAt: null,
  endsAt: null,
};

export function MerchantOffersDashboard({ storeUid, storeName }: MerchantOffersDashboardProps) {
  const [offers, setOffers] = React.useState<StoreOffer[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [hasLoadError, setHasLoadError] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [showForm, setShowForm] = React.useState(false);
  const [editingUid, setEditingUid] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<StoreOfferRequest>(EMPTY_FORM);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setHasLoadError(false);
    try {
      const [offersData, productsData] = await Promise.all([
        getStoreOffers(storeUid, true),
        getStoreProducts(storeUid),
      ]);
      setOffers(offersData);
      setProducts(productsData);
    } catch (err) {
      setHasLoadError(true);
      toast.fromError(err, 'Erreur lors du chargement des offres.', {
        id: `merchant-offers-load-error-${storeUid}`,
        action: { label: 'Réessayer', onClick: () => void loadData() },
      });
    } finally {
      setLoading(false);
    }
  }, [storeUid]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingUid(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEditForm = (offer: StoreOffer) => {
    setEditingUid(offer.uid);
    setForm({
      title: offer.title,
      description: offer.description ?? '',
      offerType: offer.offerType,
      discountValue: offer.discountValue ?? undefined,
      freeProductUid: offer.freeProductUid ?? null,
      targetProductUid: offer.targetProductUid ?? null,
      minCartAmount: offer.minCartAmount ?? null,
      minItemsCount: offer.minItemsCount ?? null,
      targetProfile: offer.targetProfile,
      active: offer.active,
      startsAt: offer.startsAt ?? null,
      endsAt: offer.endsAt ?? null,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: StoreOfferRequest = {
        ...form,
        title: form.title.trim(),
        description: form.description?.trim() || null,
        discountValue: form.offerType === 'FREE_PRODUCT' ? null : Number(form.discountValue || 0),
        freeProductUid: form.offerType === 'FREE_PRODUCT' ? form.freeProductUid || null : null,
        targetProductUid: form.offerType === 'FREE_PRODUCT' ? null : form.targetProductUid || null,
        minCartAmount:
          form.minCartAmount !== null &&
          form.minCartAmount !== undefined &&
          String(form.minCartAmount) !== ''
            ? Number(form.minCartAmount)
            : null,
        minItemsCount:
          form.minItemsCount !== null &&
          form.minItemsCount !== undefined &&
          String(form.minItemsCount) !== ''
            ? Number(form.minItemsCount)
            : null,
      };
      const wasEditing = Boolean(editingUid);
      if (editingUid) {
        await updateStoreOffer(storeUid, editingUid, payload);
      } else {
        await createStoreOffer(storeUid, payload);
      }
      setShowForm(false);
      setEditingUid(null);
      toast.success(
        wasEditing
          ? `Offre "${payload.title}" mise à jour avec succès.`
          : `Offre "${payload.title}" créée avec succès.`
      );
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Erreur lors de l'enregistrement de l'offre"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (offer: StoreOffer) => {
    try {
      await updateStoreOffer(storeUid, offer.uid, {
        title: offer.title,
        description: offer.description ?? null,
        offerType: offer.offerType,
        discountValue: offer.discountValue ?? null,
        freeProductUid: offer.freeProductUid ?? null,
        targetProductUid: offer.targetProductUid ?? null,
        minCartAmount: offer.minCartAmount ?? null,
        minItemsCount: offer.minItemsCount ?? null,
        targetProfile: offer.targetProfile,
        active: !offer.active,
        startsAt: offer.startsAt ?? null,
        endsAt: offer.endsAt ?? null,
      });
      toast.success(
        offer.active ? `Offre "${offer.title}" désactivée.` : `Offre "${offer.title}" activée.`
      );
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Impossible de modifier l'état de l'offre"));
    }
  };

  const handleDelete = async (offerUid: string) => {
    try {
      await deleteStoreOffer(storeUid, offerUid);
      toast.success('Offre supprimée avec succès.');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Impossible de supprimer l'offre"));
    }
  };

  const activeCount = offers.filter((o) => o.active).length;
  const vfpCount = offers.filter((o) => o.targetProfile === 'VFP_ONLY').length;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Offres configurées</p>
              <p className="text-2xl font-bold">{offers.length}</p>
            </div>
            <Tag className="size-8 text-primary/70" />
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Offres actives</p>
              <p className="text-2xl font-bold text-emerald-600">{activeCount}</p>
            </div>
            <CheckCircle2 className="size-8 text-emerald-500/70" />
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Ciblées VFP</p>
              <p className="text-2xl font-bold text-amber-600">{vfpCount}</p>
            </div>
            <Crown className="size-8 text-amber-500/70" />
          </CardContent>
        </Card>
      </div>

      {/* Header + Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Offres Click & Collect — {storeName}
          </h3>
          <p className="text-xs text-muted-foreground">
            Définissez des remises ou articles offerts appliqués automatiquement au panier selon les
            conditions et le profil client.
          </p>
        </div>
        <Button type="button" onClick={openCreateForm} className="gap-1.5 cursor-pointer">
          <Plus className="size-4" />
          <span>Nouvelle offre</span>
        </Button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold">
              {editingUid ? "Modifier l'offre" : 'Créer une offre promotionnelle'}
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowForm(false)}
              className="size-7 cursor-pointer"
            >
              <X className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Titre de l&apos;offre *</label>
                  <Input
                    required
                    maxLength={150}
                    placeholder="Ex: -15% dès 25€ ou Croissant offert"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Profil ciblé *</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.targetProfile}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        targetProfile: e.target.value as OfferTargetProfile,
                      }))
                    }
                  >
                    <option value="ALL">Tous les clients</option>
                    <option value="VFP_ONLY">Clients VFP uniquement</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Description</label>
                <Input
                  maxLength={1000}
                  placeholder="Détails visibles par les clients..."
                  value={form.description ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Type d&apos;avantage *</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.offerType}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, offerType: e.target.value as OfferType }))
                    }
                  >
                    <option value="PERCENTAGE_DISCOUNT">Réduction en pourcentage (%)</option>
                    <option value="FIXED_DISCOUNT">Réduction fixe (€)</option>
                    <option value="FREE_PRODUCT">Article offert (selon stock)</option>
                  </select>
                </div>

                {form.offerType === 'FREE_PRODUCT' ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Produit offert *</label>
                    <select
                      required
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={form.freeProductUid ?? ''}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, freeProductUid: e.target.value || null }))
                      }
                    >
                      <option value="">Sélectionner un produit du catalogue</option>
                      {products.map((p) => (
                        <option key={p.uid} value={p.uid}>
                          {p.name} (Stock : {p.stockQuantity})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">
                      Valeur de la remise ({form.offerType === 'PERCENTAGE_DISCOUNT' ? '%' : '€'}) *
                    </label>
                    <Input
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={form.offerType === 'PERCENTAGE_DISCOUNT' ? '100' : undefined}
                      value={form.discountValue ?? ''}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          discountValue: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              {form.offerType !== 'FREE_PRODUCT' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Portée de la remise *</label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={form.targetProductUid ? 'PRODUCT' : 'STORE'}
                      onChange={(e) => {
                        const mode = e.target.value;
                        setForm((f) => ({
                          ...f,
                          targetProductUid: mode === 'PRODUCT' ? (products[0]?.uid ?? null) : null,
                        }));
                      }}
                    >
                      <option value="STORE">Toute la boutique</option>
                      <option value="PRODUCT" disabled={products.length === 0}>
                        Un produit spécifique de la boutique
                      </option>
                    </select>
                  </div>

                  {form.targetProductUid && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Produit ciblé *</label>
                      <select
                        required
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        value={form.targetProductUid}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, targetProductUid: e.target.value || null }))
                        }
                      >
                        {products.map((p) => (
                          <option key={p.uid} value={p.uid}>
                            {p.name} ({p.price.toFixed(2)} €)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Montant minimum du panier (€)</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Optionnel (ex: 20.00)"
                    value={form.minCartAmount ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        minCartAmount: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Nombre minimum d&apos;articles</label>
                  <Input
                    type="number"
                    min="1"
                    placeholder="Optionnel (ex: 3)"
                    value={form.minItemsCount ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        minItemsCount: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                  className="cursor-pointer"
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={submitting} className="cursor-pointer">
                  {submitting
                    ? 'Enregistrement...'
                    : editingUid
                      ? 'Mettre à jour'
                      : "Créer l'offre"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : hasLoadError ? (
        <LoadErrorState
          title="Impossible de charger les offres promotionnelles"
          onRetry={() => void loadData()}
        />
      ) : offers.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Aucune offre promotionnelle configurée pour ce commerce.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => (
            <Card key={offer.uid} className="border-border/80">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{offer.title}</span>
                    {offer.targetProfile === 'VFP_ONLY' ? (
                      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 gap-1 text-[11px]">
                        <Crown className="size-3" />
                        VFP uniquement
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1 text-[11px]">
                        <Users className="size-3" />
                        Tous clients
                      </Badge>
                    )}
                    <Badge variant={offer.active ? 'default' : 'outline'} className="text-[11px]">
                      {offer.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  {offer.description && (
                    <p className="text-xs text-muted-foreground">{offer.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      {offer.offerType === 'FREE_PRODUCT' ? (
                        <>
                          <Gift className="size-3.5 text-emerald-600" />
                          Offert : {offer.freeProductName ?? 'Produit'} (stock :{' '}
                          {offer.freeProductStock ?? 0})
                        </>
                      ) : offer.offerType === 'PERCENTAGE_DISCOUNT' ? (
                        <>
                          <Percent className="size-3.5 text-primary" />-{offer.discountValue}%
                        </>
                      ) : (
                        <>
                          <Tag className="size-3.5 text-primary" />-{offer.discountValue} €
                        </>
                      )}
                    </span>
                    {offer.offerType !== 'FREE_PRODUCT' && (
                      <span>
                        •{' '}
                        {offer.targetProductName
                          ? `Sur : ${offer.targetProductName}`
                          : 'Toute la boutique'}
                      </span>
                    )}
                    {offer.minCartAmount != null && (
                      <span>• Panier min : {offer.minCartAmount} €</span>
                    )}
                    {offer.minItemsCount != null && (
                      <span>• Min {offer.minItemsCount} article(s)</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleToggleActive(offer)}
                    className="text-xs cursor-pointer"
                  >
                    {offer.active ? 'Désactiver' : 'Activer'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditForm(offer)}
                    title="Modifier"
                    className="size-8 cursor-pointer"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleDelete(offer.uid)}
                    title="Supprimer"
                    className="size-8 text-destructive hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

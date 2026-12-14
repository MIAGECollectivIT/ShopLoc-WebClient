import * as React from 'react';
import type { UserResponse } from '@/types/user';
import type { PartnerAccount, Store } from '@/types/store';
import { getPartners, getStores, patchStore, revokeAdminUser, revokeStore } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Ban, Check, Loader2, Mail, Search, Store as StoreIcon, Unlink, Users } from 'lucide-react';
import { LoadErrorState } from '@/components/ui/load-error-state';
import { toast } from '@/lib/toast';
import { getErrorMessage } from '@/lib/errors';

type StoreResolutionAction = 'REASSIGN' | 'REVOKE';

interface StoreResolution {
  action: StoreResolutionAction;
  targetPartnerId: string;
}

interface AdminRevokeUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserResponse | null;
  onSuccess: (revokedUser: UserResponse, summaryMessage: string) => void;
}

export function AdminRevokeUserModal({
  open,
  onOpenChange,
  user,
  onSuccess,
}: AdminRevokeUserModalProps) {
  const [activeStores, setActiveStores] = React.useState<Store[]>([]);
  const [partners, setPartners] = React.useState<PartnerAccount[]>([]);
  const [resolutions, setResolutions] = React.useState<Record<string, StoreResolution>>({});
  const [partnerSearch, setPartnerSearch] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [isLoadingData, setIsLoadingData] = React.useState(false);
  const [hasLoadError, setHasLoadError] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const loadSeqRef = React.useRef(0);

  const loadContext = React.useCallback(async () => {
    if (!user) return;
    const seq = ++loadSeqRef.current;
    setIsLoadingData(true);
    setHasLoadError(false);

    try {
      const [allStores, partnerList] = await Promise.all([
        getStores(false),
        getPartners(undefined, 100),
      ]);

      if (loadSeqRef.current !== seq) return;

      const userActiveStores = allStores.filter(
        (store) => store.ownerUid === user.id && store.status !== 'REVOKED'
      );
      const availablePartners = partnerList.filter((partner) => partner.publicId !== user.id);

      const defaultAction: StoreResolutionAction =
        availablePartners.length > 0 ? 'REASSIGN' : 'REVOKE';
      const initialResolutions: Record<string, StoreResolution> = {};
      for (const store of userActiveStores) {
        initialResolutions[store.uid] = {
          action: defaultAction,
          targetPartnerId: '',
        };
      }

      setActiveStores(userActiveStores);
      setPartners(availablePartners);
      setResolutions(initialResolutions);
    } catch (err) {
      if (loadSeqRef.current !== seq) return;
      setHasLoadError(true);
      toast.fromError(err, 'Impossible de charger les commerces actifs de cet utilisateur.', {
        id: 'admin-revoke-user-load-error',
        action: { label: 'Réessayer', onClick: () => void loadContext() },
      });
    } finally {
      if (loadSeqRef.current === seq) {
        setIsLoadingData(false);
      }
    }
  }, [user]);

  React.useEffect(() => {
    if (!open || !user) {
      return;
    }

    setReason('');
    setPartnerSearch('');
    setResolutions({});
    setActiveStores([]);
    void loadContext();

    return () => {
      loadSeqRef.current += 1;
    };
  }, [open, user, loadContext]);

  const filteredPartners = React.useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.companyName && p.companyName.toLowerCase().includes(q))
    );
  }, [partners, partnerSearch]);

  const partnerNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const p of partners) {
      map.set(p.publicId, p.name);
    }
    return map;
  }, [partners]);

  const setStoreResolution = (storeUid: string, next: Partial<StoreResolution>) => {
    setResolutions((prev) => ({
      ...prev,
      [storeUid]: {
        action: prev[storeUid]?.action ?? 'REASSIGN',
        targetPartnerId: prev[storeUid]?.targetPartnerId ?? '',
        ...next,
      },
    }));
  };

  const applyBulkAction = (action: StoreResolutionAction, targetPartnerId: string = '') => {
    setResolutions(() => {
      const next: Record<string, StoreResolution> = {};
      for (const store of activeStores) {
        next[store.uid] = {
          action,
          targetPartnerId: action === 'REASSIGN' ? targetPartnerId : '',
        };
      }
      return next;
    });
  };

  const allStoresResolved = React.useMemo(() => {
    if (activeStores.length === 0) return true;
    return activeStores.every((store) => {
      const res = resolutions[store.uid];
      if (!res) return false;
      if (res.action === 'REVOKE') return true;
      return Boolean(res.targetPartnerId);
    });
  }, [activeStores, resolutions]);

  const handleConfirm = async () => {
    if (!user || hasLoadError || !allStoresResolved) return;

    setIsSubmitting(true);

    try {
      const summaryParts: string[] = [];

      for (const store of activeStores) {
        const res = resolutions[store.uid];
        if (!res) continue;

        if (res.action === 'REASSIGN') {
          await patchStore(store.uid, { ownerUid: res.targetPartnerId });
          const targetName = partnerNameById.get(res.targetPartnerId) || res.targetPartnerId;
          summaryParts.push(`${store.name} -> réaffecté à ${targetName}`);
        } else {
          await revokeStore(store.uid);
          summaryParts.push(`${store.name} -> révoqué`);
        }
      }

      const storeResolutionSummary = summaryParts.length > 0 ? summaryParts.join(' ; ') : undefined;
      const revokedUser = await revokeAdminUser(user.id, {
        reason: reason.trim() || undefined,
        storeResolutionSummary,
      });

      const fullName = `${user.firstName} ${user.lastName}`.trim();
      const msg =
        activeStores.length > 0
          ? `Le compte de ${fullName} a été révoqué et ${activeStores.length} commerce${
              activeStores.length > 1 ? 's ont été traités' : ' a été traité'
            }.`
          : `Le compte de ${fullName} a été révoqué avec succès.`;

      onSuccess(revokedUser, msg);
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Une erreur est survenue lors de la révocation.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) return null;

  const fullName = `${user.firstName} ${user.lastName}`.trim();

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Ban className="size-5 shrink-0" />
            <span>Révoquer le compte utilisateur</span>
          </DialogTitle>
          <DialogDescription>
            Vous êtes sur le point de révoquer définitivement le compte de{' '}
            <strong className="text-foreground">{fullName}</strong> ({user.email}). L&apos;accès à
            la plateforme et ses sessions actives seront immédiatement bloqués.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1 overflow-y-auto pr-1 flex-1">
          {isLoadingData ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-primary" />
              <span className="text-xs">Vérification des commerces actifs associés...</span>
            </div>
          ) : hasLoadError ? (
            <LoadErrorState
              compact
              title="Vérification des commerces impossible"
              description="Impossible de vérifier les commerces rattachés à ce compte. La révocation est temporairement bloquée par sécurité."
              onRetry={() => void loadContext()}
            />
          ) : (
            <>
              {activeStores.length > 0 ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg border bg-muted/20 space-y-1">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Unlink className="size-3.5 text-destructive" />
                      Gestion obligatoire des commerces actifs ({activeStores.length} établissement
                      {activeStores.length > 1 ? 's' : ''})
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      Conformément aux règles de gestion (aucun commerce orphelin), chaque commerce
                      actif doit être soit réaffecté à un autre commerçant partenaire, soit révoqué
                      avant la révocation du compte.
                    </span>
                  </div>

                  {activeStores.length > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/70 bg-muted/10 text-xs">
                      <span className="text-muted-foreground font-medium">
                        Action groupée ({activeStores.length} commerces) :
                      </span>
                      <div className="flex items-center gap-2">
                        {partners.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[11px]"
                            onClick={() => applyBulkAction('REASSIGN', partners[0].publicId)}
                          >
                            Tout réaffecter à {partners[0].name}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px] text-destructive border-destructive/30 hover:bg-destructive/10"
                          onClick={() => applyBulkAction('REVOKE')}
                        >
                          Tout révoquer
                        </Button>
                      </div>
                    </div>
                  )}

                  {partners.length > 0 && (
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Filtrer les commerçants repreneurs par nom, enseigne ou email..."
                        value={partnerSearch}
                        onChange={(e) => setPartnerSearch(e.target.value)}
                        className="pl-8 text-xs h-8"
                      />
                    </div>
                  )}

                  <div className="space-y-3">
                    {activeStores.map((store, idx) => {
                      const current = resolutions[store.uid] ?? {
                        action: 'REASSIGN' as StoreResolutionAction,
                        targetPartnerId: '',
                      };
                      const selectedPartnerName = current.targetPartnerId
                        ? partnerNameById.get(current.targetPartnerId)
                        : null;

                      return (
                        <div key={store.uid} className="p-3 rounded-lg border bg-card space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="p-1.5 rounded-md bg-muted text-muted-foreground shrink-0">
                                <StoreIcon className="size-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-foreground truncate">
                                    {idx + 1}. {store.name}
                                  </span>
                                  {store.category && (
                                    <Badge variant="outline" className="text-[10px] py-0">
                                      {store.category}
                                    </Badge>
                                  )}
                                </div>
                                {store.address && (
                                  <p className="text-[11px] text-muted-foreground truncate">
                                    {store.address}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                type="button"
                                size="sm"
                                variant={current.action === 'REASSIGN' ? 'default' : 'outline'}
                                className="h-7 px-2.5 text-[11px]"
                                disabled={partners.length === 0}
                                onClick={() =>
                                  setStoreResolution(store.uid, { action: 'REASSIGN' })
                                }
                              >
                                Réaffecter
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={current.action === 'REVOKE' ? 'destructive' : 'outline'}
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() =>
                                  setStoreResolution(store.uid, {
                                    action: 'REVOKE',
                                    targetPartnerId: '',
                                  })
                                }
                              >
                                Révoquer le commerce
                              </Button>
                            </div>
                          </div>

                          {current.action === 'REASSIGN' ? (
                            partners.length === 0 ? (
                              <div className="text-xs text-muted-foreground py-2">
                                Aucun autre commerçant partenaire disponible. Veuillez révoquer ce
                                commerce.
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                                  {filteredPartners.map((targetPartner) => {
                                    const isSelected =
                                      current.targetPartnerId === targetPartner.publicId;
                                    return (
                                      <div
                                        key={targetPartner.publicId}
                                        onClick={() =>
                                          setStoreResolution(store.uid, {
                                            action: 'REASSIGN',
                                            targetPartnerId: targetPartner.publicId,
                                          })
                                        }
                                        className={`p-2 rounded-lg border cursor-pointer transition-all flex items-center justify-between gap-3 text-left ${
                                          isSelected
                                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                            : 'border-border hover:border-muted-foreground/40 bg-background hover:bg-muted/30'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <div
                                            className={`p-1.5 rounded-md shrink-0 ${
                                              isSelected
                                                ? 'bg-primary/10 text-primary'
                                                : 'bg-muted text-muted-foreground'
                                            }`}
                                          >
                                            <Users className="size-3.5" />
                                          </div>
                                          <div className="min-w-0 space-y-0.5">
                                            <div className="flex items-center gap-2">
                                              <span className="font-semibold text-xs text-foreground truncate">
                                                {targetPartner.name}
                                              </span>
                                              {targetPartner.companyName && (
                                                <span className="text-[10px] text-muted-foreground truncate">
                                                  ({targetPartner.companyName})
                                                </span>
                                              )}
                                            </div>
                                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                              <Mail className="size-3 shrink-0" />
                                              <span className="truncate">
                                                {targetPartner.email}
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        <div
                                          className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                                            isSelected
                                              ? 'border-primary bg-primary text-primary-foreground'
                                              : 'border-muted-foreground/40'
                                          }`}
                                        >
                                          {isSelected && <Check className="size-2.5" />}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="px-2.5 py-1.5 rounded border bg-muted/20 flex items-center justify-between text-[11px]">
                                  <span className="text-muted-foreground">
                                    Nouveau partenaire assigné :
                                  </span>
                                  <span className="font-medium text-foreground">
                                    {selectedPartnerName || 'Aucun sélectionné'}
                                  </span>
                                </div>
                              </div>
                            )
                          ) : (
                            <div className="p-2.5 rounded-md border border-destructive/20 bg-destructive/5 text-[11px] text-muted-foreground">
                              Ce commerce sera marqué comme{' '}
                              <strong className="text-destructive">révoqué</strong> (retiré des
                              recherches et nouveaux achats). L&apos;historique des commandes et
                              ventes passées reste conservé.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg border bg-muted/20 text-xs text-muted-foreground">
                  Aucun commerce actif n&apos;est rattaché à ce compte. La révocation prendra effet
                  immédiatement.
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="revoke-reason" className="text-xs font-medium text-foreground">
                  Motif de révocation (journalisé pour audit)
                </label>
                <Input
                  id="revoke-reason"
                  placeholder="Ex : Fin de partenariat, cessation d'activité..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={isSubmitting}
                  className="text-xs h-9"
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter className="pt-3 border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Annuler
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleConfirm}
            disabled={isLoadingData || hasLoadError || isSubmitting || !allStoresResolved}
            className="gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Révocation en cours...</span>
              </>
            ) : (
              <>
                <Ban className="size-3.5" />
                <span>Confirmer la révocation</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

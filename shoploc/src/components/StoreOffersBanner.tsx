import * as React from 'react';
import { getStoreOffers } from '@/lib/api/stores';
import type { StoreOffer } from '@/types/offer';
import { Badge } from '@/components/ui/badge';
import { Crown, Gift, Percent, Tag } from 'lucide-react';

interface StoreOffersBannerProps {
  storeUid: string;
}

export function StoreOffersBanner({ storeUid }: StoreOffersBannerProps) {
  const [offers, setOffers] = React.useState<StoreOffer[]>([]);

  React.useEffect(() => {
    let active = true;
    getStoreOffers(storeUid, false)
      .then((data) => {
        if (active) setOffers(data);
      })
      .catch(() => {
        if (active) setOffers([]);
      });
    return () => {
      active = false;
    };
  }, [storeUid]);

  if (offers.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
        <Tag className="size-4" />
        <span>Offres Click &amp; Collect disponibles dans ce commerce</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {offers.map((offer) => (
          <div
            key={offer.uid}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-xs shadow-2xs"
          >
            {offer.offerType === 'FREE_PRODUCT' ? (
              <Gift className="size-3.5 text-emerald-600 shrink-0" />
            ) : (
              <Percent className="size-3.5 text-primary shrink-0" />
            )}
            <span className="font-medium text-foreground">
              {offer.title}
              {offer.targetProductName ? ` (sur ${offer.targetProductName})` : ''}
            </span>
            {offer.targetProfile === 'VFP_ONLY' && (
              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 gap-0.5 text-[10px] px-1.5 py-0">
                <Crown className="size-2.5" />
                VFP
              </Badge>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

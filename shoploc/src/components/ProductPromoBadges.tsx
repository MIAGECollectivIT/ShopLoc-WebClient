import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import type { StoreOffer } from '@/types/offer';
import type { Product } from '@/types/product';
import { Crown, Gift, Tag } from 'lucide-react';

export interface ProductOfferSummary {
  productDiscounts: StoreOffer[];
  freeGiftOffers: StoreOffer[];
  directPromoPrice: number | null;
}

export function getProductOfferSummary(
  product: Pick<Product, 'uid' | 'price'>,
  offers: StoreOffer[]
): ProductOfferSummary {
  const productDiscounts = offers.filter(
    (o) => o.active && o.targetProductUid === product.uid && o.offerType !== 'FREE_PRODUCT'
  );
  const freeGiftOffers = offers.filter(
    (o) => o.active && o.freeProductUid === product.uid && o.offerType === 'FREE_PRODUCT'
  );
  const primaryDiscount = productDiscounts[0];
  const directPromoPrice =
    primaryDiscount &&
    primaryDiscount.targetProfile === 'ALL' &&
    primaryDiscount.minCartAmount == null &&
    primaryDiscount.minItemsCount == null &&
    primaryDiscount.discountValue != null
      ? primaryDiscount.offerType === 'PERCENTAGE_DISCOUNT'
        ? Math.max(0, product.price * (1 - primaryDiscount.discountValue / 100))
        : Math.max(0, product.price - primaryDiscount.discountValue)
      : null;

  return { productDiscounts, freeGiftOffers, directPromoPrice };
}

export function ProductPromoBadges({
  productDiscounts,
  freeGiftOffers,
}: {
  productDiscounts: StoreOffer[];
  freeGiftOffers: StoreOffer[];
}) {
  if (productDiscounts.length === 0 && freeGiftOffers.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {productDiscounts.map((offer) => (
        <Badge
          key={offer.uid}
          className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[10px] px-2 py-0.5 font-semibold"
        >
          <Tag className="size-2.5" />
          <span>
            {offer.offerType === 'PERCENTAGE_DISCOUNT'
              ? `-${offer.discountValue}%`
              : `-${Number(offer.discountValue ?? 0).toFixed(2)} €`}
            {offer.minCartAmount != null ? ` dès ${offer.minCartAmount} €` : ''}
            {offer.minItemsCount != null ? ` dès ${offer.minItemsCount} art.` : ''}
          </span>
          {offer.targetProfile === 'VFP_ONLY' && (
            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-bold ml-0.5">
              <Crown className="size-2.5" />
              VFP
            </span>
          )}
        </Badge>
      ))}
      {freeGiftOffers.map((offer) => (
        <Badge
          key={offer.uid}
          className="bg-primary/15 text-primary border-primary/30 gap-1 text-[10px] px-2 py-0.5 font-semibold"
        >
          <Gift className="size-2.5" />
          <span>{offer.title}</span>
          {offer.targetProfile === 'VFP_ONLY' && (
            <Crown className="size-2.5 text-amber-500 ml-0.5" />
          )}
        </Badge>
      ))}
    </div>
  );
}

export function ProductPriceSlot({
  price,
  directPromoPrice,
}: {
  price: number;
  directPromoPrice: number | null;
}) {
  if (directPromoPrice !== null) {
    return (
      <div className="flex flex-col items-end whitespace-nowrap">
        <span className="text-[11px] line-through text-muted-foreground">{price.toFixed(2)} €</span>
        <span className="font-bold text-base text-emerald-600 dark:text-emerald-400">
          {directPromoPrice.toFixed(2)} €
        </span>
      </div>
    );
  }
  return (
    <span className="font-bold text-base text-primary whitespace-nowrap">{price.toFixed(2)} €</span>
  );
}

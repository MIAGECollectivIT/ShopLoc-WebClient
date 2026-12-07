export type OfferType = 'PERCENTAGE_DISCOUNT' | 'FIXED_DISCOUNT' | 'FREE_PRODUCT';

export type OfferTargetProfile = 'ALL' | 'VFP_ONLY';

export interface StoreOffer {
  uid: string;
  storeUid: string;
  title: string;
  description?: string | null;
  offerType: OfferType;
  discountValue?: number | null;
  freeProductUid?: string | null;
  freeProductName?: string | null;
  freeProductStock?: number | null;
  targetProductUid?: string | null;
  targetProductName?: string | null;
  minCartAmount?: number | null;
  minItemsCount?: number | null;
  targetProfile: OfferTargetProfile;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoreOfferRequest {
  title: string;
  description?: string | null;
  offerType: OfferType;
  discountValue?: number | null;
  freeProductUid?: string | null;
  targetProductUid?: string | null;
  minCartAmount?: number | null;
  minItemsCount?: number | null;
  targetProfile: OfferTargetProfile;
  active?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface AppliedOfferDto {
  offerUid: string;
  storeUid: string;
  title: string;
  offerType: OfferType | string;
  discountAmount: number;
  freeProductUid?: string | null;
  freeProductName?: string | null;
  targetProductUid?: string | null;
  targetProductName?: string | null;
}

export interface FreeProductGrant {
  storeUid: string;
  storeName: string;
  productUid: string;
  productName: string;
  quantity: number;
}

export interface OfferEvaluationResult {
  originalTotal: number;
  totalDiscount: number;
  finalTotal: number;
  customerIsVfp: boolean;
  appliedOffers: AppliedOfferDto[];
  freeProducts: FreeProductGrant[];
}

import type { AppliedOfferDto } from './offer';

export type OrderStatus =
  'PENDING_PAYMENT' | 'PAID' | 'CANCELLED' | 'DELIVERED' | 'COMPLETED' | 'EXPIRED';

export type StorePickupStatus = 'PENDING_PREPARATION' | 'READY_FOR_PICKUP' | 'PICKED_UP';

export type OrderItemType = 'PRODUCT' | 'GIFT';

export interface CreateOrderItemRequest {
  storeUid: string;
  storeName: string;
  productUid: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  itemType?: OrderItemType;
}

export interface CreateOrderRequest {
  items: CreateOrderItemRequest[];
  clientCode?: string | null;
  customerEmail?: string | null;
}

export interface OrderItemResponse {
  uid: string;
  storeUid: string;
  storeName: string;
  productUid: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  itemType?: OrderItemType;
  pointsCost?: number;
}

export interface OrderStoreSummaryResponse {
  storeUid: string;
  storeName: string;
  subtotal: number;
  itemCount: number;
  items: OrderItemResponse[];
  pickupStatus?: StorePickupStatus | null;
  pickupDeadline?: string | null;
  pickupCode?: string | null;
  validatedAt?: string | null;
  pickedUpAt?: string | null;
}

export interface OrderResponse {
  uid: string;
  orderReference: string;
  customerId: string;
  customerEmail: string;
  clientCode?: string | null;
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  expiresAt: string;
  createdAt: string;
  storeSummaries: OrderStoreSummaryResponse[];
  items: OrderItemResponse[];
  receiptSentAt?: string | null;
  updatedAt?: string | null;
  totalPointsCost?: number;
  discountAmount?: number;
  appliedOffers?: AppliedOfferDto[];
}

export interface MerchantStoreOrderResponse {
  orderUid: string;
  orderReference: string;
  storeUid: string;
  storeName: string;
  clientCode?: string | null;
  customerEmail?: string | null;
  orderStatus: OrderStatus;
  pickupStatus: StorePickupStatus;
  storeSubtotal: number;
  storeItemCount: number;
  items: OrderItemResponse[];
  createdAt: string;
  pickupDeadline?: string | null;
  validatedAt?: string | null;
  pickedUpAt?: string | null;
}

export interface ValidateStoreOrderPickupRequest {
  pickupDeadline: string;
}

export type OrderPickupNotificationType = 'ORDER_READY' | 'DEADLINE_UPDATED';

export interface OrderPickupNotificationResponse {
  uid: string;
  orderReference: string;
  storeUid: string;
  storeName: string;
  notificationType: OrderPickupNotificationType;
  title: string;
  message: string;
  pickupDeadline: string;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

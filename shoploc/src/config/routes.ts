import {
  Home,
  Store,
  BookOpen,
  ShoppingCart,
  ShoppingBag,
  UserPlus,
  LogIn,
  User,
  CreditCard,
  Wallet,
  Gift,
  ShieldCheck,
  Settings,
  Megaphone,
  TrendingUp,
  BarChart3,
  Activity,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { LucideProps } from 'lucide-react';

export interface RouteConfig {
  path: string;
  label: string;
  icon: ComponentType<LucideProps>;
}

export const ROUTES = {
  home: {
    path: '/',
    label: 'Accueil',
    icon: Home,
  },
  stores: {
    path: '/stores',
    label: 'Magasins',
    icon: Store,
  },
  myStores: {
    path: '/stores/my-stores',
    label: 'Mes commerces',
    icon: Store,
  },
  storeDetail: (uid: string) => `/stores/${encodeURIComponent(uid)}`,
  storeOrders: (uid: string) => `/stores/${encodeURIComponent(uid)}?tab=orders`,
  storeScan: (uid: string, code?: string) =>
    code
      ? `/stores/${encodeURIComponent(uid)}/scan?code=${encodeURIComponent(code)}`
      : `/stores/${encodeURIComponent(uid)}/scan`,
  storePickup: (uid: string, code?: string) =>
    code
      ? `/stores/${encodeURIComponent(uid)}/pickup?code=${encodeURIComponent(code)}`
      : `/stores/${encodeURIComponent(uid)}/pickup`,
  createStore: {
    path: '/stores/new',
    label: 'Ajouter un établissement',
    icon: Store,
  },
  catalog: {
    path: '/catalog',
    label: 'Catalogue',
    icon: BookOpen,
  },
  gifts: {
    path: '/gifts',
    label: 'Cadeaux',
    icon: Gift,
  },
  cart: {
    path: '/cart',
    label: 'Panier',
    icon: ShoppingCart,
  },
  orders: {
    path: '/orders',
    label: 'Mes commandes',
    icon: ShoppingBag,
  },
  wallet: {
    path: '/wallet',
    label: 'Portefeuille',
    icon: Wallet,
  },
  checkout: {
    path: '/checkout',
    detail: (uid: string) => `/checkout/${uid}`,
    label: 'Règlement',
    icon: CreditCard,
  },
  orderConfirmation: {
    path: '/order-confirmation',
    detail: (uid: string) => `/order-confirmation/${uid}`,
    label: 'Confirmation de commande',
    icon: ShoppingCart,
  },
  login: {
    path: '/login',
    label: 'Connexion',
    icon: LogIn,
  },
  register: {
    path: '/register',
    label: 'Inscription',
    icon: UserPlus,
  },
  profile: {
    path: '/profile',
    label: 'Mon Profil',
    icon: User,
  },
  legal: {
    path: '/mentions-legales',
    label: 'Mentions légales & RGPD',
    icon: ShieldCheck,
  },
  profileDetail: (uid: string) => `/profile/${uid}`,
  adminDashboard: {
    path: '/admin',
    label: 'Administration',
    icon: ShieldCheck,
  },
  adminStores: {
    path: '/admin/stores',
    label: 'Commerces Partenaires',
    icon: Store,
  },
  adminSettings: {
    path: '/admin/settings',
    label: 'Configuration Système',
    icon: Settings,
  },
  adminCampaigns: {
    path: '/admin/campaigns',
    label: 'Campagnes Promotionnelles',
    icon: Megaphone,
  },
  adminEconomicImpact: {
    path: '/admin/economic-impact',
    label: 'Impact Économique',
    icon: TrendingUp,
  },
  adminDecisionSupport: {
    path: '/admin/decision-support',
    label: 'Aide à la Décision',
    icon: BarChart3,
  },
  adminMonitoring: {
    path: '/admin/monitoring',
    label: 'Santé Plateforme',
    icon: Activity,
  },
} as const;

export const NAV_ROUTES: RouteConfig[] = [ROUTES.home, ROUTES.stores, ROUTES.catalog, ROUTES.gifts];

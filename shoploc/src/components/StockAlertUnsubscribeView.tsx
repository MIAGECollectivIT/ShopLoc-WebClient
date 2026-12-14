import { unsubscribeStockAlerts } from '@/lib/api/users';
import { UnsubscribeResultCard } from '@/components/UnsubscribeResultCard';

interface StockAlertUnsubscribeViewProps {
  userId?: string;
}

export function StockAlertUnsubscribeView({ userId }: StockAlertUnsubscribeViewProps) {
  return (
    <UnsubscribeResultCard
      userId={userId}
      onUnsubscribe={unsubscribeStockAlerts}
      loadingDescription="Nous enregistrons votre préférence de notification de stock."
      successTitle="Alertes de stock désactivées"
      successDescription="Vous ne recevrez plus d'e-mail lorsque vos produits passent sous leur seuil d'alerte ou en rupture de stock."
      reactivateHint="Vous pouvez réactiver ces alertes à tout moment depuis votre profil."
    />
  );
}

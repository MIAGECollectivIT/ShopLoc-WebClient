import { unsubscribeMarketingEmails } from '@/lib/api/users';
import { UnsubscribeResultCard } from '@/components/UnsubscribeResultCard';

interface MarketingUnsubscribeViewProps {
  userId?: string;
}

export function MarketingUnsubscribeView({ userId }: MarketingUnsubscribeViewProps) {
  return (
    <UnsubscribeResultCard
      userId={userId}
      onUnsubscribe={unsubscribeMarketingEmails}
      loadingDescription="Nous enregistrons votre préférence de communication e-mail."
      successTitle="Désabonnement confirmé"
      successDescription="Vous ne recevrez plus d'e-mails promotionnels, d'enquêtes de satisfaction ou de newsletters ShopLoc."
      reactivateHint="Vous pouvez réactiver ces communications à tout moment depuis votre profil."
    />
  );
}

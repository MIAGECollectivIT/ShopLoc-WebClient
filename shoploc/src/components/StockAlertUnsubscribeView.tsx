import * as React from 'react';
import { BellOff, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { unsubscribeStockAlerts } from '@/lib/api/users';
import { ROUTES } from '@/config/routes';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

interface StockAlertUnsubscribeViewProps {
  userId?: string;
}

export function StockAlertUnsubscribeView({ userId }: StockAlertUnsubscribeViewProps) {
  const [status, setStatus] = React.useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = React.useState<string>('');

  React.useEffect(() => {
    const token = window.location.hash.replace(/^#/, '').trim();
    if (!userId || !token) {
      setErrorMessage('Lien de désinscription incomplet ou invalide.');
      setStatus('error');
      return;
    }

    let cancelled = false;
    unsubscribeStockAlerts(userId, token)
      .then(() => {
        if (!cancelled) {
          setStatus('success');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Impossible de traiter votre demande de désinscription.'
          );
          setStatus('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <Card className="max-w-lg mx-auto text-center p-4">
      <CardHeader className="flex flex-col items-center gap-2">
        {status === 'loading' && (
          <>
            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
            <CardTitle>Désinscription en cours...</CardTitle>
            <CardDescription>
              Nous enregistrons votre préférence de notification de stock.
            </CardDescription>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="size-12 rounded-full bg-emerald-500/15 flex items-center justify-center text-emerald-500">
              <CheckCircle2 className="size-6" />
            </div>
            <CardTitle>Alertes de stock désactivées</CardTitle>
            <CardDescription>
              Vous ne recevrez plus d&apos;e-mail lorsque vos produits passent sous leur seuil
              d&apos;alerte ou en rupture de stock.
            </CardDescription>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="size-12 rounded-full bg-destructive/15 flex items-center justify-center text-destructive">
              <AlertTriangle className="size-6" />
            </div>
            <CardTitle>Lien invalide ou expiré</CardTitle>
            <CardDescription>{errorMessage}</CardDescription>
          </>
        )}
      </CardHeader>
      <CardContent>
        {status === 'success' && (
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
            <BellOff className="size-3.5" />
            <span>Vous pouvez réactiver ces alertes à tout moment depuis votre profil.</span>
          </p>
        )}
      </CardContent>
      <CardFooter className="flex justify-center gap-2">
        <a href={ROUTES.home.path} className={buttonVariants({ variant: 'outline' })}>
          Retour à l&apos;accueil
        </a>
        <a href={ROUTES.profile.path} className={buttonVariants({ variant: 'default' })}>
          Accéder à mon profil
        </a>
      </CardFooter>
    </Card>
  );
}

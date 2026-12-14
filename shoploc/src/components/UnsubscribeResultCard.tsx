import * as React from 'react';
import { BellOff, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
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
import { getErrorMessage } from '@/lib/errors';

export interface UnsubscribeResultCardProps {
  userId?: string;
  onUnsubscribe: (userId: string, token: string) => Promise<unknown>;
  loadingDescription: string;
  successTitle: string;
  successDescription: string;
  reactivateHint: string;
}

export function UnsubscribeResultCard({
  userId,
  onUnsubscribe,
  loadingDescription,
  successTitle,
  successDescription,
  reactivateHint,
}: UnsubscribeResultCardProps) {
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
    onUnsubscribe(userId, token)
      .then(() => {
        if (!cancelled) {
          setStatus('success');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(
            getErrorMessage(err, 'Impossible de traiter votre demande de désinscription.')
          );
          setStatus('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId, onUnsubscribe]);

  return (
    <Card className="max-w-lg mx-auto text-center p-4">
      <CardHeader className="flex flex-col items-center gap-2">
        {status === 'loading' && (
          <>
            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
            <CardTitle>Désinscription en cours...</CardTitle>
            <CardDescription>{loadingDescription}</CardDescription>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="size-12 rounded-full bg-emerald-500/15 flex items-center justify-center text-emerald-500">
              <CheckCircle2 className="size-6" />
            </div>
            <CardTitle>{successTitle}</CardTitle>
            <CardDescription>{successDescription}</CardDescription>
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
            <span>{reactivateHint}</span>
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

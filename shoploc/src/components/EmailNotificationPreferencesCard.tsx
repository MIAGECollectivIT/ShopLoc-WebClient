import * as React from 'react';
import { getNotificationPreferences, updateNotificationPreferences } from '@/lib/api';
import type { EmailNotificationPreferences } from '@/types/user';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { AlertCircle, Bell, CheckCircle2, Loader2 } from 'lucide-react';

interface NotificationPreferenceDefinition {
  key: keyof EmailNotificationPreferences;
  title: string;
  description: string;
}

/**
 * Declarative registry of email notification toggles.
 * Add new notification types here without refactoring the page layout.
 */
const EMAIL_NOTIFICATION_PREFERENCES: NotificationPreferenceDefinition[] = [
  {
    key: 'marketingEmailsEnabled',
    title: 'Newsletters, offres & enquêtes par e-mail',
    description:
      'Recevoir les campagnes promotionnelles, enquêtes de satisfaction et offres personnalisées par e-mail.',
  },
  {
    key: 'inAppPromotionsEnabled',
    title: "Notifications promotionnelles dans l'application",
    description:
      'Afficher les alertes de promotions, réactivation et avantages VFP dans la cloche de notifications.',
  },
  {
    key: 'stockAlertsEnabled',
    title: 'Alertes de stock critique et rupture',
    description:
      "Recevoir un e-mail lorsqu'un produit passe sous son seuil d'alerte ou atteint 0 unité.",
  },
];

interface EmailNotificationPreferencesCardProps {
  initialStockAlertsEnabled?: boolean;
  embedded?: boolean;
}

export function EmailNotificationPreferencesCard({
  initialStockAlertsEnabled = true,
  embedded = false,
}: EmailNotificationPreferencesCardProps) {
  const [preferences, setPreferences] = React.useState<EmailNotificationPreferences>({
    stockAlertsEnabled: initialStockAlertsEnabled,
    marketingEmailsEnabled: false,
    inAppPromotionsEnabled: false,
  });
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [savingKey, setSavingKey] = React.useState<keyof EmailNotificationPreferences | null>(null);
  const [savedKey, setSavedKey] = React.useState<keyof EmailNotificationPreferences | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    getNotificationPreferences()
      .then((data) => {
        if (active) {
          setPreferences(data);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger vos préférences de notifications.'
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleToggle = async (key: keyof EmailNotificationPreferences, checked: boolean) => {
    const previousValue = preferences[key];
    setError(null);
    setSavedKey(null);
    setSavingKey(key);
    setPreferences((prev) => ({ ...prev, [key]: checked }));

    try {
      const updated = await updateNotificationPreferences({ [key]: checked });
      setPreferences(updated);
      setSavedKey(key);
    } catch (err: unknown) {
      setPreferences((prev) => ({ ...prev, [key]: previousValue }));
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la préférence.'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const content = (
    <div className={embedded ? 'space-y-2' : 'space-y-3'}>
      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className={embedded ? 'space-y-3' : 'divide-y divide-border/60'}>
        {EMAIL_NOTIFICATION_PREFERENCES.map((item) => {
          const isSaving = savingKey === item.key;
          const isSaved = savedKey === item.key && !isSaving;

          return (
            <div
              key={item.key}
              className={
                embedded
                  ? 'flex items-center justify-between gap-2'
                  : 'flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-1'
              }
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-foreground">{item.title}</span>
                  {isSaving && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Loader2 className="size-3 animate-spin" />
                      Enregistrement...
                    </span>
                  )}
                  {isSaved && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3" />
                      Enregistré
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
              </div>

              <Switch
                aria-label={item.title}
                checked={preferences[item.key]}
                disabled={isLoading || isSaving}
                onCheckedChange={(checked) => handleToggle(item.key, checked)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="pb-3 border-b">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bell className="size-4 text-primary" />
          <span>Préférences de notifications e-mail</span>
        </CardTitle>
        <CardDescription>
          Activez ou désactivez les alertes envoyées sur votre adresse e-mail commerçant.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4">{content}</CardContent>
    </Card>
  );
}

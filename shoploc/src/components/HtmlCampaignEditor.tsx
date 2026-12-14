import * as React from 'react';
import { sanitizeCampaignHtml } from '@/lib/sanitizeHtml';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Bold,
  Code2,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  Monitor,
  MousePointerClick,
  Smartphone,
  Sparkles,
  Type,
  Underline,
} from 'lucide-react';

export interface HtmlCampaignEditorProps {
  value: string;
  onChange: (html: string) => void;
  emailSubject?: string;
  disabled?: boolean;
  error?: string;
}

interface CampaignPreset {
  id: string;
  label: string;
  html: string;
}

const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    id: 'promo',
    label: 'Offre promotionnelle',
    html: `<h2 style="color:#0f172a;margin-top:0;">Bonjour {{firstName}}, profitez de nos offres locales !</h2>
<p style="color:#334155;line-height:1.6;">Cette semaine, vos commerçants partenaires ShopLoc vous réservent des remises exclusives en boutique et en Click &amp; Collect.</p>
<p style="margin:24px 0;"><a href="http://localhost:4321/catalog" style="display:inline-block;background:#0ea5e9;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Découvrir les offres</a></p>
<p style="color:#64748b;font-size:13px;">Présentez votre code client <strong>{{clientCode}}</strong> en caisse.</p>`,
  },
  {
    id: 'survey',
    label: 'Enquête de satisfaction',
    html: `<h2 style="color:#0f172a;margin-top:0;">Votre avis compte, {{firstName}} !</h2>
<p style="color:#334155;line-height:1.6;">Vous avez récemment commandé chez nos commerçants locaux. Prenez 2 minutes pour évaluer votre expérience et nous aider à améliorer ShopLoc.</p>
<p style="margin:24px 0;"><a href="http://localhost:4321/orders" style="display:inline-block;background:#10b981;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Répondre à l'enquête</a></p>`,
  },
  {
    id: 'reactivation',
    label: 'Réactivation',
    html: `<h2 style="color:#0f172a;margin-top:0;">Vous nous manquez, {{firstName}} 👋</h2>
<p style="color:#334155;line-height:1.6;">Cela fait un moment que nous ne vous avons pas vu dans vos commerces de proximité. De nouveaux produits et cadeaux fidélité vous attendent !</p>
<p style="margin:24px 0;"><a href="http://localhost:4321/stores" style="display:inline-block;background:#6366f1;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Revenir sur ShopLoc</a></p>`,
  },
  {
    id: 'vfp',
    label: 'Avancée VFP',
    html: `<h2 style="color:#0f172a;margin-top:0;">Plus que {{vfpRemainingPurchases}} achat(s) vers le statut VFP, {{firstName}} !</h2>
<p style="color:#334155;line-height:1.6;">Vous êtes tout proche du statut <strong>Very Faithful Person (VFP)</strong> : profitez bientôt du parking et des transports offerts chaque jour !</p>
<p style="margin:24px 0;"><a href="http://localhost:3000/wallet" style="display:inline-block;background:#f59e0b;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Voir ma progression VFP</a></p>`,
  },
  {
    id: 'vfp-expiring',
    label: 'Rappel fin VFP',
    html: `<h2 style="color:#0f172a;margin-top:0;">Votre statut VFP expire dans {{vfpDaysRemaining}} jour(s), {{firstName}} !</h2>
<p style="color:#334155;line-height:1.6;">Réalisez encore <strong>{{vfpMaintainPurchases}} achat(s)</strong> avant la fin de la fenêtre pour conserver vos avantages VFP et vos {{pointsBalance}} points fidélité.</p>
<p style="margin:24px 0;"><a href="http://localhost:3000/stores" style="display:inline-block;background:#ef4444;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Découvrir les commerces</a></p>`,
  },
];

const PLACEHOLDER_TOKENS = [
  { token: '{{firstName}}', label: 'Prénom' },
  { token: '{{lastName}}', label: 'Nom' },
  { token: '{{clientCode}}', label: 'Code client' },
  { token: '{{pickupLocation}}', label: 'Point retrait' },
  { token: '{{vfpDaysRemaining}}', label: 'Jours fin VFP' },
  { token: '{{vfpRemainingPurchases}}', label: 'Achats vers VFP' },
  { token: '{{vfpMaintainPurchases}}', label: 'Achats maintien VFP' },
  { token: '{{pointsBalance}}', label: 'Solde points' },
  { token: '{{unsubscribeUrl}}', label: 'Lien désabonnement' },
];

export function HtmlCampaignEditor({
  value,
  onChange,
  emailSubject,
  disabled = false,
  error,
}: HtmlCampaignEditorProps) {
  const [mode, setMode] = React.useState<'visual' | 'html' | 'preview'>('visual');
  const [previewDevice, setPreviewDevice] = React.useState<'desktop' | 'mobile'>('desktop');
  const [linkDialogOpen, setLinkDialogOpen] = React.useState(false);
  const [linkUrl, setLinkUrl] = React.useState('https://');
  const [ctaDialogOpen, setCtaDialogOpen] = React.useState(false);
  const [ctaLabel, setCtaLabel] = React.useState('Découvrir maintenant');
  const [ctaUrl, setCtaUrl] = React.useState('http://localhost:3000/catalog');
  const visualRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (mode === 'visual' && visualRef.current && visualRef.current.innerHTML !== value) {
      const safeHtml = sanitizeCampaignHtml(value);
      if (visualRef.current.innerHTML !== safeHtml) {
        visualRef.current.innerHTML = safeHtml;
      }
      if (safeHtml !== value) {
        onChange(safeHtml);
      }
    }
  }, [mode, value, onChange]);

  const execFormat = (command: string, arg?: string) => {
    if (disabled) return;
    visualRef.current?.focus();
    document.execCommand(command, false, arg);
    if (visualRef.current) {
      onChange(visualRef.current.innerHTML);
    }
  };

  const insertHtmlSnippet = (snippet: string) => {
    if (disabled) return;
    if (mode === 'visual' && visualRef.current) {
      visualRef.current.focus();
      document.execCommand('insertHTML', false, snippet);
      onChange(visualRef.current.innerHTML);
    } else {
      onChange(`${value}${snippet}`);
    }
  };

  const escapeHtml = (str: string) =>
    str
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  const isSafeHttpUrl = (url: string) => {
    const trimmed = url.trim().toLowerCase();
    return (
      trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')
    );
  };

  const handleConfirmLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = linkUrl.trim();
    if (cleaned && isSafeHttpUrl(cleaned)) {
      execFormat('createLink', cleaned);
    }
    setLinkDialogOpen(false);
    setLinkUrl('https://');
  };

  const handleConfirmCta = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLabel = ctaLabel.trim();
    const cleanedUrl = ctaUrl.trim();
    if (cleanedLabel && cleanedUrl && isSafeHttpUrl(cleanedUrl)) {
      insertHtmlSnippet(
        `<p style="margin:20px 0;"><a href="${escapeHtml(cleanedUrl)}" style="display:inline-block;background:#0ea5e9;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">${escapeHtml(cleanedLabel)}</a></p>`
      );
    }
    setCtaDialogOpen(false);
  };

  const previewHtml = React.useMemo(() => {
    const hasUnsub = value.includes('{{unsubscribeUrl}}');
    let rendered = value
      .replaceAll('{{firstName}}', 'Alice')
      .replaceAll('{{lastName}}', 'Martin')
      .replaceAll('{{clientCode}}', 'C123456')
      .replaceAll('{{pickupLocation}}', 'Mairie centrale')
      .replaceAll('{{vfpDaysRemaining}}', '4')
      .replaceAll('{{vfpRemainingPurchases}}', '2')
      .replaceAll('{{vfpMaintainPurchases}}', '1')
      .replaceAll('{{pointsBalance}}', '350')
      .replaceAll('{{unsubscribeUrl}}', '#desabonnement-exemple');
    if (!hasUnsub) {
      rendered += `<div style="margin-top:28px;padding-top:14px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;line-height:1.5;"><p style="margin:0 0 6px 0;">Vous recevez cet e-mail de la part de <strong>ShopLoc (Collectiv'IT)</strong> conformément à vos préférences de communication.</p><p style="margin:0 0 6px 0;"><a href="#desabonnement-exemple" style="color:#0284c7;text-decoration:underline;">Se désabonner en un clic</a> · <a href="/mentions-legales" style="color:#64748b;text-decoration:underline;">Mentions légales &amp; RGPD</a></p><p style="margin:0;font-size:11px;color:#94a3b8;">DPO : collectivitcontact@gmail.com</p></div>`;
    }
    return sanitizeCampaignHtml(rendered);
  }, [value]);

  return (
    <div className="space-y-3">
      {/* Preset Templates */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground mr-1">
          <Sparkles className="size-3.5 text-primary" />
          Modèles :
        </span>
        {CAMPAIGN_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(preset.html)}
            className="h-7 text-xs px-2.5"
          >
            {preset.label}
          </Button>
        ))}
      </div>

      <Tabs
        value={mode}
        onValueChange={(next) => setMode(next as 'visual' | 'html' | 'preview')}
        className="w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <TabsList className="h-9">
            <TabsTrigger value="visual" className="text-xs gap-1.5">
              <Type className="size-3.5" />
              Éditeur visuel
            </TabsTrigger>
            <TabsTrigger value="html" className="text-xs gap-1.5">
              <Code2 className="size-3.5" />
              Code HTML
            </TabsTrigger>
            <TabsTrigger value="preview" className="text-xs gap-1.5">
              <Eye className="size-3.5" />
              Aperçu e-mail
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-1">
            {PLACEHOLDER_TOKENS.map((item) => (
              <button
                key={item.token}
                type="button"
                disabled={disabled || mode === 'preview'}
                onClick={() => insertHtmlSnippet(item.token)}
                title={`Insérer ${item.token}`}
                className="inline-flex items-center rounded-md border bg-muted/50 px-2 py-0.5 text-[11px] font-mono text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                +{item.label}
              </button>
            ))}
          </div>
        </div>

        <TabsContent value="visual" className="mt-0">
          <div
            className={`rounded-xl border bg-background overflow-hidden ${
              error ? 'border-destructive' : 'border-border'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1 border-b bg-muted/40 p-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => execFormat('bold')}
                aria-label="Gras"
                className="h-7 w-7 p-0"
              >
                <Bold className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => execFormat('italic')}
                aria-label="Italique"
                className="h-7 w-7 p-0"
              >
                <Italic className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => execFormat('underline')}
                aria-label="Souligné"
                className="h-7 w-7 p-0"
              >
                <Underline className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => execFormat('formatBlock', 'h2')}
                aria-label="Titre"
                className="h-7 w-7 p-0"
              >
                <Heading2 className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => execFormat('insertUnorderedList')}
                aria-label="Liste à puces"
                className="h-7 w-7 p-0"
              >
                <List className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => setLinkDialogOpen(true)}
                aria-label="Insérer un lien"
                className="h-7 w-7 p-0"
              >
                <Link2 className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => setCtaDialogOpen(true)}
                className="h-7 text-xs gap-1 px-2 ml-1"
              >
                <MousePointerClick className="size-3.5" />
                Bouton CTA
              </Button>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900/60 p-3">
              <div
                ref={visualRef}
                contentEditable={!disabled}
                suppressContentEditableWarning
                onInput={(e) => onChange(e.currentTarget.innerHTML)}
                aria-label="Éditeur visuel du contenu HTML"
                className="min-h-[240px] max-h-[420px] overflow-y-auto rounded-lg border border-slate-200 bg-white text-slate-900 p-4 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-primary/40 [&_h1]:text-slate-900 [&_h2]:text-slate-900 [&_h3]:text-slate-900 [&_p]:text-slate-700 [&_li]:text-slate-700"
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="html" className="mt-0">
          <textarea
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            rows={12}
            spellCheck={false}
            aria-label="Code source HTML de la campagne"
            placeholder="<h2>Bonjour {{firstName}}</h2><p>Votre message HTML...</p>"
            className={`w-full rounded-xl border bg-background text-foreground placeholder:text-muted-foreground p-3 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring ${
              error ? 'border-destructive' : 'border-border'
            }`}
          />
        </TabsContent>

        <TabsContent value="preview" className="mt-0">
          <div className="rounded-xl border bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[11px]">
                  Aperçu client (Alice Martin · C123456)
                </Badge>
                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                  Désabonnement légal inclus
                </span>
              </div>
              <div className="inline-flex rounded-lg border bg-background p-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'desktop' ? 'secondary' : 'ghost'}
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Aperçu ordinateur"
                  className="h-7 px-2 text-xs gap-1"
                >
                  <Monitor className="size-3.5" />
                  Desktop
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'mobile' ? 'secondary' : 'ghost'}
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Aperçu mobile"
                  className="h-7 px-2 text-xs gap-1"
                >
                  <Smartphone className="size-3.5" />
                  Mobile
                </Button>
              </div>
            </div>

            <div
              className={`mx-auto rounded-xl border bg-white text-slate-900 shadow-sm overflow-hidden transition-all ${
                previewDevice === 'mobile' ? 'max-w-[375px]' : 'max-w-[600px]'
              }`}
            >
              <div className="border-b bg-slate-50 px-5 py-3 text-xs space-y-0.5">
                <p className="text-slate-500">
                  De :{' '}
                  <span className="font-medium text-slate-800">collectivitcontact@gmail.com</span>
                </p>
                <p className="text-slate-500">
                  Objet :{' '}
                  <span className="font-semibold text-slate-900">
                    {emailSubject?.trim() || '(Aucun objet saisi)'}
                  </span>
                </p>
              </div>
              <div className="p-6" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {error && <p className="text-destructive text-xs">{error}</p>}

      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Insérer un lien</DialogTitle>
            <DialogDescription>
              Saisissez l&apos;URL de destination pour le texte sélectionné.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmLink} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="editor-link-url">URL</Label>
              <Input
                id="editor-link-url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLinkDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit">Insérer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={ctaDialogOpen} onOpenChange={setCtaDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Insérer un bouton d&apos;action (CTA)</DialogTitle>
            <DialogDescription>
              Ajoutez un bouton mis en avant dans le corps de votre campagne.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmCta} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="editor-cta-label">Texte du bouton</Label>
              <Input
                id="editor-cta-label"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Découvrir les offres"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="editor-cta-url">URL de redirection</Label>
              <Input
                id="editor-cta-url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="http://localhost:3000/catalog"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCtaDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit">Ajouter le bouton</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

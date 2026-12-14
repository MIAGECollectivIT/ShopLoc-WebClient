import * as React from 'react';
import QRCode from 'qrcode';
import { QrCode, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/lib/toast';

export interface PickupCodeQrDisplayProps {
  pickupCode: string;
  storeName: string;
}

/**
 * Displays a customer's 6-character Click & Collect pickup code and an on-demand QR code
 * for in-store verification by the merchant (SLE-52 / SLE-352).
 */
export function PickupCodeQrDisplay({ pickupCode, storeName }: PickupCodeQrDisplayProps) {
  const [showQr, setShowQr] = React.useState(false);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!showQr || qrDataUrl) return;
    let active = true;
    QRCode.toDataURL(pickupCode, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) {
          toast.error('Impossible de générer le QR code de retrait. Présentez le code texte.', {
            id: `pickup-qr-error-${pickupCode}`,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [showQr, qrDataUrl, pickupCode]);

  return (
    <div className="mt-2 w-full pt-2 border-t border-border/40 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Code de retrait :</span>
          <Badge
            variant="secondary"
            className="font-mono text-xs font-bold tracking-wider px-2.5 py-0.5"
          >
            {pickupCode}
          </Badge>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowQr((prev) => !prev)}
          className="h-7 px-2.5 text-xs gap-1.5 cursor-pointer"
          aria-expanded={showQr}
        >
          <QrCode className="size-3.5" />
          <span>{showQr ? 'Masquer le QR' : 'Afficher le QR'}</span>
          {showQr ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </Button>
      </div>

      {showQr && qrDataUrl && (
        <div className="flex flex-col items-center gap-1.5 p-3 rounded-lg bg-white border border-border/60 w-fit mx-auto">
          <img
            src={qrDataUrl}
            alt={`QR code de retrait pour ${storeName} (${pickupCode})`}
            className="size-36 object-contain"
            loading="lazy"
          />
          <span className="text-[11px] font-mono font-semibold text-zinc-700 tracking-widest">
            {pickupCode}
          </span>
        </div>
      )}
    </div>
  );
}

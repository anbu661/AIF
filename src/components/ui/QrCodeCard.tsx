import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeCardProps {
  value: string;
  title: string;
  subtitle?: string;
  size?: number;
}

export function QrCodeCard({ value, title, subtitle, size = 168 }: QrCodeCardProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setError(false);
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#1E5086',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className="flex flex-col items-center bg-surface border border-hairline rounded-xl p-5 text-center">
      <div
        className="flex items-center justify-center bg-white border border-hairline rounded-lg p-2"
        style={{ width: size + 16, height: size + 16 }}
      >
        {error ? (
          <span className="text-xs text-ink-muted px-2">QR unavailable</span>
        ) : dataUrl ? (
          <img src={dataUrl} alt={`QR code for ${title}`} width={size} height={size} className="block" />
        ) : (
          <div className="w-full h-full bg-surface-muted animate-pulse rounded" />
        )}
      </div>
      <p className="mt-3 text-sm font-semibold text-navy-900">{title}</p>
      {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
      <p className="mt-2 font-mono text-xs text-royal-600 tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

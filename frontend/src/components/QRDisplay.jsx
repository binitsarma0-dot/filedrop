'use client';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, ExternalLink, Download } from 'lucide-react';

export default function QRDisplay({ url, sessionId }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!url || !canvasRef.current) return;

    QRCode.toCanvas(canvasRef.current, url, {
      width: 240,
      margin: 2,
      color: {
        dark: '#ffffff',
        light: '#0f0f1a',
      },
      errorCorrectionLevel: 'M',
    });

    QRCode.toDataURL(url, {
      width: 240,
      margin: 2,
      color: { dark: '#ffffff', light: '#0f0f1a' },
    }).then(setQrDataUrl);
  }, [url]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const el = document.createElement('textarea');
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadQR = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `filedrop-${sessionId}.png`;
    a.click();
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* QR Code */}
      <div className="relative">
        <div className="p-3 rounded-2xl bg-surface-800 border border-surface-500 qr-glow">
          <canvas ref={canvasRef} className="rounded-xl block" />
        </div>

        {/* Corner decorations */}
        <div className="absolute -top-1 -left-1 w-5 h-5 border-t-2 border-l-2 border-brand-500 rounded-tl-lg" />
        <div className="absolute -top-1 -right-1 w-5 h-5 border-t-2 border-r-2 border-brand-500 rounded-tr-lg" />
        <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-2 border-l-2 border-brand-500 rounded-bl-lg" />
        <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-2 border-r-2 border-brand-500 rounded-br-lg" />
      </div>

      {/* Label */}
      <p className="text-xs text-white/40 text-center font-mono">
        Scan with camera or Google Lens
      </p>

      {/* URL display */}
      <div className="w-full max-w-xs">
        <div className="flex items-center gap-1 p-2 rounded-xl bg-surface-800 border border-surface-500">
          <span className="flex-1 text-xs text-white/50 font-mono truncate px-1">
            {url.replace('http://', '').replace('https://', '')}
          </span>

          <button
            onClick={copyLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/20 text-brand-500 text-xs font-medium transition-all"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-white/50 hover:text-white border border-surface-500 hover:border-surface-400 transition-all"
        >
          <ExternalLink size={12} />
          Open link
        </a>
        <button
          onClick={downloadQR}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-white/50 hover:text-white border border-surface-500 hover:border-surface-400 transition-all"
        >
          <Download size={12} />
          Save QR
        </button>
      </div>
    </div>
  );
}

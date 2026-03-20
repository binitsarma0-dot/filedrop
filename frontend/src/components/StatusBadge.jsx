'use client';
import clsx from 'clsx';

const STATUS_CONFIG = {
  idle: { label: 'Ready', color: 'text-white/40', dot: 'bg-white/20', pulse: false },
  waiting: { label: 'Waiting for receiver…', color: 'text-yellow-400', dot: 'bg-yellow-400', pulse: true },
  connected: { label: 'Receiver connected', color: 'text-brand-400', dot: 'bg-brand-500', pulse: false },
  transferring: { label: 'Transferring…', color: 'text-brand-400', dot: 'bg-brand-500', pulse: true },
  complete: { label: 'Transfer complete!', color: 'text-brand-400', dot: 'bg-brand-500', pulse: false },
  error: { label: 'Error', color: 'text-red-400', dot: 'bg-red-500', pulse: false },
  disconnected: { label: 'Disconnected', color: 'text-orange-400', dot: 'bg-orange-500', pulse: false },
  'fallback-ready': { label: 'Ready to download', color: 'text-brand-400', dot: 'bg-brand-500', pulse: false },
};

export default function StatusBadge({ status, message }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.idle;

  return (
    <div className="flex items-center gap-2">
      <div className="relative flex items-center justify-center">
        <div className={clsx('status-dot', config.dot)} />
        {config.pulse && (
          <div className={clsx('absolute status-dot animate-ping-slow opacity-60', config.dot)} />
        )}
      </div>
      <span className={clsx('text-sm font-medium', config.color)}>
        {message || config.label}
      </span>
    </div>
  );
}

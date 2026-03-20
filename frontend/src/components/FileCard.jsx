'use client';
import { X } from 'lucide-react';
import { formatBytes, getFileIcon } from '@/lib/utils';

export default function FileCard({ file, onRemove, progress, speed, status }) {
  const icon = getFileIcon(file.type, file.name);

  return (
    <div className="relative flex items-center gap-3 p-3 rounded-xl bg-surface-700 border border-surface-500 group">
      {/* File icon */}
      <div className="w-10 h-10 rounded-lg file-icon-bg flex items-center justify-center text-xl flex-shrink-0">
        {icon}
      </div>

      {/* File info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">{file.name}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-white/40 font-mono">{formatBytes(file.size)}</span>
          {speed > 0 && status === 'transferring' && (
            <>
              <span className="text-white/20">·</span>
              <span className="text-xs text-brand-500 font-mono speed-label">
                {formatBytes(speed)}/s
              </span>
            </>
          )}
        </div>

        {/* Progress bar */}
        {typeof progress === 'number' && progress > 0 && (
          <div className="mt-2 h-1 bg-surface-500 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress >= 100 ? 'bg-brand-500' : 'progress-shimmer'
              }`}
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Remove button */}
      {onRemove && (
        <button
          onClick={onRemove}
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-surface-500 text-white/40 hover:text-white"
        >
          <X size={14} />
        </button>
      )}

      {/* Status badge */}
      {status === 'complete' && (
        <div className="w-5 h-5 rounded-full bg-brand-500/20 border border-brand-500/40 flex items-center justify-center flex-shrink-0">
          <span className="text-xs text-brand-400">✓</span>
        </div>
      )}
    </div>
  );
}

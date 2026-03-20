'use client';
import { useState, useEffect } from 'react';
import { History, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { getHistory, clearHistory, formatBytes } from '@/lib/utils';

export default function TransferHistory() {
  const [history, setHistory] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setHistory(getHistory());
  }, [open]);

  const handleClear = () => {
    clearHistory();
    setHistory([]);
  };

  if (history.length === 0 && !open) return null;

  return (
    <div className="w-full max-w-xl mx-auto">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm text-white/40 hover:text-white/70 transition-colors w-full"
      >
        <History size={14} />
        <span>Recent transfers ({history.length})</span>
        <span className="ml-auto">{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      </button>

      {open && (
        <div className="mt-3 glass rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
            <span className="text-xs text-white/30 font-mono uppercase tracking-wider">History</span>
            {history.length > 0 && (
              <button
                onClick={handleClear}
                className="flex items-center gap-1 text-xs text-red-400/60 hover:text-red-400 transition-colors"
              >
                <Trash2 size={11} />
                Clear
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-white/30">No history yet</div>
          ) : (
            <div className="divide-y divide-white/5">
              {history.map((entry, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3">
                  <div className="text-xl">{entry.icon || '📁'}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white/80 truncate">{entry.fileName}</p>
                    <p className="text-xs text-white/30 font-mono">
                      {entry.fileSize ? formatBytes(entry.fileSize) : ''}{' '}
                      · {new Date(entry.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <div className={`text-xs px-2 py-0.5 rounded-full font-medium
                    ${entry.direction === 'sent'
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      : 'bg-brand-500/10 text-brand-400 border border-brand-500/20'
                    }`}>
                    {entry.direction === 'sent' ? '↑ Sent' : '↓ Received'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

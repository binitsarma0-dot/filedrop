'use client';
import { useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Download, Zap, Shield, AlertTriangle, RefreshCw, Lock } from 'lucide-react';
import StatusBadge from '@/components/StatusBadge';
import AmbientBackground from '@/components/AmbientBackground';
import { FileReceiver } from '@/lib/receiver';
import { formatBytes, formatSpeed, getFileIcon, saveToHistory } from '@/lib/utils';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

export default function ReceivePage() {
  const { sessionId } = useParams();
  const searchParams = useSearchParams();
  const hintPassword = searchParams.get('p') || '';

  const [sessionInfo, setSessionInfo] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [receivedFile, setReceivedFile] = useState(null);
  const [password, setPassword] = useState(hintPassword);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [started, setStarted] = useState(false);
  const receiverRef = useRef(null);

  // Load session info
  useEffect(() => {
    if (!sessionId) return;
    fetch(`${BACKEND_URL}/api/sessions/${sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
          return;
        }
        setSessionInfo(data);
        if (data.requiresPassword && !hintPassword) {
          setNeedsPassword(true);
        } else {
          // Auto-start if no password needed or password in URL
          startReceiving(hintPassword);
        }
      })
      .catch(() => setError('Failed to load session. Please try again.'));
  }, [sessionId]);

  const startReceiving = (pw = password) => {
    if (started) return;
    setStarted(true);
    setNeedsPassword(false);
    setStatus('connecting');

    const receiver = new FileReceiver({
      sessionId,
      password: pw,
      onProgress: ({ progress: p, speed: s }) => {
        setProgress(p);
        setSpeed(s);
      },
      onStatusChange: (s) => setStatus(s),
      onError: (msg) => {
        setError(msg);
        setStatus('error');
      },
      onComplete: ({ fileName, fileSize }) => {
        setReceivedFile({ name: fileName, size: fileSize });
        saveToHistory({
          fileName,
          fileSize,
          icon: getFileIcon('', fileName),
          direction: 'received',
        });
      },
    });
    receiverRef.current = receiver;
    receiver.start();
  };

  const handleServerDownload = () => {
    if (!receiverRef.current) return;
    receiverRef.current.triggerServerDownload(sessionId, BACKEND_URL);
  };

  const fileInfo = sessionInfo?.fileInfo || receivedFile;
  const icon = fileInfo ? getFileIcon(fileInfo.type || '', fileInfo.name || '') : '📁';

  return (
    <div className="relative min-h-dvh flex flex-col">
      <AmbientBackground />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
            <Zap size={16} className="text-black" />
          </div>
          <span className="font-bold text-lg tracking-tight">FileDrop</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white/30">
          <Shield size={12} className="text-brand-500" />
          Receiving
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">

          {/* Error state */}
          {error && (
            <div className="glass rounded-2xl p-8 text-center space-y-4 animate-slide-up">
              <div className="text-5xl">⚠️</div>
              <div>
                <h2 className="text-xl font-bold text-red-400">Transfer unavailable</h2>
                <p className="text-sm text-white/40 mt-2">{error}</p>
              </div>
              <a href="/" className="block w-full py-3 rounded-xl bg-surface-700 hover:bg-surface-600 text-sm font-medium text-center transition-colors">
                Go to FileDrop
              </a>
            </div>
          )}

          {/* Password gate */}
          {needsPassword && !error && (
            <div className="glass rounded-2xl p-8 space-y-5 animate-slide-up">
              <div className="text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mb-4">
                  <Lock size={24} className="text-yellow-400" />
                </div>
                <h2 className="text-xl font-bold">Password required</h2>
                <p className="text-sm text-white/40 mt-1">This file is password protected</p>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && startReceiving()}
                placeholder="Enter password…"
                autoFocus
                className="w-full px-4 py-3 rounded-xl bg-surface-700 border border-surface-500 focus:border-brand-500 text-sm text-white placeholder-white/20 outline-none transition-colors font-mono"
              />
              <button
                onClick={() => startReceiving()}
                className="btn-glow w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-black font-bold text-sm transition-all"
              >
                Unlock & Connect
              </button>
            </div>
          )}

          {/* Main transfer UI */}
          {!needsPassword && !error && (
            <div className="glass rounded-2xl p-6 space-y-6 animate-slide-up">

              {/* File preview */}
              {fileInfo && (
                <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-800 border border-surface-500">
                  <div className="w-12 h-12 rounded-xl file-icon-bg flex items-center justify-center text-2xl flex-shrink-0">
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {fileInfo.name || 'Unknown file'}
                    </p>
                    {fileInfo.size && (
                      <p className="text-xs text-white/40 font-mono mt-0.5">
                        {formatBytes(fileInfo.size)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Status */}
              <div className="space-y-3">
                <StatusBadge status={status} />

                {/* Progress bar */}
                {status === 'transferring' && progress > 0 && (
                  <div className="space-y-1.5">
                    <div className="h-2 bg-surface-600 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full progress-shimmer transition-all duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-white/30 font-mono">
                      <span>{Math.round(progress)}%</span>
                      {speed > 0 && <span>{formatSpeed(speed)}</span>}
                    </div>
                  </div>
                )}
              </div>

              {/* Waiting animation */}
              {(status === 'idle' || status === 'connecting' || status === 'waiting') && (
                <div className="flex flex-col items-center gap-3 py-4">
                  <div className="relative w-16 h-16">
                    <div className="absolute inset-0 rounded-full border-2 border-brand-500/20 animate-ping-slow" />
                    <div className="absolute inset-2 rounded-full border-2 border-brand-500/40 animate-pulse" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Download size={24} className="text-brand-500" />
                    </div>
                  </div>
                  <p className="text-xs text-white/40 text-center">
                    Establishing peer connection…
                  </p>
                </div>
              )}

              {/* Transferring animation */}
              {status === 'transferring' && (
                <div className="flex justify-center">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="w-1 rounded-full bg-brand-500 animate-pulse"
                        style={{
                          height: `${12 + i * 4}px`,
                          animationDelay: `${i * 0.1}s`,
                        }}
                      />
                    ))}
                    {[3, 2, 1].map((i) => (
                      <div
                        key={`r${i}`}
                        className="w-1 rounded-full bg-brand-500 animate-pulse"
                        style={{
                          height: `${12 + i * 4}px`,
                          animationDelay: `${(5 + (3 - i)) * 0.1}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Complete */}
              {status === 'complete' && (
                <div className="text-center space-y-3">
                  <div className="text-5xl animate-float">✅</div>
                  <div>
                    <p className="font-bold text-brand-400">Download complete!</p>
                    <p className="text-xs text-white/40 mt-1">
                      Check your downloads folder
                    </p>
                  </div>
                  <a
                    href="/"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-700 hover:bg-surface-600 text-sm font-medium transition-colors"
                  >
                    <RefreshCw size={14} />
                    Send a file
                  </a>
                </div>
              )}

              {/* Fallback server download */}
              {status === 'fallback-ready' && (
                <div className="space-y-3 text-center">
                  <p className="text-sm text-white/60">Direct transfer ready</p>
                  <button
                    onClick={handleServerDownload}
                    className="btn-glow flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-black font-bold text-sm transition-all"
                  >
                    <Download size={16} />
                    Download {fileInfo?.name}
                  </button>
                </div>
              )}

              {/* Error recovery */}
              {status === 'error' && (
                <div className="space-y-3">
                  <p className="text-xs text-red-400 text-center">{error}</p>
                  {sessionInfo?.hasFallback && (
                    <button
                      onClick={handleServerDownload}
                      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-700 hover:bg-surface-600 text-sm font-medium transition-colors"
                    >
                      <Download size={14} />
                      Try server download
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Info footer */}
          {!error && (
            <p className="text-center text-xs text-white/20 mt-6">
              Files transfer directly via WebRTC · No data stored on servers
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

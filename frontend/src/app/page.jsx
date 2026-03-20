'use client';
import { useState, useCallback, useRef, useEffect } from 'react';
import { Zap, Shield, Globe, RefreshCw, X } from 'lucide-react';
import DropZone from '@/components/DropZone';
import FileCard from '@/components/FileCard';
import QRDisplay from '@/components/QRDisplay';
import StatusBadge from '@/components/StatusBadge';
import TransferHistory from '@/components/TransferHistory';
import AmbientBackground from '@/components/AmbientBackground';
import { FileSender } from '@/lib/sender';
import { formatBytes, getFileIcon, saveToHistory } from '@/lib/utils';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

export default function HomePage() {
  const [files, setFiles] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [sessionUrl, setSessionUrl] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [progressMap, setProgressMap] = useState({});
  const [speedMap, setSpeedMap] = useState({});
  const [password, setPassword] = useState('');
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [phase, setPhase] = useState('upload'); // 'upload' | 'share' | 'done'
  const senderRef = useRef(null);

  const handleFilesSelected = useCallback((selected) => {
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      const newFiles = selected.filter((f) => !names.has(f.name));
      return [...prev, ...newFiles];
    });
    setError('');
  }, []);

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const startTransfer = async () => {
    if (files.length === 0) return;
    setError('');
    setStatus('creating');

    try {
      // 1. Create session on backend
      const res = await fetch(`${BACKEND_URL}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password || undefined }),
      });
      if (!res.ok) throw new Error('Failed to create session');
      const { sessionId: sid } = await res.json();
      setSessionId(sid);

      // 2. Build receiver URL
      const receiverUrl = `${window.location.origin}/receive/${sid}${password ? `?p=${encodeURIComponent(password)}` : ''}`;
      setSessionUrl(receiverUrl);
      setPhase('share');

      // 3. Start WebRTC sender for first file
      // (multi-file: queue them sequentially)
      const file = files[0];
      const sender = new FileSender({
        sessionId: sid,
        file,
        onProgress: ({ progress, speed }) => {
          setProgressMap((prev) => ({ ...prev, [file.name]: progress }));
          setSpeedMap((prev) => ({ ...prev, [file.name]: speed }));
        },
        onStatusChange: (s) => setStatus(s),
        onError: (msg) => {
          setError(msg);
          setStatus('error');
        },
        onComplete: () => {
          saveToHistory({
            fileName: file.name,
            fileSize: file.size,
            icon: getFileIcon(file.type, file.name),
            direction: 'sent',
          });
          setPhase('done');
        },
      });
      senderRef.current = sender;
      await sender.start();
    } catch (e) {
      setError(e.message || 'Something went wrong');
      setStatus('error');
    }
  };

  const reset = () => {
    senderRef.current?.cancel();
    senderRef.current = null;
    setFiles([]);
    setSessionId(null);
    setSessionUrl('');
    setStatus('idle');
    setError('');
    setProgressMap({});
    setSpeedMap({});
    setPassword('');
    setShowPasswordInput(false);
    setPhase('upload');
  };

  const overallProgress = files.length > 0
    ? files.reduce((sum, f) => sum + (progressMap[f.name] || 0), 0) / files.length
    : 0;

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

        <div className="flex items-center gap-4 text-xs text-white/30">
          <span className="flex items-center gap-1.5">
            <Shield size={12} className="text-brand-500" />
            End-to-end
          </span>
          <span className="flex items-center gap-1.5">
            <Globe size={12} className="text-brand-500" />
            P2P
          </span>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-8 gap-8">
        {/* Hero */}
        {phase === 'upload' && (
          <div className="text-center animate-fade-in">
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-none">
              Transfer files{' '}
              <span className="text-brand-500">instantly</span>
            </h1>
            <p className="mt-3 text-white/40 text-sm sm:text-base max-w-sm mx-auto">
              No accounts. No cloud. Direct device-to-device via WebRTC.
            </p>
          </div>
        )}

        {/* Upload phase */}
        {phase === 'upload' && (
          <div className="w-full max-w-xl space-y-4 animate-slide-up">
            <DropZone onFilesSelected={handleFilesSelected} multiple />

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map((file, i) => (
                  <FileCard
                    key={file.name + i}
                    file={file}
                    onRemove={() => removeFile(i)}
                  />
                ))}

                {/* Password toggle */}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    onClick={() => setShowPasswordInput(!showPasswordInput)}
                    className="text-xs text-white/40 hover:text-white/70 flex items-center gap-1.5 transition-colors"
                  >
                    <Shield size={12} />
                    {showPasswordInput ? 'Remove password' : 'Add password protection'}
                  </button>
                </div>

                {showPasswordInput && (
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password…"
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-700 border border-surface-500 focus:border-brand-500 text-sm text-white placeholder-white/20 outline-none transition-colors font-mono"
                  />
                )}

                <button
                  onClick={startTransfer}
                  disabled={files.length === 0}
                  className="btn-glow w-full py-3.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2"
                >
                  <Zap size={16} />
                  Generate QR & Share
                </button>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                <X size={14} />
                {error}
              </div>
            )}
          </div>
        )}

        {/* Share phase */}
        {phase === 'share' && (
          <div className="w-full max-w-4xl animate-slide-up">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Left: QR + Status */}
              <div className="glass rounded-2xl p-6 flex flex-col items-center gap-6">
                <div className="text-center">
                  <h2 className="text-xl font-bold">Scan to receive</h2>
                  <p className="text-sm text-white/40 mt-1">Open camera on the other device</p>
                </div>

                <QRDisplay url={sessionUrl} sessionId={sessionId} />

                <div className="w-full pt-2 border-t border-white/5">
                  <StatusBadge status={status} />

                  {status === 'transferring' && (
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-white/40">
                        <span>Progress</span>
                        <span className="font-mono">{Math.round(overallProgress)}%</span>
                      </div>
                      <div className="h-2 bg-surface-600 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full progress-shimmer transition-all duration-300"
                          style={{ width: `${overallProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: File list */}
              <div className="glass rounded-2xl p-6 flex flex-col gap-4">
                <div>
                  <h2 className="text-xl font-bold">Files queued</h2>
                  <p className="text-sm text-white/40 mt-1">
                    {formatBytes(files.reduce((s, f) => s + f.size, 0))} total
                  </p>
                </div>

                <div className="space-y-2 flex-1">
                  {files.map((file, i) => (
                    <FileCard
                      key={file.name + i}
                      file={file}
                      progress={progressMap[file.name]}
                      speed={speedMap[file.name]}
                      status={progressMap[file.name] >= 100 ? 'complete' : status}
                    />
                  ))}
                </div>

                {/* How it works */}
                <div className="mt-auto pt-4 border-t border-white/5 space-y-2">
                  {[
                    { n: 1, t: 'Receiver scans QR code' },
                    { n: 2, t: 'P2P connection established' },
                    { n: 3, t: 'File transfers directly' },
                  ].map(({ n, t }) => (
                    <div key={n} className="flex items-center gap-3 text-xs text-white/40">
                      <span className="w-5 h-5 rounded-full bg-surface-600 flex items-center justify-center font-mono text-white/60 flex-shrink-0">
                        {n}
                      </span>
                      {t}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-center">
              <button
                onClick={reset}
                className="flex items-center gap-2 text-sm text-white/40 hover:text-white/70 transition-colors"
              >
                <RefreshCw size={14} />
                Start new transfer
              </button>
            </div>
          </div>
        )}

        {/* Done phase */}
        {phase === 'done' && (
          <div className="w-full max-w-md text-center animate-slide-up">
            <div className="glass rounded-2xl p-8 space-y-6">
              <div className="w-20 h-20 mx-auto rounded-2xl bg-brand-500/20 border border-brand-500/30 flex items-center justify-center text-4xl animate-float">
                ✅
              </div>
              <div>
                <h2 className="text-2xl font-bold text-brand-400">Transfer complete!</h2>
                <p className="text-white/40 text-sm mt-2">
                  File was received successfully on the other device.
                </p>
              </div>
              <div className="space-y-2">
                {files.map((f) => (
                  <div key={f.name} className="flex items-center justify-between px-4 py-2 rounded-xl bg-surface-700 text-sm">
                    <span className="text-white/80 truncate">{f.name}</span>
                    <span className="text-white/40 font-mono ml-2 flex-shrink-0">{formatBytes(f.size)}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={reset}
                className="btn-glow w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-black font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                <RefreshCw size={16} />
                Send another file
              </button>
            </div>
          </div>
        )}
      </main>

      {/* History */}
      <div className="relative z-10 px-4 pb-8">
        <TransferHistory />
      </div>

      {/* Footer */}
      <footer className="relative z-10 text-center py-4 text-xs text-white/20 border-t border-white/5">
        FileDrop · Peer-to-peer · No server storage · Files never leave your device
      </footer>
    </div>
  );
}

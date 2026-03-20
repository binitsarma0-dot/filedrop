import { Suspense } from 'react';
import ReceivePage from './page';

export default function ReceiveLayout({ children }) {
  return (
    <Suspense fallback={
      <div className="min-h-dvh flex items-center justify-center">
        <div className="flex items-center gap-3 text-white/40 text-sm">
          <div className="w-4 h-4 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
          Loading…
        </div>
      </div>
    }>
      {children}
    </Suspense>
  );
}

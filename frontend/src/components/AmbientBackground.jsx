'use client';

export default function AmbientBackground() {
  return (
    <>
      {/* Ambient glow blobs */}
      <div
        className="ambient-glow w-[600px] h-[600px] -top-32 -left-48 opacity-20"
        style={{ background: 'radial-gradient(circle, rgba(34,197,94,0.4) 0%, transparent 70%)' }}
      />
      <div
        className="ambient-glow w-[400px] h-[400px] top-1/2 -right-32 opacity-10"
        style={{ background: 'radial-gradient(circle, rgba(34,197,94,0.3) 0%, transparent 70%)' }}
      />
      <div
        className="ambient-glow w-[300px] h-[300px] bottom-0 left-1/3 opacity-10"
        style={{ background: 'radial-gradient(circle, rgba(16,163,74,0.3) 0%, transparent 70%)' }}
      />

      {/* Grid pattern */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
          backgroundSize: '60px 60px',
        }}
      />
    </>
  );
}

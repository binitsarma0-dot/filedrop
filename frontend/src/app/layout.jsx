import { Syne, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const syne = Syne({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-syne',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata = {
  title: 'FileDrop — Instant P2P File Transfer',
  description:
    'Transfer files instantly between any devices using QR codes and peer-to-peer technology. No account needed.',
  icons: { icon: '/favicon.ico' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className={`${syne.variable} ${jetbrains.variable} font-sans bg-surface-900 text-white antialiased`}>
        {children}
      </body>
    </html>
  );
}

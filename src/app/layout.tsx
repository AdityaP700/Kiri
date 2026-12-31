import type { Metadata, Viewport } from 'next';
import { preload } from 'react-dom';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kiri · Turn a photo into a little paper world',
  description: 'Drop a photo. Kiri cuts and folds it into an interactive paper keepsake right on your device. No upload, no account.',
};

export const viewport: Viewport = {
  themeColor: '#FFF8EE',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  for (const file of ['fraunces-700', 'fraunces-700-italic', 'dm-sans-400', 'dm-sans-500', 'dm-sans-700']) {
    preload(`/fonts/${file}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  }
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

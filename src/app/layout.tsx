import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/schibsted-grotesk';
import './globals.css';

export const metadata: Metadata = {
  title: 'Image Magic Pro · Compress, resize, crop and convert images',
  description:
    'Free image tools that run in your browser: compress to a target size, resize, crop, convert to JPEG, PNG, WebP or AVIF, open iPhone HEIC photos and remove hidden location data. Nothing is uploaded.',
  openGraph: {
    title: 'Image Magic Pro',
    description: 'Compress, resize, crop and convert images in your browser. Nothing is uploaded.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#f4f4f1',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import './globals.css';
import catalog from '@/data/catalog';

export const metadata = {
  // Test version: keep it out of search engines. Remove this line at launch.
  robots: { index: false, follow: false },
  title: `Grillz Builder · ${catalog.brand.name}`,
  description: 'Design your grillz and request a fitting. Prices shown are estimates; your final quote follows a dentist\'s scan.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
  colorScheme: 'dark',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=clash-grotesk@300,400,500,600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

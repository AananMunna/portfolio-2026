import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
  preload: false, // only used for small labels, so don't block first paint
});

export const metadata: Metadata = {
  title: { default: 'Aanan Munna | Full Stack Developer', template: '%s | Aanan Munna' },
  description:
    'Full Stack Developer building production SaaS, marketplace and logistics platforms with Next.js, React, Node.js, PostgreSQL and MongoDB.',
  openGraph: {
    type: 'website',
    title: 'Aanan Munna | Full Stack Developer',
    description: 'Full-stack developer who ships real products with Next.js and Node.',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/favicon-180x180.png',
  },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfd' },
    { media: '(prefers-color-scheme: dark)', color: '#03050c' },
  ],
};

// Theme = the device's preference (prefers-color-scheme). A manual toggle wins
// for the rest of the browser session; otherwise the site also follows the
// device live (e.g. auto dark at night). Runs before first paint: no flash.
// Marks low-end devices (4 GB / 4 cores or less) so CSS can drop costly effects.
const liteScript = `(function(){var n=navigator;if((n.deviceMemory||8)<=4||(n.hardwareConcurrency||8)<=4)document.documentElement.classList.add("lite")})();`;

const themeScript = `(function(){try{var d=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)");function set(x){d.dataset.theme=x?"dark":"light"}var s=null;try{s=sessionStorage.getItem("theme")}catch(e){}set(s?s==="dark":m.matches);var f=function(e){var t=null;try{t=sessionStorage.getItem("theme")}catch(x){}if(!t)set(e.matches)};m.addEventListener?m.addEventListener("change",f):m.addListener(f)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: liteScript }} />
      </head>
      <body suppressHydrationWarning>
        <Navbar />
        <div id="page-root">
          {children}
          <Footer />
        </div>
      </body>
    </html>
  );
}

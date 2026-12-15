import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Hyper - Project command centre', description: 'Your private project command centre, tasks and build continuity.', robots: { index: false, follow: false } };
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en-AU"><body>{children}</body></html>;
}

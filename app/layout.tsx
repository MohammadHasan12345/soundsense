import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { ProfileProvider } from '@/lib/profileContext';
import SiteNav from '@/components/SiteNav';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'SoundSense — captions that know which sounds your ears drop',
  description:
    'Most hearing loss does not lower the volume — it erases specific sounds. SoundSense learns your hearing profile and flags only the words you are likely to confuse, then coaches the person speaking to you.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ProfileProvider>
          <SiteNav />
          <main className="flex-1 flex flex-col">{children}</main>
        </ProfileProvider>
      </body>
    </html>
  );
}

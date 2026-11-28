import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dot Notes — Smart Study & Work Notes powered by Dobal AI',
  description:
    'A calm, fast notes workspace for students and employees. Organize study & meeting notes, import PDFs locally, and generate summaries, flashcards, MoMs, and follow-up emails with Dobal AI.',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}

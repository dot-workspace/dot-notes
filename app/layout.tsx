import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dot Notes — Clean Study & Work Notes',
  description:
    'A calm, fast notes workspace for students and employees. Organize study & meeting notes, import PDFs locally, and generate summaries, flashcards, MoMs, and follow-up emails with Dobal AI.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}

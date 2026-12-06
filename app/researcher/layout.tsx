import type { Metadata } from 'next';

// Researcher pages get the STAR Lab tab icon instead of the template's favicon.
export const metadata: Metadata = {
  icons: { icon: { url: '/icons/researcher.svg', type: 'image/svg+xml' } },
};

export default function ResearcherLayout({ children }: { children: React.ReactNode }) {
  return children;
}

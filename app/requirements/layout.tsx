import type { ReactNode } from 'react';
import '@fontsource/fira-sans/400.css';
import '@fontsource/fira-sans/500.css';
import '@fontsource/fira-sans/600.css';
import '@fontsource/ubuntu/700.css';
import './requirements.css';

export const metadata = {
  title: 'Бизнес-требования · Alifba',
  robots: { index: false, follow: false },
};

export default function RequirementsLayout({ children }: { children: ReactNode }) {
  return <html lang="ru"><body>{children}</body></html>;
}

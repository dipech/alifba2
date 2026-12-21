import type { ReactNode } from 'react';
import '@fontsource/fira-sans/400.css';
import '@fontsource/fira-sans/500.css';
import '@fontsource/fira-sans/600.css';
import '@fontsource/ubuntu/700.css';
import '../styles.css';
import './admin.css';
import { StoreProvider } from '../../components/store';

export const metadata = {
  title: 'Управление магазином • Alifba',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <html lang="ru"><body>
    <StoreProvider>{children}</StoreProvider>
  </body></html>;
}

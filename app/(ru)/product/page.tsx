import { Suspense } from 'react';
import { LocalEntry } from '../../../components/pages';
export const metadata = { title: 'Товар' };
export default function Page() { return <Suspense><LocalEntry kind="product" /></Suspense>; }

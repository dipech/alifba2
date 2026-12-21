import { Suspense } from 'react';
import { LocalEntry } from '../../../../components/pages';
export const metadata = { title: 'News' };
export default function Page() { return <Suspense><LocalEntry kind="event" /></Suspense>; }

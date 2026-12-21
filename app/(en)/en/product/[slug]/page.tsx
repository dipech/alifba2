import { notFound } from 'next/navigation';
import { ProductPage } from '../../../../../components/pages';
import { products } from '../../../../../lib/shop';
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return products.map(({ slug }) => ({ slug })); }
export const metadata = { title: 'Product' };
export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!products.some(item => item.slug === slug)) notFound();
  return <ProductPage slug={slug} />;
}

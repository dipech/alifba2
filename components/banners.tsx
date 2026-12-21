'use client';

import Image from 'next/image';
import Link from 'next/link';
import { eventPath, localizeEvent, media } from '../lib/shop';
import type { Slide } from '../lib/content';
import { useStore } from './store';
import { useLocale } from './locale';
import { Carousel } from './carousel';

function AssortmentSlide({ slide }: { slide: Slide }) {
  const { locale } = useLocale();
  const copy = (key: 'kicker' | 'title' | 'text') => locale === 'en' && slide.en[key] || slide[key];
  return <div className="assortment-slide">
    <div className="assortment-copy">
      <p className="assortment-kicker">{copy('kicker')}</p>
      <h1>{copy('title')}</h1>
      <p>{copy('text')}</p>
    </div>
    <div className={`assortment-images image-count-${slide.images.length}`} aria-hidden>
      {slide.images.map((image, index) => <div key={index} className={`assortment-object object-${index}`}>
        <Image src={media(image)} alt="" fill sizes="(max-width: 760px) 100px, 150px" priority />
      </div>)}
    </div>
  </div>;
}

export function Banners() {
  const { locale, t, href } = useLocale();
  const { db } = useStore();
  const selected = db.events.find(event => event.slug === db.newsBannerSlug && !event.hidden);
  const news = selected && localizeEvent(selected, locale);
  const slides = db.slides.filter(slide => !slide.hidden);
  if (!news && !slides.length) return null;
  return <div className={news && slides.length ? 'hero' : 'hero hero-single'}>
    {!!slides.length && <section className="assortment-banner">
      {slides.length > 1 ? <Carousel key={slides.length} title={t('Книги, канцтовары и игрушки')}>
        {slides.map(slide => <AssortmentSlide key={slide.id} slide={slide} />)}
      </Carousel> : <AssortmentSlide slide={slides[0]} />}
    </section>}
    {news && <Link className="news-banner" href={href(eventPath(news.slug))}>
      <Image src={media(news.image)} alt="" fill sizes="(max-width: 760px) 100vw, 300px" priority />
      <div className="news-banner-copy"><span>{t('Новости')}</span><h2>{news.name}</h2></div>
    </Link>}
  </div>;
}

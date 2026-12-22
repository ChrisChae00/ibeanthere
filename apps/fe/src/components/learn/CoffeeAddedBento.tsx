'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { CoffeeDrink, Locale } from '@/data/coffee/types';
import styles from './CoffeeAddedBento.module.css';

const layoutBySelection: Record<string, readonly string[]> = {
  affogato: ['affogato', 'einspanner', 'irish-coffee', 'vietnamese-coffee', 'dalgona'],
  einspanner: ['affogato', 'einspanner', 'irish-coffee', 'vietnamese-coffee', 'dalgona'],
  'irish-coffee': ['affogato', 'einspanner', 'vietnamese-coffee', 'irish-coffee', 'dalgona'],
  'vietnamese-coffee': ['irish-coffee', 'einspanner', 'dalgona', 'affogato', 'vietnamese-coffee'],
  dalgona: ['affogato', 'einspanner', 'vietnamese-coffee', 'irish-coffee', 'dalgona'],
};

/** Select a card to feature it, or select it again to return to the compact grid. */
export default function CoffeeAddedBento({
  drinks,
  locale,
}: {
  drinks: CoffeeDrink[];
  locale: string;
}) {
  const id = useId();
  const loc = locale as Locale;
  const reducedMotion = useReducedMotion();
  const [selectedSlug, setSelectedSlug] = useState<string | null>('affogato');
  const layout = selectedSlug
    ? layoutBySelection[selectedSlug] ?? layoutBySelection.affogato
    : layoutBySelection.affogato;
  const orderedDrinks = [...drinks].sort(
    (left, right) => layout.indexOf(left.slug) - layout.indexOf(right.slug),
  );

  return (
    <motion.ul className={styles.grid}>
      {orderedDrinks.map(drink => {
        const copy = drink.content[loc];
        const isSelected = drink.slug === selectedSlug;
        const descriptionId = `${id}-${drink.slug}-description`;

        return (
          <motion.li
            key={drink.slug}
            layout
            initial={false}
            transition={{
              layout: {
                duration: reducedMotion ? 0 : 0.42,
                ease: [0.22, 1, 0.36, 1],
              },
            }}
            className={`${styles.card} ${isSelected ? styles.wide : ''}`}
          >
            <button
              type="button"
              aria-expanded={isSelected}
              aria-controls={isSelected ? descriptionId : undefined}
              onClick={() => setSelectedSlug(current => current === drink.slug ? null : drink.slug)}
              className={styles.toggle}
            >
              <motion.span layout transition={{ layout: { duration: 0 } }} className={styles.copy}>
                <span className={styles.heading}>
                  <span className={styles.title}>{copy.name}</span>
                  <ChevronRight
                    aria-hidden
                    className={`${styles.chevron} ${isSelected ? styles.chevronOpen : ''}`}
                  />
                </span>
                <AnimatePresence initial={false}>
                  {isSelected && (
                    <motion.span
                      key="description"
                      id={descriptionId}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeInOut' }}
                      className={styles.description}
                    >
                      {copy.line}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.span>
              <span className={`${styles.imageFrame} ${isSelected ? '' : styles.imageFrameCentered}`}>
                <Image
                  src={`/pics/coffee-bento/${drink.slug}.svg`}
                  alt=""
                  width={480}
                  height={400}
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 40vw, 42vw"
                  unoptimized
                  className={styles.image}
                />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isSelected && (
                <motion.span
                  key="details-link"
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    layout: { duration: 0 },
                    opacity: { duration: reducedMotion ? 0 : 0.2, ease: 'easeInOut' },
                  }}
                  className={styles.detailsLinkFrame}
                >
                  <Link href={`/${locale}/learn/coffee/${drink.slug}`} className={styles.detailsLink}>
                    {locale === 'ko' ? '전체 설명 보기' : 'Read the full explanation'}
                  </Link>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

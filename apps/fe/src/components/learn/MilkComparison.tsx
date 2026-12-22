'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ComparisonDrink } from '@/data/coffee/guide';
import { TEXT_LINK } from './GuideParts';
import styles from './MilkComparison.module.css';

const fractions = {
  '0': { height: 0, label: '0' },
  '1/4': { height: 25, label: '¼' },
  '1/3': { height: 100 / 3, label: '⅓' },
  '1/2': { height: 50, label: '½' },
  '3/4': { height: 75, label: '¾' },
  '1': { height: 100, label: '100%' },
};

export default function MilkComparison({
  drinks,
  labels,
}: {
  drinks: (ComparisonDrink & { name: string; href: string })[];
  labels: Record<'espresso' | 'water' | 'milk' | 'foam' | 'thin' | 'previous' | 'next' | 'titleHint', string>;
}) {
  const [preview, setPreview] = useState({ index: 0, direction: 1 });
  const drink = drinks[preview.index];
  const espresso = fractions[drink.espresso];
  const milk = fractions[drink.milk];
  const foam = drink.foam === null ? null : {
    none: { height: 0, label: '0' },
    third: fractions['1/3'],
    thin: { height: 6, label: labels.thin },
  }[drink.foam];
  const ingredients = [
    { key: 'espresso', name: labels.espresso, ...espresso },
    ...(drink.water !== '0' ? [{ key: 'water', name: labels.water, ...fractions[drink.water] }] : []),
    { key: 'milk', name: labels.milk, ...milk },
    ...(foam ? [{ key: 'foam', name: labels.foam, ...foam }] : []),
  ];

  const move = (direction: number) => {
    setPreview(current => {
      const index = current.index + direction;
      return index < 0 || index >= drinks.length ? current : { index, direction };
    });
  };

  return (
    <div className={styles.comparison}>
      <div className={styles.display}>
        <div
          className={`${styles.cup} ${drink.slug === 'espresso' || drink.slug === 'cortado' ? `${styles.cupShort} ${styles.cupWhite}` : ''}`}
          aria-hidden="true"
        >
          <div className={styles.vessel}>
            {[...ingredients].reverse().map(ingredient => (
              <div
                key={ingredient.key}
                className={styles.layer}
                data-ingredient={ingredient.key}
                style={{ height: `${ingredient.height}%` }}
              />
            ))}
          </div>
        </div>
        <div aria-live="polite">
          <div key={drink.slug} className={styles.details} data-backward={preview.direction < 0 ? '' : undefined}>
            <h3 className="font-display text-2xl leading-tight sm:text-3xl">
              <Link href={drink.href} className={TEXT_LINK}>{drink.name}</Link>
            </h3>
            <p className="mt-1 text-xs tracking-wide text-ink-secondary">{labels.titleHint}</p>
            <dl className={styles.ingredients}>
              {ingredients.map(ingredient => (
                <div className={styles.ingredient} key={ingredient.key}>
                  <dt>
                    <span className={styles.swatch} data-ingredient={ingredient.key} aria-hidden="true" />
                    {ingredient.name}
                  </dt>
                  <dd>{ingredient.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
      <div className={styles.controls}>
        <button type="button" aria-label={labels.previous} disabled={preview.index === 0} onClick={() => move(-1)}>
          <ChevronLeft aria-hidden size={22} />
        </button>
        <span className="text-sm tabular-nums text-ink-secondary">{preview.index + 1} / {drinks.length}</span>
        <button type="button" aria-label={labels.next} disabled={preview.index === drinks.length - 1} onClick={() => move(1)}>
          <ChevronRight aria-hidden size={22} />
        </button>
      </div>
    </div>
  );
}

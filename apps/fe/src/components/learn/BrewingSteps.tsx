'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { BrewingRecipe } from '@/data/coffee/recipes';
import type { Locale } from '@/data/coffee/types';
import styles from './BrewingSteps.module.css';

export default function BrewingSteps({
  slug,
  locale,
  recipe,
}: {
  slug: string;
  locale: Locale;
  recipe: BrewingRecipe;
}) {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const reducedMotion = useReducedMotion();
  const ko = locale === 'ko';
  const { dose, water, timing, steps } = recipe.content[locale];
  const [title, instructions, photoAlt] = steps[step - 1];

  function goTo(next: number, nextDirection = next > step ? 1 : -1) {
    if (next === step) return;
    setDirection(nextDirection);
    setStep(next);
  }

  return (
    <section id="recipe" aria-labelledby="recipe-heading" className="scroll-mt-[calc(var(--nav-h)+2rem)]">
      <h2 id="recipe-heading" className="font-display text-2xl leading-snug text-ink-primary sm:text-3xl">
        {ko ? '추출 레시피' : 'Brewing recipe'}
      </h2>
      <dl className={styles.specs}>
        <div><dt>{ko ? '원두' : 'Coffee'}</dt><dd>{dose}</dd></div>
        <div><dt>{ko ? '물' : 'Water'}</dt><dd>{water}</dd></div>
        <div><dt>{ko ? '추출 시간' : 'Brew time'}</dt><dd>{timing}</dd></div>
      </dl>
      <div className={`${styles.layout} mt-4`}>
        <button
          type="button"
          className={`${styles.arrow} ${step === 1 ? styles.arrowHidden : ''}`}
          disabled={step === 1}
          aria-label={ko ? '이전 단계' : 'Previous step'}
          onClick={() => goTo(Math.max(1, step - 1), -1)}
        >
          <ArrowLeft aria-hidden />
        </button>
        <div className={styles.viewport} aria-live="polite">
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              className={styles.slide}
              variants={{
                enter: (value: number) => ({ x: reducedMotion ? 0 : `${value * 100}%`, opacity: reducedMotion ? 1 : 0 }),
                center: { x: 0, opacity: 1 },
                exit: (value: number) => ({ x: reducedMotion ? 0 : `${value * -100}%`, opacity: reducedMotion ? 1 : 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className={styles.description}>
                <h3>{title}</h3>
                <p>{instructions}</p>
              </div>
              <div className={styles.media}>
                <Image
                  src={`/pics/guide/recipes/${slug}-${step}.webp`}
                  alt={photoAlt}
                  width={960}
                  height={960}
                  sizes="(min-width: 768px) 320px, (min-width: 640px) 45vw, 100vw"
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <button
          type="button"
          className={`${styles.arrow} ${step === steps.length ? styles.arrowHidden : ''}`}
          disabled={step === steps.length}
          aria-label={ko ? '다음 단계' : 'Next step'}
          onClick={() => goTo(Math.min(steps.length, step + 1), 1)}
        >
          <ArrowRight aria-hidden />
        </button>
      </div>
      <nav className={styles.pagination} aria-label={ko ? '추출 단계 선택' : 'Choose brewing step'}>
        {steps.map(([stepTitle], index) => {
          const number = index + 1;
          return (
            <button
              key={number}
              type="button"
              aria-label={ko ? `${number}단계 – ${stepTitle}` : `Step ${number} – ${stepTitle}`}
              aria-current={step === number ? 'step' : undefined}
              className={styles.number}
              onClick={() => goTo(number)}
            >
              {number}
            </button>
          );
        })}
      </nav>
      <p className="mt-4 text-xs text-ink-secondary">
        {ko ? '레시피 참고 ' : 'Recipe reference '}
        <a className="underline underline-offset-4" href={recipe.source} target="_blank" rel="noopener noreferrer">
          {recipe.publisher}
        </a>
        {recipe.techniqueSource && (
          <>
            {' · '}
            <a className="underline underline-offset-4" href={recipe.techniqueSource.url} target="_blank" rel="noopener noreferrer">
              {recipe.techniqueSource.label}
            </a>
          </>
        )}
      </p>
    </section>
  );
}

'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Logo from '@/shared/ui/Logo';
import styles from './DatedTimeline.module.css';

type TimelineEvent = { year: number; label: string; details: ReactNode };
const PIXELS_PER_YEAR = 32;

export default function DatedTimeline({
  events,
  instructions,
  previousLabel,
  nextLabel,
}: {
  events: TimelineEvent[];
  instructions: string;
  previousLabel: string;
  nextLabel: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const axis = useRef<HTMLDivElement>(null);
  const overview = useRef<HTMLDivElement>(null);
  const pendingStop = useRef<number | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(0);
  const [destination, setDestination] = useState<number | null>(null);
  const { positions, stops, scrollDistance } = useMemo(() => {
    const positions = events.map(event => (event.year - events[0].year) * PIXELS_PER_YEAR);
    let scrollDistance = 0;
    const stops = events.map((event, index) => {
      if (index > 0) {
        // Cap the scroll for long gaps while keeping the axis proportional to the years.
        const years = event.year - events[index - 1].year;
        scrollDistance += Math.min(360, 190 + years * 3);
      }
      return scrollDistance;
    });
    return { positions, stops, scrollDistance };
  }, [events]);
  const axisLength = positions.at(-1) ?? 0;

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const sync = () => {
      setEnabled(media.matches && events.length > 1);
      if (!media.matches) {
        pendingStop.current = null;
        setActive(0);
      }
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [events.length]);

  useEffect(() => {
    const scrollArea = scroller.current;
    const track = axis.current;
    if (!enabled || !scrollArea || !track) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const distance = Math.max(0, Math.min(scrollDistance, scrollArea.scrollLeft));
      const end = stops.findIndex(stop => stop >= distance);
      const start = Math.max(0, end - 1);
      const fraction = start === end ? 0 : (distance - stops[start]) / (stops[end] - stops[start]);
      const position = positions[start] + (positions[end] - positions[start]) * fraction;
      track.style.transform = `translate3d(${-position}px, 0, 0)`;
      overview.current?.style.setProperty('--timeline-position', `${(position / axisLength) * 100}%`);

      const target = pendingStop.current;
      if (target !== null) {
        if (Math.abs(distance - stops[target]) > 1) return;
        pendingStop.current = null;
        setActive(target);
        return;
      }
      setActive(fraction < 0.5 ? start : end);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scrollArea.addEventListener('scroll', schedule, { passive: true });
    return () => {
      scrollArea.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [enabled, positions, stops, scrollDistance, axisLength]);

  const goTo = (index: number) => {
    const scrollArea = scroller.current;
    const stop = stops[index];
    if (!scrollArea || stop === undefined || index === (pendingStop.current ?? active)) return;
    pendingStop.current = index;
    setDestination(index);
    scrollArea.scrollTo({ left: stop, behavior: 'smooth' });
    if (scrollArea.scrollLeft === stop) {
      pendingStop.current = null;
      setActive(index);
    }
  };

  return (
    <div className={styles.timeline}>
      {enabled && <p id="dates-timeline-instructions" className="mt-3 text-sm text-ink-secondary">{instructions}</p>}
      {enabled && (
        <div className={styles.overview} aria-hidden="true">
          <div ref={overview} className={styles.overviewTrack}>
            {positions.map((position, index) => (
              <span
                key={events[index].year}
                className={styles.overviewTick}
                style={{ left: `${(position / axisLength) * 100}%` }}
              />
            ))}
            <span className={styles.overviewMarker} />
          </div>
          <div className={styles.overviewRange}>
            <span>{events[0].label}</span>
            <span>{events.at(-1)?.label}</span>
          </div>
        </div>
      )}
      <div data-animated={enabled ? '' : undefined}>
        <div
          className={styles.stage}
          role={enabled ? 'group' : undefined}
          tabIndex={enabled ? 0 : undefined}
          aria-labelledby={enabled ? 'dates-heading' : undefined}
          aria-describedby={enabled ? 'dates-timeline-instructions' : undefined}
          onKeyDown={event => {
            if (event.target !== event.currentTarget) return;
            const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (!direction) return;
            event.preventDefault();
            goTo((pendingStop.current ?? active) + direction);
          }}
        >
          {enabled && (
            <div ref={scroller} className={styles.scroller} aria-hidden="true" tabIndex={-1}>
              <div style={{ width: `calc(100% + ${scrollDistance}px)` }} />
            </div>
          )}
          {enabled && (
            <div className={styles.axisWindow}>
              <div ref={axis} className={styles.axis} style={{ width: axisLength }}>
                {events.map((event, index) => (
                  <button
                    key={event.year}
                    type="button"
                    tabIndex={-1}
                    className={styles.marker}
                    data-active={index === active ? '' : undefined}
                    data-turn={index === active && index === destination ? '' : undefined}
                    style={{ left: positions[index] }}
                    onClick={() => goTo(index)}
                  >
                    {index === active && <Logo className={styles.markerLogo} />}
                    <span>{event.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <ol className={styles.events}>
            {events.map((event, index) => (
              <li
                key={event.year}
                className={styles.event}
                data-active={index === active ? '' : undefined}
                inert={enabled && index !== active}
              >
                <span className={styles.date}>{event.label}</span>
                <div>{event.details}</div>
              </li>
            ))}
          </ol>
          {enabled && (
            <>
              <button
                type="button"
                className={`${styles.arrow} ${styles.previous}`}
                aria-label={previousLabel}
                disabled={active === 0}
                onClick={() => goTo((pendingStop.current ?? active) - 1)}
              >
                <ChevronLeft aria-hidden size={22} />
              </button>
              <button
                type="button"
                className={`${styles.arrow} ${styles.next}`}
                aria-label={nextLabel}
                disabled={active === events.length - 1}
                onClick={() => goTo((pendingStop.current ?? active) + 1)}
              >
                <ChevronRight aria-hidden size={22} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

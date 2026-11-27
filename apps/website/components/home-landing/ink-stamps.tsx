import { useId } from 'react';
import styles from './home-landing.module.css';

/**
 * Rubber-stamp marks that make the page feel handled: a round postmark with
 * cancellation waves and a perforated postage stamp. The ink filter roughens
 * the edges and leaves patchy gaps, like a real stamp pressed by hand.
 * Decorative only.
 */

type Tone = 'ink' | 'red' | 'paper';

const TONE_CLASS: Record<Tone, string> = {
  ink: styles.toneInk,
  red: styles.toneRed,
  paper: styles.tonePaper,
};

function InkFilter({ id, seed }: { id: string; seed: number }) {
  return (
    <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={seed} result="grain" />
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="3" xChannelSelector="R" yChannelSelector="G" result="rough" />
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed={seed + 7} result="blots" />
      <feColorMatrix in="blots" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.2 0 0 0 -0.75" result="pressure" />
      <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed={seed + 3} result="speckle" />
      <feColorMatrix in="speckle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -1.9" result="dots" />
      <feComposite in="pressure" in2="dots" operator="arithmetic" k1="1" result="mask" />
      <feComposite in="rough" in2="mask" operator="in" />
    </filter>
  );
}

export function InkPostmark({
  city = 'ROMA',
  date = '12 · 5 · 87',
  tone = 'ink',
  waves = true,
  seed = 2,
  className,
}: {
  city?: string;
  date?: string;
  tone?: Tone;
  waves?: boolean;
  seed?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      viewBox={waves ? '0 0 260 150' : '0 0 150 150'}
      className={`${styles.stamp} ${TONE_CLASS[tone]} ${className ?? ''}`}
      aria-hidden
      focusable="false"
    >
      <defs>
        <InkFilter id={`${id}-ink`} seed={seed} />
        <path id={`${id}-top`} d="M27 75 A48 48 0 0 1 123 75" />
        <path id={`${id}-bottom`} d="M22 77 A53 53 0 0 0 128 77" />
      </defs>
      <g filter={`url(#${id}-ink)`}>
        <g fill="none" stroke="currentColor">
          <circle cx="75" cy="75" r="66" strokeWidth="4" />
          <circle cx="75" cy="75" r="34" strokeWidth="2" />
          {waves ? (
            <path
              d="M128 40 q16 -10 32 0 t32 0 t32 0 t32 0 M138 60 q16 -10 32 0 t32 0 t32 0 t32 0 M140 80 q16 -10 32 0 t32 0 t32 0 t32 0 M138 100 q16 -10 32 0 t32 0 t32 0 t32 0 M128 120 q16 -10 32 0 t32 0 t32 0 t32 0"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          ) : null}
          <path d="M14 66 l8 8 m0 -8 l-8 8 M14 86 l8 8 m0 -8 l-8 8" strokeWidth="2" />
        </g>
        <g fill="currentColor" className={styles.stampText}>
          <text fontSize="19" letterSpacing="5">
            <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
              {city}
            </textPath>
          </text>
          <text fontSize="15" letterSpacing="3">
            <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
              {date}
            </textPath>
          </text>
          <text x="75" y="81" fontSize="15" letterSpacing="1.5" textAnchor="middle">
            IMBUSTAI
          </text>
        </g>
      </g>
    </svg>
  );
}

/** A perforated postage stamp: paper edge, red field, envelope, value. */
export function PostageStamp({ value = 'L. 750', className }: { value?: string; className?: string }) {
  const id = useId();
  const holes: [number, number][] = [];
  for (let i = 0; i <= 10; i += 1) holes.push([4 + i * 11.2, 4], [4 + i * 11.2, 146]);
  for (let i = 0; i <= 12; i += 1) holes.push([4, 4 + i * 11.83], [116, 4 + i * 11.83]);
  return (
    <svg viewBox="0 0 120 150" className={`${styles.stamp} ${className ?? ''}`} aria-hidden focusable="false">
      <defs>
        <mask id={id}>
          <rect width="120" height="150" fill="#fff" />
          {holes.map(([cx, cy], index) => (
            <circle key={index} cx={cx} cy={cy} r="3.4" fill="#000" />
          ))}
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <rect width="120" height="150" className={styles.pPaper} />
        <rect x="12" y="12" width="96" height="126" className={styles.pRed} />
        <rect x="26" y="46" width="68" height="44" className={styles.pPaper} />
        <path d="M26 46 L60 72 L94 46" fill="none" className={styles.pInkStroke} strokeWidth="3" strokeLinejoin="round" />
        <text x="60" y="34" textAnchor="middle" fontSize="16" letterSpacing="2" className={styles.pPosterText}>
          IMBUSTAI
        </text>
        <text x="60" y="124" textAnchor="middle" fontSize="24" className={styles.pPosterText}>
          {value}
        </text>
      </g>
    </svg>
  );
}

import { useId } from 'react';
import styles from './home-landing.module.css';

/**
 * Printed postal objects: the hero envelope and the three posters of the
 * «Visione» wall. They keep the printed (light) inks in both themes, like a
 * real sheet of paper would. All decorative: the page text carries the meaning.
 */

function Perforated({
  x,
  y,
  size,
  inset,
  className,
}: {
  x: number;
  y: number;
  size: number;
  inset: number;
  className: string;
}) {
  const id = useId();
  const count = 6;
  const step = size / count;
  const holes: [number, number][] = [];
  for (let i = 0; i <= count; i += 1) {
    holes.push([x + i * step, y], [x + i * step, y + size], [x, y + i * step], [x + size, y + i * step]);
  }
  return (
    <>
      <defs>
        <mask id={id}>
          <rect x={x} y={y} width={size} height={size} fill="#fff" />
          {holes.map(([cx, cy], index) => (
            <circle key={index} cx={cx} cy={cy} r={step * 0.28} fill="#000" />
          ))}
          <rect x={x + inset} y={y + inset} width={size - inset * 2} height={size - inset * 2} fill="#000" />
        </mask>
      </defs>
      <rect x={x} y={y} width={size} height={size} className={className} mask={`url(#${id})`} />
    </>
  );
}

function Postmark({ x, y, city, date }: { x: number; y: number; city: string; date: string }) {
  const id = useId();
  return (
    <g transform={`translate(${x} ${y}) rotate(-12)`} className={styles.pInkStroke} fill="none">
      <defs>
        <path id={`${id}-t`} d="M-30 0 A30 30 0 0 1 30 0" />
        <path id={`${id}-b`} d="M-33 3 A33 33 0 0 0 33 3" />
      </defs>
      <circle r="44" strokeWidth="3" />
      <circle r="24" strokeWidth="1.6" />
      <path
        d="M42 -26 q12 -7 24 0 t24 0 t24 0 M46 -9 q12 -7 24 0 t24 0 t24 0 M46 8 q12 -7 24 0 t24 0 t24 0 M42 25 q12 -7 24 0 t24 0 t24 0"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <g stroke="none" className={styles.pInkText}>
        <text fontSize="13" letterSpacing="3">
          <textPath href={`#${id}-t`} startOffset="50%" textAnchor="middle">
            {city}
          </textPath>
        </text>
        <text fontSize="11" letterSpacing="2">
          <textPath href={`#${id}-b`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
            {date}
          </textPath>
        </text>
        <text y="4" fontSize="10" letterSpacing="1.5" textAnchor="middle">
          IMBUSTAI
        </text>
      </g>
    </g>
  );
}

/** An open airmail envelope with the first letter sticking out. */
export function HeroEnvelopeArt({ lines }: { lines: string[] }) {
  const stripes = useId();
  const pocket = useId();
  return (
    <svg viewBox="0 0 560 470" className={styles.art} aria-hidden focusable="false">
      <defs>
        <pattern id={stripes} width="56" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(0)">
          <path d="M0 16 L10 0 H24 L14 16 Z" className={styles.pRed} />
          <path d="M28 16 L38 0 H52 L42 16 Z" className={styles.pBlue} />
        </pattern>
        <clipPath id={pocket}>
          <path d="M30 214 L280 340 L530 214 V446 H30 Z" />
        </clipPath>
      </defs>

      <g transform="rotate(-3 280 330)">
        {/* Back of the envelope */}
        <rect x="30" y="214" width="500" height="232" className={`${styles.pPaperDark} ${styles.pInkStroke}`} strokeWidth="2" />
        <path d="M30 214 L280 92 L530 214 Z" className={`${styles.pPaperDark} ${styles.pInkStroke}`} strokeWidth="2" strokeLinejoin="round" />

        {/* The letter */}
        <g transform="rotate(4 290 200)">
          <rect x="120" y="40" width="330" height="330" className={`${styles.pPaper} ${styles.pInkStroke}`} strokeWidth="2" />
          {lines.map((line, index) => (
            <text key={index} x="150" y={104 + index * 42} className={styles.pHand}>
              {line}
            </text>
          ))}
          <Perforated x={352} y={62} size={74} inset={10} className={styles.pRed} />
          <path d="M374 112 V84 l12 10 l12 -10 V112" fill="none" className={styles.pRedStroke} strokeWidth="3.5" />
          <Postmark x={346} y={150} city="ROMA" date="12·5·87" />
        </g>

        {/* Front pocket with airmail edge */}
        <path d="M30 214 L280 340 L530 214 V446 H30 Z" className={`${styles.pPaper} ${styles.pInkStroke}`} strokeWidth="2" strokeLinejoin="round" />
        <g clipPath={`url(#${pocket})`}>
          <rect x="30" y="430" width="500" height="16" fill={`url(#${stripes})`} />
          <rect x="30" y="214" width="16" height="232" fill={`url(#${stripes})`} />
          <rect x="514" y="214" width="16" height="232" fill={`url(#${stripes})`} />
        </g>
        <path d="M30 214 L280 340 L530 214" fill="none" className={styles.pInkStroke} strokeWidth="2" />
      </g>
    </svg>
  );
}

export function SignPoster({ word }: { word: string }) {
  return (
    <svg viewBox="0 0 300 375" className={styles.art} aria-hidden focusable="false">
      <rect width="300" height="375" className={styles.pBlue} />
      <rect x="14" y="14" width="272" height="347" fill="none" className={styles.pPaperStroke} strokeWidth="2" opacity="0.5" />
      <text x="34" y="150" className={styles.pPosterText} fontSize="104" textLength="232" lengthAdjust="spacingAndGlyphs">
        {word}
      </text>
      <path d="M40 252 H210 V222 L262 262 L210 302 V272 H40 Z" className={styles.pPaper} />
    </svg>
  );
}

export function EspressoPoster({ tagline }: { tagline: string }) {
  return (
    <svg viewBox="0 0 300 375" className={styles.art} aria-hidden focusable="false">
      <rect width="300" height="375" className={styles.pRed} />
      <text x="150" y="104" textAnchor="middle" className={styles.pPosterText} fontSize="84" textLength="250" lengthAdjust="spacingAndGlyphs">
        ESPRESSO
      </text>
      {/* A letter flying out, with speed lines */}
      <g transform="rotate(-14 160 220)">
        <rect x="104" y="160" width="130" height="96" className={`${styles.pPaper} ${styles.pInkStroke}`} strokeWidth="3" />
        <path d="M104 160 L169 206 L234 160" fill="none" className={styles.pInkStroke} strokeWidth="3" strokeLinejoin="round" />
        <path d="M48 180 H88 M34 206 H88 M54 232 H88" className={styles.pPaperStroke} strokeWidth="6" strokeLinecap="round" />
      </g>
      <text x="150" y="330" textAnchor="middle" className={styles.pPosterText} fontSize="24" letterSpacing="2">
        {tagline}
      </text>
    </svg>
  );
}

export function NoticePoster({ title, subtitle, lines }: { title: string; subtitle: string; lines: string[] }) {
  return (
    <svg viewBox="0 0 300 375" className={styles.art} aria-hidden focusable="false">
      <rect width="300" height="375" className={styles.pYellow} />
      <rect x="14" y="14" width="272" height="347" fill="none" className={styles.pInkStroke} strokeWidth="3" />
      <text x="150" y="104" textAnchor="middle" className={styles.pInkPoster} fontSize="78">
        {title}
      </text>
      <text x="150" y="138" textAnchor="middle" className={styles.pInkPoster} fontSize="24" letterSpacing="3">
        {subtitle}
      </text>
      <path d="M44 160 H256" className={styles.pInkStroke} strokeWidth="2.5" />
      {lines.map((line, index) => (
        <text key={index} x="150" y={204 + index * 40} textAnchor="middle" className={styles.pInkPoster} fontSize="34">
          {line}
        </text>
      ))}
      <path d="M44 318 H256" className={styles.pInkStroke} strokeWidth="2.5" />
    </svg>
  );
}

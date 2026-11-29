import { useId, type ReactNode } from 'react';
import styles from './home-landing.module.css';

/**
 * Line icons of the postal set: envelope, letter, postmark, arrow, stamp
 * frame, airmail, registered «R», ESPRESSO label and the addressee's target.
 * Drawn on a 120 × 96 grid with ink strokes and flat postal colours, so they
 * follow the theme. Decorative: the text next to each icon carries the meaning.
 */

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 120 96" className={styles.icon} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

export function EnvelopeIcon() {
  return (
    <Icon>
      <rect x="12" y="22" width="96" height="56" className={`${styles.iPaper} ${styles.iInk}`} strokeWidth="3" />
      <path d="M12 22 H108 L60 57 Z" className={`${styles.iBlue} ${styles.iInk}`} strokeWidth="3" strokeLinejoin="round" />
    </Icon>
  );
}

export function LetterIcon() {
  return (
    <Icon>
      <path d="M34 8 H80 L92 20 V88 H34 Z" className={`${styles.iPaper} ${styles.iInk}`} strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 8 V20 H92 Z" className={styles.iRed} />
      <path
        d="M43 32 H83 M43 41 H83 M43 50 H78 M43 59 H83 M43 68 H70"
        className={styles.iInk}
        strokeWidth="2"
        opacity="0.55"
      />
      <path d="M68 80 q5 -7 9 0 t9 -2" className={styles.iInk} strokeWidth="2" fill="none" />
    </Icon>
  );
}

export function PostmarkIcon({ city = 'ROMA', date = '12·5·87' }: { city?: string; date?: string }) {
  const id = useId();
  return (
    <Icon>
      <defs>
        <path id={`${id}-top`} d="M22 48 A24 24 0 0 1 70 48" />
        <path id={`${id}-bottom`} d="M20 50 A26 26 0 0 0 72 50" />
      </defs>
      <g fill="none" className={styles.iInk}>
        <circle cx="46" cy="48" r="32" strokeWidth="3" />
        <circle cx="46" cy="48" r="17" strokeWidth="1.5" />
        <path
          d="M74 30 q8 -5 16 0 t16 0 M78 42 q8 -5 16 0 t16 0 M78 54 q8 -5 16 0 t16 0 M74 66 q8 -5 16 0 t16 0"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
      <text className={styles.iText} fontSize="11" letterSpacing="2">
        <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
          {city}
        </textPath>
      </text>
      <text className={styles.iText} fontSize="9" letterSpacing="1">
        <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
          {date}
        </textPath>
      </text>
      <text x="46" y="51" className={styles.iText} fontSize="8" letterSpacing="1" textAnchor="middle">
        IMBUSTAI
      </text>
    </Icon>
  );
}

export function ArrowIcon() {
  return (
    <Icon>
      <path d="M12 38 H66 V18 L108 48 L66 78 V58 H12 Z" className={styles.iRed} />
    </Icon>
  );
}

/** The perforated stamp frame, cut out with a mask so the page shows through. */
export function StampFrameIcon() {
  const id = useId();
  const holes: { cx: number; cy: number }[] = [];
  for (let i = 0; i < 5; i += 1) {
    const step = 30 + i * 15;
    holes.push({ cx: step, cy: 10 }, { cx: step, cy: 86 });
  }
  for (let i = 0; i < 5; i += 1) {
    const step = 18 + i * 15;
    holes.push({ cx: 22, cy: step }, { cx: 98, cy: step });
  }
  return (
    <Icon>
      <defs>
        <mask id={id}>
          <rect x="22" y="10" width="76" height="76" fill="#fff" />
          {holes.map((hole, index) => (
            <circle key={index} cx={hole.cx} cy={hole.cy} r="4.6" fill="#000" />
          ))}
          <rect x="36" y="24" width="48" height="48" fill="#000" />
        </mask>
      </defs>
      <rect x="22" y="10" width="76" height="76" className={styles.iBlue} mask={`url(#${id})`} />
    </Icon>
  );
}

export function AirmailIcon() {
  return (
    <Icon>
      {[0, 1, 2, 3, 4].map((i) => {
        const x = 6 + i * 22;
        return (
          <path
            key={i}
            d={`M${x} 62 L${x + 14} 34 H${x + 26} L${x + 12} 62 Z`}
            className={i % 2 === 0 ? styles.iBlue : styles.iRed}
          />
        );
      })}
    </Icon>
  );
}

export function RegisteredIcon() {
  return (
    <Icon>
      <rect x="32" y="12" width="56" height="72" fill="none" className={styles.iRedStroke} strokeWidth="4" />
      <text x="60" y="74" textAnchor="middle" fontSize="62" className={styles.iRedText}>
        R
      </text>
    </Icon>
  );
}

export function EspressoIcon() {
  return (
    <Icon>
      <rect x="6" y="26" width="108" height="44" fill="none" className={styles.iBlueStroke} strokeWidth="3" />
      <rect x="11" y="31" width="98" height="34" fill="none" className={styles.iBlueStroke} strokeWidth="1.5" />
      <text
        x="60"
        y="60"
        textAnchor="middle"
        fontSize="30"
        textLength="88"
        lengthAdjust="spacingAndGlyphs"
        className={styles.iBlueText}
      >
        ESPRESSO
      </text>
    </Icon>
  );
}

export function TargetIcon() {
  return (
    <Icon>
      <circle cx="60" cy="48" r="30" fill="none" className={styles.iInk} strokeWidth="6" />
      <circle cx="60" cy="48" r="11" className={styles.iInkFill} />
    </Icon>
  );
}

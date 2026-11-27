import styles from './home-landing.module.css';

/**
 * Printed postal objects: the three posters of the «Visione» wall. They keep
 * the printed (light) inks in both themes, like a real sheet of paper would.
 * All decorative: the page text carries the meaning.
 */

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

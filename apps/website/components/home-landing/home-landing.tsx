'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslation } from '@imbustai/i18n';
import { Button } from '@imbustai/ds';
import { christmasUrl, signupUrl } from '@/lib/site';
import { InkPostmark, PostageStamp } from './ink-stamps';
import { EspressoPoster, NoticePoster, SignPoster } from './postal-art';
import {
  AirmailIcon,
  ArrowIcon,
  EnvelopeIcon,
  EspressoIcon,
  LetterIcon,
  PostmarkIcon,
  RegisteredIcon,
  StampFrameIcon,
  TargetIcon,
} from './postal-icons';
import styles from './home-landing.module.css';

const STEP_ICONS: ReactNode[] = [
  <EnvelopeIcon key="envelope" />,
  <LetterIcon key="letter" />,
  <StampFrameIcon key="stamp" />,
  <PostmarkIcon key="postmark" />,
  <ArrowIcon key="arrow" />,
];

const WHY_ICONS: ReactNode[] = [
  <TargetIcon key="target" />,
  <RegisteredIcon key="registered" />,
  <AirmailIcon key="airmail" />,
  <EspressoIcon key="espresso" />,
];

export function HomeLanding() {
  const { t, tArray } = useTranslation();
  const stepTitles = tArray('landing.steps.titles');
  const stepBodies = tArray('landing.steps.bodies');
  const whyTitles = tArray('landing.why.titles');
  const whyBodies = tArray('landing.why.bodies');
  const photoNotes = tArray('landing.vision.photoNotes');

  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div className={styles.heroText}>
            <h1 id="hero-title" className={styles.heroTitle}>
              {t('landing.hero.headlineLead')}{' '}
              <span className={styles.heroAccent}>{t('landing.hero.headlineAccent')}</span>
            </h1>
            <p className={styles.heroBody}>{t('landing.hero.body')}</p>
            <div className={styles.actions}>
              <Button size="lg" asChild>
                <Link href={signupUrl}>{t('landing.hero.ctaPrimary')}</Link>
              </Button>
              <a href="#how-it-works" className={styles.textLink}>
                {t('landing.hero.ctaSecondary')}
              </a>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image
              src="/landing/cassetta.webp"
              alt=""
              width={900}
              height={1200}
              priority
              sizes="(min-width: 60rem) 32rem, 80vw"
              className={styles.heroBox}
            />
            <PostageStamp className={styles.heroStamp} />
            <InkPostmark className={styles.heroPostmark} seed={4} />
          </div>
        </div>
      </section>

      <div className={styles.airmail} aria-hidden />

      <section id="how-it-works" className={styles.section} aria-labelledby="steps-title">
        <div className={`${styles.wrap} ${styles.stamped}`}>
          <InkPostmark tone="red" date="27 · 11 · 26" seed={9} className={styles.stepsPostmark} />
          <h2 id="steps-title" className={styles.sectionTitle}>
            {t('landing.steps.title')}
          </h2>
          <ol className={styles.steps}>
            {stepTitles.map((title, index) => (
              <li key={index} className={styles.step}>
                <div className={styles.stepIcon}>{STEP_ICONS[index]}</div>
                <h3 className={styles.stepTitle}>
                  <span className={styles.stepNumber}>{index + 1}.</span> {title}
                </h3>
                <p className={styles.stepBody}>{stepBodies[index]}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionRuled}`} aria-labelledby="why-title">
        <div className={styles.wrap}>
          <h2 id="why-title" className={styles.sectionTitle}>
            {t('landing.why.title')}
          </h2>
          <ul className={styles.why}>
            {whyTitles.map((title, index) => (
              <li key={index} className={styles.whyItem}>
                <div className={styles.whyIcon}>{WHY_ICONS[index]}</div>
                <h3 className={styles.whyTitle}>{title}</h3>
                <p className={styles.whyBody}>{whyBodies[index]}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionRuled}`} aria-labelledby="vision-title">
        <div className={`${styles.wrap} ${styles.visionGrid}`}>
          <div className={styles.visionText}>
            <h2 id="vision-title" className={styles.kicker}>
              {t('landing.vision.title')}
            </h2>
            <p className={styles.visionBody}>{t('landing.vision.body')}</p>
          </div>
          <div className={styles.wall}>
            <PostageStamp value="L. 1200" className={styles.wallStamp} />
            <InkPostmark waves={false} seed={13} className={styles.wallPostmark} />
            <PhotoSlot note={photoNotes[0] ?? ''} label={t('landing.vision.placeholder')} />
            <div className={styles.poster}>
              <SignPoster word={t('landing.vision.signWord')} />
            </div>
            <PhotoSlot note={photoNotes[1] ?? ''} label={t('landing.vision.placeholder')} />
            <div className={styles.poster}>
              <EspressoPoster tagline={t('landing.vision.espressoTagline')} />
            </div>
            <div className={styles.poster}>
              <NoticePoster
                title={t('landing.vision.noticeTitle')}
                subtitle={t('landing.vision.noticeSubtitle')}
                lines={tArray('landing.vision.noticeLines')}
              />
            </div>
            <PhotoSlot note={photoNotes[2] ?? ''} label={t('landing.vision.placeholder')} />
          </div>
        </div>
      </section>

      <section className={styles.band} aria-labelledby="band-title">
        <InkPostmark tone="paper" seed={21} className={styles.bandPostmark} />
        <div className={`${styles.wrap} ${styles.bandGrid}`}>
          <div>
            <h2 id="band-title" className={styles.bandTitle}>
              {t('landing.band.title')}
            </h2>
            <p className={styles.bandBody}>{t('landing.band.body')}</p>
          </div>
          <div className={styles.bandActions}>
            <div className={styles.actions}>
              <Button size="lg" variant="secondary" asChild>
                <Link href={signupUrl}>{t('landing.band.ctaPrimary')}</Link>
              </Button>
              <Button size="lg" variant="accent" asChild>
                <Link href={christmasUrl}>{t('landing.band.ctaGift')}</Link>
              </Button>
            </div>
            <p className={styles.bandNote}>{t('landing.band.giftNote')}</p>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={`${styles.wrap} ${styles.footerRow}`}>
          <p className={styles.footerName}>Imbustai</p>
          <p className={styles.footerTagline}>{t('landing.footer.tagline')}</p>
          <Link href="/shop" className={styles.footerLink}>
            {t('nav.shop')}
          </Link>
        </div>
      </footer>
      <div className={styles.airmail} aria-hidden />
    </main>
  );
}

/**
 * Where a black-and-white photograph goes. There are no usable photos yet (the
 * reference shots show real postal brands), so this is a declared placeholder:
 * grey paper with grain and the brief of the photo it waits for. When a photo
 * exists, render it inside `.photo`: the CSS turns it black and white and adds
 * the same grain.
 */
function PhotoSlot({ note, label }: { note: string; label: string }) {
  return (
    <figure className={`${styles.photo} ${styles.photoPlaceholder}`}>
      <figcaption className={styles.photoCaption}>
        <span className={styles.photoTag}>{label}</span>
        <span>{note}</span>
      </figcaption>
    </figure>
  );
}

'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslation } from '@imbustai/i18n';
import { Button } from '@imbustai/ds';
import { christmasUrl, signupUrl } from '@/lib/site';
import { InkPostmark, PostageStamp } from './ink-stamps';
import { EnvelopeIcon, LetterIcon, PostmarkIcon, StampFrameIcon } from './postal-icons';
import { StoryEngine } from './story-engine';
import { VISUAL_BRIEFS } from './visual-briefs';
import styles from './home-landing.module.css';

const STEP_ICONS: ReactNode[] = [
  <EnvelopeIcon key="choose" />,
  <LetterIcon key="receive" />,
  <StampFrameIcon key="reply" />,
  <PostmarkIcon key="next" />,
];

export function HomeLanding() {
  const { t, tArray } = useTranslation();
  const factTerms = tArray('landing.facts.terms');
  const factValues = tArray('landing.facts.values');
  const stepTitles = tArray('landing.steps.titles');
  const stepBodies = tArray('landing.steps.bodies');
  const itemTitles = tArray('landing.receive.itemTitles');
  const itemBodies = tArray('landing.receive.itemBodies');

  return (
    <main className={styles.page}>
      {/* 1 — What Imbustai is, at a glance */}
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <p className={styles.kicker}>{t('landing.hero.kicker')}</p>
            <h1 id="hero-title" className={styles.heroTitle}>
              {t('landing.hero.headlineLead')}{' '}
              <span className={styles.heroAccent}>
                {t('landing.hero.headlineAccent')}
              </span>
            </h1>
            <p className={styles.heroDefinition}>{t('landing.hero.definition')}</p>
            <div className={styles.actions}>
              <Button size="lg" asChild>
                <Link href={signupUrl}>{t('landing.hero.ctaPrimary')}</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#how-it-works">{t('landing.hero.ctaSecondary')}</a>
              </Button>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image
              src="/landing/cassetta.webp"
              alt=""
              width={900}
              height={1200}
              priority
              sizes="(min-width: 60rem) 34rem, 86vw"
              className={styles.heroBox}
            />
            <PostageStamp className={styles.heroStamp} />
            <InkPostmark className={styles.heroPostmark} seed={4} />
          </div>
        </div>

        <div className={styles.wrap}>
          <dl className={styles.facts} aria-label={t('landing.facts.label')}>
            {factTerms.map((term, index) => (
              <div key={index} className={styles.fact}>
                <dt className={styles.factTerm}>{term}</dt>
                <dd className={styles.factValue}>{factValues[index]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className={styles.airmail} aria-hidden />

      <section id="how-it-works" className={styles.section} aria-labelledby="steps-title">
        <div className={`${styles.wrap} ${styles.stamped}`}>
          <InkPostmark tone="red" date="27 · 11 · 26" seed={9} className={styles.stepsPostmark} />
          <h2 id="steps-title" className={styles.sectionTitle}>
            {t('landing.steps.title')}
          </h2>
          <ol className={styles.steps} aria-label={t('landing.steps.navLabel')}>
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

      {/* 2 — What you receive */}
      <section className={styles.receive} aria-labelledby="receive-title">
        <InkPostmark tone="paper" seed={21} className={styles.receivePostmark} />
        <div className={`${styles.wrap} ${styles.receiveGrid}`}>
          <div>
            <p className={styles.kickerOnField}>{t('landing.receive.kicker')}</p>
            <h2 id="receive-title" className={styles.receiveTitle}>
              {t('landing.receive.title')}
            </h2>
            <p className={styles.receiveBody}>{t('landing.receive.body')}</p>
          </div>
          <div className={styles.receivePhoto}>
            <PhotoSlot brief={VISUAL_BRIEFS.receive} />
            <PostageStamp value="L. 1200" className={styles.receiveStamp} />
            <InkPostmark waves={false} seed={13} className={styles.receivePhotoPostmark} />
          </div>
        </div>

        <div className={`${styles.wrap} ${styles.stamped}`}>
          <ul className={styles.items}>
            {itemTitles.map((title, index) => (
              <li key={index} className={styles.item}>
                <h3 className={styles.itemTitle}>{title}</h3>
                <p className={styles.itemBody}>{itemBodies[index]}</p>
              </li>
            ))}
          </ul>

          <div className={styles.receiveFoot}>
            <figure className={styles.postcard}>
              <blockquote className={styles.postcardQuote}>
                {t('landing.receive.quote')}
              </blockquote>
              <figcaption className={styles.postcardSource}>
                {t('landing.receive.quoteSource')}
              </figcaption>
              <InkPostmark waves={false} tone="red" seed={31} className={styles.postcardPostmark} />
            </figure>
            <div className={styles.receiveActions}>
              <div className={styles.actions}>
                <Button size="lg" variant="accent" asChild>
                  <Link href={signupUrl}>{t('landing.receive.ctaPrimary')}</Link>
                </Button>
                <Button size="lg" variant="secondary" asChild>
                  <Link href={christmasUrl}>{t('landing.receive.ctaGift')}</Link>
                </Button>
              </div>
              <p className={styles.giftNote}>{t('landing.receive.giftNote')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3 — How the story answers */}
      <StoryEngine />

      <div className={styles.airmail} aria-hidden />
      <footer className={styles.footer}>
        <InkPostmark tone="paper" seed={41} className={styles.footerPostmark} />
        <p className={styles.footerName}>Imbustai</p>
        <p className={styles.footerTagline}>{t('landing.footer.tagline')}</p>
      </footer>
    </main>
  );
}

/**
 * Where a black-and-white photograph goes. Until it exists this is a declared
 * placeholder: grey print with grain and the brief of the photo it waits for.
 * When the photo arrives, render it inside `.photo`: the CSS turns it black and
 * white and adds the same grain.
 */
function PhotoSlot({ brief }: { brief: string }) {
  return (
    <figure className={`${styles.photo} ${styles.photoPlaceholder}`}>
      <figcaption className={styles.photoCaption}>
        <span className={styles.photoTag}>Foto da produrre</span>
        <span>{brief}</span>
      </figcaption>
    </figure>
  );
}

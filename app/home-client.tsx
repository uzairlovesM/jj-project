'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useLanguage } from '@/lib/i18n';
import { NexoraIcon } from '@/components/ui/nexora-icon';
import { TiltCard } from '@/components/tilt-card';

const sampleOptions = [
  { id: 'curiosity', label: 'Curiosity', note: 'Sparks the first question.' },
  { id: 'consistency', label: 'Consistency', note: 'Turns ideas into habits.' },
  { id: 'luck', label: 'A little bit of luck', note: 'Always welcome at the right moment.' },
] as const;

const arenaModes = [
  {
    id: 'party-room',
    title: 'Ludo Royal',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/party-room.webp',
    alt: 'Ludo Royal live multiplayer board game artwork',
    description: 'Full 15×15 classic board with server-verified dice, private invite codes, Quick Join matchmaking, and 3 Smart AI bots.',
    href: '/arena/ludo',
    cta: 'Play Ludo Royal',
  },
  {
    id: 'league-crown',
    title: 'Pro Chess Arena',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/league-crown.webp',
    alt: 'Pro Chess Arena crown artwork',
    description: 'Powered by chess.js & react-chessboard. Live 1v1 matches, private rooms, move history, and a tactical Smart AI.',
    href: '/arena/chess',
    cta: 'Play Pro Chess',
  },
  {
    id: 'duel-signal',
    title: 'Connect 4 Duel',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/duel-signal.webp',
    alt: 'Connect 4 Duel geometric clash artwork',
    description: 'Drop glowing gold & amethyst discs in real time. Race to 4-in-a-row against friends or Quick Join players.',
    href: '/arena/connect-4',
    cta: 'Play Connect 4',
  },
  {
    id: 'daily-pulse',
    title: 'Daily Word Race',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/daily-pulse.webp',
    alt: 'Daily Word Race signal waveform artwork',
    description: 'One secret 5-letter word every day for everyone. Solve in 6 tries and share your golden grid with friends.',
    href: '/arena/word-race',
    cta: 'Play Word Race',
  },
  {
    id: 'creator-studio',
    title: 'Creator Studio',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/creator-studio.webp',
    alt: 'Creator Studio geometric canvas artwork',
    description: 'Build multi-format quizzes, save reusable items to your private Question Vault, and control result release.',
    href: '/login',
    cta: 'Open studio',
  },
  {
    id: 'community-square',
    title: 'Public Square',
    badge: 'Live now',
    statusTone: 'live',
    art: '/art/community-square.webp',
    alt: 'Community Square orbital amphitheater artwork',
    description: 'Browse public challenges by topic, test your knowledge, and join with a single tap or invite code.',
    href: '/topics',
    cta: 'Browse topics',
  },
] as const;

export default function HomePage() {
  const { t } = useLanguage();
  const [selectedOption, setSelectedOption] = useState<string>('consistency');
  const activeSample = sampleOptions.find(option => option.id === selectedOption) ?? sampleOptions[1];

  return (
    <main>
      <section className="hero">
        <div className="reveal">
          <span className="eyebrow">A NEW WAY TO CONNECT</span>
          <h1 className="display">{t('welcome')}</h1>
          <p className="hero-copy">{t('tagline')}</p>
          <div className="hero-actions">
            <Link href="/arena" className="btn btn-primary">Play Live Arena <span aria-hidden="true">↗</span></Link>
            <Link href="/login" className="btn btn-secondary">{t('startFree')}</Link>
          </div>
          <p className="hero-note">{t('noCard')}</p>
        </div>
        <div className="hero-art reveal reveal-delay-2">
          <Image
            src="/nexora-hero-orbit.webp"
            alt="Violet network sphere with gold orbit rings connecting people, quiz questions and campaign cards"
            fill
            preload
            sizes="(max-width: 900px) 100vw, 45vw"
            className="hero-art-image"
          />
          <div className="orbit one" aria-hidden="true" />
          <div className="orbit two" aria-hidden="true" />
          <div className="hero-float float-a"><strong>CAMPAIGN PREVIEW</strong>Knowledge quiz</div>
          <div className="hero-float float-b"><strong>ONE QUESTION</strong>Ready for your circle</div>
          <div className="core-card">
            <div className="core-top"><span>NEXORA / SAMPLE QUIZ</span><span>INTERACTIVE PREVIEW</span></div>
            <p className="core-card-question">What makes a good idea last?</p>
            <div className="core-card-options" role="radiogroup" aria-label="Sample quiz question">
              {sampleOptions.map((option, index) => {
                const isActive = selectedOption === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setSelectedOption(option.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        const next = sampleOptions[(index + 1) % sampleOptions.length];
                        setSelectedOption(next.id);
                      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
                        event.preventDefault();
                        const prev = sampleOptions[(index - 1 + sampleOptions.length) % sampleOptions.length];
                        setSelectedOption(prev.id);
                      }
                    }}
                    className={`answer-line answer-line-button${isActive ? ' active' : ''}`}
                  >
                    <span className="answer-dot" aria-hidden="true" />
                    <span className="answer-label">{option.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="core-card-feedback" aria-live="polite">
              <NexoraIcon name="shield" size={14} />
              <span>{activeSample.note} Results stay locked until the creator releases them.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="arena-modes" aria-labelledby="arena-modes-title">
        <div className="section-head">
          <div><span className="eyebrow">NEXORA ARENA · LIVE NOW</span><h2 id="arena-modes-title" className="display">Jump into live games.</h2></div>
          <p>Play Ludo Royal, Pro Chess, Connect 4 and Daily Word Race right in your browser — or create quiz campaigns for your circle.</p>
        </div>
        <div className="arena-modes-grid">
          {arenaModes.map(mode => (
            <TiltCard key={mode.id}>
              <article className="arena-mode-card" style={{ height: '100%' }}>
                <div className="arena-mode-media">
                  <Image src={mode.art} alt={mode.alt} width={480} height={360} className="arena-mode-image" />
                  <span className={`arena-mode-badge${mode.statusTone === 'live' ? ' is-live' : ''}`}>{mode.badge}</span>
                </div>
                <div className="arena-mode-body">
                  <h3>{mode.title}</h3>
                  <p>{mode.description}</p>
                  <Link href={mode.href} className="text-action">{mode.cta} <NexoraIcon name="arrow-up-right" size={15} /></Link>
                </div>
              </article>
            </TiltCard>
          ))}
        </div>
      </section>

      <section className="section" id="explore">
        <div className="section-head">
          <div><span className="eyebrow">BUILT FOR CONNECTION</span><h2 className="display">{t('builtFor')}</h2></div>
          <p>{t('builtForText')}</p>
        </div>
        <div className="feature-grid">
          <article className="feature feature-forge scroll-reveal"><span className="feature-index">01 / CREATE</span><Image src="/art/campaign-forge.webp" alt="Layered quiz cards representing a campaign builder" width={420} height={320} className="feature-art"/><div className="feature-copy"><h3>{t('createTitle')}</h3><p>{t('createText')}</p></div></article>
          <article className="feature feature-circle scroll-reveal"><span className="feature-index">02 / CONNECT</span><Image src="/art/friend-network.webp" alt="Connected profile nodes representing a friend network" width={420} height={320} className="feature-art"/><div className="feature-copy"><h3>{t('circleTitle')}</h3><p>{t('circleText')}</p></div></article>
          <article className="feature feature-reveal scroll-reveal"><span className="feature-index">03 / REVEAL</span><Image src="/art/result-reveal.webp" alt="Gold verification badge surrounded by glass leaderboard cards representing a campaign result reveal" width={720} height={405} className="feature-art"/><div className="feature-copy"><h3>{t('revealTitle')}</h3><p>{t('revealText')}</p></div></article>
        </div>
      </section>

      <section className="section" id="how" aria-labelledby="workflow-title">
        <div className="section-head">
          <div><span className="eyebrow">{t('workflowEyebrow')}</span><h2 id="workflow-title" className="display">{t('workflowTitle')}</h2></div>
          <p>{t('workflowText')}</p>
        </div>
        <div className="workflow-grid">
          <article className="workflow-step">
            <div className="workflow-step-top">
              <span className="workflow-step-num">01</span>
              <span className="workflow-step-icon"><NexoraIcon name="layers" size={18} /></span>
            </div>
            <h3>{t('step1Title')}</h3>
            <p>{t('step1Text')}</p>
          </article>
          <article className="workflow-step">
            <div className="workflow-step-top">
              <span className="workflow-step-num">02</span>
              <span className="workflow-step-icon"><NexoraIcon name="share" size={18} /></span>
            </div>
            <h3>{t('step2Title')}</h3>
            <p>{t('step2Text')}</p>
          </article>
          <article className="workflow-step">
            <div className="workflow-step-top">
              <span className="workflow-step-num">03</span>
              <span className="workflow-step-icon"><NexoraIcon name="trophy" size={18} /></span>
            </div>
            <h3>{t('step3Title')}</h3>
            <p>{t('step3Text')}</p>
          </article>
        </div>
      </section>

      <section className="section home-topics" aria-labelledby="home-topics-title">
        <div className="section-head">
          <div><span className="eyebrow">EXPLORE IDEAS</span><h2 id="home-topics-title" className="display">Find your next question.</h2></div>
          <p>Explore practical guides to quizzes, campaigns, friends, community challenges and privacy controls.</p>
        </div>
        <div className="home-topic-tags" aria-label="Nexora topics">
          <Link className="tag" href="/topics/social-quiz-platform">Social quizzes</Link>
          <Link className="tag" href="/topics/quiz-campaigns">Quiz campaigns</Link>
          <Link className="tag" href="/topics/friend-quiz">Friend quizzes</Link>
          <Link className="tag" href="/topics/community-challenges">Community challenges</Link>
          <Link className="tag" href="/topics/quiz-results-and-leaderboards">Results & leaderboards</Link>
          <Link className="tag" href="/topics/private-results">Privacy controls</Link>
          <Link className="home-topics-all" href="/topics">All topics <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className="section" id="get-started">
        <div className="cta-panel">
          <div><span className="eyebrow">YOUR NEXT CHAPTER</span><h2 className="display">{t('begin')}</h2><p>{t('beginText')}</p></div>
          <Link href="/arena" className="btn btn-primary">Open Live Arena <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}

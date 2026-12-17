'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Locale = 'en' | 'ur' | 'roman';
const copy: Record<Locale, Record<string, string>> = {
  en: {
    explore: 'Explore',
    features: 'Features',
    faq: 'FAQ',
    how: 'How it works',
    signIn: 'Sign in',
    getStarted: 'Get started',
    dashboard: 'Dashboard',
    campaigns: 'Campaigns',
    friends: 'Friends',
    messages: 'Messages',
    profile: 'Profile',
    settings: 'Settings',
    logout: 'Sign out',
    startCampaign: 'Create a campaign',
    joinCampaign: 'Join with a code',
    community: 'Community',
    welcome: 'Your people. Your questions. Your moment.',
    tagline: 'Create a quiz, bring your circle together, and discover what everyone knows — without revealing answers until the finish.',
    startFree: 'Start building free',
    seeHow: 'See how it works',
    noCard: 'No card. No noise. Just a better way to play and learn.',
    builtFor: 'A social space for curious minds',
    builtForText: 'Nexora turns knowledge into a shared experience: thoughtful quizzes, close-knit circles, and conversations that continue after the final question.',
    createTitle: 'Create with intention',
    createText: 'Build a knowledge test or a playful quiz with flexible question types and creator-controlled results.',
    circleTitle: 'Keep your circle close',
    circleText: 'Connect through friend requests, follows, shared interests, and private groups.',
    revealTitle: 'Reveal on your terms',
    revealText: 'Participants see their result only when the creator releases it. No answer-by-answer spoilers.',
    workflowEyebrow: 'THREE SIMPLE STEPS',
    workflowTitle: 'From first question to final reveal.',
    workflowText: 'Every campaign follows a calm, spoiler-free rhythm built for real conversations.',
    step1Title: 'Shape your questions',
    step1Text: 'Mix single choice, multi-select, true/false, or short text and save favorites to your private question library.',
    step2Title: 'Share with your circle',
    step2Text: 'Publish to the public square, restrict to accepted friends, or generate an invite code for private play.',
    step3Title: 'Release the results',
    step3Text: 'Watch live progress from Creator Monitor, then unlock scores, reviews, or leaderboards when everyone is ready.',
    arenaEyebrow: 'ECLIPSE ARENA ARCHITECTURE',
    arenaTitle: 'Designed to grow with every challenge.',
    arenaText: 'Explore the Creator Studio live today alongside the upcoming Eclipse Arena visual pillars.',
    begin: 'Begin with a question',
    beginText: 'Your next great campaign starts with one good question.',
  },
  ur: {
    explore: 'دریافت کریں',
    features: 'خصوصیات',
    faq: 'سوالات',
    how: 'طریقہ کار',
    signIn: 'سائن اِن',
    getStarted: 'شروع کریں',
    dashboard: 'ڈیش بورڈ',
    campaigns: 'مہمات',
    friends: 'دوست',
    messages: 'پیغامات',
    profile: 'پروفائل',
    settings: 'ترتیبات',
    logout: 'سائن آؤٹ',
    startCampaign: 'مہم بنائیں',
    joinCampaign: 'کوڈ سے شامل ہوں',
    community: 'کمیونٹی',
    welcome: 'آپ کے لوگ۔ آپ کے سوالات۔ آپ کا لمحہ۔',
    tagline: 'کوئز بنائیں، اپنے لوگوں کو اکٹھا کریں، اور جانیں کہ سب کیا جانتے ہیں — اختتام سے پہلے جواب ظاہر کیے بغیر۔',
    startFree: 'مفت بنانا شروع کریں',
    seeHow: 'طریقہ دیکھیں',
    noCard: 'کوئی کارڈ نہیں۔ کوئی شور نہیں۔ صرف کھیلنے اور سیکھنے کا بہتر طریقہ۔',
    builtFor: 'متجسس ذہنوں کے لیے سماجی جگہ',
    builtForText: 'Nexora علم کو مشترکہ تجربہ بناتا ہے: بامقصد کوئز، قریبی حلقے، اور آخری سوال کے بعد بھی جاری گفتگو۔',
    createTitle: 'سوچ سمجھ کر بنائیں',
    createText: 'لچکدار سوالات اور نتائج پر مکمل اختیار کے ساتھ علمی ٹیسٹ یا تفریحی کوئز بنائیں۔',
    circleTitle: 'اپنے حلقے کو قریب رکھیں',
    circleText: 'دوستی کی درخواستوں، فالو، مشترکہ دلچسپیوں اور نجی گروپس کے ذریعے جڑیں۔',
    revealTitle: 'اپنی مرضی سے نتائج دکھائیں',
    revealText: 'شرکاء کو نتیجہ صرف تب نظر آئے گا جب تخلیق کار اسے جاری کرے گا۔',
    workflowEyebrow: 'تین آسان مراحل',
    workflowTitle: 'پہلے سوال سے آخری نتیجے تک۔',
    workflowText: 'ہر مہم بغیر کسی جلد بازی یا سپائلر کے، بامقصد گفتگو کے لیے ترتیب دی گئی ہے۔',
    step1Title: 'سوالات ترتیب دیں',
    step1Text: 'مختلف اقسام کے سوالات شامل کریں اور پسندیدہ سوالات اپنی نجی لائبریری میں محفوظ کریں۔',
    step2Title: 'اپنے حلقے سے شیئر کریں',
    step2Text: 'کمیونٹی میں شائع کریں، صرف دوستوں تک محدود رکھیں، یا نجی کوڈ بنائیں۔',
    step3Title: 'نتائج جاری کریں',
    step3Text: 'براہِ راست پیشرفت دیکھیں اور سب کے مکمل کرنے پر نتائج یا لیڈربورڈ کھولیں۔',
    arenaEyebrow: 'ایکلپس ایرینا ڈیزائن',
    arenaTitle: 'ہر چیلنج کے ساتھ آگے بڑھنے کے لیے تیار۔',
    arenaText: 'آج کا لائیو کریئیٹر اسٹوڈیو اور آنے والے ایرینا موڈز کا بصری ڈھانچہ دیکھیں۔',
    begin: 'ایک سوال سے آغاز کریں',
    beginText: 'آپ کی اگلی مہم ایک اچھے سوال سے شروع ہوتی ہے۔',
  },
  roman: {
    explore: 'Explore',
    features: 'Features',
    faq: 'FAQ',
    how: 'Kaise kaam karta hai',
    signIn: 'Sign in',
    getStarted: 'Shuru karein',
    dashboard: 'Dashboard',
    campaigns: 'Campaigns',
    friends: 'Friends',
    messages: 'Messages',
    profile: 'Profile',
    settings: 'Settings',
    logout: 'Sign out',
    startCampaign: 'Campaign banayein',
    joinCampaign: 'Code se join karein',
    community: 'Community',
    welcome: 'Aapke log. Aapke sawal. Aapka lamha.',
    tagline: 'Quiz banayein, apne circle ko saath laayein, aur jaaniye sab kya jaante hain — final tak answers reveal kiye baghair.',
    startFree: 'Free banana shuru karein',
    seeHow: 'Kaise kaam karta hai',
    noCard: 'No card. No noise. Bas khelne aur seekhne ka behtar tareeqa.',
    builtFor: 'Curious minds ke liye social space',
    builtForText: 'Nexora knowledge ko shared experience banata hai: meaningful quizzes, close-knit circles aur final question ke baad bhi conversations.',
    createTitle: 'Soch samajh kar banayein',
    createText: 'Flexible question types aur creator-controlled results ke saath knowledge test ya fun quiz banayein.',
    circleTitle: 'Apne circle ko close rakhein',
    circleText: 'Friend requests, follows, shared interests aur private groups ke zariye connect karein.',
    revealTitle: 'Apni marzi se results reveal karein',
    revealText: 'Participants ko result sirf creator ke release karne par milega. Beech mein answer spoilers nahi.',
    workflowEyebrow: 'TEEN AASAAN STEPS',
    workflowTitle: 'Pehle sawal se final reveal tak.',
    workflowText: 'Har campaign ek calm, spoiler-free flow follow karti hai jo real conversations ke liye bani hai.',
    step1Title: 'Apne sawal banayein',
    step1Text: 'Single choice, multi-select, true/false ya short text mix karein aur apni private library mein save karein.',
    step2Title: 'Apne circle se share karein',
    step2Text: 'Community mein publish karein, sirf friends ke liye rakhein, ya private invite code share karein.',
    step3Title: 'Results release karein',
    step3Text: 'Creator Monitor par live progress dekhein aur sab ke complete karne par score ya leaderboard kholein.',
    arenaEyebrow: 'ECLIPSE ARENA ARCHITECTURE',
    arenaTitle: 'Har challenge ke saath grow karne ke liye ready.',
    arenaText: 'Aaj ka live Creator Studio aur aane wale Eclipse Arena modes ka visual preview dekhein.',
    begin: 'Ek sawal se shuru karein',
    beginText: 'Aapki next campaign ek achay sawal se shuru hoti hai.',
  },
};

type LanguageContextValue = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: string) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');
  useEffect(() => {
    // Reading localStorage/navigator.language during render would mismatch the server-rendered
    // 'en' default, so the real locale is applied once after mount instead.
    const saved = window.localStorage.getItem('nexora-locale') as Locale | null;
    const browser = navigator.language.toLowerCase();
    const initial = saved ?? (browser.startsWith('ur') ? 'ur' : 'en');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocaleState(initial);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale === 'roman' ? 'en' : locale;
    document.documentElement.dir = locale === 'ur' ? 'rtl' : 'ltr';
    window.localStorage.setItem('nexora-locale', locale);
  }, [locale]);
  const value = useMemo(() => ({ locale, setLocale: setLocaleState, t: (key: string) => copy[locale][key] ?? copy.en[key] ?? key }), [locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}

import type { Metadata } from 'next';
import { LegalDocument, type LegalSection } from '@/components/legal-document';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms for using Nexora accounts, campaigns, profiles and messaging features.',
  alternates: { canonical: absoluteUrl('/terms') },
  openGraph: { title: 'Nexora Terms of Service', description: 'Terms for using Nexora accounts, campaigns, profiles and messaging features.', url: absoluteUrl('/terms'), type: 'website', images: ['/og-nexora.jpg'] },
  twitter: { card: 'summary_large_image', title: 'Nexora Terms of Service', description: 'Terms for using Nexora accounts, campaigns, profiles and messaging features.', images: ['/og-nexora.jpg'] },
};

const sections: LegalSection[] = [
  {
    heading: '1. Agreement and service',
    paragraphs: [
      'These Terms of Service apply when you access or use Nexora at nexora-xi-pied.vercel.app. By creating an account or using the service, you agree to follow these terms and the Nexora Privacy Policy. If you do not agree, do not use Nexora.',
      'Nexora currently provides social quiz and campaign features, profiles, friend and follower connections, groups, notifications and direct or group messaging. Features may change as the service develops.',
    ],
  },
  {
    heading: '2. Age eligibility',
    paragraphs: [
      'You must be at least 13 years old to use Nexora. If you are under 13, do not register or use the service. You must provide an accurate date of birth. The current app uses self-declared age information and does not independently verify identity or age.',
      'Members aged 13–17 may have stricter default messaging settings and additional product restrictions. Do not try to bypass age-related controls or use another person’s account.',
    ],
  },
  {
    heading: '3. Accounts and acceptable use',
    paragraphs: ['You are responsible for the activity carried out through your account and for keeping access to it secure. Use Nexora lawfully and respectfully. You must not:'],
    points: [
      'impersonate another person, misrepresent your identity or create accounts to evade a restriction;',
      'harass, threaten, stalk, exploit, groom or discriminate against another member;',
      'share another person’s private information, images or messages without permission;',
      'upload unlawful, abusive, hateful, sexually exploitative or otherwise harmful material, including any sexual content involving minors;',
      'spam members, manipulate campaign results, interfere with another account or attempt to access data you are not permitted to see;',
      'upload malware, probe or disrupt the service, scrape protected data, or bypass security and privacy controls; or',
      'infringe copyright, trademark, privacy, publicity or other rights.',
    ],
  },
  {
    heading: '4. Your content',
    paragraphs: [
      'You retain ownership of content you create or upload, subject to the rights of other people. You confirm that you have the rights and permissions needed to submit that content and to allow Nexora to use it as described here.',
      'You grant Nexora a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, display, transmit and technically adapt your content only as reasonably necessary to provide, secure, maintain and support the features you use. This licence ends when the content is removed from the service, except for copies that must remain for security, legal, backup or dispute-resolution purposes.',
      'Your profile, campaigns and other content may be visible to other signed-in members depending on the visibility controls and features you choose. Do not publish anything that you expect to remain private unless the relevant feature is expressly private.',
    ],
  },
  {
    heading: '5. Campaigns, quizzes and results',
    paragraphs: [
      'Campaign creators are responsible for the content, permissions, accuracy, audience and settings of the campaigns they publish. Do not use campaigns to collect sensitive information without a lawful reason and appropriate notice.',
      'Creators choose campaign visibility and result-release settings. Participants must follow the campaign rules and must not attempt to access private answer keys, hidden results or another participant’s account. Scores, answer review and leaderboards are available only where the campaign settings allow them.',
      'Nexora does not guarantee that user-created questions, answers, results or campaign information are accurate, complete or suitable for a particular purpose.',
    ],
  },
  {
    heading: '6. Social features and safety',
    paragraphs: [
      'Friend requests, follows, friend groups, messaging and profile visibility are controlled by the settings and rules available in the app. You are responsible for choosing settings that match your preferences. Blocking and reporting tools may be used to address unwanted contact or suspected misuse.',
      'Do not use messages or attachments to send unlawful, malicious, threatening or non-consensual material. Nexora may review information where reasonably necessary to investigate reports, protect members, enforce these terms or comply with law.',
    ],
  },
  {
    heading: '7. Moderation and account restrictions',
    paragraphs: [
      'We may remove content, restrict a feature, suspend or terminate an account where we reasonably believe it violates these terms, creates a safety or security risk, harms another member, or exposes Nexora or its users to legal risk. Where appropriate and practical, we may ask for information or give an explanation, but we may act without advance notice when necessary to protect users or the service.',
      'You may contact support to ask for a review of an account or content action. Providing a review request does not guarantee that a restriction will be reversed.',
    ],
  },
  {
    heading: '8. Nexora intellectual property',
    paragraphs: [
      'The Nexora name, brand identity, interface, software and materials supplied by Nexora are owned by or licensed to the service and are protected by applicable intellectual property laws. These terms give you a limited, revocable, non-transferable right to use the service for personal, lawful purposes. They do not transfer ownership of Nexora software or branding to you.',
    ],
  },
  {
    heading: '9. Availability, changes and fees',
    paragraphs: [
      'Nexora is provided as an evolving service. We may add, change, suspend or discontinue features, and we do not promise uninterrupted access or permanent availability of any content. You should keep your own copy of important content.',
      'The current app does not offer paid subscriptions or in-app purchases. If paid features are introduced, pricing and applicable terms will be shown before you are asked to pay.',
    ],
  },
  {
    heading: '10. Disclaimers and liability',
    paragraphs: [
      'To the maximum extent permitted by applicable law, Nexora is provided “as is” and “as available”, without warranties that the service will be uninterrupted, error-free, secure in every circumstance or suitable for every purpose. Nothing in these terms excludes a consumer right or liability that cannot legally be excluded.',
      'To the extent permitted by applicable law, Nexora is not responsible for indirect, incidental or consequential loss, loss of data, or the conduct and content of other members. This section does not limit liability where such a limit is prohibited by law, including liability for intentional misconduct or other non-excludable matters.',
    ],
  },
  {
    heading: '11. Privacy, changes and contact',
    paragraphs: [
      'The Privacy Policy explains how information is processed. These terms may be updated as the service changes. The date at the top of this page identifies the latest revision. We will publish material changes on this page.',
      'If a provision is found unenforceable, the remaining provisions continue to apply to the extent permitted by law. These terms do not create an employment, agency, partnership or joint-venture relationship.',
      'Questions or support requests can be sent to Waheed786dar@gmail.com. The governing law and operating legal entity have not been specified in the current product configuration; mandatory rights under the laws that apply to you are not waived by these terms.',
    ],
  },
];

export default function TermsPage() {
  return <LegalDocument eyebrow="USING NEXORA" title="Terms of Service" summary="The rules for creating an account, sharing content, running campaigns and using Nexora’s social features." sections={sections} />;
}

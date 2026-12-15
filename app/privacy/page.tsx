import type { Metadata } from 'next';
import { LegalDocument, type LegalSection } from '@/components/legal-document';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Nexora handles account, profile, campaign, messaging and media information.',
  alternates: { canonical: absoluteUrl('/privacy') },
  openGraph: { title: 'Nexora Privacy Policy', description: 'How Nexora handles account, profile, campaign, messaging and media information.', url: absoluteUrl('/privacy'), type: 'website', images: ['/og-nexora.jpg'] },
  twitter: { card: 'summary_large_image', title: 'Nexora Privacy Policy', description: 'How Nexora handles account, profile, campaign, messaging and media information.', images: ['/og-nexora.jpg'] },
};

const sections: LegalSection[] = [
  {
    heading: '1. Who this policy covers',
    paragraphs: [
      'This policy explains how Nexora processes information when you use the Nexora website and its profile, campaign, friends, messaging and community features. “Nexora”, “we” and “us” refer to the service presented at nexora-xi-pied.vercel.app. For privacy questions, contact the support address at the end of this page.',
      'Nexora is an early-stage service. The operating legal entity and a separate privacy officer contact have not been published in the app; do not treat this page as a statement that a particular company or legal entity has been incorporated.',
    ],
  },
  {
    heading: '2. Information you provide',
    paragraphs: ['Depending on the features you use, Nexora can process the following information:'],
    points: [
      'Account information supplied through sign-in, including the account identifier and information returned by your chosen identity provider. Google sign-in is offered in the current app.',
      'Profile information such as username, display name, bio, language, interests, profile visibility, optional website and location label, and profile cover or avatar file identifiers.',
      'Date of birth and birthday preferences. The full date of birth is stored in a private database schema and is not displayed on the public profile. Birthday display depends on the privacy settings available in the app.',
      'Campaign information, including titles, descriptions, questions, options, visibility settings, attempts and answers. Correct-answer material and private result records are kept separately from public campaign and attempt data.',
      'Social and communication information such as friend and follower relationships, friend groups, message text, attachments, reactions, read states, reports and notifications.',
      'Messages, media and other content you choose to upload or submit. Do not upload information or images that you do not have permission to share.',
    ],
  },
  {
    heading: '3. Information processed by service providers',
    paragraphs: [
      'Nexora uses Supabase for authentication and its application database, Appwrite for media storage, and Vercel to host and deliver the web application. Google is involved when you choose Google sign-in. These providers may process account, request, device, network or diagnostic information as needed to provide their services and under their own terms and privacy documentation.',
      'The app may send information to these providers to authenticate you, save your profile, deliver messages, retrieve permitted media, operate campaigns, and protect the service. We do not control the providers’ independent systems or their retention practices.',
      'Nexora also uses Appwrite Analytics on the production website to understand site visits and feature usage. It automatically records page views, outbound-link clicks, file downloads, scroll depth and engagement time. Nexora may also send event names for completed onboarding, campaign publication and participation, friend requests, messages, attachments, profile updates and saved creator-library questions. Event properties are limited to non-identifying details such as action type, locale, campaign category, visibility, question count, question type and normalized creator-library category; Nexora does not send message contents, names, email addresses, phone numbers or account identifiers in these analytics events.',
      'Appwrite Analytics works without cookies: it does not set analytics cookies or write visitor identifiers to browser storage. Appwrite does not store IP addresses with analytics events, but processes an IP address briefly to derive approximate country, region and city, apply rate limits and calculate a daily rotating anonymous visitor hash. Analytics events can include the event name and time, page hostname and path, referrer, approximate location, browser and device details, viewport-derived screen-size category, and reported scroll depth and engagement time. The Nexora analytics property has “Identify signed-in users” off, so these browser events are not intentionally linked to Nexora account IDs. Browser Do Not Track is respected by default; when it is enabled, the Appwrite Web SDK sends no analytics events for that visit.',
    ],
  },
  {
    heading: '4. How we use information',
    paragraphs: ['We use information to provide the features you request and to operate the service, including to:'],
    points: [
      'create and secure accounts, maintain sessions and apply age-related product restrictions;',
      'display profiles and connections according to your profile, friend and messaging privacy settings;',
      'create campaigns, record participation and present results according to the creator’s release settings;',
      'deliver conversations, notifications, uploads and other social features;',
      'review reports, prevent abuse, enforce the Terms of Service and troubleshoot failures; and',
      'maintain, secure and improve the reliability of Nexora.',
    ],
  },
  {
    heading: '5. Profile visibility and messages',
    paragraphs: [
      'Profile visibility can be set to public, friends-only or private. The app’s database access rules restrict profile and interest queries based on these settings and accepted friendships. Information you put into a public profile may be visible to other signed-in Nexora members.',
      'Direct and group messages are intended for the participants in the relevant conversation. Message attachments are stored separately from the message records and are served through authenticated application routes. Do not assume that a message can be recalled from a recipient’s device after it has been viewed or downloaded.',
      'Campaign visibility and result-release controls determine who can access a campaign and when result information is shown. Information you submit to a public campaign or profile may be visible to other members as part of that feature.',
    ],
  },
  {
    heading: '6. Children and age restrictions',
    paragraphs: [
      'Nexora is intended for people aged 13 and over. Children under 13 must not create or use an account. The date of birth is self-declared in the current sign-up flow; the app does not claim to perform independent identity or age verification.',
      'Accounts for members aged 13–17 have stricter default messaging settings. If you believe a child under 13 has created an account, contact support so the matter can be reviewed.',
    ],
  },
  {
    heading: '7. Sharing and sale of information',
    paragraphs: [
      'We do not sell personal information. We do not currently provide an advertising marketplace or targeted-advertising feature. Information is shared with the service providers listed above to run Nexora, with other members as directed by the features and privacy settings you use, and where disclosure is necessary to address abuse, protect users, comply with law or respond to a valid legal request.',
      'If Nexora’s ownership, features or data-sharing arrangements materially change, this policy will be updated before the change is treated as part of the service.',
    ],
  },
  {
    heading: '8. Retention and account requests',
    paragraphs: [
      'Nexora retains account and user content while it is needed to provide the service, maintain security, resolve reports and meet legal obligations. The current app does not publish a fixed automatic deletion period for every category of data or provider backup, and it does not yet expose a self-service account deletion control.',
      'To request access, correction or deletion, email support from the address associated with your account and describe the request. We will review what can be completed in the app and what may remain with a service provider or need to be retained for security, dispute or legal reasons. We cannot promise a specific deletion timeframe in this version.',
    ],
  },
  {
    heading: '9. Security',
    paragraphs: [
      'Nexora uses authenticated access, database row-level security, private database storage for sensitive quiz and birthday data, and server-side checks for protected operations. These safeguards reduce risk but no website, network connection or storage system can be guaranteed to be completely secure. Keep your sign-in credentials and devices secure and report suspected account misuse promptly.',
    ],
  },
  {
    heading: '10. Your choices and changes to this policy',
    paragraphs: [
      'You can edit profile details and adjust the privacy controls made available in Settings. You can also stop using the service and contact support with a data request. Depending on where you live, additional privacy rights may apply; contact support with your request and location so it can be reviewed under the applicable law.',
      'We may update this policy as Nexora changes. The date at the top shows when this page was last revised. Continued use after an updated policy is published is subject to the updated notice, to the extent permitted by applicable law.',
    ],
  },
];

export default function PrivacyPage() {
  return <LegalDocument eyebrow="YOUR DATA, YOUR CHOICES" title="Privacy Policy" summary="A plain-language explanation of the information Nexora uses, why it is needed, and the controls currently available to you." sections={sections} />;
}

export type SeoTopic = {
  slug: string;
  tag: string;
  title: string;
  description: string;
  intro: string;
  sections: { heading: string; paragraphs: string[] }[];
  faqs: { question: string; answer: string }[];
  related: string[];
};

export const SEO_TOPICS: SeoTopic[] = [
  {
    slug: 'social-quiz-platform',
    tag: 'Social quizzes',
    title: 'Social quizzes that bring people together',
    description: 'Explore social quizzes on Nexora: create question-led campaigns, share them with your circle and reveal results on your terms.',
    intro: 'A social quiz is more than a score. It gives friends, groups and communities a shared question to think about, answer and discuss. Nexora brings quiz campaigns and social connections into one place.',
    sections: [
      {
        heading: 'What makes a quiz social?',
        paragraphs: [
          'A social quiz creates a shared experience. Instead of answering questions alone, people can take part in the same campaign, compare results when the creator releases them and continue the conversation with their circle.',
          'Nexora combines campaign creation with profiles, friend connections, followers and messaging. That gives a quiz a place to live beyond a single result screen.',
        ],
      },
      {
        heading: 'Create a campaign for your circle',
        paragraphs: [
          'A creator can prepare questions, choose who can access a campaign and decide how results are released. Public, friends-only and code-only visibility support different kinds of participation; an invitation code does not bypass a friends-only requirement.',
          'Use a focused topic and clear instructions. A short campaign with a consistent theme is easier for participants to understand and discuss.',
        ],
      },
      {
        heading: 'Keep participation respectful',
        paragraphs: [
          'A social quiz should be enjoyable without pressuring people to reveal private information. Avoid sensitive questions, respect profile and messaging controls, and share results only with the audience allowed by the campaign settings.',
        ],
      },
    ],
    faqs: [
      { question: 'Can I make a quiz just for friends?', answer: 'Yes. Campaign creators can choose friends-only visibility. Participants still need the required accepted friendship; a join code does not bypass that rule.' },
      { question: 'Can I choose when people see results?', answer: 'Yes. Campaign creators can choose an available results-release setting, subject to the options shown when creating the campaign.' },
    ],
    related: ['quiz-campaigns', 'friend-quiz', 'quiz-results-and-leaderboards'],
  },
  {
    slug: 'quiz-campaigns',
    tag: 'Quiz campaigns',
    title: 'Create and share quiz campaigns',
    description: 'Learn how Nexora quiz campaigns work, from writing questions and setting access to choosing result-release options.',
    intro: 'A quiz campaign is a structured set of questions that people can complete as one shared activity. Nexora lets creators shape a campaign, choose its audience and control how results become visible.',
    sections: [
      {
        heading: 'Plan the purpose before writing questions',
        paragraphs: [
          'Start with one clear goal: check knowledge, spark discussion or run a friendly challenge. Give the campaign a descriptive title and explain what participants should expect before they begin.',
          'Keep each prompt focused. Use answer choices that are distinct, avoid ambiguous wording and review the campaign from a participant’s point of view before publishing.',
        ],
      },
      {
        heading: 'Choose the right access setting',
        paragraphs: [
          'Nexora supports public, friends-only and code-only campaign visibility. Public campaigns are intended for broader discovery within the product. Friends-only campaigns require an accepted friendship. Code-only campaigns are accessed with an invitation code.',
          'Access settings matter: sharing a code does not turn a friends-only campaign into an open campaign. Keep the invitation audience aligned with the visibility you selected.',
        ],
      },
      {
        heading: 'Set expectations for results',
        paragraphs: [
          'Creators can choose when results are released and how result information is presented, using the options available for the campaign. Explain the timing in the campaign description so participants know whether they should expect an immediate result or a later release.',
        ],
      },
    ],
    faqs: [
      { question: 'Can a campaign be private?', answer: 'Yes. Choose friends-only or code-only visibility when those options fit the audience. Friends-only access still requires an accepted friendship.' },
      { question: 'Can I edit questions after participants begin?', answer: 'Campaign questions lock after the first participant starts, which helps preserve a consistent attempt for everyone.' },
    ],
    related: ['social-quiz-platform', 'community-challenges', 'quiz-results-and-leaderboards'],
  },
  {
    slug: 'friend-quiz',
    tag: 'Friend quizzes',
    title: 'Quiz challenges for friends and your circle',
    description: 'Use Nexora to create friendly quiz campaigns, connect with people and share question-led challenges with your circle.',
    intro: 'Friend quizzes work best when the questions create a shared moment rather than putting someone on the spot. Nexora connects quiz campaigns with mutual friendships and one-way follows, so people can build a circle around shared interests.',
    sections: [
      {
        heading: 'Build a circle before you invite people',
        paragraphs: [
          'Nexora distinguishes friends from followers. Friendships require acceptance from both people; following is one-way. That distinction helps make campaign access and social interactions easier to understand.',
          'Send friend requests to people you know and use profile controls to decide what details you share. You can also create friend groups to organise connections.',
        ],
      },
      {
        heading: 'Make the challenge easy to join',
        paragraphs: [
          'Use a campaign title that explains the theme, a short description and questions that suit the intended participants. For a friends-only campaign, invite accepted friends. For a code-only campaign, share the code only with the intended audience.',
          'Do not use a quiz to collect passwords, contact details, health information or other sensitive personal data. Keep the questions appropriate for the people you invite.',
        ],
      },
      {
        heading: 'Turn answers into conversation',
        paragraphs: [
          'A quiz can be a starting point for a discussion. Once results are available under the campaign settings, use Nexora messaging to talk about the questions and compare perspectives without sharing another member’s private content.',
        ],
      },
    ],
    faqs: [
      { question: 'Do both people need to accept a friendship?', answer: 'Yes. A Nexora friendship is mutual and becomes active after the request is accepted.' },
      { question: 'Can someone follow me without becoming a friend?', answer: 'Yes. Following is one-way and is separate from a mutual friendship.' },
    ],
    related: ['social-quiz-platform', 'quiz-campaigns', 'private-results'],
  },
  {
    slug: 'community-challenges',
    tag: 'Community challenges',
    title: 'Community quiz challenges and shared learning',
    description: 'Discover how public quiz campaigns can create community challenges on Nexora, with clear participation rules and creator-controlled results.',
    intro: 'A community challenge gives people a common topic and a clear way to participate. On Nexora, creators can publish public campaigns, while members can discover and take part in challenges inside the product.',
    sections: [
      {
        heading: 'Choose a topic with a clear audience',
        paragraphs: [
          'Good community campaigns focus on a topic people can understand quickly: a general-knowledge round, a learning check or a themed set of questions. The title and description should explain the subject, difficulty and intended audience.',
          'A public campaign is different from a friends-only or code-only campaign. Choose public visibility only when the campaign is genuinely intended for a wider audience.',
        ],
      },
      {
        heading: 'Make the challenge fair',
        paragraphs: [
          'Use consistent rules, readable questions and answer choices that do not rely on hidden context. Nexora locks campaign questions after the first participant begins, helping preserve the same question set during participation.',
          'Avoid collecting sensitive information and do not publish another person’s content without permission. Use the available report and moderation tools if a campaign creates a safety concern.',
        ],
      },
      {
        heading: 'Share results responsibly',
        paragraphs: [
          'Creators control result-release options and leaderboard visibility. Explain those settings before people join, and avoid presenting a leaderboard as a measure of a person’s overall ability or worth.',
        ],
      },
    ],
    faqs: [
      { question: 'Are public campaigns visible to everyone on the web?', answer: 'Public campaigns are part of Nexora’s in-product discovery experience. Campaign and profile pages currently require sign-in, so they are not included in the public search sitemap.' },
      { question: 'Can a public challenge include a leaderboard?', answer: 'Creators can select a leaderboard result mode and choose the visibility option available in the campaign settings.' },
    ],
    related: ['quiz-campaigns', 'social-quiz-platform', 'quiz-results-and-leaderboards'],
  },
  {
    slug: 'quiz-results-and-leaderboards',
    tag: 'Results & leaderboards',
    title: 'Quiz results and leaderboards on your terms',
    description: 'Understand Nexora campaign result-release settings, review modes and leaderboard visibility before participants begin.',
    intro: 'The way results are shared can shape the experience as much as the questions. Nexora gives campaign creators options for result timing and visibility, so they can set expectations before a campaign starts.',
    sections: [
      {
        heading: 'Choose a release approach',
        paragraphs: [
          'Depending on the campaign configuration, results can be released instantly, after all participants finish, manually or at a scheduled time. The creator should choose the approach that matches the challenge and communicate it clearly.',
          'Correct answers and scoring are kept out of participant-facing attempt data until the campaign’s result rules allow them to be shown.',
        ],
      },
      {
        heading: 'Choose how results are presented',
        paragraphs: [
          'Nexora supports score-only results, full review and leaderboard modes. A full review is useful when the goal is learning from each answer. A leaderboard can suit a friendly competition, but should be used with a clear audience and reasonable expectations.',
          'Leaderboard visibility can be limited to the creator, participants, public view or hidden, according to the campaign options.',
        ],
      },
      {
        heading: 'Protect participant privacy',
        paragraphs: [
          'Do not use names or results to shame participants. Consider whether a public leaderboard is appropriate for the age and context of the audience, and choose a less exposed setting when in doubt.',
        ],
      },
    ],
    faqs: [
      { question: 'Are correct answers always visible immediately?', answer: 'No. Result visibility depends on the release settings selected by the campaign creator.' },
      { question: 'Can a leaderboard be hidden?', answer: 'Yes. Hidden is one of the available leaderboard-visibility settings.' },
    ],
    related: ['quiz-campaigns', 'community-challenges', 'private-results'],
  },
  {
    slug: 'private-results',
    tag: 'Privacy controls',
    title: 'Privacy controls for quiz participation',
    description: 'Explore how Nexora separates campaign access, profile privacy and result visibility to help members manage their participation.',
    intro: 'Privacy is not one switch. A campaign can have its own audience, a profile has visibility settings and results follow creator-selected release rules. Nexora treats these as separate controls because they answer different questions.',
    sections: [
      {
        heading: 'Campaign access and profile visibility are different',
        paragraphs: [
          'Campaign visibility determines who can access a quiz campaign. Profile visibility determines who can see profile information. Setting one to public does not automatically make every other part of an account public.',
          'Friends-only campaigns require an accepted friendship even when an invitation code is shared. Code-only campaigns use an invitation code as their access method.',
        ],
      },
      {
        heading: 'Messaging and social boundaries',
        paragraphs: [
          'Members can manage available profile and stranger-message settings. Teen accounts use stricter default messaging controls. A member should not assume that a public profile means unrestricted access to direct messages.',
          'Block and report features are available to help members respond to unwanted contact or suspected misuse.',
        ],
      },
      {
        heading: 'Keep sensitive details out of quiz prompts',
        paragraphs: [
          'Do not ask participants for passwords, home addresses, phone numbers, government identifiers or other sensitive details. A quiz should collect answers needed for the activity, not extra personal data.',
          'For more detail, read the Nexora Privacy Policy and Terms of Service or contact support with a specific question about a setting.',
        ],
      },
    ],
    faqs: [
      { question: 'Does a public profile make my messages public?', answer: 'No. Profile visibility and message access are separate controls. Direct and group conversations are intended for their participants.' },
      { question: 'Where can I read Nexora’s privacy information?', answer: 'The public Privacy Policy explains the data categories and controls currently described by the product.' },
    ],
    related: ['friend-quiz', 'social-quiz-platform', 'quiz-results-and-leaderboards'],
  },
];

export function getSeoTopic(slug: string) {
  return SEO_TOPICS.find((topic) => topic.slug === slug);
}

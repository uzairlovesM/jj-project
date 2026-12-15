export const PROFILE_ENUMS = Object.freeze({
  profile_visibility: Object.freeze(['public', 'friends', 'private']),
  friend_request_policy: Object.freeze(['everyone', 'friends_of_friends', 'nobody']),
  stranger_message_policy: Object.freeze(['everyone', 'friends', 'requests', 'nobody']),
  locale: Object.freeze(['en', 'ur', 'roman']),
  birth_date_visibility: Object.freeze(['private', 'friends', 'public']),
});


export const DATABASE_ENUMS = Object.freeze({
  campaign_visibility: Object.freeze(['public', 'friends', 'code_only']),
  campaign_status: Object.freeze(['draft', 'published', 'archived']),
  results_release: Object.freeze(['instant', 'after_all', 'manual', 'scheduled']),
  result_mode: Object.freeze(['score_only', 'full_review', 'leaderboard']),
  leaderboard_visibility: Object.freeze(['creator', 'participants', 'public', 'hidden']),
  question_type: Object.freeze(['single_choice', 'multiple_select', 'true_false', 'short_text']),
  attempt_status: Object.freeze(['in_progress', 'completed', 'expired']),
  conversation_type: Object.freeze(['direct', 'group']),
  conversation_member_role: Object.freeze(['owner', 'admin', 'member']),
  message_type: Object.freeze(['text', 'image', 'video', 'voice', 'file', 'system']),
  attachment_provider: Object.freeze(['appwrite', 'supabase']),
  age_band: Object.freeze(['teen', 'adult']),
  friendship_status: Object.freeze(['pending', 'accepted', 'rejected', 'cancelled']),
  message_request_status: Object.freeze(['pending', 'accepted', 'declined', 'blocked']),
  report_status: Object.freeze(['open', 'reviewing', 'resolved', 'dismissed']),
});

export function validateQuestionBankItem(item) {
  const errors = {};
  if (!item || typeof item !== 'object' || Array.isArray(item)) return { item: 'Question details are required.' };
  if (item.id !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(item.id))) errors.id = 'Saved question reference is invalid.';
  if (typeof item.prompt !== 'string' || item.prompt.trim().length < 1 || item.prompt.length > 500) errors.prompt = 'Question prompt must be 1–500 characters.';
  if (!DATABASE_ENUMS.question_type.includes(item.type)) errors.type = 'Choose a supported question type.';
  if (!Number.isInteger(item.points) || item.points < 1 || item.points > 100) errors.points = 'Points must be between 1 and 100.';
  if (item.category !== undefined && (typeof item.category !== 'string' || !item.category.trim() || item.category.trim().length > 60)) errors.category = 'Category must be 1–60 characters.';
  if (!Array.isArray(item.options)) errors.options = 'Question options must be a list.';
  if (!Array.isArray(item.correct)) errors.correct = 'Accepted answers must be a list.';
  if (Array.isArray(item.options) && Array.isArray(item.correct) && DATABASE_ENUMS.question_type.includes(item.type)) {
    if (item.type === 'short_text') {
      if (item.options.length !== 0) errors.options = 'Short-text questions do not use answer options.';
      if (item.correct.length !== 1 || item.correct.some(answer => typeof answer !== 'string' || !answer.trim() || answer.trim().length > 200)) errors.correct = 'Enter one accepted short-text answer up to 200 characters.';
    } else {
      const options = item.options;
      const ids = options.map(option => option && typeof option.id === 'string' ? option.id : '');
      if (options.length < 2 || options.length > 8 || options.some(option => !option || typeof option.id !== 'string' || !option.id.trim() || option.id.length > 64 || typeof option.text !== 'string' || !option.text.trim() || option.text.length > 120) || new Set(ids).size !== options.length) {
        errors.options = 'Add 2–8 complete options with unique identifiers and text up to 120 characters.';
      }
      if (item.correct.length < 1 || item.correct.length > options.length || new Set(item.correct).size !== item.correct.length || item.correct.some(id => typeof id !== 'string' || !ids.includes(id))) errors.correct = 'Select unique accepted answers from the available options.';
      if (['single_choice', 'true_false'].includes(item.type) && item.correct.length !== 1) errors.correct = 'This question type needs exactly one accepted answer.';
      if (item.type === 'true_false' && options.length !== 2) errors.options = 'True/False questions need exactly two options.';
    }
  }
  return errors;
}

export function validateCampaignPayload(campaign, questions) {
  const errors = {};
  if (!campaign || typeof campaign !== 'object' || Array.isArray(campaign)) return { campaign: 'Campaign details are required.' };
  if (typeof campaign.title !== 'string' || campaign.title.trim().length < 1 || campaign.title.length > 100) errors.title = 'Campaign title must be 1–100 characters.';
  if (typeof campaign.description !== 'string' || campaign.description.length > 1000) errors.description = 'Campaign description must be 1,000 characters or fewer.';
  for (const [field, key, label] of [
    ['visibility', 'campaign_visibility', 'campaign visibility'],
    ['results_release', 'results_release', 'results release option'],
    ['result_mode', 'result_mode', 'result mode'],
    ['leaderboard_visibility', 'leaderboard_visibility', 'leaderboard visibility'],
  ]) {
    if (!DATABASE_ENUMS[key].includes(campaign[field])) errors[field] = `Choose a valid ${label}.`;
  }
  if (campaign.time_limit_seconds !== null && campaign.time_limit_seconds !== undefined && (!Number.isInteger(campaign.time_limit_seconds) || campaign.time_limit_seconds < 60 || campaign.time_limit_seconds > 14400)) {
    errors.time_limit_seconds = 'Time limit must be between 1 and 240 minutes.';
  }
  for (const field of ['starts_at', 'ends_at', 'results_release_at']) {
    if (campaign[field] && Number.isNaN(new Date(campaign[field]).getTime())) errors[field] = 'Enter a valid date and time.';
  }
  if (campaign.starts_at && campaign.ends_at && !errors.starts_at && !errors.ends_at && new Date(campaign.ends_at).getTime() <= new Date(campaign.starts_at).getTime()) errors.ends_at = 'The end time must be after the start time.';
  if (campaign.results_release === 'scheduled' && (!campaign.results_release_at || Number.isNaN(new Date(campaign.results_release_at).getTime()))) errors.results_release_at = 'Choose a valid scheduled results time.';
  if (!Array.isArray(questions) || questions.length < 1) errors.questions = 'Add at least one question.';
  else {
    for (const [index, question] of questions.entries()) {
      const prefix = `Question ${index + 1}`;
      if (!question || typeof question.prompt !== 'string' || question.prompt.trim().length < 1 || question.prompt.length > 500) errors[`question_${index}_prompt`] = `${prefix}: prompt must be 1–500 characters.`;
      if (!DATABASE_ENUMS.question_type.includes(question.type)) errors[`question_${index}_type`] = `${prefix}: choose a supported question type.`;
      if (!Number.isInteger(question.points) || question.points < 1 || question.points > 100) errors[`question_${index}_points`] = `${prefix}: points must be between 1 and 100.`;
      if (!Number.isInteger(question.position) || question.position < 1) errors[`question_${index}_position`] = `${prefix}: question position is invalid.`;
      if (!Array.isArray(question.options) || !Array.isArray(question.correct)) errors[`question_${index}_options`] = `${prefix}: answer options are invalid.`;
      else if (question.type !== 'short_text' && (question.options.length < 2 || question.options.some(option => !option || typeof option.id !== 'string' || !option.id || typeof option.text !== 'string' || !option.text.trim()) || new Set(question.options.map(option => option.id)).size !== question.options.length || question.correct.length < 1 || question.correct.some(id => !question.options.some(option => option.id === id)))) errors[`question_${index}_options`] = `${prefix}: add complete options and select at least one accepted answer.`;
      else if (question.type === 'short_text' && (question.correct.length < 1 || question.correct.some(answer => typeof answer !== 'string' || !answer.trim() || answer.length > 500))) errors[`question_${index}_options`] = `${prefix}: enter at least one accepted short-text answer up to 500 characters.`;
    }
  }
  return errors;
}

const PROFILE_SETTING_MESSAGES = Object.freeze({
  profileVisibility: ['profile_visibility', 'Choose a supported profile visibility option.'],
  friendRequestPolicy: ['friend_request_policy', 'Choose a supported friend request option.'],
  strangerMessagePolicy: ['stranger_message_policy', 'Choose a supported message privacy option.'],
  locale: ['locale', 'Choose a supported language.'],
  birthDateVisibility: ['birth_date_visibility', 'Choose a supported birthday privacy option.'],
});

export function isAllowedProfileValue(field, value) {
  return Object.hasOwn(PROFILE_ENUMS, field) && PROFILE_ENUMS[field].includes(value);
}

export function validateProfileSettings(input = {}) {
  const errors = {};
  for (const [key, [constraint, message]] of Object.entries(PROFILE_SETTING_MESSAGES)) {
    if (key === 'birthDateVisibility' ? !['private', 'friends'].includes(input[key]) : !isAllowedProfileValue(constraint, input[key])) errors[key] = message;
  }
  return errors;
}

export function validateProfileBasics(input = {}) {
  const errors = {};
  const username = typeof input.username === 'string' ? input.username.trim() : '';
  const displayName = typeof input.displayName === 'string' ? input.displayName.trim() : '';
  const bio = typeof input.bio === 'string' ? input.bio : '';
  if (input.bio !== undefined && typeof input.bio !== 'string') errors.bio = 'Your introduction must be plain text.';
  const interests = Array.isArray(input.interests) ? input.interests : [];
  if (input.interests !== undefined && !Array.isArray(input.interests)) errors.interests = 'Interests must be provided as a list.';
  if (!/^[a-z0-9_]{3,24}$/.test(username)) errors.username = 'Username must be 3–24 lowercase letters, numbers or underscores.';
  if (!displayName || displayName.length > 80) errors.displayName = 'Display name must be 1–80 characters.';
  if (bio.length > 240) errors.bio = 'Your introduction must be 240 characters or fewer.';
  if (interests.length > 20 || interests.some((interest) => typeof interest !== 'string' || !interest.trim() || interest.trim().length > 40)) {
    errors.interests = 'Add up to 20 interests, each no longer than 40 characters.';
  }
  if (input.websiteUrl !== undefined) {
    if (typeof input.websiteUrl !== 'string') errors.websiteUrl = 'Website must be a secure HTTPS link.';
    else if (input.websiteUrl.trim()) {
      try {
        const website = new URL(input.websiteUrl.trim());
        if (website.protocol !== 'https:' || !website.hostname || website.username || website.password || input.websiteUrl.trim().length > 2048) {
          errors.websiteUrl = 'Use a valid HTTPS website link up to 2,048 characters.';
        }
      } catch {
        errors.websiteUrl = 'Use a valid HTTPS website link up to 2,048 characters.';
      }
    }
  }
  if (input.locationLabel !== undefined && (typeof input.locationLabel !== 'string' || input.locationLabel.trim().length > 80)) {
    errors.locationLabel = 'Location must be 80 characters or fewer.';
  }
  if (!isAllowedProfileValue('locale', input.locale)) errors.locale = 'Choose a supported language.';
  if (input.birthDateVisibility !== undefined && !['private', 'friends'].includes(input.birthDateVisibility)) {
    errors.birthDateVisibility = 'Choose a supported birthday privacy option.';
  }
  return errors;
}

export function toPublicErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code === '23505') return 'That item already exists. Choose a different value.';
  if (code === '23503') return 'That item is no longer available. Refresh and try again.';
  if (code === '23514' || code === '22P02') return 'Some submitted details are not supported. Review the fields and try again.';
  if (code === '42501' || code === 'PGRST301') return 'You do not have permission to complete that action.';
  if (code === 'PGRST116') return 'That item could not be found. Refresh and try again.';
  if (code === 'P0001') {
    const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
    if (message && message.length <= 200) return message;
  }
  return fallback;
}

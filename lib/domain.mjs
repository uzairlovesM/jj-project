export function gradeSubmission(questions, submittedAnswers) {
  let score = 0;
  let correctCount = 0;
  let maxScore = 0;

  for (const question of questions) {
    const points = Number.isFinite(question.points) ? Math.max(0, question.points) : 0;
    maxScore += points;
    const expected = [...(question.correct ?? [])].map(String).sort();
    const actual = [...(submittedAnswers?.[question.id] ?? [])].map(String).sort();
    const isCorrect = expected.length === actual.length && expected.every((value, index) => value === actual[index]);
    if (isCorrect) {
      score += points;
      correctCount += 1;
    }
  }

  return { score, maxScore, correctCount, questionCount: questions.length };
}

export function canJoinCampaign(campaign, context) {
  if (campaign.visibility === 'public') return true;
  if (campaign.visibility === 'friends') return context.isFriend === true;
  if (campaign.visibility === 'code_only') return context.hasValidCode === true;
  return false;
}

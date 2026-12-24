import InterviewSession from '../models/InterviewSession.js';
import { generateJson } from './mistral.js';
import { evaluateAnswer } from './study.js';
import { httpError } from '../utils/httpError.js';

export async function startInterview({ userId, subject, count = 5, language = 'en' }) {
  const payload = await generateJson({
    system: 'You are an technical interviewer. Create challenging but fair questions with four options and detailed explanations.',
    prompt: `Create a ${count}-question technical mock interview for ${subject}. Return JSON with a questions array. Each item has question (string), options (array of four strings), correctAnswer (zero-based number), explanation (string).`,
    language
  });
  if (!Array.isArray(payload.questions) || payload.questions.length !== Number(count)) {
    throw httpError(502, 'Mistral AI returned an incomplete interview.');
  }
  if (payload.questions.some((question) => !question || !Array.isArray(question.options))) {
    throw httpError(502, 'Mistral AI returned invalid interview questions.');
  }
  const questions = payload.questions.map((question) => ({
    question: String(question.question),
    options: question.options.map(String),
    correctAnswer: Number(question.correctAnswer),
    explanation: String(question.explanation || '')
  }));
  if (questions.some((question) => question.options.length !== 4 || !Number.isInteger(question.correctAnswer) || question.correctAnswer < 0 || question.correctAnswer > 3)) {
    throw httpError(502, 'Mistral AI returned invalid interview options.');
  }
  return InterviewSession.create({ user: userId, subject, questions });
}

export async function getOwnedInterview(userId, interviewId) {
  const interview = await InterviewSession.findOne({ _id: interviewId, user: userId });
  if (!interview) throw httpError(404, 'Interview session not found.');
  return interview;
}

export async function answerInterview({ userId, interviewId, questionIndex, answer }) {
  const interview = await getOwnedInterview(userId, interviewId);
  if (interview.status === 'completed') throw httpError(409, 'This interview is already completed.');
  const index = Number(questionIndex);
  const question = interview.questions[index];
  if (!question) throw httpError(400, 'Question index is out of range.');
  if (interview.answers.some((item) => item.questionIndex === index)) {
    throw httpError(409, 'This question has already been answered.');
  }
  const evaluation = await evaluateAnswer({
    userId,
    subject: interview.subject,
    topic: question.question,
    question: question.question,
    answer,
    expectedAnswer: question.options[question.correctAnswer],
    language: 'en'
  });
  interview.answers.push({ questionIndex: index, answer, ...evaluation });
  if (interview.answers.length === interview.questions.length) {
    interview.status = 'completed';
    interview.score = Math.round(interview.answers.reduce((sum, item) => sum + item.score, 0) / interview.answers.length);
  }
  await interview.save();
  return { evaluation, interview };
}

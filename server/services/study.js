import StudyProgress from '../models/StudyProgress.js';
import UserMemory from '../models/UserMemory.js';
import { generateJson, generateText } from './mistral.js';
import { httpError } from '../utils/httpError.js';

function normalizeQuiz(payload, count) {
  const questions = Array.isArray(payload?.questions) ? payload.questions : [];
  if (questions.length !== count) throw httpError(502, 'Mistral AI returned an incomplete quiz.');
  return questions.map((question, index) => {
    if (!question || typeof question !== 'object') throw httpError(502, `Mistral AI returned an invalid quiz question at position ${index + 1}.`);
    const options = Array.isArray(question.options) ? question.options.map(String).slice(0, 4) : [];
    const correctAnswer = Number(question.correctAnswer);
    if (!question.question || options.length < 2 || correctAnswer < 0 || correctAnswer >= options.length) {
      throw httpError(502, `Mistral AI returned an invalid quiz question at position ${index + 1}.`);
    }
    return {
      question: String(question.question),
      options,
      correctAnswer,
      explanation: String(question.explanation || '')
    };
  });
}

export async function teachTopic({ userId, subject, topic, language = 'en' }) {
  const lesson = await generateJson({
    system: 'You are JARVIS, a patient programming and computer science tutor. Break concepts into clear steps and include a practical exercise.',
    prompt: `Teach ${topic} in ${subject}. Return JSON with keys: explanation (string), example (string), exercise (string), interviewQuestion (string).`,
    language
  });
  if (!lesson.explanation || !lesson.example || !lesson.exercise) {
    throw httpError(502, 'Mistral AI returned an incomplete lesson.');
  }
  const progress = await StudyProgress.findOneAndUpdate(
    { user: userId, subject, topic },
    {
      $addToSet: { completedLessons: `${topic}: lesson` },
      $set: { lastStudiedAt: new Date() }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return { lesson, progress };
}

export async function createQuiz({ userId, subject, topic, count = 5, difficulty = 'medium', language = 'en' }) {
  const payload = await generateJson({
    system: 'You create accurate multiple-choice quiz questions for technical learning. Each question has exactly four plausible options and one correct answer.',
    prompt: `Create ${count} ${difficulty} multiple-choice questions about ${topic} in ${subject}. Return JSON with a questions array. Each item must have question (string), options (array of four strings), correctAnswer (zero-based number), explanation (string).`,
    language
  });
  const questions = normalizeQuiz(payload, count);
  const quiz = await UserMemory.create({
    user: userId,
    memoryType: 'quiz',
    title: `${subject}: ${topic}`,
    memoryContent: { subject, topic, difficulty, questions }
  });
  return { quizId: quiz._id, subject, topic, difficulty, questions };
}

export async function evaluateAnswer({ userId, subject, topic, question, answer, expectedAnswer = '', language = 'en' }) {
  const evaluation = await generateJson({
    system: 'You are a fair technical tutor. Evaluate the learner answer, award a score from 0 to 100, explain mistakes, and give specific improvement guidance.',
    prompt: `Subject: ${subject}. Topic: ${topic}. Question: ${question}. Expected answer: ${expectedAnswer || 'Use the question to determine the expected answer.'}. Learner answer: ${answer}. Return JSON with score (number 0-100), correct (boolean), feedback (string).`,
    language
  });
  const score = Number(evaluation.score);
  if (!Number.isFinite(score) || score < 0 || score > 100 || typeof evaluation.feedback !== 'string') {
    throw httpError(502, 'Mistral AI returned an invalid answer evaluation.');
  }
  if (typeof evaluation.correct !== 'boolean') throw httpError(502, 'Mistral AI returned an invalid evaluation result.');
  const normalized = {
    score: Math.round(score),
    correct: evaluation.correct,
    feedback: evaluation.feedback
  };
  await StudyProgress.findOneAndUpdate(
    { user: userId, subject, topic },
    {
      $set: { performance: normalized.score, lastStudiedAt: new Date() },
      $inc: { studyDuration: 5 }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await UserMemory.create({
    user: userId,
    memoryType: 'evaluation',
    title: `${subject}: ${topic}`,
    memoryContent: { question, answer, ...normalized, createdAt: new Date() }
  });
  return normalized;
}

export async function generateStudyPlan({ userId, subject, days = 7, language = 'en' }) {
  const progress = await StudyProgress.find({ user: userId, subject }).lean();
  const weakTopics = progress.filter((item) => item.performance < 70 || item.weakTopics?.length).map((item) => item.topic);
  const plan = await generateJson({
    system: 'You create realistic daily study plans for a busy learner. Adapt to weak topics and keep each day achievable.',
    prompt: `Create a ${days}-day study plan for ${subject}. Existing progress: ${JSON.stringify(progress.map((item) => ({ topic: item.topic, performance: item.performance })))}. Weak topics: ${weakTopics.join(', ') || 'none recorded'}. Return JSON with a plan array; each item has day (number), topic (string), durationMinutes (number), goal (string).`,
    language
  });
  if (!Array.isArray(plan.plan) || plan.plan.length !== Number(days)) {
    throw httpError(502, 'Mistral AI returned an incomplete study plan.');
  }
  const memory = await UserMemory.create({
    user: userId,
    memoryType: 'study_plan',
    title: `${subject} ${days}-day plan`,
    memoryContent: { subject, days: Number(days), weakTopics, plan: plan.plan }
  });
  return { planId: memory._id, subject, days: Number(days), weakTopics, plan: plan.plan };
}

export async function saveStudyProgress({ userId, subject, topic, completedLessons = [], studyDuration = 0, performance, weakTopics = [] }) {
  const update = {
    $addToSet: { completedLessons: { $each: completedLessons }, weakTopics: { $each: weakTopics } },
    $inc: { studyDuration: Number(studyDuration) || 0 },
    $set: { lastStudiedAt: new Date() }
  };
  if (performance !== undefined) update.$set.performance = Number(performance);
  return StudyProgress.findOneAndUpdate(
    { user: userId, subject, topic },
    update,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export async function lessonText({ subject, topic, language = 'en' }) {
  return generateText({
    system: 'You are JARVIS, a clear and encouraging technical tutor.',
    prompt: `Explain ${topic} in ${subject} step by step with one small example.`,
    language
  });
}

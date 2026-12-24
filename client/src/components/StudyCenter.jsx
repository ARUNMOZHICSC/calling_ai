import { useState } from 'react';
import { BookOpen, BrainCircuit, ListChecks, Route } from 'lucide-react';
import { api } from '../services/api';
import { Button, ErrorMessage, Field, Panel, SelectField, TextAreaField } from './common';

export default function StudyCenter({ onChanged }) {
  const [form, setForm] = useState({ subject: 'JavaScript', topic: 'Promises', count: 5, difficulty: 'medium', days: 7 });
  const [result, setResult] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [selected, setSelected] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState('');
  const [error, setError] = useState('');

  async function run(action) {
    setLoading(action);
    setError('');
    setEvaluation(null);
    try {
      let payload;
      if (action === 'teach') payload = await api('/study/teach', { method: 'POST', body: { subject: form.subject, topic: form.topic } });
      if (action === 'quiz') {
        payload = await api('/study/quiz', { method: 'POST', body: { subject: form.subject, topic: form.topic, count: Number(form.count), difficulty: form.difficulty } });
        setQuiz(payload);
        setSelected(0);
        setAnswer('');
      }
      if (action === 'plan') payload = await api('/study/plan', { method: 'POST', body: { subject: form.subject, days: Number(form.days) } });
      setResult(payload);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading('');
    }
  }

  async function evaluate() {
    if (!quiz || !answer.trim()) return;
    setLoading('evaluate');
    setError('');
    try {
      const question = quiz.questions[selected];
      const payload = await api('/study/evaluate', { method: 'POST', body: { subject: form.subject, topic: form.topic, question: question.question, answer } });
      setEvaluation(payload);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading('');
    }
  }

  const lesson = result?.lesson;
  const plan = result?.plan;

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
      <Panel title="Study workspace" subtitle="Learn a topic, generate a quiz, evaluate answers, and build a plan.">
        <div className="space-y-4">
          <Field label="Subject" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
          <Field label="Topic" value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quiz questions" type="number" min="1" max="10" value={form.count} onChange={(event) => setForm({ ...form, count: event.target.value })} />
            <SelectField label="Difficulty" value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></SelectField>
          </div>
          <Field label="Study plan days" type="number" min="1" max="30" value={form.days} onChange={(event) => setForm({ ...form, days: event.target.value })} />
          <ErrorMessage error={error} />
          <div className="grid grid-cols-2 gap-2">
            <Button loading={loading === 'teach'} onClick={() => run('teach')}><BookOpen className="h-4 w-4" /> Teach me</Button>
            <Button variant="secondary" loading={loading === 'quiz'} onClick={() => run('quiz')}><ListChecks className="h-4 w-4" /> Create quiz</Button>
            <Button variant="secondary" loading={loading === 'plan'} onClick={() => run('plan')}><Route className="h-4 w-4" /> Study plan</Button>
          </div>
        </div>
      </Panel>
      <div className="space-y-6">
        {lesson && <Panel title={`${form.topic} lesson`} subtitle={form.subject}>
          <div className="space-y-4 text-sm leading-6 text-slate-300">
            <div><h4 className="mb-1 font-medium text-jarvis-cyan">Explanation</h4><p className="whitespace-pre-wrap">{lesson.explanation}</p></div>
            <div><h4 className="mb-1 font-medium text-jarvis-cyan">Example</h4><pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-slate-300">{lesson.example}</pre></div>
            <div><h4 className="mb-1 font-medium text-jarvis-cyan">Exercise</h4><p className="whitespace-pre-wrap">{lesson.exercise}</p></div>
            {lesson.interviewQuestion && <div><h4 className="mb-1 font-medium text-jarvis-cyan">Interview question</h4><p>{lesson.interviewQuestion}</p></div>}
          </div>
        </Panel>}
        {plan && <Panel title="Your study plan" subtitle={`${plan.days} days · weak topics: ${plan.weakTopics.join(', ') || 'none recorded'}`}>
          <div className="space-y-3">{plan.map((day) => <div key={day.day} className="rounded-xl bg-black/20 p-4"><div className="text-sm font-medium text-white">Day {day.day}: {day.topic} <span className="ml-2 text-xs font-normal text-slate-500">{day.durationMinutes} min</span></div><p className="mt-1 text-sm text-slate-400">{day.goal}</p></div>)}</div>
        </Panel>}
        {quiz && <Panel title="Knowledge check" subtitle="Choose a question, write your answer, and get evaluated.">
          <div className="mb-4 flex flex-wrap gap-2">{quiz.questions.map((question, index) => <button key={index} onClick={() => { setSelected(index); setAnswer(''); setEvaluation(null); }} className={`rounded-lg px-3 py-2 text-xs ${selected === index ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'bg-white/5 text-slate-400'}`}>Q{index + 1}</button>)}</div>
          <div className="rounded-xl bg-black/20 p-4">
            <p className="font-medium text-slate-100">{quiz.questions[selected].question}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">{quiz.questions[selected].options.map((option, index) => <button key={index} onClick={() => setAnswer(option)} className={`rounded-lg border p-3 text-left text-sm ${answer === option ? 'border-jarvis-cyan/50 bg-jarvis-cyan/10 text-jarvis-cyan' : 'border-white/5 text-slate-400 hover:bg-white/5'}`}>{String.fromCharCode(65 + index)}. {option}</button>)}</div>
            <TextAreaField label="Your answer or reasoning" className="mt-4" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your answer…" />
            <Button className="mt-3" loading={loading === 'evaluate'} onClick={evaluate}><BrainCircuit className="h-4 w-4" /> Evaluate answer</Button>
          </div>
          {evaluation && <div className="mt-4 rounded-xl border border-jarvis-cyan/20 bg-jarvis-cyan/5 p-4"><div className="font-display text-2xl text-jarvis-cyan">{evaluation.score}/100</div><p className="mt-2 text-sm leading-6 text-slate-300">{evaluation.feedback}</p></div>}
        </Panel>}
        {!lesson && !plan && !quiz && <Panel><div className="py-16 text-center text-sm text-slate-500">Your lesson, quiz, or study plan will appear here.</div></Panel>}
      </div>
    </div>
  );
}

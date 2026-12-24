import { useEffect, useState } from 'react';
import { Play, Send, Trophy } from 'lucide-react';
import { api } from '../services/api';
import { Button, EmptyState, ErrorMessage, Field, Panel, TextAreaField } from './common';

export default function InterviewCenter({ onChanged }) {
  const [subject, setSubject] = useState('React.js');
  const [interviews, setInterviews] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const payload = await api('/interviews');
      setInterviews(payload.interviews);
      if (!selectedId && payload.interviews[0]) setSelectedId(payload.interviews[0]._id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => { load(); }, []);

  const selected = interviews.find((item) => item._id === selectedId);
  const currentIndex = selected ? selected.questions.findIndex((question, index) => !selected.answers.some((answerItem) => answerItem.questionIndex === index)) : -1;
  const currentQuestion = currentIndex >= 0 ? selected.questions[currentIndex] : null;

  async function start(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = await api('/interviews', { method: 'POST', body: { subject, count: 5 } });
      setInterviews((current) => [payload.interview, ...current]);
      setSelectedId(payload.interview._id);
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitAnswer(event) {
    event.preventDefault();
    if (!currentQuestion || !answer.trim()) return;
    setLoading(true);
    setError('');
    try {
      const payload = await api(`/interviews/${selectedId}/answer`, { method: 'POST', body: { questionIndex: currentIndex, answer } });
      setInterviews((current) => current.map((item) => item._id === selectedId ? payload.interview : item));
      setAnswer('');
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const lastEvaluation = selected?.answers?.at(-1);

  return (
    <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
      <Panel title="Mock interviews" subtitle="Generate questions one by one and receive evaluated feedback.">
        <form onSubmit={start} className="space-y-4">
          <Field label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} required />
          <Button type="submit" loading={loading} className="w-full"><Play className="h-4 w-4" /> Start new interview</Button>
        </form>
        <ErrorMessage error={error} />
        <div className="mt-6 space-y-2">
          {interviews.map((interview) => <button key={interview._id} onClick={() => setSelectedId(interview._id)} className={`w-full rounded-xl p-3 text-left text-sm ${selectedId === interview._id ? 'bg-jarvis-cyan/15 text-jarvis-cyan' : 'bg-black/20 text-slate-400'}`}><div className="font-medium">{interview.subject}</div><div className="mt-1 text-xs opacity-70">{interview.answers.length}/{interview.questions.length} answered · {interview.status}</div></button>)}
          {interviews.length === 0 && <EmptyState icon={Trophy} title="No interviews yet" description="Start a mock interview to begin." />}
        </div>
      </Panel>
      <Panel title={selected ? `${selected.subject} interview` : 'Interview workspace'} subtitle={selected ? `${selected.answers.length} of ${selected.questions.length} questions answered` : 'Select or start an interview.'}>
        {!selected ? <EmptyState icon={Trophy} title="Ready when you are" description="Choose a subject and start a real AI-generated mock interview." /> : selected.status === 'completed' ? (
          <div className="py-10 text-center"><Trophy className="mx-auto h-12 w-12 text-jarvis-cyan" /><h3 className="mt-4 font-display text-2xl text-white">Interview complete</h3><div className="mt-2 font-display text-5xl text-jarvis-cyan">{selected.score}%</div><p className="mt-3 text-sm text-slate-400">Your performance report has been saved to analytics.</p></div>
        ) : currentQuestion ? (
          <form onSubmit={submitAnswer} className="space-y-5">
            <div className="rounded-xl bg-black/20 p-5"><div className="text-xs uppercase tracking-wider text-jarvis-cyan">Question {currentIndex + 1}</div><h3 className="mt-3 text-lg font-medium leading-7 text-white">{currentQuestion.question}</h3><div className="mt-4 grid gap-2 sm:grid-cols-2">{currentQuestion.options.map((option, index) => <button type="button" key={index} onClick={() => setAnswer(option)} className={`rounded-lg border p-3 text-left text-sm ${answer === option ? 'border-jarvis-cyan/50 bg-jarvis-cyan/10 text-jarvis-cyan' : 'border-white/5 text-slate-400'}`}>{String.fromCharCode(65 + index)}. {option}</button>)}</div></div>
            <TextAreaField label="Your answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your answer in your own words…" />
            <Button type="submit" loading={loading}><Send className="h-4 w-4" /> Submit answer</Button>
            {lastEvaluation && <div className="rounded-xl border border-white/5 bg-black/20 p-4"><div className="text-sm font-medium text-jarvis-cyan">Last feedback: {lastEvaluation.score}/100</div><p className="mt-2 text-sm leading-6 text-slate-400">{lastEvaluation.feedback}</p></div>}
          </form>
        ) : <EmptyState icon={Trophy} title="All questions answered" description="This interview is complete." />}
      </Panel>
    </div>
  );
}

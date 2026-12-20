import { useMemo, useState } from 'react';
import type { AppLanguage, UnitDefinition } from '../types/content';
import type { LearningEvent } from '../types/learning';
import {
  GRAMMAR_TOPICS,
  ROLE_LABEL,
  buildLabQuestions,
  topicMastery,
  unitsForTopic,
  type Diagram,
  type GrammarTopic,
  type LabQuestion,
  type MasteryLevel,
} from '../engine/grammarLab';
import { t } from '../i18n/labels';

interface Props {
  lang: AppLanguage;
  units: UnitDefinition[];
  events: LearningEvent[] | undefined;
  onOpenUnit: (unitId: string) => void;
  onAnswer: (q: LabQuestion, chosen: string, correct: boolean) => void;
}

const MASTERY: Record<MasteryLevel, { bn: string; en: string }> = {
  new: { bn: 'নতুন', en: 'New' },
  learning: { bn: 'শিখছেন', en: 'Learning' },
  practising: { bn: 'অনুশীলনে', en: 'Practising' },
  mastered: { bn: 'দক্ষ', en: 'Mastered' },
};

function DiagramView({ d, lang }: { d: Diagram; lang: AppLanguage }) {
  return (
    <div className="stack-sm">
      <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
        {t(lang, d.labelBn, d.labelEn)}
      </div>
      <div className="gl-sentence">
        {d.parts.map((part, i) =>
          part.role === 'other' && /^[,?.!]$/.test(part.text) ? (
            <span key={i} className="gl-punct">
              {part.text}
            </span>
          ) : (
            <span key={i} className={`gl-part`}>
              <span className={`gl-chip role-${part.role}`}>{part.text}</span>
              <span className="gl-role">{t(lang, ROLE_LABEL[part.role].bn, ROLE_LABEL[part.role].en)}</span>
            </span>
          )
        )}
      </div>
      {(d.noteBn || d.noteEn) && <div className="muted" style={{ fontSize: '0.84rem' }}>{t(lang, d.noteBn ?? '', d.noteEn ?? '')}</div>}
    </div>
  );
}

export function GrammarLab({ lang, units, events, onOpenUnit, onAnswer }: Props) {
  const [level, setLevel] = useState<'A1' | 'A2' | 'B1'>('A1');
  const [topicId, setTopicId] = useState<string | null>(null);
  const [diagramIdx, setDiagramIdx] = useState(0);
  const [questions, setQuestions] = useState<LabQuestion[]>([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [practising, setPractising] = useState(false);

  const mastery = useMemo(
    () => new Map(GRAMMAR_TOPICS.map((tp) => [tp.id, topicMastery(tp, units, events)])),
    [units, events]
  );
  const topic: GrammarTopic | undefined = GRAMMAR_TOPICS.find((x) => x.id === topicId);

  const startPractice = () => {
    if (!topic) return;
    setQuestions(buildLabQuestions(topic, units, 8));
    setQi(0);
    setPicked(null);
    setScore(0);
    setPractising(true);
  };

  if (!topic) {
    const list = GRAMMAR_TOPICS.filter((x) => x.level === level);
    return (
      <div className="stack-md">
        <div className="row-wrap">
          {(['A1', 'A2', 'B1'] as const).map((l) => (
            <button key={l} type="button" className={`pill-btn ${level === l ? 'active' : ''}`} onClick={() => setLevel(l)}>
              {l}
            </button>
          ))}
        </div>
        <div className="grid-2">
          {list.map((x) => {
            const m = mastery.get(x.id)!;
            return (
              <button
                key={x.id}
                type="button"
                className="card stack-sm gl-topic"
                onClick={() => {
                  setTopicId(x.id);
                  setDiagramIdx(0);
                  setPractising(false);
                }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '1.4rem' }}>{x.icon}</span>
                  <span className={`gl-mastery gm-${m.level}`}>{t(lang, MASTERY[m.level].bn, MASTERY[m.level].en)}</span>
                </div>
                <strong style={{ textAlign: 'left' }}>{t(lang, x.titleBn, x.titleEn)}</strong>
                <span className="muted" style={{ fontSize: '0.8rem', textAlign: 'left' }}>
                  {m.accuracy === null
                    ? t(lang, 'এখনো যথেষ্ট উত্তর নেই', 'Not enough answers yet')
                    : t(lang, `সাম্প্রতিক নির্ভুলতা ${Math.round(m.accuracy * 100)}% (${m.attempts}টি উত্তর)`, `Recent accuracy ${Math.round(m.accuracy * 100)}% (${m.attempts} answers)`)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const linked = unitsForTopic(topic, units);

  if (practising) {
    const done = qi >= questions.length;
    const q = questions[qi];
    return (
      <div className="stack-md">
        <button type="button" className="pill-btn" onClick={() => setPractising(false)}>
          ← {t(lang, 'টপিকে ফিরুন', 'Back to topic')}
        </button>
        {done ? (
          <div className="card stack-sm" style={{ textAlign: 'center' }}>
            <h3 style={{ margin: 0 }}>
              {score}/{questions.length}
            </h3>
            <span className="muted">
              {score === questions.length
                ? t(lang, 'দারুণ, সবগুলো ঠিক!', 'Perfect, all correct!')
                : t(lang, 'ভুলগুলো ভুলের ঝুড়িতে রাখা হয়েছে।', 'Missed ones are saved in your mistakes deck.')}
            </span>
            <button type="button" className="btn-primary" onClick={startPractice}>
              {t(lang, 'আবার অনুশীলন', 'Practise again')}
            </button>
          </div>
        ) : (
          <div className="card stack-sm">
            <span className="muted">
              {qi + 1}/{questions.length}
            </span>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${(qi / questions.length) * 100}%` }} />
            </div>
            <div style={{ fontWeight: 600 }}>{t(lang, q.exercise.promptBn, q.exercise.promptEn)}</div>
            {q.exercise.promptDe && <div className="dialogue-bubble">{q.exercise.promptDe}</div>}
            <div className="stack-sm">
              {q.exercise.options!.map((opt) => {
                const state = picked ? (opt === q.exercise.correctAnswer ? 'correct' : opt === picked ? 'wrong' : '') : '';
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`option-btn ${state}`}
                    disabled={!!picked}
                    onClick={() => {
                      setPicked(opt);
                      const ok = opt === q.exercise.correctAnswer;
                      if (ok) setScore((s) => s + 1);
                      onAnswer(q, opt, ok);
                    }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked && (
              <div className="stack-sm">
                <div className="trick-line">
                  <strong>{picked === q.exercise.correctAnswer ? t(lang, '✅ সঠিক', '✅ Correct') : t(lang, '❌ ভুল', '❌ Not quite')}</strong>
                  <span>{t(lang, q.exercise.explanationBn, q.exercise.explanationEn)}</span>
                </div>
                <button type="button" className="btn-primary" onClick={() => { setPicked(null); setQi((i) => i + 1); }}>
                  {t(lang, 'পরের প্রশ্ন', 'Next')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const diagram = topic.diagrams[Math.min(diagramIdx, topic.diagrams.length - 1)];
  const m = mastery.get(topic.id)!;
  return (
    <div className="stack-md">
      <button type="button" className="pill-btn" onClick={() => setTopicId(null)}>
        ← {t(lang, 'সব টপিক', 'All topics')}
      </button>
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>
            {topic.icon} {t(lang, topic.titleBn, topic.titleEn)}
          </h3>
          <span className={`gl-mastery gm-${m.level}`}>{t(lang, MASTERY[m.level].bn, MASTERY[m.level].en)}</span>
        </div>
        <p style={{ margin: 0 }}>{t(lang, topic.ruleBn, topic.ruleEn)}</p>
      </div>

      <div className="card stack-sm">
        <strong>{t(lang, 'বাক্যের গঠন', 'Sentence structure')}</strong>
        {topic.diagrams.length > 1 && (
          <div className="row-wrap">
            {topic.diagrams.map((_, i) => (
              <button key={i} type="button" className={`pill-btn ${diagramIdx === i ? 'active' : ''}`} onClick={() => setDiagramIdx(i)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
        <DiagramView d={diagram} lang={lang} />
      </div>

      {topic.tables?.map((tb) => (
        <div key={tb.titleEn} className="card stack-sm">
          <strong>{t(lang, tb.titleBn, tb.titleEn)}</strong>
          <div style={{ overflowX: 'auto' }}>
            <table className="gl-table">
              <thead>
                <tr>{tb.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {tb.rows.map((r, i) => (
                  <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div className="trick-line">
        <strong>🇧🇩 {t(lang, 'বাংলাভাষীদের জন্য সতর্কতা', 'Watch out as a Bengali speaker')}</strong>
        <span>{t(lang, topic.trapBn, topic.trapEn)}</span>
      </div>

      <div className="card stack-sm">
        <strong>{t(lang, 'সাধারণ ভুল', 'Common mistakes')}</strong>
        {topic.mistakesDe.map((x, i) => (
          <div key={i} className="stack-sm" style={{ fontSize: '0.92rem' }}>
            <div className="gl-wrong">✗ {x.wrong}</div>
            <div className="gl-right">✓ {x.right}</div>
          </div>
        ))}
      </div>

      <div className="card stack-sm">
        <button type="button" className="btn-primary" onClick={startPractice}>
          {t(lang, '🎯 এই টপিকে অনুশীলন (৮টি প্রশ্ন)', '🎯 Practise this topic (8 questions)')}
        </button>
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          {t(lang, 'প্রশ্নগুলো এই টপিকের নিজস্ব পাঠ থেকে নেওয়া।', 'Questions come from this topic\'s own lessons.')}
        </div>
        <div className="stack-sm">
          {linked.map((u) => (
            <button key={u.id} type="button" className="pill-btn" style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => onOpenUnit(u.id)}>
              {u.level} · {t(lang, `ইউনিট ${u.unitNumber}`, `Unit ${u.unitNumber}`)}: {u.grammarFocus}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

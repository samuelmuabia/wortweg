import { useState } from 'react';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import type { CEFRLevel, GrammarTerm, UnitDefinition } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { AudioButton } from '../components/AudioButton';
import { GrammarLab } from '../components/GrammarLab';
import type { LabQuestion } from '../engine/grammarLab';
import { t } from '../i18n/labels';

interface GrammarScreenProps {
  settings: UserSettings;
  progress: UserProgressState;
  glossary: GrammarTerm[];
  units: UnitDefinition[];
  onOpenUnit: (unitId: string) => void;
  onLabAnswer?: (q: LabQuestion, chosen: string, correct: boolean) => void;
}

export function GrammarScreen({
  settings,
  progress,
  glossary,
  units,
  onOpenUnit,
  onLabAnswer,
}: GrammarScreenProps) {
  const lang = settings.language;
  const [tab, setTab] = useState<'lab' | 'glossary' | 'lessons'>('lab');
  const [levelFilter, setLevelFilter] = useState<CEFRLevel>('A1');

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{t(lang, 'সহজ ব্যাকরণ ও পরিভাষা', 'Grammar & Plain Glossary')}</h2>
        <div className="row-wrap">
          <button
            type="button"
            className={`pill-btn ${tab === 'lab' ? 'active' : ''}`}
            onClick={() => setTab('lab')}
          >
            {t(lang, '🧪 গ্রামার ল্যাব', '🧪 Grammar Lab')}
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'glossary' ? 'active' : ''}`}
            onClick={() => setTab('glossary')}
          >
            {t(lang, 'ব্যাকরণ শব্দকোষ', 'Plain Glossary')} ({glossary.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'lessons' ? 'active' : ''}`}
            onClick={() => setTab('lessons')}
          >
            {t(lang, 'ব্যাকরণ ধাপ (A1–B1)', 'Grammar Path (A1–B1)')}
          </button>
        </div>
      </div>

      {tab === 'lab' ? (
        <GrammarLab
          lang={lang}
          units={units}
          events={progress.events}
          onOpenUnit={onOpenUnit}
          onAnswer={(q, chosen, ok) => onLabAnswer?.(q, chosen, ok)}
        />
      ) : tab === 'glossary' ? (
        <div className="grid-2">
          {glossary.map((term) => {
            const seen = progress.seenGrammarTerms.includes(term.id);
            return (
              <div key={term.id} className="card stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div className="row-wrap">
                    <BookOpen size={17} color="var(--primary)" />
                    <strong>{term.termDe}</strong>
                  </div>
                  {seen && <CheckCircle2 size={16} color="var(--success)" />}
                </div>
                <div style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.9rem' }}>
                  {t(lang, term.termLabelBn, term.termLabelEn)}
                </div>
                <p style={{ margin: 0, fontSize: '0.92rem' }}>
                  {t(lang, term.plainDefinitionBn, term.plainDefinitionEn)}
                </p>
                <div className="dialogue-bubble stack-sm">
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{term.exampleDe}</strong>
                    <AudioButton text={term.exampleDe} lang={lang} compact />
                  </div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {t(lang, term.exampleBn, term.exampleEn)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stack-sm">
          <div className="row-wrap">
            {(['A1', 'A2', 'B1'] as CEFRLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`pill-btn ${levelFilter === lvl ? 'active' : ''}`}
                onClick={() => setLevelFilter(lvl)}
              >
                {lvl} ({units.filter((u) => u.level === lvl).length})
              </button>
            ))}
          </div>
          {units
            .filter((u) => u.level === levelFilter)
            .map((u) => (
            <div
              key={u.id}
              className="card row-wrap"
              style={{ justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>
                  {u.level} • {t(lang, `ইউনিট ${u.unitNumber}`, `Unit ${u.unitNumber}`)}: {u.grammarFocus}
                </div>
                <div className="muted" style={{ fontSize: '0.88rem' }}>
                  {u.grammarTip.titleDe} — {t(lang, u.grammarTip.titleBn, u.grammarTip.titleEn)}
                </div>
              </div>
              <button type="button" className="pill-btn" onClick={() => onOpenUnit(u.id)}>
                {t(lang, 'অনুশীলন', 'Open')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

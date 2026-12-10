import { useState } from 'react';
import { Star, Play, CheckCircle2 } from 'lucide-react';
import type { CEFRLevel, UnitDefinition } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { t } from '../i18n/labels';

interface PathScreenProps {
  settings: UserSettings;
  progress: UserProgressState;
  units: UnitDefinition[];
  initialLevel?: CEFRLevel;
  onSelectUnit: (unitId: string) => void;
}

export function PathScreen({
  settings,
  progress,
  units,
  initialLevel = 'A1',
  onSelectUnit,
}: PathScreenProps) {
  const lang = settings.language;
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel>(initialLevel);

  const levelUnits = units.filter((u) => u.level === selectedLevel);

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0 }}>{t(lang, 'শেখার ধাপ (A1–B1)', 'Learning Path (A1–B1)')}</h2>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.9rem' }}>
            {t(
              lang,
              'প্রতিটি ইউনিটে শব্দ কার্ড, বাস্তব সংলাপ, ব্যাকরণ টিপস, ১৬টি অনুশীলন ও ইউনিট টেস্ট রয়েছে।',
              'Each unit includes word cards, real-life dialogue, grammar tip, 16 exercises & unit test.'
            )}
          </p>
        </div>

        <div className="row-wrap">
          {(['A1', 'A2', 'B1'] as CEFRLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`pill-btn ${selectedLevel === lvl ? 'active' : ''}`}
              onClick={() => setSelectedLevel(lvl)}
            >
              {lvl} ({units.filter((u) => u.level === lvl).length})
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
          {levelUnits.map((unit) => {
            const up = progress.units[unit.id];
            const stars = up?.stars ?? 0;

            return (
              <div
                key={unit.id}
                className="card stack-sm"
                style={{
                  borderColor: stars > 0 ? 'var(--success)' : 'var(--border)',
                }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span className="article-badge article-der">
                    {unit.level} • {t(lang, `ইউনিট ${unit.unitNumber}`, `Unit ${unit.unitNumber}`)} • {unit.topicTag}
                  </span>
                  <div className="row-wrap" style={{ gap: '0.15rem' }}>
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        size={16}
                        color={s <= stars ? 'var(--accent)' : 'var(--border)'}
                        fill={s <= stars ? 'var(--accent)' : 'none'}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{unit.titleDe}</h3>
                  <div style={{ fontWeight: 600, fontSize: '0.93rem' }}>
                    {t(lang, unit.titleBn, unit.titleEn)}
                  </div>
                  <div className="muted" style={{ fontSize: '0.84rem' }}>
                    {t(lang, unit.subtitleBn, unit.subtitleEn)}
                  </div>
                </div>

                <div className="row-wrap" style={{ justifyContent: 'space-between', marginTop: 'auto' }}>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>
                    {unit.wordIds.length} {t(lang, 'শব্দ', 'words')} • {unit.exercises.length}{' '}
                    {t(lang, 'অনুশীলন', 'drills')}
                  </span>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '0.5rem 0.9rem', fontSize: '0.86rem' }}
                    onClick={() => onSelectUnit(unit.id)}
                  >
                    {stars > 0 ? <CheckCircle2 size={15} /> : <Play size={15} />}
                    {stars > 0
                      ? t(lang, 'আবার অনুশীলন', 'Practice')
                      : t(lang, 'শুরু করুন', 'Start')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
    </div>
  );
}

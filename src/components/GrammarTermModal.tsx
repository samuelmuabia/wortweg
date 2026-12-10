import { BookOpen, X, CheckCircle2 } from 'lucide-react';
import type { AppLanguage, GrammarTerm } from '../types/content';
import { AudioButton } from './AudioButton';
import { t } from '../i18n/labels';

interface GrammarTermListProps {
  terms: GrammarTerm[];
  seenIds: string[];
  lang: AppLanguage;
  onMarkSeen: (termId: string) => void;
}

export function GrammarTermBadges({
  terms,
  seenIds,
  lang,
  onMarkSeen,
}: GrammarTermListProps) {
  if (terms.length === 0) return null;

  return (
    <div className="stack-sm">
      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--primary)' }}>
        {t(
          lang,
          'ব্যাকরণের শব্দের সহজ ব্যাখ্যা (প্রথমবার দেখছেন? পড়ে নিন):',
          'Plain-word grammar term definitions:'
        )}
      </div>
      {terms.map((term) => {
        const isNew = !seenIds.includes(term.id);
        return (
          <div
            key={term.id}
            className="card"
            style={{
              background: isNew ? 'var(--accent-soft)' : 'var(--surface-alt)',
              borderColor: isNew ? 'var(--accent)' : 'var(--border)',
              padding: '0.85rem',
            }}
          >
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div className="row-wrap">
                <BookOpen size={17} color="var(--primary)" />
                <strong>{term.termDe}</strong>
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  — {t(lang, term.termLabelBn, term.termLabelEn)}
                </span>
                {isNew && (
                  <span
                    className="article-badge"
                    style={{ background: 'var(--accent)', color: '#fff', fontSize: '0.72rem' }}
                  >
                    {t(lang, 'নতুন শব্দ', 'NEW TERM')}
                  </span>
                )}
              </div>
              {isNew && (
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => onMarkSeen(term.id)}
                >
                  <CheckCircle2 size={15} />
                  {t(lang, 'বুঝেছি', 'Got it')}
                </button>
              )}
            </div>
            <p style={{ margin: '0.5rem 0', fontSize: '0.93rem' }}>
              {t(lang, term.plainDefinitionBn, term.plainDefinitionEn)}
            </p>
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div style={{ fontSize: '0.88rem' }}>
                <strong>{term.exampleDe}</strong>
                <div className="muted">{t(lang, term.exampleBn, term.exampleEn)}</div>
              </div>
              <AudioButton text={term.exampleDe} lang={lang} compact />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface GrammarTermModalProps {
  term: GrammarTerm | null;
  lang: AppLanguage;
  onClose: () => void;
}

export function GrammarTermModal({ term, lang, onClose }: GrammarTermModalProps) {
  if (!term) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 60,
      }}
    >
      <div className="card stack-md" style={{ maxWidth: '520px', width: '100%' }}>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0 }}>{term.termDe}</h3>
            <div className="muted" style={{ fontSize: '0.9rem' }}>
              {t(lang, term.termLabelBn, term.termLabelEn)}
            </div>
          </div>
          <button type="button" className="pill-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p style={{ margin: 0 }}>{t(lang, term.plainDefinitionBn, term.plainDefinitionEn)}</p>
        <div className="dialogue-bubble stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>{term.exampleDe}</strong>
            <AudioButton text={term.exampleDe} lang={lang} compact />
          </div>
          <span className="muted">{t(lang, term.exampleBn, term.exampleEn)}</span>
        </div>
        <button type="button" className="btn-primary" onClick={onClose}>
          {t(lang, 'বুঝেছি, বন্ধ করুন', 'Got it, close')}
        </button>
      </div>
    </div>
  );
}

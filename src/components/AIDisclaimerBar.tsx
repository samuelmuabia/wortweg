import { useState } from 'react';
import { Flag, Sparkles } from 'lucide-react';
import type { AppLanguage } from '../types/content';
import { recordReportedAIItem } from '../ai/aiCache';
import { t } from '../i18n/labels';

interface AIDisclaimerBarProps {
  lang: AppLanguage;
  feature: string;
  snippet: string;
}

export function AIDisclaimerBar({ lang, feature, snippet }: AIDisclaimerBarProps) {
  const [reported, setReported] = useState(false);

  return (
    <div
      className="row-wrap"
      style={{
        justifyContent: 'space-between',
        fontSize: '0.78rem',
        color: 'var(--text-muted)',
        borderTop: '1px dashed var(--border)',
        paddingTop: '0.45rem',
        marginTop: '0.35rem',
      }}
    >
      <span className="row-wrap" style={{ gap: '0.35rem' }}>
        <Sparkles size={13} color="var(--primary)" />
        <span>
          {t(
            lang,
            'AI-তৈরি — এতে ভুল থাকতে পারে (অফলাইন পাঠ মূল সূত্র)।',
            'AI-generated — may contain mistakes.'
          )}
        </span>
      </span>

      <button
        type="button"
        className="pill-btn"
        style={{ padding: '0.2rem 0.55rem', fontSize: '0.75rem' }}
        disabled={reported}
        onClick={() => {
          recordReportedAIItem(feature, snippet);
          setReported(true);
        }}
      >
        <Flag size={12} />
        {reported
          ? t(lang, 'রিপোর্ট সংরক্ষিত', 'Saved for review')
          : t(lang, 'ভুল উত্তর রিপোর্ট করুন', 'Report a wrong answer')}
      </button>
    </div>
  );
}

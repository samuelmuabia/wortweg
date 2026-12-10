import { useState } from 'react';
import { Volume2, Snail } from 'lucide-react';
import { speakGerman, type TTSSpeed } from '../services/tts';
import type { AppLanguage } from '../types/content';
import { t } from '../i18n/labels';

interface AudioButtonProps {
  text: string;
  lang: AppLanguage;
  defaultSpeed?: TTSSpeed;
  showSlowOption?: boolean;
  label?: string;
  compact?: boolean;
}

export function AudioButton({
  text,
  lang,
  defaultSpeed = 'normal',
  showSlowOption = true,
  label,
  compact = false,
}: AudioButtonProps) {
  const [playing, setPlaying] = useState(false);

  const play = async (speed: TTSSpeed) => {
    setPlaying(true);
    try {
      await speakGerman(text, speed);
    } finally {
      setPlaying(false);
    }
  };

  return (
    <span className="row-wrap" style={{ gap: '0.35rem' }}>
      <button
        type="button"
        className="pill-btn"
        onClick={() => void play(defaultSpeed)}
        aria-label={`Listen: ${text}`}
        style={
          playing
            ? { borderColor: 'var(--primary)', color: 'var(--primary)' }
            : undefined
        }
      >
        <Volume2 size={compact ? 15 : 17} />
        {label ?? (compact ? '' : t(lang, 'শুনুন', 'Listen'))}
      </button>
      {showSlowOption && (
        <button
          type="button"
          className="pill-btn"
          onClick={() => void play('slow')}
          aria-label={`Listen slowly: ${text}`}
          title={t(lang, 'ধীরে শুনুন (0.7x)', 'Listen slowly (0.7x)')}
        >
          <Snail size={compact ? 14 : 16} />
          {!compact && <span>0.7x</span>}
        </button>
      )}
    </span>
  );
}

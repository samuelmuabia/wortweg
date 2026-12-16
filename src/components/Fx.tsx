const COLORS = ['#0f766e', '#d97706', '#2563eb', '#db2777', '#16a34a'];
const PIECES = 18;

/** A short burst of confetti. Remounts (via `key`) every time it should play. */
export function Confetti() {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2;
        const dist = 55 + (i % 3) * 22;
        return (
          <i
            key={i}
            style={
              {
                '--dx': `${Math.round(Math.cos(angle) * dist)}px`,
                '--dy': `${Math.round(Math.sin(angle) * dist - 20)}px`,
                '--c': COLORS[i % COLORS.length],
                animationDelay: `${(i % 4) * 30}ms`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

/** A floating "+5 XP" label. Remount via `key` to replay. */
export function XpPop({ amount }: { amount: number }) {
  return (
    <span className="xp-pop" aria-hidden="true">
      +{amount} XP
    </span>
  );
}

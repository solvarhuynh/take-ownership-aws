import { useI18n } from '../context/LanguageContext';

interface BatteryRingProps {
  battery: number;
  size?: number;
  strokeWidth?: number;
  darkSurface?: boolean;
}

export function BatteryRing({
  battery,
  size = 64,
  strokeWidth = 6,
  darkSurface = false,
}: BatteryRingProps) {
  const { tx } = useI18n();
  const clamped = Math.max(0, Math.min(100, battery));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  const strokeColor =
    clamped >= 85
      ? 'var(--sea-green)'
      : clamped >= 70
        ? 'var(--marigold)'
        : 'var(--coral)';

  return (
    <div
      className="battery-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={tx(`Dung lượng pin ${clamped}%`, `Battery health ${clamped}%`)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={darkSurface ? 'rgba(205, 216, 219, 0.22)' : 'var(--bg-subtle)'}
          strokeWidth={strokeWidth}
        />
        <circle
          className="battery-ring-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span
        className="battery-ring-label mono"
        style={{ color: darkSurface ? '#FFFFFF' : 'var(--ink-primary)' }}
      >
        {clamped}%
      </span>
    </div>
  );
}

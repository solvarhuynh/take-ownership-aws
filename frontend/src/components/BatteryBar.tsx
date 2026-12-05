import { BatteryCharging } from 'lucide-react';

interface BatteryBarProps {
  battery: number | null;
  compact?: boolean;
}

function getToneClass(pct: number): string {
  if (pct >= 85) return 'battery-high';
  if (pct >= 70) return 'battery-medium';
  return 'battery-low';
}

export function BatteryBar({ battery, compact = false }: BatteryBarProps) {
  if (battery === null || battery === undefined) {
    return compact ? (
      <span className="battery-inline" style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
        Phụ kiện
      </span>
    ) : (
      <div className="battery-bar-wrap" data-testid="battery-none">
        <span style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
          Phụ kiện (không áp dụng chỉ số pin)
        </span>
      </div>
    );
  }

  const clamped = Math.max(0, Math.min(100, battery));

  if (compact) {
    return (
      <span className="battery-inline" data-testid="card-battery-pct">
        <BatteryCharging size={14} aria-hidden="true" />
        <span>Pin {clamped}%</span>
        <span className="battery-mini-track" aria-hidden="true">
          <span
            className={`battery-fill ${getToneClass(clamped)}`}
            style={{ width: `${clamped}%`, display: 'block' }}
          />
        </span>
      </span>
    );
  }

  return (
    <div className="battery-bar-wrap" data-testid="product-battery-bar">
      <div className="battery-bar-header">
        <span style={{ fontWeight: 600 }}>Tình trạng pin</span>
        <span className="mono" style={{ fontWeight: 700 }} data-testid="product-battery-value">
          {clamped}%
        </span>
      </div>
      <div
        className="battery-track"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Phần trăm pin"
      >
        <div
          className={`battery-fill ${getToneClass(clamped)}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

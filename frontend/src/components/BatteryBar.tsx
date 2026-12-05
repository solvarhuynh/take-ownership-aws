import { BatteryCharging } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';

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
  const { tx } = useI18n();

  if (battery === null || battery === undefined) {
    return compact ? (
      <span className="battery-inline" style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
        {tx('Phụ kiện', 'Accessory')}
      </span>
    ) : (
      <div className="battery-bar-wrap" data-testid="battery-none">
        <span style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
          {tx('Phụ kiện (không áp dụng chỉ số pin)', 'Accessory (no battery rating)')}
        </span>
      </div>
    );
  }

  const clamped = Math.max(0, Math.min(100, battery));

  if (compact) {
    return (
      <span className="battery-inline" data-testid="card-battery-pct">
        <BatteryCharging size={14} aria-hidden="true" />
        <span>
          {tx('Pin', 'Battery')} {clamped}%
        </span>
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
        <span style={{ fontWeight: 600 }}>{tx('Tình trạng pin', 'Battery health')}</span>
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
        aria-label={tx('Phần trăm pin', 'Battery percentage')}
      >
        <div
          className={`battery-fill ${getToneClass(clamped)}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

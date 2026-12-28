import type { ChangeEvent, ReactNode } from 'react';
import { Icon } from './Icons';

function formatValue(v: number, step: number): string {
  if (step < 0.01) return v.toFixed(2);
  if (step < 1) return v.toFixed(2).replace(/0$/, '');
  return String(Math.round(v));
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  accent,
  unit,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  accent?: string;
  unit?: string;
  hint?: string;
}) {
  const safe = Number.isFinite(value) ? value : min;
  const pct = Math.max(0, Math.min(1, (safe - min) / (max - min || 1)));
  return (
    <div className="control" style={{ '--accent': accent } as React.CSSProperties}>
      <div className="control-head">
        <label className="control-label" title={hint}>
          {label}
        </label>
        <div className="control-value">
          <input
            className="num-input"
            type="number"
            value={Number(safe.toFixed(3))}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
            }}
            aria-label={`${label} numeric value`}
          />
          {unit ? <span className="control-unit">{unit}</span> : null}
        </div>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={safe}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
        style={{ '--fill': `${pct * 100}%` } as React.CSSProperties}
      />
      <div className="control-ticks" aria-hidden="true">
        <span>{formatValue(min, step)}</span>
        <span>{formatValue(max, step)}</span>
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  value,
  onChange,
  accent,
  hint,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  accent?: string;
  hint?: string;
}) {
  return (
    <div className="control control-inline" style={{ '--accent': accent } as React.CSSProperties}>
      <span className="control-label" title={hint}>
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        className={`switch ${value ? 'on' : ''}`}
        onClick={() => onChange(!value)}
      >
        <span className="switch-knob" />
        <span className="switch-text">{value ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

export function SelectRow({
  label,
  value,
  options,
  onChange,
  accent,
  hint,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  accent?: string;
  hint?: string;
}) {
  return (
    <div className="control control-inline" style={{ '--accent': accent } as React.CSSProperties}>
      <span className="control-label" title={hint}>
        {label}
      </span>
      <div className="select-wrap">
        <select
          className="select"
          value={value}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
          aria-label={label}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={10} className="select-arrow" />
      </div>
    </div>
  );
}

export function ColorRow({
  label,
  value,
  onChange,
  accent,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  accent?: string;
  hint?: string;
}) {
  return (
    <div className="control control-inline" style={{ '--accent': accent } as React.CSSProperties}>
      <span className="control-label" title={hint}>
        {label}
      </span>
      <div className="color-wrap">
        <span className="color-hex">{String(value).toUpperCase()}</span>
        <label className="color-swatch" style={{ background: String(value) }}>
          <input
            type="color"
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
            aria-label={label}
          />
        </label>
      </div>
    </div>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="section-label">
      <span>{children}</span>
      {right ? <span className="section-label-right">{right}</span> : null}
    </div>
  );
}

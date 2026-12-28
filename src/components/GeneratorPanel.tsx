import { GEN_MODE_INFO } from '../engine/randomizer';
import type { GenMode, GeneratorSettings } from '../engine/types';
import { Icon } from './Icons';
import { SliderRow } from './controls';

export function GeneratorPanel({
  gen,
  setGen,
  seedText,
  setSeedText,
  onGenerate,
  onClose,
  lockedCount,
}: {
  gen: GeneratorSettings;
  setGen: (g: GeneratorSettings) => void;
  seedText: string;
  setSeedText: (v: string) => void;
  onGenerate: (seedText: string) => void;
  onClose: () => void;
  lockedCount: number;
}) {
  const modes: GenMode[] = ['controlled', 'chaotic', 'absolute'];

  return (
    <div className="generator panel-pop" role="dialog" aria-label="Random generator settings">
      <div className="pop-head">
        <h2 className="pop-title">Randomizer</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close generator">
          <Icon name="close" />
        </button>
      </div>

      <div className="mode-list">
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            className={`mode-btn ${gen.mode === m ? 'active' : ''}`}
            onClick={() => setGen({ ...gen, mode: m })}
          >
            <span className="mode-radio" />
            <span className="mode-copy">
              <span className="mode-name">{GEN_MODE_INFO[m].label}</span>
              <span className="mode-hint">{GEN_MODE_INFO[m].hint}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="pop-section">
        <SliderRow
          label="Intensity"
          value={gen.intensity}
          min={0.05}
          max={1}
          step={0.01}
          onChange={(v) => setGen({ ...gen, intensity: v })}
          accent="#ff5a1f"
        />
        <p className="pop-note">Higher values push every setting further.</p>
      </div>

      <div className="pop-section">
        <span className="section-label">Seed</span>
        <div className="seed-row">
          <input
            className="seed-input"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
            inputMode="numeric"
            aria-label="Random seed"
            placeholder="Enter seed"
          />
          <button
            type="button"
            className="icon-btn"
            title="Random seed"
            aria-label="Random seed"
            onClick={() => setSeedText(String(Math.floor(Math.random() * 1000000007)))}
          >
            <Icon name="dice" />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Copy seed"
            aria-label="Copy seed"
            onClick={() => {
              if (navigator.clipboard) navigator.clipboard.writeText(seedText).catch(() => {});
            }}
          >
            <Icon name="copy" />
          </button>
        </div>
        <p className="pop-note">
          {lockedCount > 0
            ? `${lockedCount} pinned effects will stay. `
            : ''}
          The same seed and the same pinned effects give the same result. Each seed builds a new stack.
        </p>
      </div>

      <button
        type="button"
        className="btn primary wide"
        onClick={() => onGenerate(seedText)}
      >
        <Icon name="dice" />
        Generate new stack
      </button>
      <span className="pop-foot">Undo (Ctrl+Z) restores the previous stack.</span>
    </div>
  );
}

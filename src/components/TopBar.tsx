import type { Doc, GeneratorSettings, SourceImage } from '../engine/types';
import { effectCount } from '../engine/doc';
import { Icon } from './Icons';
import { GeneratorPanel } from './GeneratorPanel';
import { GEN_MODE_INFO } from '../engine/randomizer';

export function TopBar({
  source,
  doc,
  canUndo,
  canRedo,
  onImport,
  onUndo,
  onRedo,
  onReset,
  onRandomize,
  onExport,
  generatorOpen,
  setGeneratorOpen,
  gen,
  setGen,
  seedText,
  setSeedText,
  onGenerate,
  lockedCount,
  bypass,
  setBypass,
}: {
  source: SourceImage | null;
  doc: Doc;
  canUndo: boolean;
  canRedo: boolean;
  onImport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onRandomize: () => void;
  onExport: () => void;
  generatorOpen: boolean;
  setGeneratorOpen: (v: boolean) => void;
  gen: GeneratorSettings;
  setGen: (g: GeneratorSettings) => void;
  seedText: string;
  setSeedText: (v: string) => void;
  onGenerate: (seed: string) => void;
  lockedCount: number;
  bypass: boolean;
  setBypass: (v: boolean) => void;
}) {
  return (
    <header className="topbar">
      <div className="brand">
        <img className="brand-mark" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" aria-hidden="true" />
        <span className="brand-text">
          <span className="brand-title">Glitch</span>
          <span className="brand-sub">Studio</span>
        </span>
      </div>

      <div className="top-group">
        <button type="button" className="btn" onClick={onImport}>
          <Icon name="upload" />
          <span className="btn-label">Import</span>
        </button>
        <div className="btn-split">
          <button type="button" className="icon-btn" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Icon name="undo" />
          </button>
          <button type="button" className="icon-btn" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
            <Icon name="redo" />
          </button>
          <button type="button" className="icon-btn" onClick={onReset} title="Reset project to the untouched source" aria-label="Reset project">
            <Icon name="reset" />
          </button>
        </div>
      </div>

      <div className="top-meta">
        <span className="meta-file">{source ? source.name : 'No image'}</span>
        <span className="meta-line">
          {source ? `${source.width} × ${source.height}` : '—'} <b>·</b> Seed <b>{String(doc.seed).padStart(6, '0')}</b> <b>·</b> {effectCount(doc)} effects
        </span>
      </div>

      <div className="top-right">
        <button
          type="button"
          className={`btn ghost ${bypass ? 'active' : ''}`}
          onClick={() => setBypass(!bypass)}
          title="Bypass all effects (B)"
        >
          <Icon name={bypass ? 'eyeOff' : 'eye'} />
          <span className="btn-label">{bypass ? 'Bypassed' : 'Bypass'}</span>
        </button>
        <div className="random-wrap">
          <button type="button" className="btn randomize" onClick={onRandomize} title="Randomize composition (R)">
            <Icon name="dice" />
            <span className="btn-label">Randomize</span>
            <span className="mode-chip">{GEN_MODE_INFO[gen.mode].short}</span>
          </button>
          <button
            type="button"
            className={`icon-btn gen-gear ${generatorOpen ? 'active' : ''}`}
            onClick={() => setGeneratorOpen(!generatorOpen)}
            aria-label="Generator settings"
            title="Generator settings"
          >
            <Icon name="gear" />
          </button>
          {generatorOpen ? (
            <GeneratorPanel
              gen={gen}
              setGen={setGen}
              seedText={seedText}
              setSeedText={setSeedText}
              onGenerate={onGenerate}
              onClose={() => setGeneratorOpen(false)}
              lockedCount={lockedCount}
            />
          ) : null}
        </div>
        <button type="button" className="btn" onClick={onExport} title="Export image (E)" disabled={!source}>
          <Icon name="download" className="export-icon" />
          <span className="btn-label">Export</span>
        </button>
      </div>

      {generatorOpen ? (
        <button
          type="button"
          className="pop-backdrop"
          aria-label="Close generator"
          onClick={() => setGeneratorOpen(false)}
        />
      ) : null}
    </header>
  );
}

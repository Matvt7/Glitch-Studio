import { useMemo, useState } from 'react';
import { CATEGORIES, EFFECT_DEFS, effectsByCategory } from '../engine/registry';
import { PRESETS, PRESET_FAMILIES, presetFamilyLabel } from '../engine/presets';
import { BLEND_MODES } from '../engine/types';
import type { Doc, Layer, PresetDef, PresetFamily, UserPreset } from '../engine/types';
import { Icon } from './Icons';
import { SelectRow, SliderRow } from './controls';

export type LeftTab = 'effects' | 'presets' | 'layers';

const CAT_KEYS = CATEGORIES.map((c) => c.id);

export function LeftPanel({
  tab,
  setTab,
  doc,
  activeLayerUid,
  onAddEffect,
  onApplyPreset,
  presetMode,
  onPresetModeChange,
  activePresetId,
  customPresets,
  onSavePreset,
  onApplyCustomPreset,
  onDeletePreset,
  onSelectLayer,
  onToggleLayerVisible,
  onAddLayer,
  onDuplicateLayer,
  onRemoveLayer,
  onMoveLayer,
  onPatchLayer,
  open,
  onClose,
}: {
  tab: LeftTab;
  setTab: (t: LeftTab) => void;
  doc: Doc;
  activeLayerUid: string;
  onAddEffect: (type: string) => void;
  onApplyPreset: (preset: PresetDef) => void;
  presetMode: 'add' | 'replace';
  onPresetModeChange: (mode: 'add' | 'replace') => void;
  activePresetId: string | null;
  customPresets: UserPreset[];
  onSavePreset: (name: string) => void;
  onApplyCustomPreset: (preset: UserPreset) => void;
  onDeletePreset: (id: string) => void;
  onSelectLayer: (uid: string) => void;
  onToggleLayerVisible: (uid: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: () => void;
  onRemoveLayer: () => void;
  onMoveLayer: (dir: 1 | -1) => void;
  onPatchLayer: (patch: Partial<Layer>, key?: string) => void;
  open: boolean;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [openCats, setOpenCats] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(CAT_KEYS.map((k) => [k, true])),
  );
  const [presetName, setPresetName] = useState('');
  const [presetQuery, setPresetQuery] = useState('');
  const [presetFamily, setPresetFamily] = useState<'all' | PresetFamily>('all');

  const familyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of PRESETS) if (p.family) counts[p.family] = (counts[p.family] ?? 0) + 1;
    return counts;
  }, []);

  const filteredPresets = useMemo(() => {
    const q = presetQuery.trim().toLowerCase();
    return PRESETS.map((preset, index) => ({ preset, index })).filter(({ preset }) => {
      if (presetFamily !== 'all' && preset.family !== presetFamily) return false;
      if (!q) return true;
      return (
        preset.name.toLowerCase().includes(q) ||
        presetFamilyLabel(preset.family).toLowerCase().includes(q)
      );
    });
  }, [presetQuery, presetFamily]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return EFFECT_DEFS.filter(
      (e) => e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q) || e.category.toLowerCase().includes(q),
    );
  }, [search]);

  const activeLayer = doc.layers.find((l) => l.uid === activeLayerUid) || doc.layers[0];
  const layersTopFirst = [...doc.layers].reverse();

  return (
    <aside className={`panel side-left ${open ? 'open' : ''}`}>
      <div className="panel-tabs">
        {(
          [
            ['effects', 'Effects'],
            ['presets', 'Presets'],
            ['layers', 'Layers'],
          ] as [LeftTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`panel-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="icon-btn drawer-close" onClick={onClose} aria-label="Close panel">
          <Icon name="close" />
        </button>
      </div>

      <div className="active-layer-bar">
        <span className="active-layer-label">Editing</span>
        <select
          className="select"
          value={activeLayerUid}
          onChange={(e) => onSelectLayer(e.target.value)}
          aria-label="Active layer"
        >
          {doc.layers.map((l, i) => (
            <option key={l.uid} value={l.uid}>
              {i + 1}. {l.name}
            </option>
          ))}
        </select>
      </div>

      <div className="panel-body">
        {tab === 'effects' ? (
          <div className="effects-browser">
            <div className="search-wrap">
              <Icon name="search" size={12} />
              <input
                className="text-input search"
                placeholder="Search effects"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search effects"
              />
              {search ? (
                <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
                  <Icon name="close" size={10} />
                </button>
              ) : null}
            </div>

            {filtered ? (
              <div className="cat-block">
                <div className="search-count">{filtered.length} matching effects</div>
                {filtered.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    className="fx-result"
                    onClick={() => onAddEffect(def.id)}
                    title={def.hint}
                  >
                    <span className="cat-code">{CATEGORIES.find((c) => c.id === def.category)?.code}</span>
                    <span className="fx-name">{def.name}</span>
                    <Icon name="plus" size={12} className="fx-add-icon" />
                  </button>
                ))}
                {filtered.length === 0 ? <div className="search-count">No results</div> : null}
              </div>
            ) : (
              CATEGORIES.map((cat) => {
                const effects = effectsByCategory(cat.id);
                const isOpen = openCats[cat.id] !== false;
                return (
                  <div className="cat-block" key={cat.id}>
                    <button
                      type="button"
                      className={`cat-head ${isOpen ? 'open' : ''}`}
                      onClick={() => setOpenCats({ ...openCats, [cat.id]: !isOpen })}
                    >
                      <span className="cat-code">{cat.code}</span>
                      <span className="cat-name">{cat.name}</span>
                      <span className="cat-count">{effects.length}</span>
                      <Icon name={isOpen ? 'chevronUp' : 'chevronDown'} size={11} />
                    </button>
                    {isOpen ? (
                      <div className="cat-effects">
                        {effects.map((def) => (
                          <button
                            key={def.id}
                            type="button"
                            className="fx-result"
                            onClick={() => onAddEffect(def.id)}
                            title={def.hint}
                          >
                            <span className="fx-name">{def.name}</span>
                            <Icon name="plus" size={12} className="fx-add-icon" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {tab === 'presets' ? (
          <div className="presets-list">
            <div className="preset-mode" role="group" aria-label="Preset action">
              <button
                type="button"
                className={presetMode === 'add' ? 'active' : ''}
                onClick={() => onPresetModeChange('add')}
              >
                Add to stack
              </button>
              <button
                type="button"
                className={presetMode === 'replace' ? 'active' : ''}
                onClick={() => onPresetModeChange('replace')}
              >
                Replace
              </button>
            </div>
            <p className="preset-mode-note">
              {presetMode === 'add'
                ? 'Keeps your layers and adds the preset on top.'
                : 'Starts a new stack from this preset.'}
            </p>
            <div className="stack-summary">
              <span>Your stack</span>
              <span>
                {doc.layers.length} {doc.layers.length === 1 ? 'layer' : 'layers'} ·{' '}
                {doc.layers.reduce((n, l) => n + l.effects.length, 0)} effects
              </span>
            </div>

            <div className="search-wrap presets-search">
              <Icon name="search" size={12} />
              <input
                className="text-input search"
                placeholder="Search presets"
                value={presetQuery}
                onChange={(e) => setPresetQuery(e.target.value)}
                aria-label="Search presets"
              />
              {presetQuery ? (
                <button type="button" className="search-clear" onClick={() => setPresetQuery('')} aria-label="Clear preset search">
                  <Icon name="close" size={10} />
                </button>
              ) : null}
            </div>

            <div className="preset-filters" role="group" aria-label="Filter presets by family">
              <button
                type="button"
                className={`chip ${presetFamily === 'all' ? 'active' : ''}`}
                onClick={() => setPresetFamily('all')}
              >
                All <span>{PRESETS.length}</span>
              </button>
              {PRESET_FAMILIES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip ${presetFamily === f.id ? 'active' : ''}`}
                  onClick={() => setPresetFamily(f.id)}
                >
                  {f.label} <span>{familyCounts[f.id] ?? 0}</span>
                </button>
              ))}
            </div>

            <div className="panel-note">
              <span>{presetFamily === 'all' && !presetQuery.trim() ? 'Presets' : 'Matches'}</span>
              <span>
                {filteredPresets.length} of {PRESETS.length}
              </span>
            </div>

            {filteredPresets.length === 0 ? (
              <div className="preset-empty">
                <p>No preset matches this search.</p>
                <button
                  type="button"
                  className="btn tiny"
                  onClick={() => {
                    setPresetQuery('');
                    setPresetFamily('all');
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredPresets.map(({ preset: p, index }) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-card ${activePresetId === p.id ? 'active' : ''}`}
                  onClick={() => onApplyPreset(p)}
                >
                  <span className="preset-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="preset-copy">
                    <span className="preset-name">{p.name}</span>
                    <span className="preset-tag">
                      <span className="preset-family">{presetFamilyLabel(p.family)}</span>
                    </span>
                  </span>
                  <span className={`preset-add ${presetMode}`} aria-hidden="true">
                    {presetMode === 'add' ? '+' : '↻'}
                  </span>
                  <span className="preset-meta">
                    {p.layers.reduce((n, l) => n + l.effects.length, 0)} effects
                    <br />
                    {p.layers.length} {p.layers.length === 1 ? 'layer' : 'layers'}
                  </span>
                </button>
              ))
            )}

            <div className="custom-presets">
              <div className="panel-note">
                <span>Your presets</span>
                <span>{customPresets.length}</span>
              </div>
              <div className="save-preset">
                <input
                  className="text-input"
                  placeholder="Preset name"
                  value={presetName}
                  maxLength={30}
                  onChange={(e) => setPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && presetName.trim()) {
                      onSavePreset(presetName.trim());
                      setPresetName('');
                    }
                  }}
                  aria-label="Custom preset name"
                />
                <button
                  type="button"
                  className="btn tiny"
                  disabled={!presetName.trim()}
                  onClick={() => {
                    onSavePreset(presetName.trim());
                    setPresetName('');
                  }}
                >
                  <Icon name="save" size={11} /> Save
                </button>
              </div>
              {customPresets.length === 0 ? (
                <p className="empty-note">Save the current stack to reuse it later. It stays in this browser.</p>
              ) : (
                customPresets.map((p) => (
                  <div className="custom-row" key={p.id}>
                    <button type="button" className="custom-apply" onClick={() => onApplyCustomPreset(p)}>
                      <span className="preset-name">{p.name}</span>
                      <span className="preset-tag">
                        {p.layers.reduce((n, l) => n + l.effects.length, 0)} effects · {p.layers.length} {p.layers.length === 1 ? 'layer' : 'layers'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDeletePreset(p.id)}
                      aria-label={`Delete ${p.name}`}
                      title="Delete preset"
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {tab === 'layers' ? (
          <div className="layers-panel">
            <div className="layer-toolbar">
              <button type="button" className="btn tiny" onClick={onAddLayer} title="Add a new layer">
                <Icon name="plus" size={11} /> New
              </button>
              <button type="button" className="btn tiny" onClick={onDuplicateLayer} title="Duplicate active layer">
                <Icon name="copy" size={11} /> Copy
              </button>
              <button type="button" className="btn tiny" onClick={() => onMoveLayer(1)} title="Move layer up" disabled={doc.layers.length < 2}>
                <Icon name="arrowUp" size={11} />
              </button>
              <button type="button" className="btn tiny" onClick={() => onMoveLayer(-1)} title="Move layer down" disabled={doc.layers.length < 2}>
                <Icon name="arrowDown" size={11} />
              </button>
              <button type="button" className="btn tiny danger" onClick={onRemoveLayer} title="Delete active layer" disabled={doc.layers.length < 2}>
                <Icon name="trash" size={11} />
              </button>
            </div>

            <div className="panel-note">
              <span>Stack · top first</span>
              <span>{doc.layers.length} {doc.layers.length === 1 ? 'layer' : 'layers'}</span>
            </div>

            <div className="layer-list">
              {layersTopFirst.map((layer: Layer) => {
                const index = doc.layers.indexOf(layer) + 1;
                return (
                  <div
                    key={layer.uid}
                    className={`layer-row ${layer.uid === activeLayerUid ? 'active' : ''} ${!layer.visible ? 'off' : ''}`}
                  >
                    <button
                      type="button"
                      className="icon-btn eye-btn"
                      onClick={() => onToggleLayerVisible(layer.uid)}
                      aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                    >
                      <Icon name={layer.visible ? 'eye' : 'eyeOff'} size={13} />
                    </button>
                    <button type="button" className="layer-main" onClick={() => onSelectLayer(layer.uid)}>
                      <span className="layer-num">{String(index).padStart(2, '0')}</span>
                      <span className="layer-copy">
                        <span className="layer-name">{layer.name}</span>
                        <span className="layer-sub">
                          {layer.blend.charAt(0).toUpperCase() + layer.blend.slice(1)} · {Math.round(layer.opacity * 100)}%
                        </span>
                      </span>
                      <span className="layer-fx">{layer.effects.length} effects</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="layer-quick">
              <div className="panel-note">
                <span>Active layer</span>
                <span>{activeLayer.name}</span>
              </div>
              <SliderRow
                label="Opacity"
                value={activeLayer.opacity * 100}
                min={0}
                max={100}
                step={1}
                onChange={(v) => onPatchLayer({ opacity: v / 100 }, `layer-op-${activeLayer.uid}`)}
                accent="#ff5a1f"
                unit="%"
              />
              <SelectRow
                label="Blend"
                value={activeLayer.blend}
                options={BLEND_MODES}
                onChange={(v) => onPatchLayer({ blend: v as Layer['blend'] })}
                accent="#ff5a1f"
              />
            </div>

            <p className="empty-note">
              Each layer is a full copy of the source with its own effects, transform and blend mode.
            </p>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
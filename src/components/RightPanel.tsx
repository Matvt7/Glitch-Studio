import { useState } from 'react';
import { EFFECTS } from '../engine/registry';
import { BLEND_MODES } from '../engine/types';
import type { EffectInstance, Layer, ParamValue, PresetDef } from '../engine/types';
import { Icon } from './Icons';
import { ParamControl } from './ParamControl';
import { SectionLabel, SelectRow, SliderRow, ToggleRow } from './controls';

export function RightPanel({
  layer,
  selected,
  onSelectEffect,
  onParamChange,
  onToggleEffect,
  onToggleLock,
  onMoveEffect,
  onDuplicateEffect,
  onRemoveEffect,
  onResetEffect,
  onRandomizeEffect,
  onClearEffects,
  onPatchLayer,
  presets,
  onApplyPresetToLayer,
  open,
  onClose,
}: {
  layer: Layer;
  selected: { effect: EffectInstance; index: number } | null;
  onSelectEffect: (uid: string | null) => void;
  onParamChange: (uid: string, key: string, value: ParamValue) => void;
  onToggleEffect: (uid: string) => void;
  onToggleLock: (uid: string) => void;
  onMoveEffect: (uid: string, dir: 1 | -1) => void;
  onDuplicateEffect: (uid: string) => void;
  onRemoveEffect: (uid: string) => void;
  onResetEffect: (uid: string) => void;
  onRandomizeEffect: (uid: string) => void;
  onClearEffects: () => void;
  onPatchLayer: (patch: Partial<Layer>, key?: string) => void;
  presets: PresetDef[];
  onApplyPresetToLayer: (presetId: string) => void;
  open: boolean;
  onClose: () => void;
}) {
  const def = selected ? EFFECTS[selected.effect.type] : null;
  const accent = '#ff5a1f';
  const [showHelp, setShowHelp] = useState(false);
  const [presetPick, setPresetPick] = useState('');

  return (
    <aside className={`panel side-right ${open ? 'open' : ''}`}>
      <div className="panel-head-right">
        <div className="panel-heading">
          {selected && def ? def.name : 'Layer settings'}
        </div>
        <button type="button" className="icon-btn drawer-close" onClick={onClose} aria-label="Close inspector">
          <Icon name="close" />
        </button>
      </div>

      <div className="layer-quick-bar">
        <div className="layer-quick-head">
          <span>{layer.name}</span>
          <span>{Math.round(layer.opacity * 100)}%</span>
        </div>
        <input
          className="range"
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(layer.opacity * 100)}
          onChange={(e) => onPatchLayer({ opacity: parseFloat(e.target.value) / 100 }, `layer-op-${layer.uid}`)}
          aria-label="Layer opacity"
          style={{ '--fill': `${layer.opacity * 100}%` } as React.CSSProperties}
        />
      </div>

      <div className="stack-section">
        <div className="stack-head">
          <span className="section-label">
            Effect stack <b>{layer.effects.length}</b>
          </span>
          <button
            type="button"
            className="text-btn"
            onClick={onClearEffects}
            disabled={!layer.effects.length}
            title="Remove all effects from this layer"
          >
            Clear
          </button>
        </div>
        <div className="stack-list">
          {layer.effects.length === 0 ? (
            <div className="stack-empty">
              <span>No effects</span>
              <small>Add effects from the library.</small>
            </div>
          ) : (
            layer.effects.map((fx, i) => {
              const d = EFFECTS[fx.type];
              return (
                <div
                  key={fx.uid}
                  className={`stack-row ${selected?.effect.uid === fx.uid ? 'selected' : ''} ${!fx.enabled ? 'off' : ''}`}
                >
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fx.enabled}
                    className={`stack-toggle ${fx.enabled ? 'on' : ''}`}
                    onClick={() => onToggleEffect(fx.uid)}
                    title={fx.enabled ? 'On. Click to hide this effect without deleting it.' : 'Off. Click to show this effect again.'}
                    aria-label={`${d?.name ?? fx.type}: ${fx.enabled ? 'on' : 'off'}`}
                  >
                    <span className="stack-toggle-dot" />
                    {fx.enabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    className="stack-main"
                    onClick={() => onSelectEffect(fx.uid)}
                  >
                    <span className="stack-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="stack-name">{d?.name ?? fx.type}</span>
                  </button>
                  <button
                    type="button"
                    className={`icon-btn stack-lock ${fx.locked ? 'locked' : ''}`}
                    onClick={() => onToggleLock(fx.uid)}
                    aria-label={fx.locked ? 'Unpin effect' : 'Pin effect'}
                    title={fx.locked ? 'Pinned: stays when you randomize' : 'Pin: keep this effect when you randomize'}
                  >
                    <Icon name={fx.locked ? 'lock' : 'unlock'} size={11} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="inspector">
        {selected && def ? (
          <>
            <div className="param-head">
              <span className="param-hint">{def.hint}</span>
              <button
                type="button"
                className={`text-btn param-help-toggle ${showHelp ? 'active' : ''}`}
                onClick={() => setShowHelp((v) => !v)}
                aria-pressed={showHelp}
              >
                {showHelp ? 'Hide help' : 'Explain settings'}
              </button>
            </div>

            <div className="param-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onMoveEffect(selected.effect.uid, -1)}
                disabled={selected.index === 0}
                title="Move earlier in the stack"
                aria-label="Move effect up"
              >
                <Icon name="arrowUp" />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onMoveEffect(selected.effect.uid, 1)}
                disabled={selected.index === layer.effects.length - 1}
                title="Move later in the stack"
                aria-label="Move effect down"
              >
                <Icon name="arrowDown" />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onDuplicateEffect(selected.effect.uid)}
                title="Make a copy of this effect"
                aria-label="Duplicate effect"
              >
                <Icon name="copy" />
              </button>
              <span className="param-actions-spacer" />
              <button
                type="button"
                className="btn tiny"
                onClick={() => onRandomizeEffect(selected.effect.uid)}
                title="Change only this effect's values"
              >
                <Icon name="shuffle" size={11} /> Shuffle
              </button>
              <button
                type="button"
                className="btn tiny"
                onClick={() => onResetEffect(selected.effect.uid)}
                title="Put this effect's values back to the start"
              >
                <Icon name="reset" size={11} /> Reset
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => onRemoveEffect(selected.effect.uid)}
                title="Remove this effect from the stack"
                aria-label="Remove effect"
              >
                <Icon name="trash" />
              </button>
            </div>

            <div className="effect-switches">
              <ToggleRow
                label="Use this effect"
                value={selected.effect.enabled}
                onChange={() => onToggleEffect(selected.effect.uid)}
                accent={accent}
                hint="Off hides the effect but keeps it in the stack."
              />
              <ToggleRow
                label="Keep when randomizing"
                value={selected.effect.locked}
                onChange={() => onToggleLock(selected.effect.uid)}
                accent={accent}
                hint="Pinned effects stay in the stack when you press Randomize."
              />
            </div>

            <div className="param-list" style={{ '--accent': accent } as React.CSSProperties}>
              {def.params.map((pd) => (
                <ParamControl
                  key={pd.key}
                  def={pd}
                  value={selected.effect.params[pd.key]}
                  onChange={(key, value) => onParamChange(selected.effect.uid, key, value)}
                  accent={accent}
                  showHelp={showHelp}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="layer-inspector">
            <SectionLabel>Layer</SectionLabel>
            <div className="layer-name-row">
              <input
                className="text-input layer-name-input"
                value={layer.name}
                maxLength={24}
                onChange={(e) => onPatchLayer({ name: e.target.value }, `layer-name-${layer.uid}`)}
                aria-label="Layer name"
              />
            </div>
            <ToggleRow
              label="Visible"
              value={layer.visible}
              onChange={(v) => onPatchLayer({ visible: v })}
              accent="#ff5a1f"
            />
            <SliderRow
              label="Opacity"
              value={layer.opacity * 100}
              min={0}
              max={100}
              step={1}
              onChange={(v) => onPatchLayer({ opacity: v / 100 }, `layer-op-${layer.uid}`)}
              accent="#ff5a1f"
              unit="%"
            />
            <SelectRow
              label="Blend mode"
              value={layer.blend}
              options={BLEND_MODES}
              onChange={(v) => onPatchLayer({ blend: v as Layer['blend'] })}
              accent="#ff5a1f"
            />

            <SectionLabel>Preset</SectionLabel>
            <div className="preset-load">
              <select
                className="select"
                value={presetPick}
                onChange={(e) => {
                  const id = e.target.value;
                  setPresetPick('');
                  if (id) onApplyPresetToLayer(id);
                }}
                aria-label="Load a preset into this layer"
              >
                <option value="">Load a preset into this layer…</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="empty-note">Replaces this layer's effects only. Other layers stay.</p>

            <SectionLabel>Transform</SectionLabel>
            <SliderRow
              label="Scale"
              value={layer.scale}
              min={0.2}
              max={3}
              step={0.01}
              onChange={(v) => onPatchLayer({ scale: v }, `layer-scale-${layer.uid}`)}
              accent="#ff5a1f"
            />
            <SliderRow
              label="Rotation"
              value={layer.rotation}
              min={-180}
              max={180}
              step={1}
              onChange={(v) => onPatchLayer({ rotation: v }, `layer-rot-${layer.uid}`)}
              accent="#ff5a1f"
              unit="°"
            />
            <SliderRow
              label="Offset X"
              value={layer.offsetX * 100}
              min={-100}
              max={100}
              step={1}
              onChange={(v) => onPatchLayer({ offsetX: v / 100 }, `layer-ox-${layer.uid}`)}
              accent="#ff5a1f"
              unit="%"
            />
            <SliderRow
              label="Offset Y"
              value={layer.offsetY * 100}
              min={-100}
              max={100}
              step={1}
              onChange={(v) => onPatchLayer({ offsetY: v / 100 }, `layer-oy-${layer.uid}`)}
              accent="#ff5a1f"
              unit="%"
            />

            <SectionLabel>Channel offsets</SectionLabel>
            {(['r', 'g', 'b'] as const).map((ch) => (
              <SliderRow
                key={ch}
                label={`${ch.toUpperCase()} shift`}
                value={layer.rgbShift[ch]}
                min={-20}
                max={20}
                step={1}
                onChange={(v) =>
                  onPatchLayer({ rgbShift: { ...layer.rgbShift, [ch]: v } }, `layer-rgb-${ch}-${layer.uid}`)
                }
                accent="#ff5a1f"
                unit="%"
              />
            ))}

            <div className="layer-reset-row">
              <button
                type="button"
                className="btn tiny"
                onClick={() =>
                  onPatchLayer({ offsetX: 0, offsetY: 0, scale: 1, rotation: 0, rgbShift: { r: 0, g: 0, b: 0 } })
                }
              >
                <Icon name="reset" size={11} /> Reset transform
              </button>
            </div>

            <p className="empty-note">Select an effect in the stack to edit its settings.</p>
            {layer.effects.length > 0 ? (
              <div className="quick-defaults">
                {layer.effects.map((fx) => (
                  <button
                    key={fx.uid}
                    type="button"
                    className="chip"
                    onClick={() => onSelectEffect(fx.uid)}
                  >
                    {EFFECTS[fx.type]?.name ?? fx.type}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </aside>
  );
}

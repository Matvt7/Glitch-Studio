import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Stage } from './components/Stage';
import { LeftPanel, type LeftTab } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { ExportDialog } from './components/ExportDialog';
import { Icon } from './components/Icons';
import { useHistory } from './hooks/useHistory';
import {
  createDoc,
  createLayer,
  effectCount,
  instantiatePreset,
  makeEffect,
  presetLayersFromDoc,
} from './engine/doc';
import { PRESETS } from './engine/presets';
import {
  GEN_MODE_INFO,
  randomizeDoc,
  randomizeEffectParams,
  randomSeed,
} from './engine/randomizer';
import { previewTarget, useGlitchEngine } from './engine/useGlitchEngine';
import { fileDisplayName, isSupportedImage, loadImageSource } from './engine/image';
import { defaultParams, EFFECTS } from './engine/registry';
import type {
  Doc,
  EffectInstance,
  GeneratorSettings,
  Layer,
  ParamValue,
  PresetDef,
  Quality,
  SourceImage,
  UserPreset,
} from './engine/types';

const PRESET_STORE = 'glitchstudio.presets.v1';
const GEN_STORE = 'glitchstudio.generator.v1';
const DEMO_SEED = 546707999;
const DEMO_URL = `${import.meta.env.BASE_URL}demo.jpg`;

function loadCustomPresets(): UserPreset[] {
  try {
    const raw = localStorage.getItem(PRESET_STORE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.name === 'string' && Array.isArray(p.layers));
  } catch {
    return [];
  }
}

function loadGenerator(): GeneratorSettings {
  try {
    const raw = localStorage.getItem(GEN_STORE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && ['controlled', 'chaotic', 'absolute'].includes(parsed.mode)) {
        return {
          mode: parsed.mode,
          intensity: typeof parsed.intensity === 'number' ? Math.max(0.05, Math.min(1, parsed.intensity)) : 0.65,
        };
      }
    }
  } catch {
    // ignore
  }
  return { mode: 'chaotic', intensity: 0.65 };
}

export default function App() {
  const initialDoc = useRef<Doc | null>(null);
  if (!initialDoc.current) initialDoc.current = createDoc();
  const { doc, apply, replace, undo, redo, canUndo, canRedo } = useHistory<Doc>(initialDoc.current);

  const [source, setSource] = useState<SourceImage | null>(null);
  const [quality, setQuality] = useState<Quality>('medium');
  const [activeLayerUid, setActiveLayerUid] = useState(initialDoc.current.layers[0].uid);
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('effects');
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [gen, setGen] = useState<GeneratorSettings>(loadGenerator);
  const [seedText, setSeedText] = useState(() => String(initialDoc.current?.seed ?? DEMO_SEED));
  const [customPresets, setCustomPresets] = useState<UserPreset[]>(loadCustomPresets);
  const [exportOpen, setExportOpen] = useState(false);
  const [bypass, setBypass] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'left' | 'right' | null>(null);
  const [lastPresetId, setLastPresetId] = useState<string | null>(null);
  const [presetMode, setPresetMode] = useState<'add' | 'replace'>('add');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);
  const demoLoaded = useRef(false);
  const userImported = useRef(false);

  const activeLayer: Layer = doc.layers.find((l) => l.uid === activeLayerUid) || doc.layers[0];

  const selected = useMemo(() => {
    if (!selectedEffect) return null;
    const index = activeLayer.effects.findIndex((f) => f.uid === selectedEffect);
    if (index < 0) return null;
    return { effect: activeLayer.effects[index], index };
  }, [selectedEffect, activeLayer]);

  const target = useMemo(
    () => (source ? previewTarget(source, quality) : null),
    [source, quality],
  );
  const engine = useGlitchEngine(source, doc, target);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PRESET_STORE, JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [customPresets]);

  useEffect(() => {
    try {
      localStorage.setItem(GEN_STORE, JSON.stringify(gen));
    } catch {
      // ignore
    }
  }, [gen]);

  const loadFile = useCallback(
    async (file: Blob, name: string) => {
      userImported.current = true;
      try {
        const loaded = await loadImageSource(file, fileDisplayName(name));
        setSource(loaded);
        setSelectedEffect(null);
        setBypass(false);
        showToast(`Source loaded · ${loaded.width} × ${loaded.height}`);
      } catch {
        showToast('Image load failed');
      }
    },
    [showToast],
  );

  const handleFiles = useCallback(
    (files: FileList | File[]) => {
      const file = Array.from(files)[0];
      if (!file) return;
      if (file instanceof File && !isSupportedImage(file)) {
        showToast('Unsupported format. Use PNG, JPG or WebP.');
        return;
      }
      void loadFile(file, file.name || 'Imported');
    },
    [loadFile, showToast],
  );

  const loadDemo = useCallback(async () => {
    userImported.current = true;
    try {
      const res = await fetch(DEMO_URL);
      if (!res.ok) throw new Error('missing demo');
      const blob = await res.blob();
      const loaded = await loadImageSource(blob, 'Apollo 11 · NASA');
      setSource(loaded);
      showToast('Demo loaded');
    } catch {
      showToast('Demo unavailable');
    }
  }, [showToast]);

  useEffect(() => {
    if (demoLoaded.current) return;
    demoLoaded.current = true;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(DEMO_URL);
        if (!res.ok) return;
        const blob = await res.blob();
        const loaded = await loadImageSource(blob, 'Apollo 11 · NASA');
        if (cancelled || userImported.current) return;
        const starter = PRESETS.find((p) => p.id === 'cobalt-ruin') ?? PRESETS[0];
        const next = instantiatePreset(starter, DEMO_SEED);
        setSource(loaded);
        replace(next);
        setActiveLayerUid(next.layers[0].uid);
        setSelectedEffect(next.layers[0].effects[0]?.uid ?? null);
        setLastPresetId(starter.id);
        setSeedText(String(DEMO_SEED));
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [replace]);

  const addEffect = (type: string) => {
    if (!EFFECTS[type]) return;
    const instance = makeEffect(type);
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.uid === activeLayer.uid ? { ...l, effects: [...l.effects, instance] } : l,
        ),
      }),
      'add-effect',
    );
    setSelectedEffect(instance.uid);
    setMobilePanel('right');
    showToast(`${EFFECTS[type].name} added`);
  };

  const patchEffect = (uid: string, patch: Partial<EffectInstance>, key?: string) => {
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) => ({
          ...l,
          effects: l.effects.map((fx) => (fx.uid === uid ? { ...fx, ...patch } : fx)),
        })),
      }),
      key,
    );
  };

  const setParam = (uid: string, key: string, value: ParamValue) => {
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) => ({
          ...l,
          effects: l.effects.map((fx) =>
            fx.uid === uid ? { ...fx, params: { ...fx.params, [key]: value } } : fx,
          ),
        })),
      }),
      `param:${uid}:${key}`,
    );
  };

  const toggleEffect = (uid: string) => {
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) => ({
          ...l,
          effects: l.effects.map((fx) => (fx.uid === uid ? { ...fx, enabled: !fx.enabled } : fx)),
        })),
      }),
      `toggle:${uid}`,
    );
  };

  const toggleLock = (uid: string) => {
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) => ({
          ...l,
          effects: l.effects.map((fx) => (fx.uid === uid ? { ...fx, locked: !fx.locked } : fx)),
        })),
      }),
      `lock:${uid}`,
    );
  };

  const moveEffect = (uid: string, dir: 1 | -1) => {
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) => {
        const i = l.effects.findIndex((fx) => fx.uid === uid);
        if (i < 0) return l;
        const j = i + dir;
        if (j < 0 || j >= l.effects.length) return l;
        const effects = [...l.effects];
        const [item] = effects.splice(i, 1);
        effects.splice(j, 0, item);
        return { ...l, effects };
      }),
    }));
  };

  const duplicateEffect = (uid: string) => {
    let createdUid: string | null = null;
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) => {
        const i = l.effects.findIndex((fx) => fx.uid === uid);
        if (i < 0) return l;
        const src = l.effects[i];
        const copy: EffectInstance = {
          ...src,
          uid: `fx_dup_${Date.now().toString(36)}_${i}`,
          seed: Math.floor(Math.random() * 0x7fffffff),
          params: { ...src.params },
        };
        createdUid = copy.uid;
        const effects = [...l.effects];
        effects.splice(i + 1, 0, copy);
        return { ...l, effects };
      }),
    }));
    if (createdUid) setSelectedEffect(createdUid);
  };

  const removeEffect = (uid: string) => {
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) => ({
        ...l,
        effects: l.effects.filter((fx) => fx.uid !== uid),
      })),
    }));
    if (selectedEffect === uid) setSelectedEffect(null);
  };

  const resetEffect = (uid: string) => {
    const fx = activeLayer.effects.find((f) => f.uid === uid);
    if (!fx) return;
    const def = EFFECTS[fx.type];
    if (!def) return;
    patchEffect(uid, { params: defaultParams(def) });
    showToast(`${def.name} reset`);
  };

  const randomizeSingleEffect = (uid: string) => {
    const fx = activeLayer.effects.find((f) => f.uid === uid);
    if (!fx) return;
    const params = randomizeEffectParams(fx.type, gen.mode, gen.intensity, randomSeed());
    patchEffect(uid, { params, seed: randomSeed(), enabled: true });
    showToast('Effect parameters randomized');
  };

  const clearEffects = () => {
    if (!activeLayer.effects.length) return;
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) => (l.uid === activeLayer.uid ? { ...l, effects: [] } : l)),
    }));
    setSelectedEffect(null);
    showToast('Layer effects cleared');
  };

  const patchLayer = (patch: Partial<Layer>, key?: string) => {
    apply(
      (d) => ({
        ...d,
        layers: d.layers.map((l) => (l.uid === activeLayer.uid ? { ...l, ...patch } : l)),
      }),
      key,
    );
  };

  const addLayer = () => {
    const layer = createLayer(`Layer ${doc.layers.length + 1}`);
    apply((d) => ({ ...d, layers: [...d.layers, layer] }), 'add-layer');
    setActiveLayerUid(layer.uid);
    setSelectedEffect(null);
    showToast(`Layer ${doc.layers.length + 1} created`);
  };

  const duplicateLayer = () => {
    const clone: Layer = {
      ...activeLayer,
      uid: `layer_dup_${Date.now().toString(36)}`,
      name: `${activeLayer.name} copy`.slice(0, 24),
      rgbShift: { ...activeLayer.rgbShift },
      effects: activeLayer.effects.map((fx, i) => ({
        ...fx,
        uid: `fx_copy_${Date.now().toString(36)}_${i}`,
        seed: Math.floor(Math.random() * 0x7fffffff),
        params: { ...fx.params },
      })),
    };
    apply((d) => {
      const index = d.layers.findIndex((l) => l.uid === activeLayer.uid);
      const layers = [...d.layers];
      layers.splice(index + 1, 0, clone);
      return { ...d, layers };
    });
    setActiveLayerUid(clone.uid);
    setSelectedEffect(null);
    showToast('Layer duplicated');
  };

  const removeLayer = () => {
    if (doc.layers.length < 2) return;
    const remaining = doc.layers.filter((l) => l.uid !== activeLayer.uid);
    apply((d) => ({ ...d, layers: d.layers.filter((l) => l.uid !== activeLayer.uid) }));
    setActiveLayerUid(remaining[remaining.length - 1].uid);
    setSelectedEffect(null);
    showToast('Layer removed');
  };

  const moveLayer = (dir: 1 | -1) => {
    apply((d) => {
      const i = d.layers.findIndex((l) => l.uid === activeLayer.uid);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.layers.length) return d;
      const layers = [...d.layers];
      const [item] = layers.splice(i, 1);
      layers.splice(j, 0, item);
      return { ...d, layers };
    });
  };

  const toggleLayerVisible = (uid: string) => {
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) => (l.uid === uid ? { ...l, visible: !l.visible } : l)),
    }));
  };

  const selectLayer = (uid: string) => {
    setActiveLayerUid(uid);
    setSelectedEffect(null);
  };

  const applyPreset = (preset: PresetDef) => {
    const seed = randomSeed();
    const next = instantiatePreset(preset, seed);
    const emptyDoc = doc.layers.length === 1 && doc.layers[0].effects.length === 0;
    const replaceMode = presetMode === 'replace' || emptyDoc;
    if (replaceMode) {
      apply(() => next);
      setActiveLayerUid(next.layers[0].uid);
      setSelectedEffect(next.layers[0].effects[0]?.uid ?? null);
      setLastPresetId(preset.id);
      setSeedText(String(seed));
      setBypass(false);
      setMobilePanel(null);
      showToast(`Preset applied · ${preset.name}`);
      return;
    }
    const added = next.layers.map((l, i) => ({
      ...l,
      name: `${preset.name} ${i + 1}`.slice(0, 24),
    }));
    apply((d) => ({ ...d, layers: [...d.layers, ...added] }));
    setActiveLayerUid(added[0].uid);
    setSelectedEffect(added[0].effects[0]?.uid ?? null);
    setLastPresetId(null);
    setBypass(false);
    setMobilePanel(null);
    showToast(`Added · ${preset.name} · ${added.length} ${added.length === 1 ? 'layer' : 'layers'}`);
  };

  const savePreset = (name: string) => {
    const preset: UserPreset = {
      id: `user_${Date.now().toString(36)}`,
      name,
      createdAt: Date.now(),
      layers: presetLayersFromDoc(doc),
    };
    setCustomPresets((list) => [preset, ...list].slice(0, 24));
    showToast(`Preset saved · ${name}`);
  };

  const applyCustomPreset = (preset: UserPreset) => {
    const def: PresetDef = {
      id: preset.id,
      name: preset.name,
      layers: preset.layers,
    };
    const seed = randomSeed();
    const next = instantiatePreset(def, seed);
    const emptyDoc = doc.layers.length === 1 && doc.layers[0].effects.length === 0;
    const replaceMode = presetMode === 'replace' || emptyDoc;
    if (replaceMode) {
      apply(() => next);
      setActiveLayerUid(next.layers[0].uid);
      setSelectedEffect(next.layers[0].effects[0]?.uid ?? null);
      setLastPresetId(null);
      setSeedText(String(seed));
      setMobilePanel(null);
      showToast(`Custom preset applied · ${preset.name}`);
      return;
    }
    const added = next.layers.map((l, i) => ({
      ...l,
      name: `${preset.name} ${i + 1}`.slice(0, 24),
    }));
    apply((d) => ({ ...d, layers: [...d.layers, ...added] }));
    setActiveLayerUid(added[0].uid);
    setSelectedEffect(added[0].effects[0]?.uid ?? null);
    setLastPresetId(null);
    setMobilePanel(null);
    showToast(`Added · ${preset.name} · ${added.length} ${added.length === 1 ? 'layer' : 'layers'}`);
  };

  const applyPresetToLayer = (presetId: string) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const seed = randomSeed();
    const next = instantiatePreset(preset, seed);
    const src = next.layers[0];
    apply((d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.uid === activeLayer.uid
          ? {
              ...l,
              effects: src.effects,
              blend: src.blend,
              opacity: src.opacity,
              offsetX: src.offsetX,
              offsetY: src.offsetY,
              scale: src.scale,
              rotation: src.rotation,
              rgbShift: src.rgbShift,
            }
          : l,
      ),
    }));
    setSelectedEffect(src.effects[0]?.uid ?? null);
    showToast(`Preset loaded into ${activeLayer.name}`);
  };

  const removeCustomPreset = (id: string) => {
    setCustomPresets((list) => list.filter((p) => p.id !== id));
  };

  const doRandomize = useCallback(
    (seedOverride?: string) => {
      let seed = seedOverride !== undefined ? parseInt(seedOverride, 10) : NaN;
      if (!Number.isFinite(seed) || seed < 0) seed = randomSeed();
      seed = seed >>> 0;
      const next = randomizeDoc(doc, gen, seed);
      apply(() => next);
      setSelectedEffect(next.layers[0].effects[0]?.uid ?? null);
      setActiveLayerUid(next.layers[0].uid);
      setLastPresetId(null);
      setSeedText(String(seed));
      setGeneratorOpen(false);
      setBypass(false);
      const total = next.layers.reduce((n, l) => n + l.effects.length, 0);
      showToast(`Generated · Seed ${seed} · ${total} effects`);
    },
    [doc, gen, apply, showToast],
  );

  const resetAll = () => {
    const next: Doc = { seed: randomSeed(), layers: [createLayer('Base')] };
    apply(() => next);
    setActiveLayerUid(next.layers[0].uid);
    setSelectedEffect(null);
    setLastPresetId(null);
    setSeedText(String(next.seed));
    setBypass(false);
    showToast('Project reset. Source intact.');
  };

  const lockedCount = doc.layers.reduce(
    (n, l) => n + l.effects.filter((fx) => fx.locked).length,
    0,
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing =
        !!el &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (typing) {
        if (e.key === 'Escape') (el as HTMLElement).blur();
        return;
      }
      if (e.key === 'Escape') {
        setGeneratorOpen(false);
        setExportOpen(false);
        setMobilePanel(null);
        return;
      }
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        doRandomize();
      } else if (e.key.toLowerCase() === 'i') {
        fileInputRef.current?.click();
      } else if (e.key.toLowerCase() === 'e') {
        if (source) setExportOpen(true);
      } else if (e.key.toLowerCase() === 'b') {
        setBypass((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [redo, undo, doRandomize, source]);

  return (
    <div className={`app ${mobilePanel ? 'drawer-open' : ''}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif,image/avif"
        className="hidden-input"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <TopBar
        source={source}
        doc={doc}
        canUndo={canUndo}
        canRedo={canRedo}
        onImport={() => fileInputRef.current?.click()}
        onUndo={undo}
        onRedo={redo}
        onReset={resetAll}
        onRandomize={() => doRandomize()}
        onExport={() => source && setExportOpen(true)}
        generatorOpen={generatorOpen}
        setGeneratorOpen={setGeneratorOpen}
        gen={gen}
        setGen={setGen}
        seedText={seedText}
        setSeedText={setSeedText}
        onGenerate={(seed) => doRandomize(seed)}
        lockedCount={lockedCount}
        bypass={bypass}
        setBypass={setBypass}
      />

      <div className="workspace">
        <LeftPanel
          tab={leftTab}
          setTab={setLeftTab}
          doc={doc}
          activeLayerUid={activeLayer.uid}
          onAddEffect={addEffect}
          onApplyPreset={applyPreset}
          presetMode={presetMode}
          onPresetModeChange={setPresetMode}
          activePresetId={lastPresetId}
          customPresets={customPresets}
          onSavePreset={savePreset}
          onApplyCustomPreset={applyCustomPreset}
          onDeletePreset={removeCustomPreset}
          onSelectLayer={selectLayer}
          onToggleLayerVisible={toggleLayerVisible}
          onAddLayer={addLayer}
          onDuplicateLayer={duplicateLayer}
          onRemoveLayer={removeLayer}
          onMoveLayer={moveLayer}
          onPatchLayer={patchLayer}
          open={mobilePanel === 'left'}
          onClose={() => setMobilePanel(null)}
        />

        <Stage
          source={source}
          preview={engine.preview}
          target={target}
          rendering={engine.rendering}
          quality={quality}
          setQuality={setQuality}
          onDropFiles={handleFiles}
          onImport={() => fileInputRef.current?.click()}
          onLoadDemo={loadDemo}
          onReset={resetAll}
          bypass={bypass}
          error={engine.error}
        />

        <RightPanel
          layer={activeLayer}
          selected={selected}
          onSelectEffect={setSelectedEffect}
          onParamChange={setParam}
          onToggleEffect={toggleEffect}
          onToggleLock={toggleLock}
          onMoveEffect={moveEffect}
          onDuplicateEffect={duplicateEffect}
          onRemoveEffect={removeEffect}
          onResetEffect={resetEffect}
          onRandomizeEffect={randomizeSingleEffect}
          onClearEffects={clearEffects}
          onPatchLayer={patchLayer}
          presets={PRESETS}
          onApplyPresetToLayer={applyPresetToLayer}
          open={mobilePanel === 'right'}
          onClose={() => setMobilePanel(null)}
        />
      </div>

      {mobilePanel ? (
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close panel"
          onClick={() => setMobilePanel(null)}
        />
      ) : null}

      <nav className="mobile-nav" aria-label="Panels">
        <button
          type="button"
          className={mobilePanel === 'left' && leftTab === 'effects' ? 'active' : ''}
          onClick={() => { setLeftTab('effects'); setMobilePanel('left'); }}
        >
          <Icon name="sliders" /> Effects
        </button>
        <button
          type="button"
          className={mobilePanel === 'left' && leftTab === 'presets' ? 'active' : ''}
          onClick={() => { setLeftTab('presets'); setMobilePanel('left'); }}
        >
          <Icon name="preset" /> Presets
        </button>
        <button
          type="button"
          className={mobilePanel === 'left' && leftTab === 'layers' ? 'active' : ''}
          onClick={() => { setLeftTab('layers'); setMobilePanel('left'); }}
        >
          <Icon name="layers" /> Layers
        </button>
        <button
          type="button"
          className={`${selected ? 'hot' : ''} ${mobilePanel === 'right' ? 'active' : ''}`.trim()}
          onClick={() => setMobilePanel('right')}
        >
          <Icon name="gear" /> Inspector
        </button>
      </nav>

      <footer className="statusbar">
        <span className="status-item">
          <i className="status-light" /> Local processing
        </span>
        <span className="status-item">
          {effectCount(doc)} effects <b>·</b> {doc.layers.length} {doc.layers.length === 1 ? 'layer' : 'layers'}
        </span>
        <span className="status-item">
          Seed <b>{String(doc.seed).padStart(6, '0')}</b>
        </span>
        <span className="status-item muted">Source unchanged</span>
        <span className="status-spacer" />
        <span className="status-keys">
          <kbd>R</kbd> Randomize <kbd>B</kbd> Bypass <kbd>I</kbd> Import <kbd>E</kbd> Export
        </span>
        <span className="status-item accent">
          {GEN_MODE_INFO[gen.mode].short} · {Math.round(gen.intensity * 100)}%
        </span>
      </footer>

      {exportOpen && source ? (
        <ExportDialog
          source={source}
          doc={doc}
          seed={doc.seed}
          onClose={() => setExportOpen(false)}
          renderExport={engine.renderExport}
          exportProgress={engine.exportProgress}
          onToast={showToast}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}

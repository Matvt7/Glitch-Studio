import type { ReactNode } from 'react';
import type { ParamDef, ParamValue } from '../engine/types';
import { ColorRow, SelectRow, SliderRow, ToggleRow } from './controls';

/** Plain-language help for the shared parameter names. */
const PARAM_HELP: Record<string, string> = {
  amount: 'How strong the effect is.',
  mix: 'How much of the result is blended in.',
  size: 'Size of the blocks, dots or grain.',
  mode: 'How the effect behaves.',
  count: 'How many pieces are made.',
  axis: 'Direction the effect runs.',
  angle: 'Direction, in degrees.',
  hue: 'Color, from 0 to 360 degrees.',
  centerX: 'Horizontal center of the effect.',
  centerY: 'Vertical center of the effect.',
  alpha: 'How visible the marks are.',
  threshold: 'Brightness cut-off for affected pixels.',
  radius: 'Size of the affected area.',
  opacity: 'How visible the marks are.',
  mono: 'Use one color for the noise.',
  chroma: 'Color fringing strength.',
  tone: 'Dark or light marks.',
  thickness: 'Thickness of each slice or stroke.',
  spacing: 'Distance between lines.',
  smear: 'How far pixels drag.',
  scale: 'Size of the pattern.',
  palette: 'Color recipe.',
  offset: 'How far pieces move.',
  level: 'Tone cut-off. Lower is darker.',
  length: 'Longest run the effect can stretch.',
  jitter: 'Random variation per band.',
  frequency: 'How tight the waves are.',
  dispersion: 'How far copies scatter.',
  density: 'How much of the image is covered.',
  chaos: 'How random each band is.',
  blockSize: 'Size of the damaged blocks.',
  bands: 'How many bands are stretched.',
  zoom: 'Zoom of the repeated bands.',
  warp: 'Curvature of the glass.',
  variation: 'Changes the generated palette.',
  tiles: 'How many copies are made.',
  style: 'Palette recipe.',
  spread: 'How wide the effect spreads.',
  split: 'Where the mirror seam sits.',
  speckle: 'Amount of toner dust.',
  softness: 'Edge softness of the cut-off.',
  slant: 'Tilt of the lines.',
  shift: 'How far colors rotate.',
  sat: 'Color intensity.',
  samples: 'Quality of the blur.',
  rows: 'How many bands are affected.',
  roll: 'Vertical roll.',
  red: 'Strength of the red channel.',
  range: 'Width of the color window.',
  quality: 'Lower quality adds more damage.',
  pivot: 'Tone the contrast pivots around.',
  phase: 'Starting point of the wave.',
  perm: 'New order of the color channels.',
  order: 'Sort from dark to bright, or the reverse.',
  misregister: 'How far the color plates are offset.',
  light: 'Color of the light tones.',
  levels: 'Number of flat tones.',
  iterations: 'How many passes are applied.',
  green: 'Strength of the green channel.',
  grain: 'Amount of grain.',
  flicker: 'Brightness flicker.',
  falloff: 'How fast the effect fades from the center.',
  dither: 'Adds grain between tones.',
  distance: 'How far the channels move apart.',
  detail: 'Amount of fine detail.',
  dark: 'Color of the dark tones.',
  contrast: 'Toner contrast.',
  chunk: 'Size of the torn pieces.',
  burst: 'Number of damaged areas.',
  boost: 'Extra contrast before the dots.',
  blue: 'Strength of the blue channel.',
  band: 'Strength of the rolling band.',
  paper: 'Lightest tones that turn into white paper.',
  ink: 'Darkest tones that turn into solid ink.',
  color: 'How much strong colors stay as accents.',
  width: 'Width of each drip.',
  direction: 'Which way the drips run.',
  b: 'Color of the light tones.',
  a: 'Color of the dark tones.',
};

export function ParamControl({
  def,
  value,
  onChange,
  accent,
  showHelp = false,
}: {
  def: ParamDef;
  value: ParamValue | undefined;
  onChange: (key: string, value: ParamValue) => void;
  accent: string;
  showHelp?: boolean;
}) {
  const help = PARAM_HELP[def.key];
  let control: ReactNode;

  if (def.type === 'range') {
    const v = typeof value === 'number' && Number.isFinite(value) ? value : def.default;
    control = (
      <SliderRow
        label={def.label}
        value={v}
        min={def.min}
        max={def.max}
        step={def.step}
        onChange={(n) => onChange(def.key, n)}
        accent={accent}
        hint={help}
      />
    );
  } else if (def.type === 'toggle') {
    const v = typeof value === 'boolean' ? value : def.default;
    control = (
      <ToggleRow
        label={def.label}
        value={v}
        onChange={(b) => onChange(def.key, b)}
        accent={accent}
        hint={help}
      />
    );
  } else if (def.type === 'select') {
    const v = typeof value === 'string' ? value : def.default;
    control = (
      <SelectRow
        label={def.label}
        value={v}
        options={def.options}
        onChange={(s) => onChange(def.key, s)}
        accent={accent}
        hint={help}
      />
    );
  } else {
    const v = typeof value === 'string' ? value : def.default;
    control = (
      <ColorRow label={def.label} value={v} onChange={(s) => onChange(def.key, s)} accent={accent} hint={help} />
    );
  }

  return (
    <>
      {control}
      {showHelp && help ? <p className="control-hint">{help}</p> : null}
    </>
  );
}

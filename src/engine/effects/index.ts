import type { EffectFn } from '../types';

import { colorEffects } from './color';
import { rgbEffects } from './rgb';
import { distortAEffects } from './distortA';
import { distortBEffects } from './distortB';
import { corruptEffects } from './corrupt';
import { textureEffects } from './texture';
import { inkEffects } from './ink';
import { extraEffects } from './extra';
import { extremeEffects } from './extreme';

export const effectFns: Record<string, EffectFn> = {
  ...colorEffects,
  ...rgbEffects,
  ...distortAEffects,
  ...distortBEffects,
  ...corruptEffects,
  ...textureEffects,
  ...inkEffects,
  ...extraEffects,
  ...extremeEffects,
};

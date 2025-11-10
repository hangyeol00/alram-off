const clampInt = (value: number, min: number, max: number): number => {
  const clamped = Math.min(Math.max(Math.round(value), min), max);
  return clamped;
};

export const DEFAULT_SHAKE_TARGET_MIN = 12;
export const DEFAULT_SHAKE_TARGET_MAX = 28;

export const sanitizeShakeTarget = (value: number): number => clampInt(value, 1, 200);

export const getRandomShakeTarget = (
  min: number = DEFAULT_SHAKE_TARGET_MIN,
  max: number = DEFAULT_SHAKE_TARGET_MAX,
): number => {
  const resolvedMin = clampInt(min, 1, 200);
  const resolvedMax = clampInt(max, resolvedMin, 200);
  const span = resolvedMax - resolvedMin + 1;
  return resolvedMin + Math.floor(Math.random() * span);
};

export const normalizeShakeRange = (
  min: number | undefined,
  max: number | undefined,
  fallbackMin: number = DEFAULT_SHAKE_TARGET_MIN,
  fallbackMax: number = DEFAULT_SHAKE_TARGET_MAX,
): { min: number; max: number } => {
  const resolvedMin = clampInt(typeof min === "number" ? min : fallbackMin, 1, 200);
  const resolvedMax = clampInt(typeof max === "number" ? max : fallbackMax, resolvedMin, 200);
  return { min: resolvedMin, max: resolvedMax };
};

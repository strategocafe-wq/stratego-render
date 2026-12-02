/**
 * Suavizado temporal determinista: promedia una función del fotograma en una
 * ventana gaussiana centrada. Elimina tirones entre fases de la animación sin
 * depender del estado de fotogramas anteriores (cada fotograma se calcula solo).
 */
export const smoothSample = (fn: (frame: number) => number[], frame: number, radius: number): number[] => {
  if (radius <= 0) return fn(frame);
  const sigma = radius / 2;
  let acc: number[] | null = null;
  let wsum = 0;
  for (let k = -radius; k <= radius; k++) {
    const w = Math.exp(-(k * k) / (2 * sigma * sigma));
    const v = fn(frame + k);
    if (!acc) acc = v.map(() => 0);
    for (let i = 0; i < v.length; i++) acc[i] += v[i] * w;
    wsum += w;
  }
  return (acc as number[]).map((x) => x / wsum);
};

/** Memoiza una función pura del fotograma (útil cuando el suavizado la llama muchas veces). */
export const memoFrame = <T,>(fn: (frame: number) => T, max = 256) => {
  const cache = new Map<number, T>();
  return (frame: number): T => {
    const hit = cache.get(frame);
    if (hit !== undefined) return hit;
    const v = fn(frame);
    cache.set(frame, v);
    if (cache.size > max) cache.delete(cache.keys().next().value as number);
    return v;
  };
};

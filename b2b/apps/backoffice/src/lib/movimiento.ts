export const EASE_PISTA = [0.16, 1, 0.3, 1] as const;
export const EASE_SALIDA = [0.4, 0, 1, 1] as const;

export const transicion = {
  rapida: { duration: 0.16, ease: EASE_PISTA },
  normal: { duration: 0.24, ease: EASE_PISTA },
  panel: { duration: 0.38, ease: EASE_PISTA },
  salida: { duration: 0.18, ease: EASE_SALIDA },
  resorte: { type: "spring", stiffness: 520, damping: 46, mass: 0.9 },
} as const;

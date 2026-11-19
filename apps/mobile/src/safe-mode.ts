/**
 * Modo seguro de la base local (F16 · P0-A).
 *
 * Se activa cuando la base no se pudo llevar a la versión que esta app espera (la migración falló, no hubo espacio para
 * respaldar, o la base es de una versión **más nueva** que la app). En ese estado:
 *  · la app abre y el caché sigue funcionando; se muestra un aviso (`SafeModeBanner`);
 *  · **no se borra ni se reescribe nada de la cola**;
 *  · si la app **no entiende** el esquema (versión futura / marca ilegible): la cola no se abre (ni se encola, confirma, descarta
 *    o reintenta nada) y queda en disco intacta para una versión que sí la entienda;
 *  · si la migración solo **falló** (sin espacio, respaldo inválido, error) y la base sigue en su esquema anterior: la cola
 *    **sigue funcionando** como antes, para no impedir que el cobrador guarde un cobro.
 * Es estado de proceso (no se guarda): en el próximo arranque el migrador vuelve a evaluar.
 */
import type { SafeModeReason } from './db-migrations';

let current: SafeModeReason | null = null;
const listeners = new Set<() => void>();

export class SafeModeError extends Error {
  constructor(readonly reason: SafeModeReason) {
    super('safe-mode');
    this.name = 'SafeModeError';
  }
}

export function getSafeMode(): SafeModeReason | null {
  return current;
}

/**
 * ¿La cola está bloqueada? Solo cuando la app **no entiende** el esquema de la base (versión futura o marca ilegible): ahí no se
 * escribe nada. Si la migración falló pero la base quedó intacta en su esquema anterior (sin espacio, respaldo inválido, fallo
 * de migración), la cola sigue funcionando como antes: **el cobrador no se queda sin poder guardar un cobro** — solo se avisa.
 */
export function isQueueBlocked(): boolean {
  return current === 'future-version' || current === 'unknown-legacy';
}

export function setSafeMode(reason: SafeModeReason | null): void {
  if (current === reason) return;
  current = reason;
  listeners.forEach((l) => l());
}

export function subscribeSafeMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Toda escritura de la cola pasa por aquí: en modo seguro lanza en vez de tocar la base. */
export function guardQueueWrite(): void {
  if (current && isQueueBlocked()) throw new SafeModeError(current);
}

/** Texto para el cobrador (sin detalles técnicos ni datos). */
export function safeModeMessage(reason: SafeModeReason): string {
  if (reason === 'future-version' || reason === 'unknown-legacy') {
    return 'Hay trabajo pendiente que esta versión no puede abrir: actualiza la app. Tu trabajo está guardado.';
  }
  return 'No se pudo actualizar el almacenamiento del teléfono. Tu trabajo pendiente está guardado y puedes seguir; libera espacio o actualiza la app y vuelve a abrirla.';
}

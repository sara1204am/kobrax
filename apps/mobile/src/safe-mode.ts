/**
 * Modo seguro de la base local (F16 · P0-A).
 *
 * Se activa cuando la base no se pudo llevar a la versión que esta app espera (la migración falló, no hubo espacio para
 * respaldar, o la base es de una versión **más nueva** que la app). En ese estado:
 *  · la app abre y el caché sigue funcionando;
 *  · **la cola no se abre en escritura**: no se encola, no se confirma, no se descarta ni se reintenta nada;
 *  · **no se borra ni se reescribe nada de la cola** — queda en disco intacta para una versión que sí la entienda;
 *  · se muestra un aviso (`SafeModeBanner`).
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
  if (current) throw new SafeModeError(current);
}

/** Texto para el cobrador (sin detalles técnicos ni datos). */
export function safeModeMessage(reason: SafeModeReason): string {
  return reason === 'future-version'
    ? 'Hay trabajo pendiente que esta versión no puede abrir: actualiza la app. Tu trabajo está guardado.'
    : 'No se pudo preparar el almacenamiento del teléfono. Tu trabajo pendiente está guardado y no se perdió; actualiza la app o libera espacio y vuelve a abrirla.';
}

import {
  cookies,
  headers as requestHeaders,
} from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextResponse } from 'next/server';
import { SESSION_CHANGED_CODE, SESSION_HEADER, sessionIdFromToken } from './session-sync';

/**
 * Capa BFF: el navegador nunca ve los tokens. Estas utilidades viven SOLO en el
 * servidor (route handlers / middleware / server components) y hablan con la API.
 */
export const API_BASE = process.env.KOBRAX_API_URL ?? 'http://127.0.0.1:4010/api';

export const COOKIE = {
  access: 'k_access',
  refresh: 'k_refresh',
  preAuth: 'k_preauth',
} as const;

const isProd = process.env.NODE_ENV === 'production';

const base = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: isProd,
  path: '/',
};

/** F14 · F1 (H-2): la API avisa que cambió el rol, la oficina o la política desde que se firmó el token. */
export const AUTHZ_STALE_CODE = 'AUTHZ_STALE';
/** Marca de 20 s: ya se renovó hace un momento. Evita el bucle si la API sigue diciendo AUTHZ_STALE (un segundo aviso = login). */
export const RENEWED_COOKIE = 'k_renewed';
const RENEWED_MAX_AGE = 20;
/** Lo pone el middleware: la ruta que se está renderizando, para volver a ella tras renovar. */
export const PATH_HEADER = 'x-k-path';

const ACCESS_MAX_AGE = 15 * 60; // 15 min (alineado con el access JWT)
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60; // 7 días
const PREAUTH_MAX_AGE = 5 * 60; // 5 min (token intermedio entre pasos)

/** Respuesta del backend envuelta en `{ data, error, meta }`. */
export interface ApiEnvelope<T> {
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
  meta: { timestamp: string; version: string; total?: number; page?: number; limit?: number; pages?: number; aggregates?: Record<string, number> };
}

/** El `x-k-session` del pedido (si lo hay) no coincide con la sesión de la cookie de acceso. */
export async function sessionMismatch(access: string): Promise<boolean> {
  let claimed: string | null = null;
  try {
    claimed = (await requestHeaders()).get(SESSION_HEADER);
  } catch {
    return false; // fuera de un request (tests, build): nada que comparar
  }
  if (!claimed) return false;
  const current = sessionIdFromToken(access);
  return current !== null && current !== claimed;
}

function sessionChangedResult(): { status: number; body: ApiEnvelope<never> } {
  return {
    status: 409,
    body: {
      data: null,
      error: { code: SESSION_CHANGED_CODE, message: 'Tu sesión cambió en otra pestaña. Recarga la página para continuar.' },
      meta: { timestamp: new Date().toISOString(), version: '1' },
    },
  };
}

/** Llama a la API. `auth` adjunta el access token (cookie) como Bearer. */
/**
 * Le pasa a la API quién llama de verdad. Sin esto la API sólo ve al servidor de Next (127.0.0.1 y el
 * user-agent de Node): el historial de conexiones de cada persona diría «Dispositivo desconocido» desde
 * la misma IP, y el límite de intentos de login contaría a todo el mundo junto. La API sólo cree en
 * `X-Forwarded-For` si viene de loopback (`trust proxy`), así que un cliente de internet no lo puede falsear.
 */
async function forwardClient(out: Headers): Promise<void> {
  try {
    const incoming = await requestHeaders();
    const ua = incoming.get('user-agent');
    const xff = incoming.get('x-forwarded-for');
    if (ua) out.set('user-agent', ua);
    if (xff) out.set('x-forwarded-for', xff);
  } catch {
    // Fuera de un pedido (un test, un script): no hay nada que reenviar.
  }
}

export async function apiCall<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {},
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const first = await apiCallOnce<T>(path, init);
  if (!init.auth || first.status !== 401 || first.body.error?.code !== AUTHZ_STALE_CODE) return first;

  /*
   * F14 · F1 (H-2): el token está al día en firma pero su rol/oficina/política cambiaron. Se renueva y se reintenta **una vez**.
   * La renovación rota el refresh token, así que SOLO se hace donde se pueden escribir las cookies nuevas (route handlers y
   * server actions). En una pantalla de servidor no se puede: se manda a `/api/auth/renew`, que renueva y vuelve acá.
   * Un 401 no ejecuta nada en el servidor, así que reintentar también es seguro para un POST.
   */
  if ((await cookies()).get(RENEWED_COOKIE)) return first; // ya se renovó hace instantes y sigue obsoleto → sesión terminada (login)
  try {
    (await cookies()).set(RENEWED_COOKIE, '1', { ...base, maxAge: RENEWED_MAX_AGE });
  } catch {
    // Pantalla de servidor: no puede escribir cookies.
    let back = '/dashboard';
    try {
      back = (await requestHeaders()).get(PATH_HEADER) || back;
    } catch {
      // fuera de un pedido
    }
    redirect(`/api/auth/renew?next=${encodeURIComponent(back)}`);
  }
  const tokens = await refreshTokens();
  if (!tokens) return first;
  (await cookies()).set(COOKIE.access, tokens.accessToken, { ...base, maxAge: ACCESS_MAX_AGE });
  (await cookies()).set(COOKIE.refresh, tokens.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE });
  return apiCallOnce<T>(path, init, tokens.accessToken);
}

/** Pide un par nuevo con el refresh de la cookie. `null` si no hay refresh o la API lo rechaza. */
export async function refreshTokens(): Promise<{ accessToken: string; refreshToken: string } | null> {
  const refresh = (await cookies()).get(COOKIE.refresh)?.value;
  if (!refresh) return null;
  try {
    const r = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-client-type': 'web' },
      body: JSON.stringify({ refreshToken: refresh }),
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const json = (await r.json()) as { data?: { accessToken?: string; refreshToken?: string } };
    const { accessToken, refreshToken } = json.data ?? {};
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  } catch {
    return null;
  }
}

async function apiCallOnce<T>(
  path: string,
  init: RequestInit & { auth?: boolean },
  accessOverride?: string,
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.set('x-client-type', 'web');
  await forwardClient(headers);
  if (init.auth) {
    const access = accessOverride ?? (await cookies()).get(COOKIE.access)?.value;
    if (access) {
      /*
       * Control de sesión (W-LOG-54): la pestaña manda con qué sesión se cargó. Si la cookie ya es de
       * otra (login/cambio de empresa en otra pestaña), se rechaza **sin llamar a la API**: así una
       * pestaña dormida no guarda nada en la cuenta equivocada ni a nombre de otra persona.
       */
      if (!accessOverride && (await sessionMismatch(access))) return sessionChangedResult();
      headers.set('authorization', `Bearer ${access}`);
    }
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  } catch {
    /*
     * La API no contesta (caída, DNS, `KOBRAX_API_URL` mal puesta). Se devuelve como estado y
     * no como excepción: un `throw` acá sube hasta el layout del panel, y **un layout que
     * revienta no lo atrapa su propio `error.tsx`** — dejaba la pantalla en blanco de Next,
     * sin shell y sin forma de volver. `status: 0` = ni siquiera hubo respuesta.
     */
    return {
      status: 0,
      body: {
        data: null,
        error: { code: 'API_UNREACHABLE', message: 'No pudimos conectar con el servidor' },
        meta: { timestamp: new Date().toISOString(), version: '1' },
      },
    };
  }
  const body = (await res.json().catch(() => ({ data: null, error: null, meta: {} }))) as ApiEnvelope<T>;
  return { status: res.status, body };
}

/**
 * El `meta` del sobre en la forma que pide el `DataTable`, con respaldo por si la respuesta no lo
 * trae: sin `pages` el pie de paginación desaparece y la lista parece terminar en la página 1.
 */
export function pageMeta(
  body: ApiEnvelope<unknown[]>,
  pageParam: string | undefined,
  limit: number,
): { total: number; page: number; limit: number; pages: number } {
  const page = Math.max(1, Number(pageParam) || 1);
  const total = body.meta?.total ?? body.data?.length ?? 0;
  return {
    total,
    page: body.meta?.page ?? page,
    limit: body.meta?.limit ?? limit,
    pages: body.meta?.pages ?? Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Los headers de autenticación sueltos, para lo que **no es JSON**: subir un archivo
 * (`FormData`, cuyo `content-type` lo pone el navegador con su boundary) y descargarlo
 * (binario, que no pasa por `res.json()`). `apiCall` no sirve para esos dos casos.
 */
export async function bearerHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'x-client-type': 'web' };
  const access = (await cookies()).get(COOKIE.access)?.value;
  if (access) headers.authorization = `Bearer ${access}`;
  return headers;
}

// ── Cookies (se setean sobre la NextResponse del route handler/middleware) ─────
export function setAuthCookies(
  res: NextResponse,
  tokens: { accessToken: string; refreshToken: string },
): void {
  res.cookies.set(COOKIE.access, tokens.accessToken, { ...base, maxAge: ACCESS_MAX_AGE });
  res.cookies.set(COOKIE.refresh, tokens.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE });
  res.cookies.set(COOKIE.preAuth, '', { ...base, maxAge: 0 }); // limpia el intermedio
}

export function setPreAuthCookie(res: NextResponse, token: string): void {
  res.cookies.set(COOKIE.preAuth, token, { ...base, maxAge: PREAUTH_MAX_AGE });
}

export function clearAuthCookies(res: NextResponse): void {
  for (const name of Object.values(COOKIE)) res.cookies.set(name, '', { ...base, maxAge: 0 });
}

/**
 * CSRF: las rutas mutantes solo se aceptan desde el mismo origen (defensa adicional
 * a `SameSite=Strict`). Devuelve true si el Origin coincide con el host.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // navegación same-site sin Origin (GET); los POST del fetch lo envían
  const host = req.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

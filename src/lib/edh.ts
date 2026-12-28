/**
 * Conexión opcional con EDH-Tournaments: la misma cuenta y la misma base de datos (Supabase).
 * Solo lee, salvo el resultado de una mesa de torneo, que espera la confirmación de quien organiza.
 * Lo que cada quien puede ver o enviar lo deciden las reglas de esa base.
 */
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Person } from '@/domain/archive';
import type { Commander } from '@/domain/lifeCounter';
import type { ReportAnswer, TableReport } from '@/domain/report';
import { readTournament, reportResults } from '@/domain/tournament';
import { chooseGoogleAccount } from '@/lib/google';

export const EDH_SITE = 'https://edh-tournaments.vercel.app';
const DATABASE_URL = 'https://efxqjxrxoryakoipovtn.supabase.co';
/** Clave pública, la misma que la web entrega a cualquier visitante. Nunca una `service_role`. */
const PUBLISHABLE_KEY = 'sb_publishable_AnEvXGNvZMGha3bUyCLYbQ_XI7e5FO_';

export interface Deck {
  id: string;
  name: string;
  commander?: Commander;
}
export interface Account {
  id: string;
  nickname: string;
  avatarUrl?: string;
  decks: Deck[];
  friends: Person[];
}
export interface MyTournament {
  id: string;
  name: string;
}
export type SignInError = 'credentials' | 'unconfirmed' | 'network' | 'google';

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const rows = (value: unknown) => (Array.isArray(value) ? (value as Row[]) : []);
const toCommander = (name: unknown, image?: unknown): Commander | undefined => {
  const known = text(name);
  const art = text(image);
  return known
    ? { name: known, ...(art?.startsWith('https://') ? { image: art } : {}) }
    : undefined;
};

// La librería se descarga solo si alguien usa su cuenta.
let connection: Promise<SupabaseClient> | undefined;
function database() {
  connection ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(DATABASE_URL, PUBLISHABLE_KEY, {
      auth: { storageKey: 'life-counter.session', detectSessionInUrl: false },
    }),
  );
  connection.catch(() => (connection = undefined));
  return connection;
}

export async function signIn(email: string, password: string): Promise<SignInError | undefined> {
  try {
    const { error } = await (await database()).auth.signInWithPassword({ email, password });
    if (!error) return undefined;
    if (error.code === 'email_not_confirmed') return 'unconfirmed';
    return error.code === 'invalid_credentials' ? 'credentials' : 'network';
  } catch {
    return 'network';
  }
}

/** Entra con el selector de cuentas del teléfono. Devuelve falso si la persona lo cerró. */
export async function signInWithGoogle() {
  const chosen = await chooseGoogleAccount();
  if (!chosen) return false;
  const { error } = await (
    await database()
  ).auth.signInWithIdToken({ provider: 'google', token: chosen.idToken, nonce: chosen.nonce });
  if (error) throw error;
  return true;
}

/** Cierra la sesión solo en este celular: la web sigue abierta. */
export async function signOut() {
  await (await database()).auth.signOut({ scope: 'local' });
}

export function openSite() {
  const url = `${EDH_SITE}/login`;
  if (Capacitor.isNativePlatform()) void Browser.open({ url });
  else window.open(url, '_blank', 'noopener');
}

/** Perfil, mazos y amigos. Sin sesión devuelve `null`; sin conexión, falla. */
export async function loadAccount(): Promise<Account | null> {
  const db = await database();
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  if (!data.session) return null;
  const { id } = data.session.user;
  const [profile, decks, friends] = await Promise.all([
    db.from('profiles').select('nickname, avatar_url').eq('id', id).single(),
    db
      .from('decks')
      .select('id, name, commander_name, commander_image')
      .eq('profile_id', id)
      .order('created_at', { ascending: false }),
    // Solo las cuentas de jugador tienen amigos: para las demás falla y queda vacío.
    db.rpc('get_my_friends'),
  ]);
  if (profile.error) throw profile.error;
  if (decks.error) throw decks.error;
  const avatarUrl = text(profile.data.avatar_url);
  return {
    id,
    nickname: String(profile.data.nickname),
    ...(avatarUrl ? { avatarUrl } : {}),
    decks: rows(decks.data).map((row) => {
      const commander = toCommander(row.commander_name, row.commander_image);
      return { id: String(row.id), name: String(row.name), ...(commander ? { commander } : {}) };
    }),
    friends: rows((friends.data as Row | null)?.friends).map((row) => {
      const commander = toCommander((row.commander as Row | null)?.name);
      return { name: String(row.nickname), ...(commander ? { commander } : {}) };
    }),
  };
}

export async function loadTournaments(): Promise<MyTournament[]> {
  const { data, error } = await (await database()).rpc('get_my_player_tournaments');
  if (error) throw error;
  return rows(data)
    .filter((row) => row.status === 'activo')
    .map((row) => ({
      id: String(row.tournament_id),
      name: String(row.name),
    }));
}

/** Participantes y mesa de un torneo; sin definir si ya terminó o la cuenta no está inscrita. */
export async function loadTournament(id: string) {
  const { data, error } = await (
    await database()
  ).rpc('get_my_tournament_table', { p_tournament_id: id });
  if (error) throw error;
  return readTournament(data);
}

/** Envía el resultado de la mesa, o la corrección. Sin conexión o sin sesión, falla. */
export async function sendTableReport({
  table,
  seats,
  draft,
  summary,
  finishedAt,
}: TableReport): Promise<ReportAnswer> {
  const { data, error } = await (
    await database()
  ).rpc('send_table_report', {
    p_pod_id: table.podId,
    p_results: reportResults(
      table,
      seats.map(({ player }) => player),
      draft,
    ),
    p_finished_at: new Date(finishedAt).toISOString(),
    p_summary: summary,
  });
  if (error) throw error;
  return data as ReportAnswer;
}

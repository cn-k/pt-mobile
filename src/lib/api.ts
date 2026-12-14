import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { config } from './config';

// ---- Backend'in döndürdüğü tipler ----

export type UserRef = { id: string; displayName: string };
export type Me = { id: string; email: string | null; displayName: string };

export type Relationship = {
  id: string;
  trainer: UserRef;
  student: UserRef;
  myRole: 'trainer' | 'student';
  status: 'pending' | 'active' | 'rejected' | 'ended';
  initiatedByMe: boolean;
  canRespond: boolean;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
};

export type Invite = { code: string; link: string; expiresAt: string };

export type LocationType = 'gym' | 'online' | 'other';

export type Session = {
  id: string;
  seriesId: string | null;
  startsAt: string;
  endsAt: string;
  status: 'requested' | 'scheduled' | 'completed' | 'cancelled' | 'rejected' | 'no_show';
  location: { type: LocationType; text: string | null };
  trainer: UserRef;
  students: UserRef[];
  myRole: 'trainer' | 'student';
  requestedByMe: boolean;
  canRespond: boolean;
  isSeriesRequest: boolean;
  relationshipId: string | null;
};

export type CreateSessionBody = {
  relationshipId: string;
  startsAt: string;
  durationMinutes: number;
  location: { type: LocationType; text?: string };
  repeatWeekly: boolean;
  repeatUntil?: string;
};

// ---- İstemci ----

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

let tokenProvider: () => Promise<string | null> = async () => null;

export function setTokenProvider(fn: () => Promise<string | null>) {
  tokenProvider = fn;
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await tokenProvider();
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      `Sunucuya ulaşılamadı (${config.apiUrl}). Backend çalışıyor mu, telefon ve bilgisayar aynı ağda mı?`,
      0,
      'network',
    );
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? `Beklenmeyen hata (${response.status})`, response.status, data?.error?.code ?? 'unknown');
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Beklenmeyen bir hata oluştu';
}

// ---- Sorgular ----

const keys = {
  me: ['me'] as const,
  relationships: ['relationships'] as const,
  sessions: ['sessions'] as const,
};

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/api/me') });
}

export function useRelationships() {
  return useQuery({ queryKey: keys.relationships, queryFn: () => api<Relationship[]>('/api/relationships') });
}

export function useSessions(from: Date, to: Date) {
  const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  return useQuery({
    queryKey: [...keys.sessions, 'range', from.toISOString(), to.toISOString()],
    queryFn: () => api<Session[]>(`/api/sessions?${q}`),
  });
}

/** Önümüzdeki 60 gün içinde benim yanıtlamam gereken ders istekleri. */
export function usePendingSessions() {
  return useQuery({
    queryKey: [...keys.sessions, 'pending'],
    queryFn: async () => {
      const from = new Date();
      const to = new Date(from.getTime() + 60 * 24 * 60 * 60 * 1000);
      const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
      const all = await api<Session[]>(`/api/sessions?${q}`);
      return all.filter((s) => s.canRespond);
    },
  });
}

export function useSession(id: string) {
  return useQuery({ queryKey: [...keys.sessions, 'one', id], queryFn: () => api<Session>(`/api/sessions/${id}`) });
}

// ---- Değişiklikler ----

function useInvalidating<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, invalidate: readonly (readonly string[])[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(invalidate.map((key) => qc.invalidateQueries({ queryKey: key }))),
  });
}

export function useUpdateMe() {
  return useInvalidating((displayName: string) => api<Me>('/api/me', { method: 'PATCH', body: { displayName } }), [keys.me, keys.relationships, keys.sessions]);
}

export function useCreateInvite() {
  return useMutation({ mutationFn: () => api<Invite>('/api/invites', { method: 'POST' }) });
}

export function useAcceptInvite() {
  return useInvalidating((code: string) => api<Relationship>('/api/invites/accept', { method: 'POST', body: { code } }), [keys.relationships]);
}

export function useRequestRelationship() {
  return useInvalidating(
    (vars: { email: string; counterpartRole: 'student' | 'trainer' }) =>
      api<Relationship>('/api/relationships', { method: 'POST', body: vars }),
    [keys.relationships],
  );
}

export function useRespondRelationship() {
  return useInvalidating(
    (vars: { id: string; accept: boolean }) =>
      api<Relationship>(`/api/relationships/${vars.id}/respond`, { method: 'POST', body: { accept: vars.accept } }),
    [keys.relationships],
  );
}

export function useEndRelationship() {
  return useInvalidating((id: string) => api<Relationship>(`/api/relationships/${id}/end`, { method: 'POST' }), [keys.relationships, keys.sessions]);
}

export function useCreateSession() {
  return useInvalidating((body: CreateSessionBody) => api<Session[]>('/api/sessions', { method: 'POST', body }), [keys.sessions]);
}

export function useRespondSession() {
  return useInvalidating(
    (vars: { id: string; accept: boolean }) =>
      api<Session[]>(`/api/sessions/${vars.id}/respond`, { method: 'POST', body: { accept: vars.accept } }),
    [keys.sessions],
  );
}

export function useCancelSession() {
  return useInvalidating(
    (vars: { id: string; scope: 'this' | 'following'; reason?: string }) =>
      api<Session[]>(`/api/sessions/${vars.id}/cancel`, { method: 'POST', body: { scope: vars.scope, reason: vars.reason } }),
    [keys.sessions],
  );
}

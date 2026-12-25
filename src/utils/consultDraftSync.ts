import { acknowledgeConsultDraft, type ConsultDraft, type ConsultDraftPayload, type ConsultDraftSyncMetadata } from './consultDraftStorage';

export type ConsultDraftRead = {
  available: boolean;
  eligible?: boolean;
  context?: string;
  draft?: { payload: ConsultDraftPayload; revision: number } | null;
};

export function consultDraftIdentity(appointment: any): string {
  return [appointment?.appointment_id || 0, appointment?.fk_patient_id || appointment?.patient_id || 0,
    appointment?.fk_patient_family_member_id || 0, appointment?.fk_branch_id || 0].join(':');
}

export function isDraftForIdentity(draft: ConsultDraft, identity: string, context?: string): boolean {
  if (draft.sync?.identity && draft.sync.identity !== identity) return false;
  if (context && draft.sync?.context && draft.sync.context !== context) return false;
  // A legacy local entry has no subject generation. Never revive one after an appointment transfer.
  if (context && context.split(':').at(-1) !== '0' && !draft.sync?.context) return false;
  return true;
}

export function resolveConsultDraftOpening(local: ConsultDraft | null, identity: string, context: string,
  serverHasDraft: boolean, localIsMeaningful: boolean, edited: boolean, changed = edited) {
  const matches = !local || isDraftForIdentity(local, identity, context);
  const localPending = matches && Boolean(local && (local.sync ? local.sync.pending : localIsMeaningful));
  const restoreServer = serverHasDraft && (!matches || (!localPending && !edited));
  return { matches, restoreServer, forcePending: matches && !restoreServer && (localPending || changed) };
}

const writerId = globalThis.crypto?.randomUUID?.() || `writer_${Date.now()}_${Math.random().toString(36).slice(2)}`;
let nextSequence = 0;
const QUIET_MS = 5_000;
const MIN_INTERVAL_MS = 15_000;
const MAX_WAIT_MS = 20_000;

type Pending = { snapshot: string; writerId: string; sequence: number };

/** One open form, one latest changed snapshot, one request in flight. Local storage remains the primary immediate save. */
export class ConsultDraftSyncSession {
  private lastSnapshot: string | null = null;
  private pending: Pending | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;
  private lastAttempt = 0;
  private firstDirty = 0;
  private lastChange = 0;
  private retryAt = 0;
  private rateLimitedUntil = 0;
  private retryDelay = MIN_INTERVAL_MS;
  private closed = false;
  private discarded = false;
  private blocked = false;
  private paused = false;
  private hasSnapshot: boolean;

  constructor(private readonly doctorId: string | number, private readonly appointmentId: number,
    private readonly token: string, readonly context: string, readonly identity: string, hasSnapshot = false,
    private readonly restoredMutation?: { writerId: string; sequence: number }) {
    this.hasSnapshot = hasSnapshot;
  }

  observe(payload: ConsultDraftPayload, changed: boolean, restorePending = false): ConsultDraftSyncMetadata {
    const snapshot = JSON.stringify(payload);
    if (this.lastSnapshot !== snapshot) {
      const first = this.lastSnapshot === null;
      this.lastSnapshot = snapshot;
      if (changed || restorePending || this.pending) {
        this.hasSnapshot = true;
        const now = Date.now();
        this.firstDirty ||= now;
        this.lastChange = now;
        const mutation = first && restorePending && this.restoredMutation ? this.restoredMutation : { writerId, sequence: ++nextSequence };
        this.pending = { snapshot, ...mutation };
        this.schedule();
      }
    }
    return this.metadata();
  }

  metadata(): ConsultDraftSyncMetadata {
    return { context: this.context, identity: this.identity, pending: Boolean(this.pending), hasSnapshot: this.hasSnapshot,
      ...(this.pending ? { writerId: this.pending.writerId, sequence: this.pending.sequence } : {}) };
  }

  private clearTimer() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule() {
    this.clearTimer();
    if (!this.pending || this.closed || this.discarded || this.blocked || this.inFlight || this.paused) return;
    const due = Math.max(this.lastAttempt + MIN_INTERVAL_MS, this.retryAt,
      Math.min(this.lastChange + QUIET_MS, this.firstDirty + MAX_WAIT_MS));
    this.timer = setTimeout(() => { void this.send(false); }, Math.max(0, due - Date.now()));
  }

  private async send(keepalive: boolean) {
    this.clearTimer();
    if (!this.pending || this.inFlight || this.discarded || this.blocked || this.paused) return;
    const attempt = this.pending;
    this.inFlight = true;
    this.lastAttempt = Date.now();
    let succeeded = false;
    try {
      const body = JSON.stringify({ context: this.context, writer_id: attempt.writerId, sequence: attempt.sequence, payload: JSON.parse(attempt.snapshot) });
      // The browser's keepalive queue is size-limited. Larger drafts still remain in local storage.
      const response = await fetch(`/api/v1/doctors/consultations/${this.appointmentId}/draft`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` },
        body, keepalive: keepalive && new TextEncoder().encode(body).byteLength < 60_000,
      });
      if (!response.ok) {
        if ([400, 401, 403, 404, 409, 413].includes(response.status)) this.blocked = true;
        if (response.status === 429) {
          const retrySeconds = Number(response.headers.get('Retry-After'));
          this.rateLimitedUntil = Date.now() + Math.max(60_000, Number.isFinite(retrySeconds) ? retrySeconds * 1000 : 0);
          this.retryAt = this.rateLimitedUntil;
        }
        throw new Error('Draft sync unavailable');
      }
      const result = await response.json();
      if (!result.success) throw new Error('Draft sync unavailable');
      succeeded = true;
      this.retryAt = 0;
      this.rateLimitedUntil = 0;
      this.retryDelay = MIN_INTERVAL_MS;
      if (!this.discarded) acknowledgeConsultDraft(this.doctorId, this.appointmentId, attempt.snapshot, this.context, attempt.writerId, attempt.sequence);
      if (this.pending === attempt) this.pending = null;
      if (!this.pending) this.firstDirty = 0;
    } catch {
      this.retryAt = Math.max(this.retryAt, Date.now() + this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, 60_000);
    } finally {
      this.inFlight = false;
      if (this.closed && succeeded && this.pending && this.pending !== attempt) void this.send(true);
      else this.schedule();
    }
  }

  flush() {
    if (Date.now() >= this.rateLimitedUntil) void this.send(true);
  }

  reconnect() {
    if (this.closed || this.discarded || this.blocked) return;
    this.retryAt = this.rateLimitedUntil;
    this.flush();
    this.schedule();
  }

  suspend() {
    this.paused = true;
    this.clearTimer();
  }

  resume() {
    this.paused = false;
    this.schedule();
  }

  close() {
    this.closed = true;
    this.clearTimer();
    this.flush();
  }

  discard() {
    this.discarded = true;
    this.pending = null;
    this.clearTimer();
  }
}

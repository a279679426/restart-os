import { env } from "cloudflare:workers";
import type { Answers, AppState, Diagnosis, EvidenceItem, LifeTask, WeeklyReview, Willingness } from "./types";

type ProfileRow = {
  id: string;
  answers_json: string;
  diagnosis_json: string | null;
  willingness_json: string | null;
};

type TaskRow = { payload_json: string };
type ReviewRow = { payload_json: string };
type AccessProfileRow = { profile_id: string; display_name: string; avatar: "male" | "female" };
type WorkflowDraftRow = { input_json:string; payload_json:string };

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

export async function ensureSchema() {
  const db = env.DB;
  if (!db) throw new Error("D1 database binding DB is unavailable");
  // Production schema changes are applied by versioned Drizzle migrations
  // before the Worker is published. Request handlers only verify the binding.
  return db;
}

export async function createAccessProfile(profileId: string, recoveryHash: string, displayName: string, avatar: "male" | "female") {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  await db.batch([
    db.prepare(`INSERT INTO profiles (id, answers_json, created_at, updated_at)
      VALUES (?, '{}', ?, ?) ON CONFLICT(id) DO NOTHING`).bind(profileId, now, now),
    db.prepare(`INSERT INTO access_profiles (profile_id, recovery_hash, display_name, avatar, created_at, last_seen_at)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(profileId, recoveryHash, displayName, avatar, now, now),
  ]);
}

export async function findAccessProfileByRecovery(recoveryHash: string) {
  const db = await ensureSchema();
  const row = await db.prepare("SELECT profile_id, display_name, avatar FROM access_profiles WHERE recovery_hash = ?")
    .bind(recoveryHash).first<AccessProfileRow>();
  if (!row) return null;
  await db.prepare("UPDATE access_profiles SET last_seen_at = ? WHERE profile_id = ?")
    .bind(new Date().toISOString(), row.profile_id).run();
  return { profileId: row.profile_id, displayName: row.display_name, avatar: row.avatar };
}

export async function consumeRateLimit(subject: string, limit: number, windowSeconds: number) {
  const db = await ensureSchema();
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / windowSeconds);
  const bucket = `${subject}:${window}`;
  const expiresAt = (window + 1) * windowSeconds;
  const row = await db.prepare(`INSERT INTO rate_limits (bucket, count, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count`)
    .bind(bucket, expiresAt).first<{ count: number }>();
  if (Math.random() < 0.02) await db.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now).run();
  return (row?.count ?? limit + 1) <= limit;
}

export class MissingProfileError extends Error {}

export async function hasAccessProfile(profileId: string) {
  const db = await ensureSchema();
  return Boolean(await db.prepare("SELECT 1 FROM access_profiles JOIN profiles ON id = profile_id WHERE profile_id = ?")
    .bind(profileId).first());
}

export async function loadState(profileId: string): Promise<AppState> {
  const db = await ensureSchema();
  const profile = await db.prepare(`SELECT id, answers_json, diagnosis_json, willingness_json
    FROM profiles JOIN access_profiles ON profile_id = id WHERE id = ?`)
    .bind(profileId).first<ProfileRow>();
  if (!profile) throw new MissingProfileError();
  const [rows, reviewRows, pendingReviewRow] = await Promise.all([
    db.prepare("SELECT payload_json FROM tasks WHERE profile_id = ? ORDER BY sort_order, created_at")
      .bind(profileId).all<TaskRow>(),
    db.prepare("SELECT payload_json FROM reviews WHERE profile_id = ? ORDER BY created_at DESC LIMIT 12")
      .bind(profileId).all<ReviewRow>(),
    db.prepare(`SELECT payload_json FROM workflow_drafts WHERE profile_id = ?
      AND kind IN ('review_summary', 'review_recalibrated')
      ORDER BY CASE kind WHEN 'review_recalibrated' THEN 0 ELSE 1 END LIMIT 1`)
      .bind(profileId).first<{ payload_json:string }>(),
  ]);
  const tasks = ((rows.results ?? []) as TaskRow[])
    .map((row: TaskRow) => parseJson<LifeTask>(row.payload_json, null as unknown as LifeTask))
    .filter(Boolean);
  const reviews = ((reviewRows.results ?? []) as ReviewRow[]).map((row) => parseJson<WeeklyReview>(row.payload_json, null as unknown as WeeklyReview)).filter(Boolean);
  const pendingReviewPayload = parseJson<{ review?:WeeklyReview }>(pendingReviewRow?.payload_json ?? null, {});
  return {
    profileId,
    answers: parseJson<Answers>(profile?.answers_json ?? null, {}),
    diagnosis: parseJson<Diagnosis | null>(profile?.diagnosis_json ?? null, null),
    willingness: parseJson<Willingness | null>(profile?.willingness_json ?? null, null),
    tasks,
    completedTaskCount: tasks.filter((task: LifeTask) => task.status === "done").length,
    reviews,
    pendingReview:pendingReviewPayload.review,
    modelConnected: Boolean((env as unknown as Record<string, string | undefined>).MODEL_API_KEY || process.env.MODEL_API_KEY),
  };
}

export async function saveAnswers(profileId: string, answers: Answers) {
  const db = await ensureSchema();
  await db.prepare("UPDATE profiles SET answers_json = ?, updated_at = ? WHERE id = ?")
    .bind(JSON.stringify(answers), new Date().toISOString(), profileId).run();
}

export async function saveAnalysisEvidence(profileId: string, answers: Answers, evidence: EvidenceItem[]) {
  const db = await ensureSchema();
  await db.prepare(`INSERT INTO analysis_drafts (profile_id, answers_json, evidence_json, updated_at)
    VALUES (?, ?, ?, ?) ON CONFLICT(profile_id) DO UPDATE SET answers_json = excluded.answers_json,
    evidence_json = excluded.evidence_json, updated_at = excluded.updated_at`)
    .bind(profileId, JSON.stringify(answers), JSON.stringify(evidence), new Date().toISOString()).run();
}

export async function loadAnalysisEvidence(profileId: string, answers: Answers): Promise<EvidenceItem[] | null> {
  const db = await ensureSchema();
  const row = await db.prepare("SELECT answers_json, evidence_json FROM analysis_drafts WHERE profile_id = ?")
    .bind(profileId).first<{ answers_json:string; evidence_json:string }>();
  if (!row || row.answers_json !== JSON.stringify(answers)) return null;
  const evidence = parseJson<EvidenceItem[]>(row.evidence_json, []);
  return evidence.length ? evidence.slice(0, 30) : null;
}

export async function saveWorkflowDraft(profileId:string, kind:string, input:string, payload:unknown) {
  const db = await ensureSchema();
  await db.prepare(`INSERT INTO workflow_drafts (profile_id, kind, input_json, payload_json, updated_at)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(profile_id, kind) DO UPDATE SET input_json = excluded.input_json,
    payload_json = excluded.payload_json, updated_at = excluded.updated_at`)
    .bind(profileId, kind, input, JSON.stringify(payload), new Date().toISOString()).run();
}

export async function loadWorkflowDraft<T>(profileId:string, kind:string, input:string):Promise<T | null> {
  const db = await ensureSchema();
  const row = await db.prepare("SELECT input_json, payload_json FROM workflow_drafts WHERE profile_id = ? AND kind = ?")
    .bind(profileId, kind).first<WorkflowDraftRow>();
  if (!row || row.input_json !== input) return null;
  return parseJson<T | null>(row.payload_json, null);
}

export async function commitDiagnosisCycle(profileId:string, diagnosis:Diagnosis) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("UPDATE profiles SET diagnosis_json = ?, willingness_json = NULL, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(diagnosis), now, profileId),
    db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM analysis_drafts WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM workflow_drafts WHERE profile_id = ?").bind(profileId),
  ]);
}

export async function commitPlanningCycle(profileId:string, willingness:Willingness, tasks:LifeTask[]) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  const statements = [
    db.prepare("UPDATE profiles SET willingness_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(willingness), now, profileId),
    db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId),
  ];
  tasks.forEach((task,index) => statements.push(db.prepare(`INSERT INTO tasks
    (id, profile_id, payload_json, status, created_at, updated_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(task.id, profileId, JSON.stringify(task), task.status, task.createdAt, now, index)));
  statements.push(db.prepare("DELETE FROM workflow_drafts WHERE profile_id = ?").bind(profileId));
  await db.batch(statements);
}

export async function commitWeeklyReviewCycle(profileId:string, review:WeeklyReview, diagnosis:Diagnosis, tasks:LifeTask[]) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  const statements = [
    db.prepare("INSERT INTO reviews (id, profile_id, payload_json, created_at) VALUES (?, ?, ?, ?)")
      .bind(review.id, profileId, JSON.stringify(review), review.createdAt),
    db.prepare("UPDATE profiles SET diagnosis_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(diagnosis), now, profileId),
    db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId),
  ];
  tasks.forEach((task,index) => statements.push(db.prepare(`INSERT INTO tasks
    (id, profile_id, payload_json, status, created_at, updated_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(task.id, profileId, JSON.stringify(task), task.status, task.createdAt, now, index)));
  statements.push(db.prepare("DELETE FROM workflow_drafts WHERE profile_id = ?").bind(profileId));
  await db.batch(statements);
}

export async function replaceTasks(profileId: string, tasks: LifeTask[]) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  const statements = [db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId)];
  tasks.forEach((task, index) => {
    statements.push(db.prepare(`INSERT INTO tasks (id, profile_id, payload_json, status, created_at, updated_at, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(task.id, profileId, JSON.stringify(task), task.status, task.createdAt, now, index));
  });
  await db.batch(statements);
}

export class StaleTaskError extends Error {}

export async function commitTaskCompletion(profileId: string, task: LifeTask, previous: Diagnosis, next: Diagnosis) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  const payload = JSON.stringify(task);
  const original = JSON.stringify(previous);
  // Both writes are guarded: the model call may have outlived a reset or another submission.
  const [write] = await db.batch([
    db.prepare(`UPDATE tasks SET payload_json = ?, status = 'done', updated_at = ?
      WHERE id = ? AND profile_id = ? AND status = 'todo'
      AND EXISTS (SELECT 1 FROM profiles WHERE id = ? AND diagnosis_json = ?)`)
      .bind(payload, now, task.id, profileId, profileId, original),
    db.prepare(`UPDATE profiles SET diagnosis_json = ?, updated_at = ?
      WHERE id = ? AND diagnosis_json = ?
      AND EXISTS (SELECT 1 FROM tasks WHERE id = ? AND profile_id = ? AND status = 'done' AND payload_json = ?)`)
      .bind(JSON.stringify(next), now, profileId, original, task.id, profileId, payload),
  ]);
  if (!write.meta.changes) throw new StaleTaskError();
}

export async function commitBlockedTask(profileId: string, blocked: LifeTask, repair: LifeTask) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO tasks (id, profile_id, payload_json, status, created_at, updated_at, sort_order)
      SELECT ?, ?, ?, 'todo', ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM tasks WHERE profile_id = ?)
      WHERE EXISTS (SELECT 1 FROM tasks WHERE profile_id = ? AND id = ? AND status = 'todo')`)
      .bind(repair.id, profileId, JSON.stringify(repair), repair.createdAt, now, profileId, profileId, blocked.id),
    db.prepare("UPDATE tasks SET payload_json = ?, status = 'skipped', updated_at = ? WHERE id = ? AND profile_id = ? AND status = 'todo'")
      .bind(JSON.stringify(blocked), now, blocked.id, profileId),
  ]);
  if (!insert.meta.changes) throw new StaleTaskError();
}

export async function updateTask(profileId: string, task: LifeTask) {
  const db = await ensureSchema();
  const write = await db.prepare("UPDATE tasks SET payload_json = ?, status = ?, updated_at = ? WHERE id = ? AND profile_id = ? AND status = 'todo'")
    .bind(JSON.stringify(task), task.status, new Date().toISOString(), task.id, profileId).run();
  if (!write.meta.changes) throw new StaleTaskError();
}

export async function recordActionEvent(profileId: string, eventName: string, metadata: Record<string, string | number | boolean | null> = {}) {
  try {
    const db = await ensureSchema();
    await db.prepare("INSERT INTO action_events (id, profile_id, event_name, metadata_json, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), profileId, eventName, JSON.stringify(metadata), new Date().toISOString()).run();
  } catch (error) {
    // Telemetry must never turn a successful user action into a visible failure.
    console.error("action event write failed", { eventName, error });
  }
}

export async function resetProfile(profileId: string) {
  const db = await ensureSchema();
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("UPDATE profiles SET answers_json = '{}', diagnosis_json = NULL, willingness_json = NULL, updated_at = ? WHERE id = ?").bind(now, profileId),
    db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM reviews WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM action_events WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM analysis_drafts WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM workflow_drafts WHERE profile_id = ?").bind(profileId),
  ]);
}

export async function deleteProfile(profileId: string) {
  const db = await ensureSchema();
  await db.batch([
    db.prepare("DELETE FROM tasks WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM reviews WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM action_events WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM analysis_drafts WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM workflow_drafts WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM access_profiles WHERE profile_id = ?").bind(profileId),
    db.prepare("DELETE FROM profiles WHERE id = ?").bind(profileId),
  ]);
}

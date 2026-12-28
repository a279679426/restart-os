import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: text("id").primaryKey(),
  answersJson: text("answers_json").notNull().default("{}"),
  diagnosisJson: text("diagnosis_json"),
  willingnessJson: text("willingness_json"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull(),
  payloadJson: text("payload_json").notNull(),
  status: text("status").notNull().default("todo"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("tasks_by_profile_order").on(t.profileId, t.sortOrder, t.createdAt)]);

export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull(),
  payloadJson: text("payload_json").notNull(),
  createdAt: text("created_at").notNull(),
}, (t) => [index("reviews_by_profile_date").on(t.profileId, t.createdAt)]);

export const actionEvents = sqliteTable("action_events", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull(),
  eventName: text("event_name").notNull(),
  metadataJson: text("metadata_json").notNull().default("{}"),
  createdAt: text("created_at").notNull(),
}, (t) => [index("events_by_profile").on(t.profileId)]);

export const accessProfiles = sqliteTable("access_profiles", {
  profileId: text("profile_id").primaryKey(),
  recoveryHash: text("recovery_hash").notNull().unique(),
  displayName: text("display_name").notNull(),
  avatar: text("avatar").notNull(),
  createdAt: text("created_at").notNull(),
  lastSeenAt: text("last_seen_at").notNull(),
});

export const rateLimits = sqliteTable("rate_limits", {
  bucket: text("bucket").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (t) => [index("rate_limits_by_expiry").on(t.expiresAt)]);

export const analysisDrafts = sqliteTable("analysis_drafts", {
  profileId: text("profile_id").primaryKey(),
  answersJson: text("answers_json").notNull(),
  evidenceJson: text("evidence_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const workflowDrafts = sqliteTable("workflow_drafts", {
  profileId: text("profile_id").notNull(),
  kind: text("kind").notNull(),
  inputJson: text("input_json").notNull(),
  payloadJson: text("payload_json").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.profileId, table.kind] }),
]);

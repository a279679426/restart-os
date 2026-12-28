CREATE TABLE IF NOT EXISTS `access_profiles` (
	`profile_id` text PRIMARY KEY NOT NULL,
	`recovery_hash` text NOT NULL,
	`display_name` text NOT NULL,
	`avatar` text NOT NULL,
	`created_at` text NOT NULL,
	`last_seen_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `access_profiles_recovery_hash_unique` ON `access_profiles` (`recovery_hash`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `analysis_drafts` (
	`profile_id` text PRIMARY KEY NOT NULL,
	`answers_json` text NOT NULL,
	`evidence_json` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `rate_limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `workflow_drafts` (
	`profile_id` text NOT NULL,
	`kind` text NOT NULL,
	`input_json` text NOT NULL,
	`payload_json` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`profile_id`, `kind`)
);

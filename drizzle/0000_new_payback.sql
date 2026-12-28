CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`answers_json` text DEFAULT '{}' NOT NULL,
	`diagnosis_json` text,
	`willingness_json` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`status` text DEFAULT 'todo' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);

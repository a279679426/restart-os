CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` text NOT NULL
);

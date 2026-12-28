CREATE INDEX `events_by_profile` ON `action_events` (`profile_id`);--> statement-breakpoint
CREATE INDEX `rate_limits_by_expiry` ON `rate_limits` (`expires_at`);--> statement-breakpoint
CREATE INDEX `reviews_by_profile_date` ON `reviews` (`profile_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `tasks_by_profile_order` ON `tasks` (`profile_id`,`sort_order`,`created_at`);
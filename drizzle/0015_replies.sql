CREATE TABLE `guest_reply` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`name` text NOT NULL,
	`status` text NOT NULL,
	`days` text,
	`comment` text DEFAULT '' NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_reply_token_hash_unique` ON `guest_reply` (`token_hash`);--> statement-breakpoint
CREATE INDEX `guest_reply_event_idx` ON `guest_reply` (`event_id`);--> statement-breakpoint
ALTER TABLE `registration` ADD `days` text;
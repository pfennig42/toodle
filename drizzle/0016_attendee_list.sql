ALTER TABLE `event` ADD `attendee_visibility` text DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE `guest_reply` ADD `show_in_list` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `registration` ADD `show_in_list` integer DEFAULT true NOT NULL;
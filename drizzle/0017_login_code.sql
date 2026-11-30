ALTER TABLE `login_token` ADD `code_hash` text;--> statement-breakpoint
ALTER TABLE `login_token` ADD `code_attempts` integer DEFAULT 0 NOT NULL;
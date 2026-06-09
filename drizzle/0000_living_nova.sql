CREATE TABLE `active_question_state` (
	`id` integer PRIMARY KEY NOT NULL,
	`question_id` integer,
	`version` integer DEFAULT 0 NOT NULL,
	`question_payload_json` text,
	`accepting_responses` integer DEFAULT false NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "active_question_state_singleton" CHECK("active_question_state"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE `admin_audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` integer,
	`metadata_json` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`prompt` text NOT NULL,
	`description` text,
	`type` text NOT NULL,
	`options_json` text,
	`settings_json` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`deployed_at` text,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX `questions_status_idx` ON `questions` (`status`);--> statement-breakpoint
CREATE INDEX `questions_updated_at_idx` ON `questions` (`updated_at`);--> statement-breakpoint
CREATE TABLE `response_option_counts` (
	`question_id` integer NOT NULL,
	`option_key` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`question_id`, `option_key`),
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `responses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` integer NOT NULL,
	`client_id` text NOT NULL,
	`kiosk_id` text,
	`answer_json` text NOT NULL,
	`user_agent` text,
	`ip_hash` text,
	`submitted_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `responses_question_client_unique` ON `responses` (`question_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `responses_question_id_idx` ON `responses` (`question_id`);--> statement-breakpoint
CREATE INDEX `responses_submitted_at_idx` ON `responses` (`submitted_at`);
--> statement-breakpoint
INSERT INTO `active_question_state` (
	`id`,
	`question_id`,
	`version`,
	`question_payload_json`,
	`accepting_responses`
) VALUES (1, NULL, 0, NULL, false);

CREATE TABLE IF NOT EXISTS `library_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`school_id` text NOT NULL,
	`student_id` text NOT NULL,
	`book_id` text NOT NULL,
	`class_id` text,
	`requested_at` integer NOT NULL,
	`status` text DEFAULT 'Pending' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`book_id`) REFERENCES `library_books`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `library_requests_school_student_book_uq` ON `library_requests` (`school_id`,`student_id`,`book_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `library_requests_school_status_idx` ON `library_requests` (`school_id`,`status`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `library_fines` (
	`id` text PRIMARY KEY NOT NULL,
	`school_id` text NOT NULL,
	`loan_id` text NOT NULL,
	`student_id` text NOT NULL,
	`amount` integer DEFAULT 0 NOT NULL,
	`reason` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'unpaid' NOT NULL,
	`created_at` integer NOT NULL,
	`paid_at` integer,
	FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`loan_id`) REFERENCES `library_loans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `library_fines_school_loan_idx` ON `library_fines` (`school_id`,`loan_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `library_fines_school_status_idx` ON `library_fines` (`school_id`,`status`);

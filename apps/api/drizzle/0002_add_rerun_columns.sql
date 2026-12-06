ALTER TABLE `runs` ADD `rerun_of_run_id` text REFERENCES runs(id);--> statement-breakpoint
ALTER TABLE `runs` ADD `rerun_scope` text;
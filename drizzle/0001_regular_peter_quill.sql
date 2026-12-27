CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`set_id` text NOT NULL,
	`subset_id` text NOT NULL,
	`player_id` text NOT NULL,
	`card_number` text NOT NULL,
	`team` text NOT NULL,
	`is_rookie` integer DEFAULT false NOT NULL,
	`front_image_key` text,
	`back_image_key` text,
	FOREIGN KEY (`set_id`) REFERENCES `sets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subset_id`) REFERENCES `subsets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cards_subset_number_idx` ON `cards` (`subset_id`,`card_number`);--> statement-breakpoint
CREATE INDEX `cards_setId_idx` ON `cards` (`set_id`);--> statement-breakpoint
CREATE INDEX `cards_playerId_idx` ON `cards` (`player_id`);--> statement-breakpoint
CREATE TABLE `pack_formats` (
	`id` text PRIMARY KEY NOT NULL,
	`set_id` text NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`set_id`) REFERENCES `sets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pack_formats_set_slug_idx` ON `pack_formats` (`set_id`,`slug`);--> statement-breakpoint
CREATE TABLE `parallel_odds` (
	`id` text PRIMARY KEY NOT NULL,
	`parallel_id` text NOT NULL,
	`pack_format_id` text NOT NULL,
	`odds_text` text NOT NULL,
	`odds_denominator` integer NOT NULL,
	FOREIGN KEY (`parallel_id`) REFERENCES `parallels`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pack_format_id`) REFERENCES `pack_formats`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parallel_odds_parallel_pack_idx` ON `parallel_odds` (`parallel_id`,`pack_format_id`);--> statement-breakpoint
CREATE TABLE `parallels` (
	`id` text PRIMARY KEY NOT NULL,
	`subset_id` text NOT NULL,
	`name` text NOT NULL,
	`print_run` integer,
	`color_hex` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`subset_id`) REFERENCES `subsets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parallels_subset_name_idx` ON `parallels` (`subset_id`,`name`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_slug_unique` ON `players` (`slug`);--> statement-breakpoint
CREATE TABLE `sets` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`season` text NOT NULL,
	`manufacturer` text NOT NULL,
	`sport` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sets_slug_unique` ON `sets` (`slug`);--> statement-breakpoint
CREATE TABLE `subsets` (
	`id` text PRIMARY KEY NOT NULL,
	`set_id` text NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	FOREIGN KEY (`set_id`) REFERENCES `sets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subsets_set_slug_idx` ON `subsets` (`set_id`,`slug`);--> statement-breakpoint
CREATE TABLE `user_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`card_id` text NOT NULL,
	`parallel_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parallel_id`) REFERENCES `parallels`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `user_cards_userId_idx` ON `user_cards` (`user_id`);--> statement-breakpoint
CREATE INDEX `user_cards_user_card_parallel_idx` ON `user_cards` (`user_id`,`card_id`,`parallel_id`);
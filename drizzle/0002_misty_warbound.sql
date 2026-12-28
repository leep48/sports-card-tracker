CREATE TABLE `card_variant_images` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`parallel_id` text NOT NULL,
	`front_thumb_key` text,
	`front_image_key` text,
	`back_thumb_key` text,
	`back_image_key` text,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parallel_id`) REFERENCES `parallels`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `card_variant_images_card_parallel_idx` ON `card_variant_images` (`card_id`,`parallel_id`);--> statement-breakpoint
CREATE INDEX `card_variant_images_cardId_idx` ON `card_variant_images` (`card_id`);--> statement-breakpoint
ALTER TABLE `cards` DROP COLUMN `front_image_key`;--> statement-breakpoint
ALTER TABLE `cards` DROP COLUMN `back_image_key`;
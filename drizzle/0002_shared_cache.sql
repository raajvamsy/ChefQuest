CREATE TABLE "ai_usage" (
	"actor" text NOT NULL,
	"day" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_usage_actor_day_pk" PRIMARY KEY("actor","day")
);
--> statement-breakpoint
ALTER TABLE "search_cache" ADD COLUMN "kind" text DEFAULT 'search' NOT NULL;--> statement-breakpoint
ALTER TABLE "search_cache" ADD COLUMN "diets" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "search_cache" ADD COLUMN "hits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "search_cache" ADD COLUMN "last_used_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE INDEX "search_cache_kind_diets" ON "search_cache" USING btree ("kind","diets");
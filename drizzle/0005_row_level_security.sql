-- Supabase exposes the public schema through its Data API. ChefQuest only talks to the database
-- from its own server (as the table owner, which RLS does not restrict), so turning RLS on with
-- no policies keeps every table closed to that API. Safe to run more than once.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "recipes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "search_cache" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "saves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "collections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "collection_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cook_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "grocery_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "meal_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "photo_cache" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "dish_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "recipe_translations" ENABLE ROW LEVEL SECURITY;

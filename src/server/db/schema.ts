import {
  pgTable, text, integer, boolean, timestamp, jsonb, uuid, primaryKey, index, real,
} from "drizzle-orm/pg-core";

export type Diet = "veg" | "egg" | "non-veg";
export type Difficulty = "Easy" | "Medium" | "Hard";

export type Ingredient = {
  item: string;
  /** Amount as a number for scaling, when the quantity is countable or measured. */
  amount?: number | null;
  unit?: string | null;
  /** Free-text quantity as written ("a pinch", "to taste"). Used when amount is missing. */
  note?: string | null;
  aisle?: Aisle;
};

export type Aisle = "Vegetables & fruit" | "Dairy & eggs" | "Meat & fish" | "Grains & flours" | "Spices & masalas" | "Oils & condiments" | "Other";

export type Step = {
  text: string;
  /** Indexes into the recipe's ingredients used in this step. */
  uses?: number[];
  timerSeconds?: number | null;
  timerLabel?: string | null;
  /** True when a photo check is useful (doneness, colour, texture). */
  visualCheck?: boolean;
};

export type Nutrition = { calories: number; protein: number; carbs: number; fat: number };

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  picture: text("picture"),
  diet: text("diet").$type<Diet>(),
  cuisines: jsonb("cuisines").$type<string[]>().notNull().default([]),
  language: text("language").notNull().default("en"),
  skill: text("skill").$type<"new" | "home" | "confident">(),
  onboarded: boolean("onboarded").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const recipes = pgTable("recipes", {
  id: text("id").primaryKey(), // slug
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  cuisine: text("cuisine").notNull().default(""),
  diet: text("diet").$type<Diet>().notNull().default("veg"),
  timeMinutes: integer("time_minutes").notNull().default(30),
  difficulty: text("difficulty").$type<Difficulty>().notNull().default("Easy"),
  servings: integer("servings").notNull().default(2),
  ingredients: jsonb("ingredients").$type<Ingredient[]>().notNull().default([]),
  steps: jsonb("steps").$type<Step[]>().notNull().default([]),
  equipment: jsonb("equipment").$type<string[]>().notNull().default([]),
  tips: jsonb("tips").$type<string[]>().notNull().default([]),
  nutrition: jsonb("nutrition").$type<Nutrition | null>(),
  imageUrl: text("image_url"),
  imageCredit: text("image_credit"),
  imageQuery: text("image_query"),
  /** "summary" rows only have the card fields; details are generated on first open. */
  /** Set when the recipe was made for what someone has: details must stick to these. */
  pantry: jsonb("pantry").$type<{ ingredients: string[]; utensils: string[]; maxMinutes: number | null; uses?: string[] } | null>(),
  detailLevel: text("detail_level").$type<"summary" | "full">().notNull().default("summary"),
  source: text("source").$type<"seed" | "ai">().notNull().default("ai"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("recipes_title_idx").on(t.title)]);

/** Shared by every user: one row per normalised search or ingredient combination. */
export const searchCache = pgTable("search_cache", {
  key: text("key").primaryKey(),
  recipeIds: jsonb("recipe_ids").$type<string[]>().notNull(),
  correctedQuery: text("corrected_query"),
  kind: text("kind").notNull().default("search"),
  diets: text("diets").notNull().default(""),
  hits: integer("hits").notNull().default(0),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("search_cache_kind_diets").on(t.kind, t.diets)]);

/** New AI requests per person per day, to keep within the free limits. */
export const aiUsage = pgTable("ai_usage", {
  actor: text("actor").notNull(),
  day: text("day").notNull(),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.actor, t.day] })]);

export const saves = pgTable("saves", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.recipeId] })]);

export const collections = pgTable("collections", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const collectionItems = pgTable("collection_items", {
  collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.collectionId, t.recipeId] })]);

export const cookSessions = pgTable("cook_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  servings: integer("servings").notNull(),
  currentStep: integer("current_step").notNull().default(0),
  status: text("status").$type<"cooking" | "done" | "stopped">().notNull().default("cooking"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [index("cook_sessions_user_idx").on(t.userId)]);

export const groceryItems = pgTable("grocery_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  amount: real("amount"),
  unit: text("unit"),
  note: text("note"),
  aisle: text("aisle").$type<Aisle>().notNull().default("Other"),
  recipeId: text("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
  checked: boolean("checked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("grocery_user_idx").on(t.userId)]);

export const mealLogs = pgTable("meal_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  servingsEaten: real("servings_eaten").notNull().default(1),
  calories: real("calories").notNull().default(0),
  protein: real("protein").notNull().default(0),
  carbs: real("carbs").notNull().default(0),
  fat: real("fat").notNull().default(0),
  cookedAt: timestamp("cooked_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("meal_logs_user_idx").on(t.userId)]);

/** Pexels searches already made, shared by everyone. An empty url means nothing was found. */
export const photoCache = pgTable("photo_cache", {
  query: text("query").primaryKey(),
  url: text("url").notNull(),
  credit: text("credit").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Photos people take of what they cooked. Private to them. */
export const dishPhotos = pgTable("dish_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
  contentType: text("content_type").notNull(),
  width: integer("width"),
  height: integer("height"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("dish_photos_user_idx").on(t.userId, t.createdAt)]);

/**
 * A recipe written in another language. The English row in recipes stays the one shared key,
 * so every language reuses the same cached dishes; only the words are stored here.
 */
export const recipeTranslations = pgTable("recipe_translations", {
  recipeId: text("recipe_id").notNull().references(() => recipes.id, { onDelete: "cascade" }),
  lang: text("lang").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  /** Same order as the English ingredients; only the names. */
  ingredientNames: jsonb("ingredient_names").$type<string[]>(),
  /** Same order as the English steps. */
  steps: jsonb("steps").$type<{ text: string; timerLabel?: string | null }[]>(),
  tips: jsonb("tips").$type<string[]>(),
  equipment: jsonb("equipment").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.recipeId, t.lang] })]);

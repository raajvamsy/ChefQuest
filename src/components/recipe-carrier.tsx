"use client";
import { useEffect } from "react";
import { carryKey, type CarriedRecipe } from "@/lib/carry";

/** Keeps the recipes on screen in this tab, so the next page can restore them if its server copy hasn't seen them. */
export function RecipeCarrier({ recipes }: { recipes: CarriedRecipe[] }) {
  useEffect(() => {
    for (const r of recipes) {
      try {
        const old = sessionStorage.getItem(carryKey(r.id));
        // Never replace a full recipe with a shorter card.
        if (old && JSON.parse(old).detailLevel === "full" && r.detailLevel !== "full") continue;
        sessionStorage.setItem(carryKey(r.id), JSON.stringify(r));
      } catch {}
    }
  }, [recipes]);
  return null;
}

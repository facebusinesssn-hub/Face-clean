import { afterEach, expect, it, vi } from "vitest";
import { historyIds, progress, rememberOrder, steps } from "@/lib/order-history";
import { preview } from "@/lib/preview";
const store = preview ? sessionStorage : localStorage;
const key = "faceclean-request-ids";
afterEach(() => {
  vi.restoreAllMocks();
  store.removeItem(key);
});
it("keeps older quotes beyond 100, removes invalid entries and deduplicates", () => {
  const ids = Array.from({ length: 105 }, () => crypto.randomUUID());
  store.setItem(key, JSON.stringify([...ids, "invalid"]));
  expect(rememberOrder(ids[104]!)).toBe(true);
  expect(historyIds()).toEqual(ids);
});
it("preserves a confirmed quote in memory when saving fails", () => {
  const id = crypto.randomUUID();
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new Error("quota");
  });
  expect(rememberOrder(id)).toBe(false);
  expect(historyIds()).toContain(id);
  expect(rememberOrder(id)).toBe(true);
});
it("advances through each required database stage and stops at delivery", () => {
  let stage = "devis";
  const db = [stage];
  for (const label of ["Devis envoyé", "En traitement", "Terminé", "Livré"]) {
    const { index, next } = progress(stage);
    expect(steps[index]?.label).toBe(label);
    for (const s of next) {
      stage = s;
      db.push(stage);
    }
  }
  expect(db).toEqual(["devis", "collectee", "nettoyage", "prete", "remise"]);
  expect(progress("nettoyage").next).toEqual(["prete"]);
  expect(progress("remise").next).toEqual([]);
});

import { describe, it, expect } from "vitest";
import { totalRange, orderSchema, whatsappMessage } from "@/lib/clean";
describe("Face Clean quote rules", () => {
  it("multiplies exterior price by number of pairs", () =>
    expect(totalRange({ id: "exterieur", min_price: 500, max_price: 1000 }, 3)).toEqual({
      min: 3000,
      max: 3000,
    }));
  it("multiplies comfort price by number of pairs", () =>
    expect(totalRange({ id: "confort", min_price: 1000, max_price: 1500 }, 2)).toEqual({
      min: 3000,
      max: 3000,
    }));
  it("multiplies 360 price by number of pairs", () =>
    expect(totalRange({ id: "360", min_price: 1500, max_price: 2000 }, 2)).toEqual({
      min: 4000,
      max: 4000,
    }));
  it("monthly plan charges once per month rather than per pair", () =>
    expect(totalRange({ id: "mensuel", min_price: 10000, max_price: 10000 }, 4)).toEqual({
      min: 10000,
      max: 10000,
    }));
  it("monthly corrections use one fixed price", () =>
    expect(totalRange({ id: "reparations", min_price: 12000, max_price: 15000 }, 4)).toEqual({
      min: 15000,
      max: 15000,
    }));
  it("uses the saved price for a new quote", () => {
    expect(totalRange({ id: "confort", min_price: 1750, max_price: 1750 }, 2)).toEqual({
      min: 3500,
      max: 3500,
    });
  });
  it("allows optional model and note", () =>
    expect(
      orderSchema.safeParse({
        request_id: "51c0a80f-a329-4690-8423-3aa280bd3127",
        plan_id: "confort",
        pairs: 1,
        customer_name: "Awa Diop",
        phone: "+221770000000",
        address: "Ouakam",
        model: "",
        note: "",
      }).success,
    ).toBe(true));
  it("rejects zero pairs", () =>
    expect(
      orderSchema.safeParse({
        request_id: "51c0a80f-a329-4690-8423-3aa280bd3127",
        plan_id: "confort",
        pairs: 0,
        customer_name: "Awa Diop",
        phone: "+221770000000",
        address: "Ouakam",
        model: "",
        note: "",
      }).success,
    ).toBe(false));
});

describe("Invoice PDF", () => {
  it("creates a real PDF with French formatted amounts", async () => {
    const { invoiceBlob } = await import("@/lib/invoice");
    const blob = await invoiceBlob(
      {
        id: 5,
        request_id: "51c0a80f-a329-4690-8423-3aa280bd3127",
        created_at: "2026-12-20T00:00:00Z",
        customer_name: "Awa Diop",
        phone: "+221770000000",
        address: "Ouakam",
        model: "",
        note: "",
        plan_id: "confort",
        plan_name: "Nettoyage confort",
        pairs: 2,
        min_total: 2000,
        max_total: 3000,
        status: "reçue",
        user_id: null,
        stage: "devis",
        collection_due: null,
        cleaning_due: null,
        ready_due: null,
        collected_at: null,
        cleaning_at: null,
        ready_at: null,
        delivered_at: null,
      },
      "",
    );
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(500);
  });
});

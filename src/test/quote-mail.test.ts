import { Blob } from "node:buffer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Order } from "@/lib/clean";
import { deliverQuote } from "@/lib/quote-mail.server";

const storage = vi.hoisted(() => ({ list: vi.fn(), upload: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => storage } },
}));
const order = {
  id: 17,
  created_at: "2026-12-20T00:00:00Z",
  plan_name: "Confort",
  min_total: 1500,
  max_total: 1500,
  model: "Sneakers",
  customer_name: "Test 👟",
  address: "Dakar",
  phone: "000000000",
  note: "Test",
  status: "test",
  pairs: 1,
} as Order;
const send = vi.fn();
const success = { ok: true, json: async () => ({ id: "fakeid" }) };
beforeEach(() => {
  vi.stubGlobal("Blob", Blob);
  vi.stubGlobal("fetch", send);
  vi.stubEnv("RESEND_API_KEY", "test-only");
  vi.stubEnv("FACE_CLEAN_FROM", "");
  storage.list.mockResolvedValue({ data: [] });
  storage.upload.mockResolvedValue({ error: null });
  send.mockResolvedValue(success);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("does not transmit customer details without a key", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  expect(await deliverQuote(order, true)).toBe("off");
  expect(send).not.toHaveBeenCalled();
});
it("sends a PDF to the fixed inbox and records only the receipt", async () => {
  expect(await deliverQuote(order, true)).toBe("accepted");
  expect(storage.list).not.toHaveBeenCalled();
  const body = JSON.parse(send.mock.calls[0]![1].body);
  expect(body.to).toEqual(["facebusiness.sn@gmail.com"]);
  expect(body.text).toContain("Confort");
  expect(Buffer.from(body.attachments[0].content, "base64").toString("ascii", 0, 5)).toBe("%PDF-");
  expect(storage.upload.mock.calls[0]![1]).toBe('{"id":"fakeid"}');
});
it("skips an existing receipt", async () => {
  storage.list.mockResolvedValue({ data: [{ name: "17.json" }] });
  expect(await deliverQuote(order)).toBe("accepted");
  expect(send).not.toHaveBeenCalled();
});
it("leaves a refused notification available for retry", async () => {
  send.mockResolvedValue({ ok: false, status: 403 });
  expect(await deliverQuote(order)).toBe("rejected");
  expect(storage.upload).not.toHaveBeenCalled();
});
it("retries a timeout with the same payload and key", async () => {
  send.mockRejectedValueOnce(new Error("timeout"));
  expect(await deliverQuote(order)).toBe("accepted");
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0]![1].body).toBe(send.mock.calls[1]![1].body);
  for (const [, req] of send.mock.calls)
    expect(req.headers["Idempotency-Key"]).toBe("faceclean/quote/17");
});
it("embeds the logo in the attachment without a remote logo URL", async () => {
  expect(await deliverQuote(order, true)).toBe("accepted");
  const msg = JSON.parse(send.mock.calls[0]![1].body);
  const pdf = Buffer.from(msg.attachments[0].content, "base64");
  expect(pdf.toString("latin1")).toContain("/Subtype /Image");
  expect(send).toHaveBeenCalledTimes(1);
});

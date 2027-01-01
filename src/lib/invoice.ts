import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { priceRange, type Order } from "./clean";

declare const __FACE_CLEAN_PNG__: string;
const ink = rgb(0.065, 0.065, 0.065),
  orange = rgb(254 / 255, 160 / 255, 26 / 255);
const grey = rgb(0.36, 0.35, 0.33),
  milk = rgb(0.969, 0.965, 0.95),
  white = rgb(1, 1, 1);
const clean = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\s\u00a0]+/gu, " ")
    .replace(/[^\x20-\x7e\xa1-\xffŒœ–—’‘…]/gu, "?")
    .trim();

export async function invoiceBlob(o: Order, logo: string) {
  const pdf = await PDFDocument.create();
  const date = new Date(o.created_at);
  pdf.setCreationDate(date);
  pdf.setModificationDate(date);
  pdf.setTitle("Face Clean · Devis " + o.id);
  pdf.setAuthor("Face Clean");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let mark = await pdf.embedPng(__FACE_CLEAN_PNG__);
  if (logo && typeof window !== "undefined") {
    try {
      const bytes = await fetch(logo).then((r) => r.arrayBuffer());
      mark =
        new Uint8Array(bytes)[0] === 137 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    } catch {
      /* Keep the bundled logo for unavailable or unsupported images. */
    }
  }
  let page = pdf.addPage([595, 842]);
  function box(x: number, y: number, width: number, height: number, color = ink) {
    page.drawRectangle({ x, y: 842 - y - height, width, height, color });
  }
  function label(
    s: string,
    x: number,
    y: number,
    size = 12,
    strong = false,
    color = ink,
    right = false,
  ) {
    const font = strong ? bold : regular;
    const text = clean(s);
    page.drawText(text, {
      x: right ? x - font.widthOfTextAtSize(text, size) : x,
      y: 842 - y,
      font,
      size,
      color,
    });
  }
  function lines(value: string, width: number, size: number, strong = false) {
    const font = strong ? bold : regular;
    const out: string[] = [];
    let line = "";
    for (const word of clean(value).split(" ")) {
      if (line && font.widthOfTextAtSize(line + " " + word, size) > width) {
        out.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const ch of word) {
        if (font.widthOfTextAtSize(line + ch, size) > width) {
          out.push(line);
          line = "";
        }
        line += ch;
      }
    }
    return [...out, line];
  }
  const ref = String(o.id).padStart(5, "0");
  function frame() {
    box(0, 0, 595, 7, orange);
    const size = mark.scaleToFit(173, 58);
    page.drawImage(mark, { x: 40, y: 771 - size.height / 2, ...size });
    label(o.status === "test" ? "DEVIS TEST" : "DEVIS", 553, 69, 30, true, ink, true);
    label(
      "N° " + ref + "   /   " + date.toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" }),
      553,
      92,
      11,
      true,
      grey,
      true,
    );
    box(42, 128, 511, 1, ink);
    box(42, 777, 511, 1, ink);
    box(42, 799, 9, 9, orange);
    label("FACE CLEAN   /   DAKAR", 59, 807, 10, true);
    label("facebusiness.sn@gmail.com", 553, 807, 11, false, ink, true);
  }
  frame();
  let y = 164;
  function space(h: number) {
    if (y + h <= 754) return;
    page = pdf.addPage([595, 842]);
    frame();
    y = 164;
  }
  function paragraph(value: string, width: number, size = 12, strong = false, x = 42) {
    for (const line of lines(value, width, size, strong)) {
      space(size + 6);
      label(line, x, y, size, strong);
      y += size + 6;
    }
  }
  label("CLIENT", 42, y, 10, true, grey);
  label("TÉLÉPHONE / WHATSAPP", 553, y, 10, true, grey, true);
  label(o.phone, 553, y + 25, 13, true, ink, true);
  y += 25;
  paragraph(o.customer_name, 302, 16, true);
  y += 10;
  label("ADRESSE DE COLLECTE", 42, y, 10, true, grey);
  y += 21;
  paragraph(o.address, 500);
  y += 25;
  const planLines = lines(o.plan_name, 244, 14, true);
  const amount = priceRange(o.min_total, o.max_total);
  const row = Math.max(68, 32 + planLines.length * 20);
  space(row + 134);
  box(42, y, 511, 36);
  label("FORFAIT", 58, y + 23, 10, true, white);
  label("PAIRES", 355, y + 23, 10, true, white, true);
  label("MONTANT", 536, y + 23, 10, true, white, true);
  y += 36;
  box(42, y, 511, row, milk);
  planLines.forEach((s, i) =>
    label(s, 58, y + row / 2 + 5 + (i - (planLines.length - 1) / 2) * 20, 14, true),
  );
  label(String(o.pairs), 355, y + row / 2 + 5, 14, true, ink, true);
  label(amount, 536, y + row / 2 + 5, amount.length > 19 ? 9 : 12, true, ink, true);
  y += row;
  box(42, y, 511, 72, orange);
  label("TOTAL INDICATIF", 58, y + 41, 13, true);
  label(
    amount,
    536,
    y + 44,
    Math.min(26, 300 / bold.widthOfTextAtSize(clean(amount), 1)),
    true,
    ink,
    true,
  );
  y += 94;
  label("Le prix final dépend de la paire et de son état.", 42, y, 11, false, grey);
  y += 48;
  for (const [title, value] of [
    ["MARQUE / MODÈLE", o.model],
    ["NOTE DU CLIENT", o.note],
  ] as const) {
    if (!value?.trim()) continue;
    space(42);
    box(42, y - 9, 4, 10, orange);
    label(title, 54, y, 10, true, grey);
    y += 23;
    paragraph(value, 495);
    y += 20;
  }
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}
export function downloadInvoice(blob: Blob, id: number) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Face-Clean-facture-${id}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

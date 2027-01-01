import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Order } from "./clean";
import { priceRange } from "./clean";
export async function invoiceBlob(o: Order, logo: string) {
  const pdf = await PDFDocument.create();
  // Keep the attached PDF identical across retries of the same quote.
  pdf.setCreationDate(new Date(o.created_at));
  pdf.setModificationDate(new Date(o.created_at));
  const page = pdf.addPage([595, 842]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const dark = rgb(0.08, 0.08, 0.07),
    yellow = rgb(0.98, 0.84, 0.05);
  page.drawRectangle({ x: 0, y: 720, width: 595, height: 122, color: dark });
  if (logo) {
    try {
      const bytes = await fetch(logo).then((r) => r.arrayBuffer());
      const image = logo.toLowerCase().includes(".png")
        ? await pdf.embedPng(bytes)
        : await pdf.embedJpg(bytes);
      const size = image.scaleToFit(100, 100);
      page.drawRectangle({ x: 32, y: 731, width: 100, height: 100, color: rgb(1, 1, 1) });
      page.drawImage(image, {
        x: 32 + (100 - size.width) / 2,
        y: 731 + (100 - size.height) / 2,
        ...size,
      });
    } catch {
      /* Wordmark remains visible if image cannot be embedded. */
    }
  }
  const text = (t: string, x: number, y: number, size = 11, strong = false, color = dark) =>
    page.drawText(
      t.replace(/[\u202f\u00a0]/g, " ").replace(/[^\u0020-\u00ff\u2013\u2014\u2018\u2019]/g, "?"),
      { x, y, size, font: strong ? bold : regular, color },
    );
  text("FACE CLEAN", logo ? 145 : 42, 782, 26, true, yellow);
  text("Dakar, Sénégal", logo ? 145 : 42, 758, 11, false, rgb(1, 1, 1));
  text(`${o.status==="test" ? "TEST" : "FACTURE"} / DEVIS N° ${o.id}`, 42, 673, 20, true);
  text(new Date(o.created_at).toLocaleDateString("fr-FR"), 42, 650);
  const wrap = (value: string, y: number) => {
    const words = value.replace(/[^\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018\u2019]/gu, " ").replace(/[\r\n]+/g, " ").split(" ");
    let line = "";
    for (const word of words) {
      if (regular.widthOfTextAtSize(`${line} ${word}`, 11) > 490) {
        text(line, 42, y);
        y -= 17;
        line = word;
      } else line += `${line ? " " : ""}${word}`;
    }
    if (line) {
      text(line, 42, y);
      y -= 17;
    }
    return y;
  };
  let y = 605;
  for (const v of [
    `Client : ${o.customer_name}`,
    `WhatsApp : ${o.phone}`,
    `Adresse : ${o.address}`,
    `Marque / modèle : ${o.model || "Non précisé"}`,
  ]) {
    y = wrap(v, y) - 10;
  }
  page.drawLine({
    start: { x: 42, y: y - 8 },
    end: { x: 553, y: y - 8 },
    thickness: 1,
    color: rgb(0.85, 0.85, 0.85),
  });
  y -= 42;
  y = wrap(`Formule : ${o.plan_name}`, y) - 12;
  text(`Nombre de paires : ${o.pairs}`, 42, y);
  y -= 55;
  page.drawRectangle({ x: 42, y: y - 15, width: 511, height: 55, color: yellow });
  text(`TOTAL INDICATIF : ${priceRange(o.min_total, o.max_total)}`, 56, y + 7, 16, true);
  y -= 55;
  text("Le prix final dépend de la paire et de son état.", 42, y, 10);
  if (o.note) y = wrap(`Note : ${o.note.slice(0, 350)}`, y - 32);
  text("facebusiness.sn@gmail.com", 42, 75);
  text("Face Clean — Un service Face Business", 42, 55, 10);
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

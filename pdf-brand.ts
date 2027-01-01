import { readFileSync } from "node:fs";

// Embed the site's own PNG in both builds. No HTTP access is needed on Vercel.
export const pdfBrand = {
  __FACE_CLEAN_PNG__: JSON.stringify(
    readFileSync("public/images/logo-face-clean-1080.png").toString("base64"),
  ),
};

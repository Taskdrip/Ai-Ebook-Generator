import { Router } from "express";
import { db } from "@workspace/db";
import { ebookTable, ebookPagesTable } from "@workspace/db";
import { asc } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import JSZip from "jszip";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageBreak,
  ImageRun,
} from "docx";
import path from "path";
import fs from "fs";

const router = Router();

/** Strip redundant "Audit N: " / "Audit N — " prefix already baked into stored titles */
function cleanTitle(title: string, chapterNumber: number | string | null | undefined): string {
  if (!chapterNumber) return title;
  return title.replace(new RegExp(`^Audit\\s+${chapterNumber}\\s*[:\\u2014\\u2013\\-]+\\s*`, "i"), "").trim();
}

async function getEbookData() {
  const [ebook] = await db.select().from(ebookTable).limit(1);
  const pages = await db
    .select()
    .from(ebookPagesTable)
    .orderBy(asc(ebookPagesTable.sortOrder));
  return { ebook, pages };
}

/** Resolve an image URL (relative /api/uploads/... or absolute) to a local file Buffer */
async function resolveImageBuffer(url: string | null | undefined): Promise<Buffer | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/api/uploads/")) {
      const filename = url.replace("/api/uploads/", "");
      const filepath = path.join(process.cwd(), "uploads", filename);
      if (fs.existsSync(filepath)) return fs.readFileSync(filepath);
    }
    // Absolute URL fallback — 12-second timeout to avoid hanging exports
    if (url.startsWith("http")) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) return Buffer.from(await res.arrayBuffer());
      } finally {
        clearTimeout(timeout);
      }
    }
  } catch {
    // ignore — missing image is not fatal
  }
  return null;
}

// ─── HTML Export ──────────────────────────────────────────────────────────────

function markdownToHtml(md: string): string {
  return md
    .split("\n\n")
    .map((p) => {
      if (p.startsWith("### ")) return `<h3>${p.slice(4)}</h3>`;
      if (p.startsWith("## ")) return `<h2>${p.slice(3)}</h2>`;
      if (p.startsWith("# ")) return `<h1>${p.slice(2)}</h1>`;
      if (p.trim().startsWith("- ")) {
        const items = p
          .trim()
          .split("\n")
          .filter((l) => l.trim().startsWith("- "))
          .map((l) => `<li>${inlineMarkdown(l.slice(2))}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }
      if (/^\d+\./.test(p.trim())) {
        const items = p
          .trim()
          .split("\n")
          .map((l) => `<li>${inlineMarkdown(l.replace(/^\d+\.\s*/, ""))}</li>`)
          .join("");
        return `<ol>${items}</ol>`;
      }
      return `<p>${inlineMarkdown(p)}</p>`;
    })
    .join("\n");
}

function inlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>");
}

function buildHtml(ebook: any, pages: any[]): string {
  const pagesSections = pages
    .map(
      (page) => `
    <section class="audit-section">
      ${page.chapterNumber ? `<div class="audit-label">Audit ${page.chapterNumber}</div>` : ""}
      <h2>${cleanTitle(page.title, page.chapterNumber)}</h2>
      ${markdownToHtml(page.content)}
      ${page.imageUrl ? `<img src="${page.imageUrl}" alt="${page.title}" class="audit-image"/>` : ""}
    </section>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${ebook.title}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Lato:wght@300;400;700&display=swap');
  :root {
    --primary: ${ebook.primaryColor || "#8B6914"};
    --accent: ${ebook.accentColor || "#C9A227"};
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Lato', Georgia, serif; font-size: 11pt; line-height: 1.8; color: #1a1a1a; background: #fff; }
  .cover { page-break-after: always; width: 100%; height: 100vh; display: flex; align-items: center; justify-content: center; }
  .cover img { width: 100%; height: 100%; object-fit: cover; }
  .title-page { page-break-after: always; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; text-align: center; padding: 4em; }
  .title-page h1 { font-family: 'Playfair Display', Georgia, serif; font-size: 2.8em; color: var(--primary); line-height: 1.2; margin-bottom: 0.5em; }
  .title-page h2 { font-family: 'Playfair Display', Georgia, serif; font-size: 1.4em; color: #666; font-style: italic; margin-bottom: 2em; }
  .title-page .divider { width: 60px; height: 3px; background: var(--accent); margin: 1.5em auto; border-radius: 2px; }
  .title-page .author { font-size: 0.85em; letter-spacing: 0.2em; text-transform: uppercase; color: var(--primary); font-weight: 700; }
  .toc { page-break-after: always; padding: 4em; }
  .toc h2 { font-family: 'Playfair Display', Georgia, serif; font-size: 2em; color: var(--primary); border-bottom: 2px solid var(--accent); padding-bottom: 0.5em; margin-bottom: 1.5em; }
  .toc ol { list-style: none; padding: 0; counter-reset: toc-counter; }
  .toc li { padding: 0.5em 0; font-size: 1em; border-bottom: 1px dotted #ddd; display: flex; align-items: baseline; gap: 0.5em; }
  .toc li::before { counter-increment: toc-counter; content: counter(toc-counter); font-weight: 700; color: var(--accent); min-width: 2em; }
  .audit-section { page-break-before: always; padding: 4em 5em; max-width: 750px; margin: 0 auto; }
  .audit-section:first-of-type { page-break-before: avoid; }
  .audit-label { font-size: 0.75em; letter-spacing: 0.25em; text-transform: uppercase; font-weight: 700; color: var(--accent); margin-bottom: 0.75em; }
  .audit-section h2 { font-family: 'Playfair Display', Georgia, serif; font-size: 2em; color: var(--primary); line-height: 1.3; margin-bottom: 1.5em; border-bottom: 1px solid #e8e0d0; padding-bottom: 0.75em; }
  .audit-section h3 { font-family: 'Playfair Display', Georgia, serif; font-size: 1.4em; color: #333; margin: 1.5em 0 0.75em; }
  .audit-section p { margin-bottom: 1.2em; text-align: justify; }
  .audit-section ul, .audit-section ol { padding-left: 2em; margin-bottom: 1.2em; }
  .audit-section li { margin-bottom: 0.5em; }
  .audit-section strong { color: var(--primary); font-weight: 700; }
  .audit-section em { color: #555; font-style: italic; }
  .audit-image { width: 100%; max-height: 400px; object-fit: cover; border-radius: 8px; margin: 2em 0; }
  .back-cover { page-break-before: always; width: 100%; height: 100vh; }
  .back-cover img { width: 100%; height: 100%; object-fit: cover; }
  @media print {
    .cover, .back-cover { height: 100vh; }
    @page { margin: 0; }
    @page :first { margin: 0; }
  }
</style>
</head>
<body>

${ebook.frontCoverUrl ? `<div class="cover"><img src="${ebook.frontCoverUrl}" alt="Front Cover"/></div>` : ""}

<div class="title-page">
  ${ebook.headerImageUrl ? `<img src="${ebook.headerImageUrl}" alt="Header" style="max-height:200px;object-fit:contain;margin-bottom:2em;"/>` : ""}
  <h1>${ebook.title}</h1>
  <h2>${ebook.subtitle}</h2>
  <div class="divider"></div>
  <div class="author">by ${ebook.authorName}</div>
</div>

<div class="toc">
  <h2>Contents</h2>
  <ol>
    ${pages.map((p) => `<li>${p.chapterNumber ? `Audit ${p.chapterNumber} — ` : ""}${cleanTitle(p.title, p.chapterNumber)}</li>`).join("\n    ")}
  </ol>
</div>

${pagesSections}

<div class="back-cover">
  ${ebook.backCoverUrl ? `<img src="${ebook.backCoverUrl}" alt="Back Cover"/>` : `<div style="width:100%;height:100%;background:var(--primary);display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Playfair Display',Georgia,serif;font-size:1.5em;">&copy; ${new Date().getFullYear()} ${ebook.authorName}</div>`}
</div>

</body>
</html>`;
}

// ─── EPUB Export ──────────────────────────────────────────────────────────────

async function buildEpub(ebook: any, pages: any[]): Promise<Buffer> {
  const zip = new JSZip();

  // mimetype (must be first, uncompressed)
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  // META-INF/container.xml
  zip.folder("META-INF")!.file(
    "container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:schemas:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const oebps = zip.folder("OEBPS")!;
  const imagesFolder = oebps.folder("images")!;

  // Collect and embed images
  const imageManifest: string[] = [];
  const imageIds: Record<string, string> = {};

  const addImage = async (url: string | null | undefined, id: string, filename: string) => {
    const buf = await resolveImageBuffer(url);
    if (buf) {
      imagesFolder.file(filename, buf);
      const ext = filename.split(".").pop() || "jpg";
      const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : "image/jpeg";
      imageManifest.push(`<item id="${id}" href="images/${filename}" media-type="${mime}"/>`);
      imageIds[id] = filename;
      return true;
    }
    return false;
  };

  const hasFrontCover = await addImage(ebook.frontCoverUrl, "front-cover", "front-cover.jpg");
  const hasBackCover = await addImage(ebook.backCoverUrl, "back-cover", "back-cover.jpg");
  const hasHeader = await addImage(ebook.headerImageUrl, "header-img", "header.jpg");

  // Pre-fetch and embed audit images so they work offline inside the EPUB
  const auditImageMap = new Map<number, string>(); // pageId → embedded filename
  await Promise.all(
    pages.map(async (page) => {
      if (!page.imageUrl) return;
      const auditId = `audit-img-${page.id}`;
      const auditFile = `audit-img-${page.id}.jpg`;
      const added = await addImage(page.imageUrl, auditId, auditFile);
      if (added) auditImageMap.set(page.id, auditFile);
    })
  );

  // Book section XHTML files
  const chapterManifest: string[] = [];
  const spine: string[] = [];

  if (hasFrontCover) {
    spine.push("cover-page");
    chapterManifest.push(`<item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml"/>`);
    oebps.file(
      "cover.xhtml",
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Cover</title><style>body{margin:0;padding:0;}img{width:100%;height:100%;}</style></head>
<body><img src="images/front-cover.jpg" alt="Cover"/></body>
</html>`
    );
  }

  // Title page
  spine.push("title-page");
  chapterManifest.push(`<item id="title-page" href="title.xhtml" media-type="application/xhtml+xml"/>`);
  oebps.file(
    "title.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${ebook.title}</title>
<style>
body{font-family:Georgia,serif;text-align:center;padding:4em 2em;}
h1{font-size:2.2em;color:${ebook.primaryColor};margin-bottom:0.5em;}
h2{font-size:1.3em;color:#666;font-style:italic;margin-bottom:2em;}
.divider{width:60px;height:3px;background:${ebook.accentColor};margin:1.5em auto;}
.author{font-size:0.85em;letter-spacing:0.15em;text-transform:uppercase;color:${ebook.primaryColor};font-weight:bold;}
img{max-width:100%;max-height:150px;margin-bottom:2em;}
</style>
</head>
<body>
${hasHeader ? `<img src="images/header.jpg" alt="Header"/>` : ""}
<h1>${ebook.title}</h1>
<h2>${ebook.subtitle}</h2>
<div class="divider"></div>
<p class="author">by ${ebook.authorName}</p>
</body>
</html>`
  );

  // TOC page
  spine.push("toc-page");
  chapterManifest.push(`<item id="toc-page" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>`);
  const tocItems = pages
    .map(
      (p) =>
        `<li><a href="chapter-${p.id}.xhtml">${p.chapterNumber ? `Audit ${p.chapterNumber} — ` : ""}${p.title}</a></li>`
    )
    .join("\n    ");
  oebps.file(
    "toc.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Contents</title>
<style>
body{font-family:Georgia,serif;padding:2em;}
h2{font-size:1.6em;color:${ebook.primaryColor};border-bottom:2px solid ${ebook.accentColor};padding-bottom:0.4em;margin-bottom:1em;}
nav ol{padding-left:0;list-style:none;}
li{padding:0.5em 0;border-bottom:1px dotted #ddd;font-size:1em;}
a{color:${ebook.primaryColor};text-decoration:none;}
</style>
</head>
<body>
<h2>Contents</h2>
<nav epub:type="toc">
  <ol>${tocItems}</ol>
</nav>
</body>
</html>`
  );

  // Chapter pages
  for (const page of pages) {
    const id = `ch-${page.id}`;
    spine.push(id);
    chapterManifest.push(`<item id="${id}" href="chapter-${page.id}.xhtml" media-type="application/xhtml+xml"/>`);
    const embeddedImgFile = auditImageMap.get(page.id);
    const chapterImgTag = embeddedImgFile
      ? `<img src="images/${embeddedImgFile}" alt="${page.title}" style="width:100%;max-height:350px;object-fit:cover;border-radius:6px;margin:1.5em 0;"/>`
      : page.imageUrl
      ? `<img src="${page.imageUrl}" alt="${page.title}" style="width:100%;max-height:350px;object-fit:cover;border-radius:6px;margin:1.5em 0;"/>`
      : "";
    oebps.file(
      `chapter-${page.id}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${cleanTitle(page.title, page.chapterNumber)}</title>
<style>
body{font-family:Georgia,serif;font-size:1em;line-height:1.8;color:#1a1a1a;padding:2em;max-width:700px;margin:0 auto;}
.audit-label{font-size:0.75em;letter-spacing:0.2em;text-transform:uppercase;font-weight:bold;color:${ebook.accentColor};margin-bottom:0.5em;}
h2{font-size:1.8em;color:${ebook.primaryColor};margin-bottom:1em;line-height:1.3;}
h3{font-size:1.3em;color:#333;margin:1.5em 0 0.75em;}
p{margin-bottom:1.2em;text-align:justify;}
ul,ol{padding-left:2em;margin-bottom:1.2em;}
li{margin-bottom:0.5em;}
strong{color:${ebook.primaryColor};}
img{width:100%;max-height:350px;object-fit:cover;border-radius:6px;margin:1.5em 0;}
</style>
</head>
<body>
${page.chapterNumber ? `<div class="audit-label">Audit ${page.chapterNumber}</div>` : ""}
<h2>${cleanTitle(page.title, page.chapterNumber)}</h2>
${chapterImgTag}
${markdownToHtml(page.content)}
</body>
</html>`
    );
  }

  // Back cover
  if (hasBackCover) {
    spine.push("back-cover-page");
    chapterManifest.push(`<item id="back-cover-page" href="back-cover.xhtml" media-type="application/xhtml+xml"/>`);
    oebps.file(
      "back-cover.xhtml",
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Back Cover</title><style>body{margin:0;padding:0;}img{width:100%;}</style></head>
<body><img src="images/back-cover.jpg" alt="Back Cover"/></body>
</html>`
    );
  }

  // NCX (EPUB 2 compatibility)
  const navPoints = pages
    .map(
      (p, i) => `
    <navPoint id="nav-${p.id}" playOrder="${i + 3}">
      <navLabel><text>${p.chapterNumber ? `Audit ${p.chapterNumber}: ` : ""}${p.title}</text></navLabel>
      <content src="chapter-${p.id}.xhtml"/>
    </navPoint>`
    )
    .join("");
  oebps.file(
    "toc.ncx",
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="jba-ebook-2024"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${ebook.title}</text></docTitle>
  <navMap>
    <navPoint id="nav-title" playOrder="1"><navLabel><text>Title Page</text></navLabel><content src="title.xhtml"/></navPoint>
    <navPoint id="nav-toc" playOrder="2"><navLabel><text>Contents</text></navLabel><content src="toc.xhtml"/></navPoint>
    ${navPoints}
  </navMap>
</ncx>`
  );

  // content.opf
  const allManifestItems = [
    ...imageManifest,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    ...chapterManifest,
  ].join("\n    ");
  const spineItems = spine.map((id) => `<itemref idref="${id}"/>`).join("\n    ");

  oebps.file(
    "content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:identifier id="book-id">jba-ebook-2024</dc:identifier>
    <dc:title>${ebook.title}</dc:title>
    <dc:subtitle>${ebook.subtitle}</dc:subtitle>
    <dc:creator>${ebook.authorName}</dc:creator>
    <dc:language>en</dc:language>
    <dc:date>${new Date().toISOString().slice(0, 10)}</dc:date>
    <dc:publisher>${ebook.authorName}</dc:publisher>
    <dc:rights>Copyright &copy; ${new Date().getFullYear()} ${ebook.authorName}. All rights reserved.</dc:rights>
    <meta property="dcterms:modified">${new Date().toISOString().replace(".000Z", "Z")}</meta>
    ${hasFrontCover ? '<meta name="cover" content="front-cover"/>' : ""}
  </metadata>
  <manifest>
    ${allManifestItems}
  </manifest>
  <spine toc="ncx">
    ${spineItems}
  </spine>
</package>`
  );

  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  }) as Promise<Buffer>;
}

// ─── DOCX Export ──────────────────────────────────────────────────────────────

async function buildDocx(ebook: any, pages: any[]): Promise<Buffer> {
  const children: any[] = [];

  const hex2rgb = (hex: string): [number, number, number] => {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  };

  const primaryHex = (ebook.primaryColor || "#8B6914").replace("#", "");
  const accentHex = (ebook.accentColor || "#C9A227").replace("#", "");

  // Try to embed front cover image
  const frontCoverBuf = await resolveImageBuffer(ebook.frontCoverUrl);
  if (frontCoverBuf) {
    children.push(
      new Paragraph({
        children: [
          new ImageRun({
            data: frontCoverBuf,
            transformation: { width: 400, height: 560 },
            type: "jpg",
          } as any),
        ],
        pageBreakBefore: false,
        spacing: { after: 0 },
      })
    );
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // Title page
  children.push(
    new Paragraph({
      text: ebook.title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { before: 2000, after: 400 },
      style: "Title",
    })
  );
  children.push(
    new Paragraph({
      children: [new TextRun({ text: ebook.subtitle, italics: true, size: 36, color: "666666" })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  );
  children.push(
    new Paragraph({
      children: [new TextRun({ text: `by ${ebook.authorName}`, size: 28, bold: true, color: primaryHex })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    })
  );
  children.push(new Paragraph({ children: [new PageBreak()] }));

  // Table of Contents header
  children.push(
    new Paragraph({
      text: "Contents",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 300 },
    })
  );
  pages.forEach((page, i) => {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: `${i + 1}. `, bold: true, color: accentHex }),
          new TextRun({
            text: page.chapterNumber ? `Audit ${page.chapterNumber} — ${cleanTitle(page.title, page.chapterNumber)}` : page.title,
          }),
        ],
        spacing: { after: 160 },
      })
    );
  });
  children.push(new Paragraph({ children: [new PageBreak()] }));

  // Audits and book sections
  for (const page of pages) {
    if (page.chapterNumber) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Audit ${page.chapterNumber}`,
              bold: true,
              size: 22,
              color: accentHex,
              allCaps: true,
            }),
          ],
          spacing: { before: 400, after: 200 },
        })
      );
    }
    children.push(
      new Paragraph({
        text: cleanTitle(page.title, page.chapterNumber),
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 200, after: 400 },
      })
    );

    // Embed audit image right after the section heading
    const chImgBuf = await resolveImageBuffer(page.imageUrl);
    if (chImgBuf) {
      children.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: chImgBuf,
              transformation: { width: 480, height: 270 },
              type: "jpg",
            } as any),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 400 },
        })
      );
    }

    // Parse and render content
    page.content.split("\n\n").forEach((block: string) => {
      if (block.startsWith("### ")) {
        children.push(new Paragraph({ text: block.slice(4), heading: HeadingLevel.HEADING_3, spacing: { before: 300, after: 160 } }));
      } else if (block.startsWith("## ")) {
        children.push(new Paragraph({ text: block.slice(3), heading: HeadingLevel.HEADING_2, spacing: { before: 400, after: 200 } }));
      } else if (block.startsWith("# ")) {
        children.push(new Paragraph({ text: block.slice(2), heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }));
      } else if (block.trim().startsWith("- ")) {
        block.trim().split("\n").filter((l: string) => l.trim().startsWith("- ")).forEach((item: string) => {
          const text = item.slice(2).replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1");
          children.push(new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 120 } }));
        });
      } else {
        // Regular paragraph — parse inline markdown
        const runs: any[] = [];
        const stripped = block.replace(/\*\*(.*?)\*\*/g, (_: string, m: string) => `\x01B${m}\x01`).replace(/\*(.*?)\*/g, (_: string, m: string) => `\x01I${m}\x01`);
        stripped.split("\x01").forEach((seg: string) => {
          if (seg.startsWith("B")) runs.push(new TextRun({ text: seg.slice(1), bold: true, color: primaryHex }));
          else if (seg.startsWith("I")) runs.push(new TextRun({ text: seg.slice(1), italics: true }));
          else if (seg) runs.push(new TextRun({ text: seg }));
        });
        if (runs.length) children.push(new Paragraph({ children: runs, spacing: { after: 240 }, alignment: AlignmentType.JUSTIFIED }));
      }
    });

    // Page break between book sections
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // Back cover image
  const backCoverBuf = await resolveImageBuffer(ebook.backCoverUrl);
  if (backCoverBuf) {
    children.push(
      new Paragraph({
        children: [
          new ImageRun({
            data: backCoverBuf,
            transformation: { width: 400, height: 560 },
            type: "jpg",
          } as any),
        ],
        alignment: AlignmentType.CENTER,
      })
    );
  }

  const doc = new Document({
    creator: ebook.authorName,
    title: ebook.title,
    description: ebook.subtitle,
    sections: [{ children }],
    styles: {
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          run: { size: 64, bold: true, color: primaryHex, font: "Georgia" },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          run: { size: 40, bold: true, color: primaryHex, font: "Georgia" },
          paragraph: { spacing: { before: 400, after: 200 } },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          run: { size: 32, bold: true, color: primaryHex, font: "Georgia" },
          paragraph: { spacing: { before: 320, after: 160 } },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          run: { size: 28, bold: true, color: "333333" },
          paragraph: { spacing: { before: 240, after: 120 } },
        },
      ],
    },
  });

  return Packer.toBuffer(doc);
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// GET /api/ebook/export/html
router.get("/html", requireAuth, async (_req, res) => {
  try {
    const { ebook, pages } = await getEbookData();
    if (!ebook) { res.status(404).json({ error: "Ebook not found" }); return; }
    const html = buildHtml(ebook, pages);
    const filename = `${ebook.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.html`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(html);
  } catch (err) {
    console.error("HTML export error:", err);
    res.status(500).json({ error: "Export failed" });
  }
});

// GET /api/ebook/export/epub
router.get("/epub", requireAuth, async (_req, res) => {
  try {
    const { ebook, pages } = await getEbookData();
    if (!ebook) { res.status(404).json({ error: "Ebook not found" }); return; }
    const epubBuffer = await buildEpub(ebook, pages);
    const filename = `${ebook.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.epub`;
    res.setHeader("Content-Type", "application/epub+zip");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(epubBuffer);
  } catch (err) {
    console.error("EPUB export error:", err);
    res.status(500).json({ error: "Export failed" });
  }
});

// GET /api/ebook/export/docx
router.get("/docx", requireAuth, async (_req, res) => {
  try {
    const { ebook, pages } = await getEbookData();
    if (!ebook) { res.status(404).json({ error: "Ebook not found" }); return; }
    const docxBuffer = await buildDocx(ebook, pages);
    const filename = `${ebook.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.docx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(docxBuffer);
  } catch (err) {
    console.error("DOCX export error:", err);
    res.status(500).json({ error: "Export failed" });
  }
});

export default router;

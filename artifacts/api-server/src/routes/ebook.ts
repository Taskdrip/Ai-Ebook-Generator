import { Router } from "express";
import { db } from "@workspace/db";
import { ebookTable, ebookPagesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthRequest } from "../middlewares/auth";
import path from "path";
import fs from "fs";

const router = Router();

function getEbookRecord() {
  return db.select().from(ebookTable).limit(1);
}

function formatEbook(e: typeof ebookTable.$inferSelect) {
  return {
    id: e.id,
    title: e.title,
    subtitle: e.subtitle,
    authorName: e.authorName,
    headerImageUrl: e.headerImageUrl,
    bodyImageUrl: e.bodyImageUrl,
    sidebarImageUrl: e.sidebarImageUrl,
    footerImageUrl: e.footerImageUrl,
    frontCoverUrl: e.frontCoverUrl,
    backCoverUrl: e.backCoverUrl,
    sidebarContent: e.sidebarContent,
    footerContent: e.footerContent,
    primaryColor: e.primaryColor,
    accentColor: e.accentColor,
    updatedAt: e.updatedAt.toISOString(),
  };
}

function formatPage(p: typeof ebookPagesTable.$inferSelect) {
  return {
    id: p.id,
    chapterNumber: p.chapterNumber,
    title: p.title,
    content: p.content,
    sortOrder: p.sortOrder,
    imageUrl: p.imageUrl,
  };
}

// GET /api/ebook
router.get("/", requireAuth, async (req, res) => {
  try {
    const [ebook] = await getEbookRecord();
    if (!ebook) {
      res.status(404).json({ error: "Ebook not found" });
      return;
    }
    res.json(formatEbook(ebook));
  } catch (err) {
    console.error("Get ebook error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/ebook
router.patch("/", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const [ebook] = await getEbookRecord();
    if (!ebook) {
      res.status(404).json({ error: "Ebook not found" });
      return;
    }
    const { title, subtitle, authorName, sidebarContent, footerContent, primaryColor, accentColor } = req.body;
    const updates: Partial<typeof ebookTable.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (subtitle !== undefined) updates.subtitle = subtitle;
    if (authorName !== undefined) updates.authorName = authorName;
    if (sidebarContent !== undefined) updates.sidebarContent = sidebarContent;
    if (footerContent !== undefined) updates.footerContent = footerContent;
    if (primaryColor !== undefined) updates.primaryColor = primaryColor;
    if (accentColor !== undefined) updates.accentColor = accentColor;
    updates.updatedAt = new Date();

    const [updated] = await db.update(ebookTable).set(updates).where(eq(ebookTable.id, ebook.id)).returning();
    res.json(formatEbook(updated));
  } catch (err) {
    console.error("Update ebook error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/ebook/images/:section
router.post("/images/:section", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const section = req.params["section"] as "header" | "body" | "sidebar" | "footer" | "frontCover" | "backCover";
    const validSections = ["header", "body", "sidebar", "footer", "frontCover", "backCover"];
    if (!validSections.includes(section)) {
      res.status(400).json({ error: "Invalid section" });
      return;
    }

    const { imageData, mimeType } = req.body as { imageData: string; mimeType: string };
    if (!imageData || !mimeType) {
      res.status(400).json({ error: "imageData and mimeType are required" });
      return;
    }

    // Save the image to a public directory
    const uploadsDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const ext = mimeType.split("/")[1] || "jpg";
    const filename = `${section}-${Date.now()}.${ext}`;
    const filepath = path.join(uploadsDir, filename);
    const base64Data = imageData.replace(/^data:[^;]+;base64,/, "");
    fs.writeFileSync(filepath, Buffer.from(base64Data, "base64"));

    const url = `/api/uploads/${filename}`;

    // Update the ebook record with the new image URL
    const [ebook] = await getEbookRecord();
    if (ebook) {
      const columnMap: Record<string, keyof typeof ebookTable.$inferInsert> = {
        header: "headerImageUrl",
        body: "bodyImageUrl",
        sidebar: "sidebarImageUrl",
        footer: "footerImageUrl",
        frontCover: "frontCoverUrl",
        backCover: "backCoverUrl",
      };
      const col = columnMap[section];
      if (col) {
        await db.update(ebookTable).set({ [col]: url, updatedAt: new Date() }).where(eq(ebookTable.id, ebook.id));
      }
    }

    res.json({ url });
  } catch (err) {
    console.error("Upload image error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/ebook/pages
router.get("/pages", requireAuth, async (req, res) => {
  try {
    const pages = await db.select().from(ebookPagesTable).orderBy(asc(ebookPagesTable.sortOrder));
    res.json(pages.map(formatPage));
  } catch (err) {
    console.error("List pages error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/ebook/pages
router.post("/pages", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { chapterNumber, title, content, sortOrder, imageUrl } = req.body;
    if (!title || content === undefined) {
      res.status(400).json({ error: "title and content are required" });
      return;
    }
    const [page] = await db
      .insert(ebookPagesTable)
      .values({ chapterNumber: chapterNumber ?? null, title, content, sortOrder: sortOrder ?? 0, imageUrl: imageUrl ?? null })
      .returning();
    res.status(201).json(formatPage(page));
  } catch (err) {
    console.error("Create page error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/ebook/pages/:id
router.patch("/pages/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawId = Array.isArray(req.params["id"]) ? req.params["id"][0] : req.params["id"];
    const id = parseInt(rawId ?? "", 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid page id" });
      return;
    }
    const { chapterNumber, title, content, sortOrder, imageUrl } = req.body;
    const updates: Partial<typeof ebookPagesTable.$inferInsert> = {};
    if (chapterNumber !== undefined) updates.chapterNumber = chapterNumber;
    if (title !== undefined) updates.title = title;
    if (content !== undefined) updates.content = content;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;

    const [page] = await db.update(ebookPagesTable).set(updates).where(eq(ebookPagesTable.id, id)).returning();
    if (!page) {
      res.status(404).json({ error: "Page not found" });
      return;
    }
    res.json(formatPage(page));
  } catch (err) {
    console.error("Update page error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/ebook/pages/:id
router.delete("/pages/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawId = Array.isArray(req.params["id"]) ? req.params["id"][0] : req.params["id"];
    const id = parseInt(rawId ?? "", 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid page id" });
      return;
    }
    await db.delete(ebookPagesTable).where(eq(ebookPagesTable.id, id));
    res.json({ success: true, message: "Page deleted" });
  } catch (err) {
    console.error("Delete page error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

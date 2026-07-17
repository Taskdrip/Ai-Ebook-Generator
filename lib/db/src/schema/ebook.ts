import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ebookTable = pgTable("ebook", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  authorName: text("author_name").notNull(),
  headerImageUrl: text("header_image_url"),
  bodyImageUrl: text("body_image_url"),
  sidebarImageUrl: text("sidebar_image_url"),
  footerImageUrl: text("footer_image_url"),
  frontCoverUrl: text("front_cover_url"),
  backCoverUrl: text("back_cover_url"),
  sidebarContent: text("sidebar_content"),
  footerContent: text("footer_content"),
  primaryColor: text("primary_color").notNull().default("#8B6914"),
  accentColor: text("accent_color").notNull().default("#C9A227"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const ebookPagesTable = pgTable("ebook_pages", {
  id: serial("id").primaryKey(),
  chapterNumber: integer("chapter_number"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  imageUrl: text("image_url"),
});

export const insertEbookSchema = createInsertSchema(ebookTable).omit({
  id: true,
  updatedAt: true,
});

export const insertEbookPageSchema = createInsertSchema(ebookPagesTable).omit({
  id: true,
});

export type InsertEbook = z.infer<typeof insertEbookSchema>;
export type Ebook = typeof ebookTable.$inferSelect;
export type InsertEbookPage = z.infer<typeof insertEbookPageSchema>;
export type EbookPage = typeof ebookPagesTable.$inferSelect;

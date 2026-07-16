import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, ebookTable, ebookPagesTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

// GET /api/dashboard/stats
router.get("/stats", requireAuth, async (req, res) => {
  try {
    const [userStats] = await db
      .select({
        totalUsers: sql<number>`cast(count(*) as int)`,
        adminCount: sql<number>`cast(sum(case when role = 'admin' then 1 else 0 end) as int)`,
        userCount: sql<number>`cast(sum(case when role = 'user' then 1 else 0 end) as int)`,
      })
      .from(usersTable);

    const [ebook] = await db.select().from(ebookTable).limit(1);

    const [pageStats] = await db
      .select({
        totalPages: sql<number>`cast(count(*) as int)`,
      })
      .from(ebookPagesTable);

    res.json({
      totalUsers: userStats?.totalUsers ?? 0,
      adminCount: userStats?.adminCount ?? 0,
      userCount: userStats?.userCount ?? 0,
      ebookTitle: ebook?.title ?? "No ebook",
      totalPages: pageStats?.totalPages ?? 0,
      lastUpdated: ebook?.updatedAt?.toISOString() ?? null,
    });
  } catch (err) {
    console.error("Dashboard stats error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

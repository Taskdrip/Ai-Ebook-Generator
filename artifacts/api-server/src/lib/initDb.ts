import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable, ebookTable, ebookPagesTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

const DEFAULT_ADMIN_EMAIL = "admin@jewelleryaudit.com";
const DEFAULT_ADMIN_PASSWORD = "admin123";
const DEFAULT_USER_EMAIL = "user@jewelleryaudit.com";
const DEFAULT_USER_PASSWORD = "user123";

const EBOOK_PAGES = [
  {
    chapterNumber: null as number | null,
    title: "Dedication",
    content: `This workbook is dedicated to the business owners who understand that success is not achieved by chance but by intentional evaluation, continuous learning, and consistent improvement.

To every jewellery entrepreneur who is willing to ask the hard questions, identify the gaps, and take the necessary steps to build a stronger business, this workbook was created with you in mind.

May every page challenge you to think differently, every assessment reveal new opportunities, and every action you take move your business closer to the vision you have for it.

Remember, the strongest businesses are not those without weaknesses, but those whose owners are committed to identifying them, learning from them, and improving every day.

Here's to building jewellery businesses that are profitable, sustainable, and built to last.

— Aisha Ochuwa`,
    sortOrder: 1,
  },
  {
    chapterNumber: null as number | null,
    title: "Foreword",
    content: `Every successful business is built on a commitment to continuous improvement. Growth begins when business owners take the time to evaluate their strengths, identify their weaknesses, and make intentional changes.

Jewellery Business Audit is more than a workbook — it is a practical tool designed to help jewellery entrepreneurs assess the health of their businesses and develop clear strategies for improvement. Through thoughtful questions, self-assessments, and actionable exercises, readers are guided toward building stronger, more profitable, and more sustainable businesses.

Whether you are just starting out or looking to take your business to the next level, this workbook will help you make informed decisions and focus on what truly matters.

I encourage you to complete each section honestly and use your findings as a roadmap for growth. The insights you gain today can shape the success of your business tomorrow.`,
    sortOrder: 2,
  },
  {
    chapterNumber: null as number | null,
    title: "Preface",
    content: `Every successful jewellery business has one thing in common: a willingness to learn, adapt, and improve.

Over the years, I have observed that many jewellery business owners work hard every day but rarely take the time to evaluate the overall health of their businesses. As a result, challenges in branding, pricing, customer service, marketing, operations, and financial management often go unnoticed until they begin to affect growth.

I wrote Jewellery Business Audit to change that.

This workbook is designed to help you pause, assess your business honestly, identify areas that need improvement, and create a clear plan for moving forward. It is not about perfection — it is about progress.

As you work through these pages, I encourage you to be honest with your answers and intentional with your actions. Every insight you gain is an opportunity to build a stronger, more profitable, and more sustainable jewellery business.

Welcome to your journey of continuous improvement.

— Aisha Ochuwa`,
    sortOrder: 3,
  },
  {
    chapterNumber: null as number | null,
    title: "Introduction",
    content: `Building a successful jewellery business requires more than beautiful products and consistent sales. It demands structure, strategy, sound decision-making, and a commitment to continuous improvement.

This book has been carefully designed as a practical self-assessment tool to help you evaluate the overall health of your jewellery business. Whether you're an aspiring entrepreneur, a new business owner, or an established jewellery brand, this audit will help you identify your strengths, uncover areas for improvement, and build a stronger, more profitable, and sustainable business.

How to Use This Workbook

This workbook is divided into key audit areas covering the most important aspects of running a jewellery business. For each section, you will find a series of questions and assessment exercises designed to help you evaluate your current performance and identify gaps.

As you work through each section:
- Be honest with your answers. This audit is for your benefit, not for appearances.
- Complete each section fully before moving on to the next.
- Use your findings to create a clear action plan.
- Revisit this workbook regularly to measure your progress.`,
    sortOrder: 4,
  },
  {
    chapterNumber: 1,
    title: "Audit 1: Branding and Identity",
    content: `Your brand is more than a logo or a colour palette. It is the overall perception people have of your business — what they think and feel when they hear your name or see your products. A strong brand creates recognition, builds trust, and attracts your ideal customers.

Do you have a clear brand identity?

Your brand identity includes your business name, logo, colours, fonts, and overall visual style. These elements should be consistent across all your platforms — your website, social media, packaging, and marketing materials.

Do you have a defined target audience?

Knowing who your ideal customer is will help you make better decisions about your products, marketing, pricing, and communication style. Your target audience should be defined by age range, lifestyle and interests, shopping behaviour, and price range.

Do you have a clear brand message?

Your brand message communicates what you stand for and why customers should choose you. It should be clear, authentic, and consistent. A strong brand message answers: What do I sell? Who do I sell to? What makes my jewellery different or special?

Do you have a consistent visual style?

Visual consistency builds recognition. When your colours, fonts, photography style, and graphic design remain the same across all your materials, customers can easily recognise your brand anywhere they encounter it.`,
    sortOrder: 5,
  },
  {
    chapterNumber: 2,
    title: "Audit 2: Products and Collections",
    content: `Your products are the heart of your jewellery business. The quality, variety, and presentation of your pieces will determine whether customers choose to buy from you — and whether they return.

Do you have a defined product range?

A clear and well-defined product range makes it easier for customers to understand what you offer and make purchasing decisions. Too many unrelated products can confuse customers, while a focused collection creates a sense of expertise and intention.

Do you monitor product quality consistently?

Quality assurance is non-negotiable in the jewellery business. Customers expect the products they receive to match what was advertised — in terms of appearance, craftsmanship, and durability.

Quality checks should include: inspecting products before photographing and listing them, testing clasps and fastenings, checking for scratches or defects, and ensuring packaging is presentable.

Do you curate your collection intentionally?

Not every product deserves a place in your catalogue. Curating your collection means selecting products that align with your brand, appeal to your target audience, and meet your profitability standards. A carefully curated collection makes your brand look more professional.`,
    sortOrder: 6,
  },
  {
    chapterNumber: 3,
    title: "Audit 3: Suppliers and Inventory",
    content: `Your suppliers and inventory are the backbone of your day-to-day operations. Even with great products and effective marketing, your business can suffer if you experience frequent stock shortages, unreliable suppliers, or poor inventory management.

Do you have at least two trusted suppliers?

Relying on a single supplier can put your business at risk. Having at least two trusted suppliers gives you flexibility and ensures business continuity. When choosing suppliers, consider: product quality, reliability, communication, pricing, delivery timelines, and customer service.

Do you track your inventory?

Inventory management means knowing exactly what products you have available at any given time. Keeping accurate inventory records helps you prevent overselling, avoid disappointing customers, know when to restock, reduce losses, and identify slow-moving products.

Do you have a restocking plan?

A restocking plan ensures you know when and how to replenish your inventory before it becomes a problem. A good plan includes monitoring stock levels regularly, setting minimum stock levels, ordering before products run out completely, and planning ahead for busy periods.`,
    sortOrder: 7,
  },
  {
    chapterNumber: 4,
    title: "Audit 4: Pricing and Profit",
    content: `Pricing is one of the most important aspects of your jewellery business. Many business owners make sales but struggle to make a profit because they don't price their products correctly or understand their numbers. A profitable business isn't measured by how much you sell — it's measured by how much you keep after covering your costs.

Do you know your exact cost price?

Before setting a selling price, you must know exactly how much each product costs you. Your cost price includes not just the supplier price but also shipping, customs duties, packaging, payment processing fees, and any other expenses related to getting the product ready for sale.

Do you apply a consistent pricing formula?

Cost Price + Markup = Selling Price. Your markup should cover business overhead, marketing expenses, your time and labour, and desired profit margin.

Do you review your prices regularly?

Your costs will change over time due to exchange rate fluctuations, shipping cost increases, and supplier price changes. Reviewing your prices regularly ensures they remain profitable.

Do you understand your profit margins?

Gross Profit Margin = (Selling Price - Cost Price) / Selling Price × 100. A healthy profit margin in the jewellery business typically ranges from 40% to 60% or higher.`,
    sortOrder: 8,
  },
  {
    chapterNumber: 5,
    title: "Audit 5: Online Presence and Brand Trust",
    content: `In today's digital world, your online presence is often the first impression potential customers have of your business. A strong, professional, and trustworthy online presence can significantly increase your sales and brand credibility.

Do you have a professional online presence?

For many customers, your social media pages or website are their first impression of your business. Ensure your pages have: a professional profile picture, a clear bio, high-quality product photos and videos, consistent branding, up-to-date contact information, and well-organised product collections.

Do you actively build trust in your brand?

Trust is one of the most valuable assets in the jewellery industry, especially because customers often cannot physically inspect products before buying. You build trust by being honest about your products, using original photos and videos, sharing customer reviews and testimonials, keeping your promises, and responding professionally to complaints.

People are more likely to buy from businesses they trust than from businesses with the lowest prices. A trusted brand earns loyal customers, positive referrals, and long-term success.`,
    sortOrder: 9,
  },
  {
    chapterNumber: 6,
    title: "Audit 6: Sales and Marketing",
    content: `No matter how beautiful your jewellery is, people can't buy what they don't know exists. Sales and marketing are what bring your products in front of the right audience and turn interest into purchases.

Do you post consistently on social media?

Social media is one of the most powerful marketing tools for jewellery businesses. Your content can include: product showcases, customer testimonials, styling ideas, jewellery care tips, behind-the-scenes videos, new arrivals, educational content, and promotions.

Do you create videos and not just pictures?

Videos help customers see your jewellery from different angles, appreciate its details, and imagine wearing it. They also perform better on most social media platforms because they are more engaging.

Do you collect customer testimonials?

Positive reviews build trust and reduce hesitation for new customers. Encourage satisfied customers to share written reviews, photos, videos, and unboxing experiences.

Do you know where your customers come from?

Understanding how customers find your business helps you focus your marketing efforts. Track whether customers come from Instagram, Facebook, TikTok, WhatsApp, your website, Google Search, referrals, or events.`,
    sortOrder: 10,
  },
  {
    chapterNumber: 7,
    title: "Audit 7: Customer Service",
    content: `Exceptional customer service is what turns first-time buyers into loyal customers and loyal customers into brand ambassadors. In the jewellery business, where purchases are often emotional and trust-based, how you treat your customers matters just as much as the quality of your products.

Do you respond to enquiries quickly and professionally?

Many customers contact multiple businesses before making a purchase. The business that responds promptly, professionally, and helpfully often has the advantage. Aim to reply politely, answer questions clearly, and guide customers through the buying process.

Do you have a clear return, exchange, or refund policy?

Customers feel more confident buying from businesses that have transparent policies. Your policy should clearly explain whether returns are accepted, the conditions for exchanges, refund eligibility, and time limits.

Do you inspect every order before it is delivered?

Before packaging an order, check that the correct item has been selected, there are no scratches or defects, clasps and fastenings work properly, the jewellery is clean, and packaging is complete.

Do you follow up with customers after they receive their order?

Following up allows you to confirm they received the order, ensure they are satisfied, address any issues, and invite them to shop again.`,
    sortOrder: 11,
  },
  {
    chapterNumber: 8,
    title: "Audit 8: Operations and Systems",
    content: `A successful jewellery business is not just about selling beautiful pieces — it is about running a well-organised operation that can sustain growth. Strong systems and processes reduce errors, save time, and allow your business to scale without chaos.

Do you have documented business processes?

Documenting your processes means writing down the steps involved in key activities such as order processing, packaging, shipping, and customer communication. This helps you maintain consistency, train others, identify inefficiencies, and scale your operations.

Do you manage your time effectively?

Time is one of your most valuable business resources. Effective time management includes setting clear daily priorities, scheduling time for key business activities, batching similar tasks together, and using tools or planners to stay organised.

Do you review your business performance regularly?

Regular performance reviews help you understand how your business is doing and what needs to change. Monthly or quarterly reviews should look at sales figures, profit margins, customer satisfaction, marketing performance, inventory levels, and business expenses.`,
    sortOrder: 12,
  },
  {
    chapterNumber: 9,
    title: "Audit 9: Financial Management",
    content: `Financial management is the foundation of a sustainable business. Many jewellery entrepreneurs are skilled at creating and selling beautiful pieces but struggle with managing the financial side of their business. Understanding your numbers is not optional — it is essential for long-term survival and growth.

Do you separate your business and personal finances?

Mixing personal and business money makes it nearly impossible to track your true business income and expenses. Separating your finances means: opening a dedicated business bank account, paying yourself a salary from business funds, and keeping all business transactions separate from personal ones.

Do you track all your income and expenses?

You cannot manage what you don't measure. Every business transaction should be recorded, including all sales, supplier payments, shipping costs, packaging, marketing spend, and subscriptions.

Do you set financial goals?

Financial goals give your business direction. Your goals might include monthly revenue targets, profit margin goals, savings targets, and debt reduction goals.

Do you have an emergency fund?

Your emergency fund should ideally cover 2 to 3 months of essential business expenses to manage unexpected challenges without disrupting your operations.`,
    sortOrder: 13,
  },
  {
    chapterNumber: null as number | null,
    title: "Next Steps and Action Plan",
    content: `Congratulations on completing The Jewellery Business Audit.

Taking the time to honestly assess your business is a powerful step toward building a stronger, more profitable, and more sustainable jewellery brand.

Reviewing Your Results

Look for patterns in your answers:

Areas of Strength — These are the parts of your business that are working well. Acknowledge your achievements and continue building on them.

Areas for Improvement — These are the gaps and weaknesses that need attention. Do not feel discouraged — every business has areas that can be improved.

Priority Areas — From your areas for improvement, identify the top three that will have the greatest impact on your business if addressed immediately.

Creating Your Action Plan

For each priority area, define:
1. The specific challenge or gap you identified
2. The action steps you will take to address it
3. The resources or support you may need
4. A realistic timeline for implementation
5. How you will measure success

Commitment to Continuous Improvement

The Jewellery Business Audit is not a one-time exercise. Commit to revisiting this workbook every three to six months to reassess your progress and identify new areas for development.

Remember: the goal is not perfection — it is progress.

— Aisha Ochuwa`,
    sortOrder: 14,
  },
];

export async function initDb(): Promise<void> {
  logger.info("Checking database initialization...");

  // Ensure at least one admin user exists
  const [existingAdmin] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(sql`role = 'admin'`)
    .limit(1);

  if (!existingAdmin) {
    logger.info("No admin user found — seeding default accounts");
    const adminHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    const userHash = await bcrypt.hash(DEFAULT_USER_PASSWORD, 10);

    await db.insert(usersTable).values([
      {
        email: DEFAULT_ADMIN_EMAIL,
        name: "Aisha Ochuwa",
        passwordHash: adminHash,
        role: "admin",
      },
      {
        email: DEFAULT_USER_EMAIL,
        name: "Jane Smith",
        passwordHash: userHash,
        role: "user",
      },
    ]).onConflictDoNothing();

    logger.info("Default accounts created");
  }

  // Ensure the singleton ebook record exists
  const [existingEbook] = await db.select({ id: ebookTable.id }).from(ebookTable).limit(1);

  if (!existingEbook) {
    logger.info("No ebook record found — seeding ebook content");

    await db.insert(ebookTable).values({
      title: "The Jewellery Business Audit",
      subtitle: "A Self-Assessment Workbook for Jewellery Entrepreneurs",
      authorName: "Aisha Ochuwa",
      sidebarContent:
        "About This Workbook\n\nThe Jewellery Business Audit is a practical self-assessment tool to help you evaluate the overall health of your jewellery business.\n\nUse this workbook regularly as your business grows and evolves.",
      footerContent:
        "© 2024 Aisha Ochuwa. All rights reserved. The Jewellery Business Audit is designed to help jewellery entrepreneurs build stronger, more profitable, and sustainable businesses.",
      primaryColor: "#8B6914",
      accentColor: "#C9A227",
    });

    // Seed all chapters
    for (const page of EBOOK_PAGES) {
      await db.insert(ebookPagesTable).values({
        chapterNumber: page.chapterNumber,
        title: page.title,
        content: page.content,
        sortOrder: page.sortOrder,
        imageUrl: null,
      }).onConflictDoNothing();
    }

    logger.info(`Ebook and ${EBOOK_PAGES.length} chapters seeded`);
  }

  logger.info("Database initialization complete");
}

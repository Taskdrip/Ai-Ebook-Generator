import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable, ebookTable, ebookPagesTable } from "@workspace/db";
import { sql, and, eq, isNull } from "drizzle-orm";
import { logger } from "./logger";

const DEFAULT_ADMIN_EMAIL = "admin@jewelleryaudit.com";
const DEFAULT_ADMIN_PASSWORD = "admin123";
const DEFAULT_USER_EMAIL = "user@jewelleryaudit.com";
const DEFAULT_USER_PASSWORD = "user123";

// High-quality Unsplash images per book section (keyed by sortOrder)
const CHAPTER_IMAGES: Record<number, string> = {
  1:  "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=1200&q=80", // Dedication — gold jewellery flatlay
  2:  "https://images.unsplash.com/photo-1518893883800-45cd0954574b?w=1200&q=80", // Foreword — sunrise/journey
  3:  "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1200&q=80", // Preface — notebook & pen
  4:  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&q=80", // Introduction — business planning desk
  5:  "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=1200&q=80", // Audit 1: Branding — jewellery brand display
  6:  "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1200&q=80", // Audit 2: Products — jewellery collection spread
  7:  "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1200&q=80", // Audit 3: Suppliers — jewellery workshop
  8:  "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=1200&q=80", // Audit 4: Pricing — financial analysis
  9:  "https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=1200&q=80", // Audit 5: Online Presence — digital/social
  10: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200&q=80", // Audit 6: Sales & Marketing — retail
  11: "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=1200&q=80", // Audit 7: Customer Service — handshake
  12: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1200&q=80", // Audit 8: Operations — organised workspace
  13: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=1200&q=80", // Audit 9: Financial — accounting/finance
  14: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=1200&q=80", // Next Steps — business success
};

// Real uploaded cover images (served from local uploads directory)
const FRONT_COVER_URL = "/api/uploads/front-cover.jpg";
const BACK_COVER_URL  = "/api/uploads/back-cover.jpg";

// The publication is organized as audits, not chapters. Normalize seeded and
// legacy copy so the terminology stays consistent in the reader and exports.
function normalizeAuditLanguage(content: string): string {
  return content
    .replace(/\bChapters\b/g, "Audits")
    .replace(/\bchapters\b/g, "audits")
    .replace(/\bChapter\b/g, "Audit")
    .replace(/\bchapter\b/g, "audit");
}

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

## How to Use This Workbook

This workbook is divided into nine key audit areas covering the most important aspects of running a jewellery business. For each section, you will find a series of questions and assessment exercises designed to help you evaluate your current performance and identify gaps.

As you work through each section:
- Be honest with your answers. This audit is for your benefit, not for appearances.
- Complete each section fully before moving on to the next.
- Use your findings to create a clear action plan.
- Revisit this workbook every three to six months to measure your progress.

## Scoring Your Audit

At the end of each chapter, rate yourself on a scale of 1–5 for each area assessed:

**1** — Not in place at all
**2** — Partially in place
**3** — In place but inconsistent
**4** — Consistently in place
**5** — Excellent — a true strength

A score of 36–45 indicates a strong, well-structured business. A score below 25 suggests there are critical gaps that need immediate attention.`,
    sortOrder: 4,
  },
  {
    chapterNumber: 1,
    title: "Audit 1: Branding and Identity",
    content: `Your brand is more than a logo or a colour palette. It is the overall perception people have of your business — what they think and feel when they hear your name or see your products. A strong brand creates recognition, builds trust, and attracts your ideal customers.

## Brand Identity

Your brand identity includes your business name, logo, colours, fonts, and overall visual style. These elements should be consistent across all your platforms — your website, social media, packaging, and marketing materials.

**Assessment questions:**
- Do you have a professionally designed logo?
- Is your colour palette defined and used consistently?
- Do your fonts reflect your brand personality?
- Does your packaging align with your visual identity?

## Target Audience

Knowing who your ideal customer is will help you make better decisions about your products, marketing, pricing, and communication style. Your target audience should be defined by age range, lifestyle and interests, shopping behaviour, and price range.

**Assessment questions:**
- Can you describe your ideal customer in detail?
- Do your products, pricing, and marketing speak directly to this customer?
- Do you know where your ideal customer spends time online?

## Brand Message

Your brand message communicates what you stand for and why customers should choose you. A strong brand message answers: What do I sell? Who do I sell to? What makes my jewellery different or special?

**Assessment questions:**
- Do you have a clear brand statement or tagline?
- Is your tone of voice consistent across all your communications?
- Does your brand message resonate with your target audience?

## Visual Consistency

Visual consistency builds recognition. When your colours, fonts, photography style, and graphic design remain the same across all your materials, customers can easily recognise your brand anywhere they encounter it.

**Assessment questions:**
- Are your product photos consistent in style, lighting, and background?
- Do your social media posts look cohesive as a grid?
- Would a customer recognise your brand without seeing your name?

### Chapter 1 Score

Rate yourself 1–5 in each area: Brand Identity, Target Audience, Brand Message, Visual Consistency.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 5,
  },
  {
    chapterNumber: 2,
    title: "Audit 2: Products and Collections",
    content: `Your products are the heart of your jewellery business. The quality, variety, and presentation of your pieces will determine whether customers choose to buy from you — and whether they return.

## Product Range

A clear and well-defined product range makes it easier for customers to understand what you offer and make purchasing decisions. Too many unrelated products can confuse customers, while a focused collection creates a sense of expertise and intention.

**Assessment questions:**
- Does your product range have a clear focus and theme?
- Do your products complement each other within collections?
- Have you removed slow-moving or off-brand products?

## Product Quality

Quality assurance is non-negotiable in the jewellery business. Customers expect the products they receive to match what was advertised — in terms of appearance, craftsmanship, and durability.

Quality checks should include:
- Inspecting products before photographing and listing them
- Testing clasps and fastenings
- Checking for scratches or defects
- Ensuring packaging is presentable and protective

**Assessment questions:**
- Do you have a formal quality check process for every product?
- Have you received complaints about product quality in the past six months?
- Do your products look as good in person as they do in your photos?

## Collection Curation

Not every product deserves a place in your catalogue. Curating your collection means selecting products that align with your brand, appeal to your target audience, and meet your profitability standards.

**Assessment questions:**
- Do you review your product catalogue regularly?
- Do you retire products that are consistently underperforming?
- Are your collections updated seasonally or for key events?

## Product Photography

In an online business, photography is your shop window. High-quality product images directly influence purchase decisions.

**Assessment questions:**
- Are your product photos high resolution and well-lit?
- Do you show multiple angles and lifestyle shots?
- Are your images consistent in background and style?

### Chapter 2 Score

Rate yourself 1–5 in each area: Product Range, Quality, Curation, Photography.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 6,
  },
  {
    chapterNumber: 3,
    title: "Audit 3: Suppliers and Inventory",
    content: `Your suppliers and inventory are the backbone of your day-to-day operations. Even with great products and effective marketing, your business can suffer if you experience frequent stock shortages, unreliable suppliers, or poor inventory management.

## Supplier Relationships

Relying on a single supplier can put your business at risk. Having at least two trusted suppliers gives you flexibility and ensures business continuity.

When choosing suppliers, consider:
- Product quality and consistency
- Reliability and fulfilment speed
- Communication and responsiveness
- Pricing and minimum order quantities
- Delivery timelines and shipping costs

**Assessment questions:**
- Do you have at least two reliable suppliers for your key products?
- Have you experienced stock delays in the past six months?
- Do you have a backup supplier for your bestselling items?

## Inventory Management

Inventory management means knowing exactly what products you have available at any given time. Keeping accurate inventory records helps you prevent overselling, avoid disappointing customers, and identify slow-moving products.

**Assessment questions:**
- Do you track your inventory using a spreadsheet or inventory tool?
- Do you know which products are your bestsellers at any given time?
- Have you ever oversold a product due to poor stock tracking?

## Restocking Plan

A restocking plan ensures you know when and how to replenish your inventory before it becomes a problem.

A good plan includes:
- Setting minimum stock levels for each product
- Ordering before products run out completely
- Planning ahead for busy periods (e.g., Valentine's Day, Christmas, Mother's Day)
- Accounting for supplier lead times

**Assessment questions:**
- Do you have minimum stock levels set for each product?
- Do you reorder products proactively or reactively?
- Are you prepared for your next peak selling period?

## Stock Turnover

Understanding how quickly your products sell helps you make smarter purchasing decisions and avoid tying up cash in slow-moving stock.

**Assessment questions:**
- Do you know your average stock turnover rate?
- Do you have products that have been in stock for more than six months?
- Do you run promotions to clear slow-moving inventory?

### Chapter 3 Score

Rate yourself 1–5 in each area: Supplier Relationships, Inventory Management, Restocking Plan, Stock Turnover.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 7,
  },
  {
    chapterNumber: 4,
    title: "Audit 4: Pricing and Profit",
    content: `Pricing is one of the most important aspects of your jewellery business. Many business owners make sales but struggle to make a profit because they don't price their products correctly or understand their numbers. A profitable business isn't measured by how much you sell — it's measured by how much you keep after covering your costs.

## Cost Price Calculation

Before setting a selling price, you must know exactly how much each product costs you.

Your cost price includes:
- Supplier price
- Shipping and customs duties
- Packaging materials
- Payment processing fees
- Proportional overhead costs

**Assessment questions:**
- Do you know the true landed cost of every product you sell?
- Do you include all indirect costs (packaging, platform fees, shipping) in your calculations?
- Do you update your cost calculations when supplier prices change?

## Pricing Formula

**Cost Price + Markup = Selling Price**

Your markup should cover business overhead, marketing expenses, your time and labour, and your desired profit margin. In jewellery retail, a markup of 2–4× the cost price is typical, giving a gross margin of 50–75%.

**Assessment questions:**
- Do you use a consistent pricing formula across all your products?
- Are your prices competitive within your target market?
- Do your prices reflect the perceived value of your brand?

## Price Reviews

Your costs will change over time due to exchange rate fluctuations, shipping cost increases, and supplier price changes. Reviewing your prices at least every six months ensures they remain profitable.

**Assessment questions:**
- When did you last review your pricing?
- Have your supplier costs changed in the past year?
- Are there products you are currently selling at a loss?

## Profit Margins

**Gross Profit Margin = (Selling Price − Cost Price) ÷ Selling Price × 100**

A healthy gross profit margin in the jewellery business typically ranges from 50% to 70% or higher.

**Assessment questions:**
- Do you know your gross profit margin for each product?
- Do you know your overall business profit margin?
- Do you have a clear monthly profit target?

### Chapter 4 Score

Rate yourself 1–5 in each area: Cost Calculation, Pricing Formula, Price Reviews, Profit Margins.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 8,
  },
  {
    chapterNumber: 5,
    title: "Audit 5: Online Presence and Brand Trust",
    content: `In today's digital world, your online presence is often the first impression potential customers have of your business. A strong, professional, and trustworthy online presence can significantly increase your sales and brand credibility.

## Professional Online Presence

For many customers, your social media pages or website are their first impression of your business. Ensure your pages have:
- A professional profile picture and branded cover image
- A clear, compelling bio that explains what you sell and who you serve
- High-quality product photos and videos
- Consistent branding across all platforms
- Up-to-date contact information and purchasing links

**Assessment questions:**
- Does your online presence reflect the quality of your products?
- Is your bio clear, professional, and up to date?
- Is it easy for customers to find out how to buy from you?

## Website or Storefront

Whether you use your own website, Etsy, Shopify, or a social media shop, your digital storefront must be professional and easy to navigate.

**Assessment questions:**
- Is your online store easy to navigate?
- Are all product descriptions accurate, detailed, and compelling?
- Is the checkout process smooth and trustworthy?

## Building Brand Trust

Trust is one of the most valuable assets in the jewellery industry, especially because customers often cannot physically inspect products before buying.

You build trust by:
- Being honest about your products and materials
- Using original, high-quality photos and videos
- Sharing genuine customer reviews and testimonials
- Keeping your promises on delivery and quality
- Responding professionally to all enquiries and complaints

**Assessment questions:**
- Do you actively collect and share customer reviews?
- Do you use unboxing videos or customer photos to build social proof?
- How quickly and professionally do you respond to customer messages?

## Content Strategy

Consistent, valuable content keeps your audience engaged and builds authority in your niche.

**Assessment questions:**
- Do you post consistently across your key platforms?
- Does your content educate, inspire, or entertain your audience beyond just selling?
- Do you use a content calendar or plan your posts in advance?

### Chapter 5 Score

Rate yourself 1–5 in each area: Online Presence, Digital Storefront, Brand Trust, Content Strategy.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 9,
  },
  {
    chapterNumber: 6,
    title: "Audit 6: Sales and Marketing",
    content: `No matter how beautiful your jewellery is, people can't buy what they don't know exists. Sales and marketing are what bring your products in front of the right audience and turn interest into purchases.

## Social Media Marketing

Social media is one of the most powerful marketing tools for jewellery businesses. Effective content includes:
- Product showcases and new arrivals
- Customer testimonials and unboxing videos
- Styling ideas and jewellery care tips
- Behind-the-scenes content
- Educational posts about your materials and craft
- Promotional campaigns and limited-time offers

**Assessment questions:**
- Do you post consistently — at least three to five times per week?
- Do you create a mix of content types (photos, videos, reels, stories)?
- Do you engage with your followers by responding to comments and messages?

## Video Content

Videos help customers see your jewellery from different angles, appreciate its details, and imagine wearing it. Video also performs better than static images on most social platforms.

**Assessment questions:**
- Do you regularly create short-form videos (Reels, TikToks, Shorts)?
- Do you show your jewellery on a model or in lifestyle settings?
- Do you demonstrate the quality and detail of your pieces on camera?

## Customer Testimonials and Social Proof

Positive reviews build trust and reduce hesitation for new customers. Encourage satisfied customers to share:
- Written reviews on your platform or Google
- Photos or videos wearing your jewellery
- Unboxing and reaction videos

**Assessment questions:**
- Do you actively ask satisfied customers for reviews?
- Do you share customer content on your platforms?
- Do you respond to all reviews — both positive and negative?

## Sales Channels and Tracking

Understanding where your customers come from and what drives sales helps you focus your marketing efforts effectively.

**Assessment questions:**
- Do you know which platform drives the most sales for your business?
- Do you track your conversion rates?
- Do you run targeted promotions for key shopping periods (Valentine's Day, Mother's Day, Christmas)?

### Chapter 6 Score

Rate yourself 1–5 in each area: Social Media, Video Content, Social Proof, Sales Tracking.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 10,
  },
  {
    chapterNumber: 7,
    title: "Audit 7: Customer Service",
    content: `Exceptional customer service is what turns first-time buyers into loyal customers and loyal customers into brand ambassadors. In the jewellery business, where purchases are often emotional and trust-based, how you treat your customers matters just as much as the quality of your products.

## Response Time and Communication

Many customers contact multiple businesses before making a purchase. The business that responds promptly, professionally, and helpfully often wins the sale.

**Best practice:** Aim to respond to all enquiries within two to four hours during business hours.

**Assessment questions:**
- What is your average response time to customer enquiries?
- Do you have template responses for your most common questions?
- Do you maintain a professional, friendly tone in all communications?

## Policies and Transparency

Customers feel more confident buying from businesses with clear, transparent policies.

Your policies should clearly explain:
- Whether returns or exchanges are accepted
- The conditions for refunds
- Time limits for raising issues
- How to contact you if something goes wrong

**Assessment questions:**
- Do you have a clear returns and refund policy?
- Is your policy easy to find and understand?
- Do you handle disputes professionally and fairly?

## Order Quality Control

Before packaging an order, every item should be checked:
- Correct item selected
- No scratches, defects, or tarnishing
- Clasps and fastenings working properly
- Jewellery is clean and polished
- Packaging is complete, presentable, and protective

**Assessment questions:**
- Do you inspect every order before dispatch?
- Do you include a thank-you note or branded insert in your packaging?
- Is your packaging an extension of your brand experience?

## Post-Purchase Follow-Up

Following up after delivery shows customers you care and opens the door to repeat purchases and referrals.

**Assessment questions:**
- Do you follow up with customers after they receive their order?
- Do you invite satisfied customers to leave a review?
- Do you have a loyalty programme or repeat-purchase incentive?

### Chapter 7 Score

Rate yourself 1–5 in each area: Response Time, Policies, Quality Control, Post-Purchase Follow-Up.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 11,
  },
  {
    chapterNumber: 8,
    title: "Audit 8: Operations and Systems",
    content: `A successful jewellery business is not just about selling beautiful pieces — it is about running a well-organised operation that can sustain growth. Strong systems and processes reduce errors, save time, and allow your business to scale without chaos.

## Documented Processes

Documenting your processes means writing down the steps involved in key activities such as order processing, packaging, shipping, and customer communication. This helps you maintain consistency, train others, identify inefficiencies, and scale your operations.

**Assessment questions:**
- Do you have documented processes for order fulfilment, packaging, and shipping?
- Are your processes written down so that someone else could follow them?
- Do you review and update your processes regularly?

## Tools and Technology

Using the right tools saves time and reduces errors across your business operations.

Key tools to consider:
- Inventory management software
- Accounting software (e.g., QuickBooks, Wave, Xero)
- Customer relationship management (CRM) tools
- Social media scheduling tools
- Order management platforms

**Assessment questions:**
- Are you using the right tools for your current business size?
- Do your tools talk to each other to reduce manual data entry?
- Are there manual tasks you could automate?

## Time Management

Time is one of your most valuable business resources. Effective time management includes setting clear daily priorities, scheduling time for key business activities, batching similar tasks together, and using planners or scheduling tools to stay organised.

**Assessment questions:**
- Do you have a clear daily or weekly business routine?
- Do you batch similar tasks (e.g., all packaging on one day, content creation on another)?
- Do you protect time for high-value activities like marketing and product development?

## Business Performance Reviews

Regular performance reviews help you understand how your business is doing and what needs to change.

Monthly or quarterly reviews should examine:
- Sales figures and revenue trends
- Profit margins
- Customer satisfaction and feedback
- Marketing performance
- Inventory levels and stock health
- Business expenses

**Assessment questions:**
- Do you review your business performance at least monthly?
- Do you track key metrics consistently?
- Do your reviews lead to concrete decisions or action plans?

### Chapter 8 Score

Rate yourself 1–5 in each area: Documented Processes, Tools, Time Management, Performance Reviews.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 12,
  },
  {
    chapterNumber: 9,
    title: "Audit 9: Financial Management",
    content: `Financial management is the foundation of a sustainable business. Many jewellery entrepreneurs are skilled at creating and selling beautiful pieces but struggle with managing the financial side of their business. Understanding your numbers is not optional — it is essential for long-term survival and growth.

## Separating Business and Personal Finances

Mixing personal and business money makes it nearly impossible to track your true business income and expenses.

Separating your finances means:
- Opening a dedicated business bank account
- Paying yourself a defined salary from business funds
- Keeping all business transactions completely separate from personal ones
- Using a business card for all business purchases

**Assessment questions:**
- Do you have a dedicated business bank account?
- Do you pay yourself a fixed salary or draw?
- Are your business and personal finances completely separate?

## Income and Expense Tracking

You cannot manage what you don't measure. Every business transaction should be recorded, including:
- All sales revenue
- Supplier payments and product costs
- Shipping and packaging costs
- Marketing spend
- Platform fees and subscriptions
- Taxes

**Assessment questions:**
- Do you record every business income and expense?
- Do you reconcile your records at least monthly?
- Do you use accounting software or a structured spreadsheet?

## Financial Goals and Budgeting

Financial goals give your business direction and purpose. Your goals might include:
- Monthly revenue targets
- Gross profit margin goals
- Savings targets for equipment or inventory investment
- Debt reduction goals

**Assessment questions:**
- Do you set monthly and annual financial goals?
- Do you have a business budget you review regularly?
- Do you know how much revenue you need to cover your costs each month?

## Cash Flow and Emergency Fund

Cash flow management ensures you always have enough money to run your business, even during slow periods.

Your emergency fund should cover two to three months of essential business expenses.

**Assessment questions:**
- Do you monitor your cash flow regularly?
- Do you have an emergency business fund?
- Do you plan for slow trading periods in advance?

### Chapter 9 Score

Rate yourself 1–5 in each area: Finance Separation, Income Tracking, Financial Goals, Cash Flow.

**Total: ___ / 20**

**Action items from this chapter:**`,
    sortOrder: 13,
  },
  {
    chapterNumber: null as number | null,
    title: "Next Steps and Action Plan",
    content: `Congratulations on completing The Jewellery Business Audit.

Taking the time to honestly assess your business is a powerful step toward building a stronger, more profitable, and more sustainable jewellery brand.

## Reviewing Your Results

Look for patterns in your answers:

**Areas of Strength** — These are the parts of your business that are working well. Acknowledge your achievements and continue building on them.

**Areas for Improvement** — These are the gaps and weaknesses that need attention. Do not feel discouraged — every business has areas that can be improved.

**Priority Areas** — From your areas for improvement, identify the top three that will have the greatest impact on your business if addressed immediately.

## Calculating Your Total Score

Add up your chapter scores:

- Chapter 1: Branding and Identity: ___ / 20
- Chapter 2: Products and Collections: ___ / 20
- Chapter 3: Suppliers and Inventory: ___ / 20
- Chapter 4: Pricing and Profit: ___ / 20
- Chapter 5: Online Presence and Brand Trust: ___ / 20
- Chapter 6: Sales and Marketing: ___ / 20
- Chapter 7: Customer Service: ___ / 20
- Chapter 8: Operations and Systems: ___ / 20
- Chapter 9: Financial Management: ___ / 20

**Grand Total: ___ / 180**

**136–180** — Excellent. Your business is well-structured. Focus on refining and scaling.
**91–135** — Good. You have solid foundations with clear areas to strengthen.
**46–90** — Developing. Prioritise your lowest-scoring areas immediately.
**Below 45** — Foundational gaps need urgent attention before scaling.

## Creating Your Action Plan

For each priority area, define:
1. The specific challenge or gap you identified
2. The action steps you will take to address it
3. The resources or support you may need
4. A realistic timeline for implementation
5. How you will measure success

## Commitment to Continuous Improvement

The Jewellery Business Audit is not a one-time exercise. Commit to revisiting this workbook every three to six months to reassess your progress and identify new areas for development.

Every time you complete this audit, you are investing in the long-term health of your business. Each improvement you make brings you closer to the jewellery business you are working to build — one that is profitable, sustainable, and built to last.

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
      frontCoverUrl: FRONT_COVER_URL,
      backCoverUrl: BACK_COVER_URL,
      sidebarContent:
        "About This Workbook\n\nThe Jewellery Business Audit is a practical self-assessment tool to help you evaluate the overall health of your jewellery business.\n\nUse this workbook regularly as your business grows and evolves.",
      footerContent:
        "© 2024 Aisha Ochuwa. All rights reserved. The Jewellery Business Audit is designed to help jewellery entrepreneurs build stronger, more profitable, and sustainable businesses.",
      primaryColor: "#8B6914",
      accentColor: "#C9A227",
    });

    // Seed all chapters with images
    for (const page of EBOOK_PAGES) {
      await db.insert(ebookPagesTable).values({
        chapterNumber: page.chapterNumber,
        title: page.title,
        content: normalizeAuditLanguage(page.content),
        sortOrder: page.sortOrder,
        imageUrl: CHAPTER_IMAGES[page.sortOrder] ?? null,
      }).onConflictDoNothing();
    }

    logger.info(`Ebook and ${EBOOK_PAGES.length} book sections seeded`);
  } else {
    // ── Always ensure images are populated on existing installations ──

    // 1. Keep the uploaded front/back covers canonical on existing installs.
    const [ebookRecord] = await db.select().from(ebookTable).limit(1);
    if (ebookRecord && (ebookRecord.frontCoverUrl !== FRONT_COVER_URL || ebookRecord.backCoverUrl !== BACK_COVER_URL)) {
      await db.update(ebookTable)
        .set({ frontCoverUrl: FRONT_COVER_URL, backCoverUrl: BACK_COVER_URL })
        .where(eq(ebookTable.id, ebookRecord.id));
      logger.info("Cover images set on existing ebook record");
    }

    // 2. Update any section that still has a missing image or legacy wording.
    const existingPages = await db
      .select({ id: ebookPagesTable.id, sortOrder: ebookPagesTable.sortOrder, content: ebookPagesTable.content })
      .from(ebookPagesTable);

    let updatedCount = 0;
    for (const page of existingPages) {
      const imageUrl = CHAPTER_IMAGES[page.sortOrder];
      const matchedSeed = EBOOK_PAGES.find(p => p.sortOrder === page.sortOrder);
      const updates: Partial<typeof ebookPagesTable.$inferInsert> = {};

      if (imageUrl) updates.imageUrl = imageUrl;
      // Also update enriched content if the stored content is shorter (old seed)
      if (matchedSeed && page.content.length < matchedSeed.content.length - 50) {
        updates.content = normalizeAuditLanguage(matchedSeed.content);
      }
      const normalizedContent = normalizeAuditLanguage(page.content);
      if (normalizedContent !== page.content) updates.content = normalizedContent;

      if (Object.keys(updates).length > 0) {
        await db.update(ebookPagesTable)
          .set(Object.fromEntries(
            Object.entries(updates).map(([k, v]) => [
              k === "image_url" ? "imageUrl" : k === "content" ? "content" : k,
              v
            ])
          ))
          .where(eq(ebookPagesTable.id, page.id));
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      logger.info(`Updated ${updatedCount} chapters with images and enriched content`);
    }
  }

  logger.info("Database initialization complete");
}

# The Jewellery Business Audit — Ebook Platform

A full-stack web application for hosting, editing, and downloading *The Jewellery Business Audit* ebook by Aisha Ochuwa. Admins can edit every section of the ebook (header, body, sidebar, footer images and all text), manage users, and view platform stats. Users can read and download the ebook as a PDF.

## Login Credentials

| Role  | Email                        | Password   |
|-------|------------------------------|------------|
| Admin | admin@jewelleryaudit.com     | admin123   |
| User  | user@jewelleryaudit.com      | user123    |

## Run & Operate

- `pnpm --filter @workspace/ebook-app run dev` — run the frontend (port assigned by env)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port assigned by env)
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks after spec changes
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm run typecheck` — full typecheck across all packages

Required env: `DATABASE_URL` (auto-provisioned), `SESSION_SECRET` (set as secret), `GROQ_API_KEY` (for AI text via Groq Llama 3.3), `HF_API_KEY` (for AI image via Hugging Face SDXL)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite 7, Tailwind CSS v4, Wouter routing, TanStack Query
- API: Express 5, JWT auth (jsonwebtoken + bcryptjs)
- DB: PostgreSQL + Drizzle ORM
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)

## Where things live

- `artifacts/ebook-app/` — React frontend (login, admin dashboard, ebook reader/editor)
- `artifacts/api-server/src/routes/` — API routes (auth, ebook, users, dashboard)
- `artifacts/api-server/src/middlewares/auth.ts` — JWT middleware
- `lib/db/src/schema/` — Drizzle schema (users, ebook, ebook_pages)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth)
- `uploads/` — user-uploaded images (served at `/api/uploads/`)

## Routes

### Frontend
- `/login` — login page
- `/admin` — admin dashboard (stats)
- `/admin/editor` — ebook editor (covers, images, text, audits, AI tools)
- `/admin/editor/page/:id` — full-screen audit editor with AI writing assistant + preview mode
- `/admin/editor/page/new` — create new audit section
- `/admin/users` — user management
- `/ebook` — ebook reader for users (+ PDF download + Export button)
- `/ebook/convert` — export hub (PDF, EPUB/Kindle, DOCX, HTML)

### API (all under `/api`)
- `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`
- `GET /ebook`, `PATCH /ebook` (admin), `POST /ebook/images/:section` (sections: header, body, sidebar, footer, frontCover, backCover)
- `GET /ebook/pages`, `POST /ebook/pages`, `PATCH /ebook/pages/:id`, `DELETE /ebook/pages/:id`
- `GET /ebook/export/html`, `GET /ebook/export/epub`, `GET /ebook/export/docx` — file downloads
- `POST /ai/generate-text` — Groq Llama 3.3 text generation (admin only)
- `POST /ai/generate-image` — Hugging Face SDXL image generation (admin only)
- `GET /users`, `POST /users`, `PATCH /users/:id`, `DELETE /users/:id`
- `GET /dashboard/stats`

## Architecture decisions

- JWT stored in `localStorage` under key `jba_token`; attached via `setAuthTokenGetter` in the custom fetch client
- Images uploaded as base64, stored to disk under `uploads/`, served statically at `/api/uploads/`
- PDF download uses `window.print()` with print-specific CSS — no external PDF library needed
- EPUB generation: manual EPUB 3 structure built with JSZip (no external epub library needed); includes contents, covers, and styled audit sections
- DOCX generation: uses `docx` npm package; embeds front/back covers, styles, and full audit content
- HTML export: fully self-contained file with embedded Google Fonts, brand colors, and page-break CSS
- AI text: Groq API (model: llama-3.3-70b-versatile) — fast, high quality for jewellery business content
- AI image: Hugging Face Inference API (model: stabilityai/stable-diffusion-xl-base-1.0)
- Single ebook record (id=1) in DB; pages stored separately in `ebook_pages` table ordered by `sort_order`
- Front/back covers stored as `front_cover_url` / `back_cover_url` in the ebook table; shown as full-page print elements in PDF

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, always re-run codegen before editing frontend or backend
- `express.json({ limit: "20mb" })` is set to handle base64 image uploads
- The `uploads/` directory is created automatically on API server start

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

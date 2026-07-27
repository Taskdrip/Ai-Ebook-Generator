#!/bin/bash
# bootstrap.sh — first-time setup for The Jewellery Business Audit platform
# Run this once after cloning or importing the project into a fresh environment.
# The API server auto-seeds demo accounts and ebook content on first start.
set -e

echo "==> Installing workspace dependencies..."
pnpm install --frozen-lockfile

echo "==> Pushing database schema..."
pnpm --filter @workspace/db run push

echo ""
echo "Bootstrap complete."
echo ""
echo "Start the services:"
echo "  pnpm --filter @workspace/api-server run dev   # API on \$PORT (default 8080)"
echo "  pnpm --filter @workspace/ebook-app run dev    # Frontend on \$PORT (default 25796)"
echo ""
echo "Demo login credentials:"
echo "  Admin  admin@jewelleryaudit.com / admin123"
echo "  User   user@jewelleryaudit.com  / user123"

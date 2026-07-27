#!/bin/bash
set -e

# Install all workspace dependencies
pnpm install --frozen-lockfile

# Push Drizzle schema to the database (creates/migrates all tables)
pnpm --filter @workspace/db run push

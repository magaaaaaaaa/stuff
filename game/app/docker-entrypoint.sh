#!/bin/sh
# Apply database migrations, then start the standalone Next.js server.
set -e
node migrate.cjs
exec node server.js

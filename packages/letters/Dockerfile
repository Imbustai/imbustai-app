# syntax=docker/dockerfile:1
# The letters worker: writes Letters by hand (PenGPT), reads every word back
# (TrOCR) and retakes the illegible ones, prints the PDF and the SVG sheets
# and uploads them. A second Coolify resource from this repo, next to the
# website: Dockerfile location packages/letters/Dockerfile, build context the
# repo root, no port. Env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
# Mount a volume on /app/packages/letters/.cache/strokes to keep the ink
# across deploys (it is only a cache: losing it costs time, not prints).
FROM node:22-trixie-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv chromium curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/letters/package.json packages/letters/
RUN pnpm install --frozen-lockfile --filter @imbustai/letters

COPY packages/letters/requirements.txt packages/letters/setup.sh packages/letters/
COPY packages/letters/letters/read.py packages/letters/letters/hand.py packages/letters/letters/__init__.py packages/letters/letters/
COPY packages/letters/vendor packages/letters/vendor
RUN sh packages/letters/setup.sh

COPY packages/letters packages/letters
ENV CHROME=/usr/bin/chromium CHROME_NO_SANDBOX=1 PYTHONUNBUFFERED=1
WORKDIR /app/packages/letters
CMD ["pnpm", "prints", "--watch", "60"]

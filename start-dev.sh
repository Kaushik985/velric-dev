#!/bin/bash
set -e

cd /home/msm-mlapi/velric-dev

export NODE_ENV=production
export PORT=3102

# Next standalone uses HOSTNAME for bind address
export HOSTNAME=0.0.0.0
unset HOST

# Load env (ignore comments/empty lines)
set -a
source /home/msm-mlapi/velric-dev/.env.local
set +a

# Ensure static assets & public are available for standalone
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static
cp -r .next/static .next/standalone/.next/static

rm -rf .next/standalone/public
cp -r public .next/standalone/public

# Start server
cd /home/msm-mlapi/velric-dev/.next/standalone
exec node server.js


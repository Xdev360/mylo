#!/bin/bash
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
(sleep 4; open http://localhost:4330) &
npm run dev

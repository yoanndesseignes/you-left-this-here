#!/bin/bash
# Double-clic : installe le nécessaire la première fois, puis ouvre le site.
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install
npm run dev -- --open

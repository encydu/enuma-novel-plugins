#!/bin/bash
set -e

current=$(git rev-parse --abbrev-ref HEAD)
version=$(node -e "console.log(require('./package.json').version);")
dist="plugins/v$version"

echo "Publishing plugins: $current -> $dist (v$version)"

if git show-ref --quiet "refs/heads/$dist"; then
  git branch -D "$dist"
fi

git checkout --orphan "$dist"
git reset
rm -rf .js .dist

echo "Compiling TypeScript plugins..."
npm run build:compile

echo "Building manifest (BRANCH=$dist)..."
BRANCH="$dist" npm run build:manifest

if [ ! -d ".dist" ] || [ ! -f ".dist/plugins.min.json" ]; then
  echo "❌ ERROR: Manifest generation failed - .dist/plugins.min.json is missing"
  exit 1
fi

git add -f public/static .dist .js/src/plugins total.svg
git commit -m "chore: Publish Plugins ($dist)"
git push -f origin "$dist"

git checkout -f "$current"
echo "✅ Published to $dist"

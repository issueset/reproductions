#!/usr/bin/env bash
# Empties ORT_CACHE_DIR, keeps target/, and makes the ort-sys lib compile again.
set -uo pipefail
cd "$(dirname "$0")"

export ORT_CACHE_DIR="$PWD/ort_cache"
rm -rf target "$ORT_CACHE_DIR"

echo "### 1. First build"
cargo build 2>&1 | tail -n 1

echo "### 2. Empty ORT_CACHE_DIR"
rm -rf "$ORT_CACHE_DIR"

echo "### 3. Remove the ort-sys lib unit, keep the build script run unit"
for dir in target/debug/build/ort-sys/*; do
  if [ -e "$dir/fingerprint/lib-ort_sys" ]; then
    echo "removed $dir"
    rm -rf "$dir"
  fi
done

echo "### 4. Second build"
cargo build

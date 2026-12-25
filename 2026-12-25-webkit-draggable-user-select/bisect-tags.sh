#!/usr/bin/env bash
# Finds the first WebKit release tag without `user-select: none` on `draggable="true"`.
set -euo pipefail

has_user_select_none() {
  local source
  source=$(curl -sfL "https://raw.githubusercontent.com/WebKit/WebKit/${1}/Source/WebCore/html/HTMLElement.cpp") || {
    echo "Failed to download HTMLElement.cpp at ${1}" >&2
    exit 1
  }
  grep -A 6 -E 'case AttributeNames::draggableAttr:|name == draggableAttr' <<<"${source}" | grep 'UserSelect' >/dev/null
}

tags=()
while read -r tag; do tags+=("${tag}"); done < <(
  git ls-remote --tags https://github.com/WebKit/WebKit.git 'WebKit-7616.1.*' |
    grep -oE 'WebKit-7616\.1\.[0-9]+$' | sort -V | uniq
)

low=0
high=$((${#tags[@]} - 1))
while ((high - low > 1)); do
  middle=$(((low + high) / 2))
  if has_user_select_none "${tags[${middle}]}"; then
    echo "${tags[${middle}]}: user-select: none"
    low=${middle}
  else
    echo "${tags[${middle}]}: fixed"
    high=${middle}
  fi
done
echo "Last tag with the bug: ${tags[${low}]}"
echo "First fixed tag: ${tags[${high}]}"

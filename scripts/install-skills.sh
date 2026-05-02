#!/usr/bin/env bash
# Instala as skills do FeedGenie no Claude Code (~/.claude/skills/feedgenie/)

set -euo pipefail

SKILLS_SOURCE="$(cd "$(dirname "$0")/.." && pwd)/skills"
SKILLS_TARGET="$HOME/.claude/skills/feedgenie"

echo "FeedGenie — instalação de skills"
echo "================================="

if [ ! -d "$SKILLS_SOURCE" ]; then
  echo "Erro: pasta 'skills/' não encontrada em $(dirname "$SKILLS_SOURCE")"
  echo "Execute este script a partir da raiz do repositório FeedGenie."
  exit 1
fi

mkdir -p "$SKILLS_TARGET"

INSTALLED=0
for skill in "$SKILLS_SOURCE"/*.md; do
  filename=$(basename "$skill")
  cp "$skill" "$SKILLS_TARGET/$filename"
  echo "  ✓ $filename"
  INSTALLED=$((INSTALLED + 1))
done

echo ""
echo "$INSTALLED skill(s) instalada(s) em: $SKILLS_TARGET"
echo ""
echo "Próximo passo: abra o Claude Code e diga:"
echo "  \"crie um post sobre [seu tema]\""

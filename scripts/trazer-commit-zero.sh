#!/bin/sh
# Copia o Commit Zero (pasta docs/ do projeto do jogo) para public/commit-zero, que o site publica em /commit-zero/.
# Uso: sh scripts/trazer-commit-zero.sh [pasta do projeto do jogo]
set -e
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
JOGO="${1:-$RAIZ/../GitHubGuerradosMundos}"
test -f "$JOGO/docs/mapa.js" || { echo "Não achei o jogo em $JOGO"; exit 1; }
rsync -a --delete "$JOGO/docs/" "$RAIZ/public/commit-zero/"
echo "Copiado: $(du -sh "$RAIZ/public/commit-zero" | cut -f1)"

#!/bin/zsh
# Gera todos os personagens (ou só os passados): .blend, renders de conferência e .glb do jogo.
#   ./gerar-todos.sh              → todos
#   ./gerar-todos.sh lobo gato    → só esses
cd "${0:A:h}/.."
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
ids=("$@")
[[ ${#ids} -eq 0 ]] && ids=(${(f)"$(ls personagens/*.py | xargs -n1 basename | sed 's/\.py$//' | grep -vE '^(base|reptil)$')"})
for id in $ids; do
  echo "== $id"
  $BLENDER -b -P personagens/$id.py 2>&1 | grep -E "^\[$id\]|Error|Traceback" | grep -v "^\[$id\] iniciando"
done

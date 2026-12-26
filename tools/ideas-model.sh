#!/usr/bin/env bash
# A opção -e encerra o script em muitas falhas. Testes condicionais, como if, têm regras próprias.
set -euo pipefail
case "$1" in
  3b)
    source_path=Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/7dabda4d13d513e3e842b20f0d435c732f172cbe/qwen2.5-3b-instruct-q4_k_m.gguf
    digest=626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d ;;
  4b)
    source_path=unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
    digest=3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597 ;;
  7b)
    source_path=Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/13fb94bfda8c8cf22497dc57b78f391a9acb426a/qwen2.5-coder-7b-instruct-q4_k_m.gguf
    digest=509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c ;;
  *) exit 2 ;;
esac
model="$HOME/.cache/vertice/$1.gguf"
mkdir -p "$(dirname "$model")" "$RUNNER_TEMP/ideas"
if [ ! -f "$model" ]; then
  curl --fail --location --retry 2 --max-time 450 -o "$model" "https://huggingface.co/$source_path?download=true"
fi
echo "$digest  $model" | sha256sum -c -
npm install --prefix "$RUNNER_TEMP/ideas" --ignore-scripts --omit=optional --no-audit --no-fund node-llama-cpp@3.22.4 @node-llama-cpp/linux-x64@3.22.4
cp tools/ideas-*.mjs "$RUNNER_TEMP/ideas/"

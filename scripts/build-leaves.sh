#!/bin/bash
# Fotografie liści (Poly Haven, CC0) z tłem zamienionym na przezroczystość.
cd "$(dirname "$0")/.."; T=.cache/assets/twigs
ffmpeg -v error -y -i $T/island_tree_01/textures/island_tree_01_leaves_diff_1k.jpg -vf "colorkey=0x000000:0.10:0.06" .cache/leaf.png
cwebp -quiet -q 85 .cache/leaf.png -o public/tex/leaves.webp; rm .cache/leaf.png

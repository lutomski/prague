#!/bin/bash
# Pakuje skany do public/tex: kolor oraz mapa danych (R,G normalna; B szorstkość).
set -e
cd "$(dirname "$0")/.."; SRC=.cache/assets/tex; OUT=public/tex; mkdir -p $OUT
one() { # nazwa źródła, nazwa wyjściowa, rozmiar
  ffmpeg -v error -y -i $SRC/$1/Diffuse.jpg -vf scale=$3:$3:flags=lanczos $OUT/$2.png
  cwebp -quiet -q 84 $OUT/$2.png -o $OUT/$2.webp; rm $OUT/$2.png
  ffmpeg -v error -y -i $SRC/$1/nor_gl.jpg -i $SRC/$1/arm.jpg -filter_complex "[0]scale=$3:$3:flags=lanczos,format=gbrp,extractplanes=r+g[r][g];[1]scale=$3:$3:flags=lanczos,format=gbrp,extractplanes=g[b];[g][b][r]mergeplanes=0x001020:gbrp" -q:v 3 -pix_fmt yuvj444p $OUT/$2_d.jpg
}
one patterned_cobblestone fan 2048 & one cobblestone_floor_08 setts 2048 & one cobblestone_03 mosaic 1024 & one clay_roof_tiles_03 tiles 2048 & wait
one roof_slates_02 slate 1024 & one large_sandstone_blocks_01 stone 2048 & one sandstone_blocks_08 ashlar 1024 & one plastered_wall plaster 1024 & one grey_plaster grime 1024 & one leafy_grass grass 1024 & one bark_brown_02 bark 512 & wait

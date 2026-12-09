f="$1"; b=$(basename "$f" .pdf); out="col/$b.txt"; : > "$out"
n=$(pdfinfo "$f" | awk '/Pages/{print $2}')
for p in $(seq 3 $n); do
  for side in L R; do
    if [ $side = L ]; then x=0; else x=827; fi
    pdftoppm -r 200 -gray -f $p -l $p -x $x -y 0 -W 827 -H 2339 "$f" "col/tmp_${b}_${p}_$side"
    img=$(ls col/tmp_${b}_${p}_${side}*.pgm)
    echo "=== P$p $side ===" >> "$out"; tesseract "$img" - -l deu --psm 6 2>/dev/null >> "$out"; rm "$img"
  done
done

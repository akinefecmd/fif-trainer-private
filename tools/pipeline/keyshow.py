import sys
from keys import KEYS
X=sys.argv[1]
for f in ("PuB","PuD","WiSo"):
    k=KEYS[X][f]; print(f, " ".join(f"{i+1}:{c}" for i,c in enumerate(k)))

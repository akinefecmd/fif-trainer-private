import re,sys,glob
t=open(glob.glob(f'col/{sys.argv[1]}*')[0]).read()
out=[]
for l in t.split("\n"):
    s=l.strip()
    if not s: continue
    if s.startswith("==="): out.append(s); continue
    letters=sum(c.isalpha() for c in s)
    if letters<len(s)*0.45 and not re.search(r"\d+[.,]\d+",s): continue
    if re.search(r"(Markierungsbogen|Bearbeitungsbeispiele|Prüflingsnummer|Berufsnummer|Ausbildungsbetrieb|Nebenrechnung|Bitte prüfen Sie|Ihre IHK|Prüfungsart|Familiennamen|Ausbildungsberuf$|bearbeitete Aufgabe|Haben Sie|eindeutig eingetragen|Reklamationen|ausgewertet werden|berücksichtigt werden|Arbeitshinweise|uneindeutigen|Richtigkeit|ausgefüllt)",s): continue
    s=re.sub(r"^[©@®&()0-9OD|\[\]{}\s]{1,5}\)?\s*(?=[A-ZÄÖÜa-zäöü0-9])","• ",s) if re.match(r"^[©@®&(\[{O]",s) else s
    out.append(s)
out=[l for l in out if l.startswith("===") or re.search(r"[A-Za-zÄÖÜäöü]{3}",l)]
print("\n".join(out))

"""Ajoute des images au site en les convertissant en WebP (qualité 82).

1. Déposer les nouvelles images (.jpg, .jpeg, .png) dans images/web/
2. Lancer : python outils/webp.py          (nécessite Pillow : pip install pillow)

Chaque image est convertie en .webp dans images/web/, puis l'original est rangé
dans images/originaux/jpg-web/ (non publié). images/web/ ne contient ainsi que
les fichiers utilisés par la page.
"""
import os
import shutil
from PIL import Image

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images")
WEB = os.path.join(RACINE, "web")
ARCHIVE = os.path.join(RACINE, "originaux", "jpg-web")

os.makedirs(ARCHIVE, exist_ok=True)
for nom in sorted(os.listdir(WEB)):
    if not nom.lower().endswith((".jpg", ".jpeg", ".png")):
        continue
    src = os.path.join(WEB, nom)
    dst = os.path.splitext(src)[0] + ".webp"
    Image.open(src).convert("RGB").save(dst, "WEBP", quality=82, method=6)
    print(f"{nom} -> {os.path.basename(dst)}  ({os.path.getsize(src) // 1024} Ko -> {os.path.getsize(dst) // 1024} Ko)")
    shutil.move(src, os.path.join(ARCHIVE, nom))

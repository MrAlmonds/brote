"""Imagen fija de la portada: dibuja la entrada del hospital con el banco de Godot y la guarda en src/assets/portada.

Uso (con pantalla virtual): GODOT=<ruta de Godot 4.8> python3 tools/portada.py
Necesita xvfb y Pillow. El encuadre es el de .menu-diorama en un móvil de 411×891 y en una ventana de 1440×900.
"""

import json
import os
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "portada"
# Sin rótulos: la imagen es la misma en todos los idiomas.
WORDS = {k: "" for k in ("er", "hygiene", "vaccination", "press", "health", "flu", "closed", "thanks")}
WORDS["hospital"] = "NOSO"
SHOTS = {
    # nombre: ventana, hueco (x, y, ancho, alto), tamaño del dibujo, ¿sencilla?
    "": ((1440, 900), (128, 208, 720, 522), (1600, 1000), False),
    "-alta": ((411, 891), (12, 96, 387, 224), (616, 1336), True),
}


def cover(window, hole, hour, lite):
    (w, h), (left, top, width, height) = window, hole
    box = [(left + width / 2) / w - 0.5, (top + height / 2) / h - 0.5, width / w, height / h]
    return {"type": "cover", "box": box, "floor": "", "hour": hour, "still": True, "words": WORDS, "lite": lite}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp / "vacio.json").write_text("[]")
        jobs = []
        for suffix, (window, hole, size, lite) in SHOTS.items():
            plan = [
                {"name": name + suffix, "msgs": [cover(window, hole, hour, lite)], "frames": 6}
                for name, hour in (("dia", 12), ("noche", 22.8))
            ]
            path = tmp / f"plan{suffix}.json"
            path.write_text(json.dumps(plan))
            jobs.append(
                subprocess.Popen(
                    ["xvfb-run", "-a", "-s", "-screen 0 1920x2000x24", os.environ["GODOT"]]
                    + ["--path", str(ROOT / "godot"), "--rendering-driver", "opengl3"]
                    + ["--resolution", "%dx%d" % size, "--script", "res://banco/banco.gd", "--"]
                    + [str(tmp / "vacio.json"), str(path), str(tmp)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            )
        for job in jobs:
            job.wait()
        for png in sorted(tmp.glob("*.png")):
            out = OUT / f"{png.stem}.webp"
            Image.open(png).convert("RGB").save(out, "WEBP", quality=62, method=6)
            print(out.name, out.stat().st_size)


if __name__ == "__main__":
    main()

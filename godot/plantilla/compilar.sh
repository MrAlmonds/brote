#!/bin/bash
# Compila el motor de Godot para la web solo con lo que usa NOSO: de 32 a 13,7 MB (4 comprimido).
#
# Uso: FUENTE=<godot-4.8-stable> EMSDK=<emsdk con Emscripten 7.0.5 activado> godot/plantilla/compilar.sh
# Tarda unos 7 minutos con 3 núcleos. Necesita SCons. Al terminar:
#   GODOT=<ejecutable> PLANTILLA=$FUENTE/bin/godot.web.template_release.wasm32.nothreads.zip node godot/exportar.cjs
#
# Si el juego empieza a usar una clase o un módulo nuevos, hay que volver a compilar: la consola del navegador
# avisa con «not found in base» o «Failed loading resource». Fuera quedan, entre otros: física, 2D, navegación,
# partículas, focos (SpotLight3D), reproductores de audio y vídeo, WebP y funciones obsoletas (Image.create…).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
source "$EMSDK/emsdk_env.sh" >/dev/null
profile=$(mktemp --suffix=.build)
python3 "$here/perfil.py" "$FUENTE" "$here/.." "$profile"
cd "$FUENTE"
nice scons -j"${NUCLEOS:-3}" platform=web target=template_release arch=wasm32 threads=no \
  production=yes lto=full optimize=size debug_symbols=no use_closure_compiler=yes warnings=no progress=no \
  deprecated=no minizip=no brotli=yes \
  disable_2d=yes disable_physics_3d=yes disable_navigation_3d=yes disable_xr=yes disable_advanced_gui=yes \
  modules_enabled_by_default=no module_gdscript_enabled=yes module_freetype_enabled=yes \
  module_text_server_fb_enabled=yes \
  build_profile="$profile" "$@"

"""Perfil de compilación de Godot: apaga las clases que el juego no usa.

Uso: python3 perfil.py <fuente de Godot> <proyecto> <salida.build>
Una clase de la lista se queda si su nombre aparece en algún .gd, .tscn, .gdshader o project.godot del proyecto.
"""

import json
import os
import re
import sys

# Familias que no hacen falta: animación por nodos, física, navegación, red, vídeo, partículas, interfaz 2D…
OFF = [
    r'Animation(Node|Tree|RootNode)',
    r'AnimatedTexture',
    r'AnimatedSprite3D',
    r'AudioEffect',
    r'AudioListener',
    r'AudioStream(Generator|Microphone|Player|Polyphonic|Randomizer|WAV|PlaybackPolyphonic|PlaybackResampled)',
    r'BoneConstraint3D',
    r'BoneMap',
    r'BoneSpaceAdjuster3D',
    r'BoneTwistDisperser3D',
    r'(CCD|Chain|Iterate|Jacobian|Spline|Skeleton|TwoBone)IK3D',
    r'FABRIK3D',
    r'IKModifier3D',
    r'AimModifier3D',
    r'LookAtModifier3D',
    r'ConvertTransformModifier3D',
    r'CopyTransformModifier3D',
    r'LimitAngularVelocityModifier3D',
    r'ModifierBoneTarget3D',
    r'RetargetModifier3D',
    r'JointLimitation',
    r'SpringBone',
    r'SkeletonProfile',
    r'SkeletonModification',
    r'CPUParticles',
    r'GPUParticles',
    r'ParticleProcessMaterial',
    r'Decal$',
    r'Fog',
    r'VoxelGI',
    r'Lightmap',
    r'Occluder',
    r'(Array|Box|Polygon|Quad|Sphere)Occluder3D',
    r'ReflectionProbe',
    r'AreaLight3D',
    r'SpotLight3D',
    r'Camera(Attributes|Feed|Server|Texture)',
    r'Compositor',
    r'VideoStream',
    r'MovieWriter',
    r'HTTP',
    r'PacketPeer',
    r'StreamPeer',
    r'TCPServer',
    r'UDPServer',
    r'UDSServer',
    r'SocketServer',
    r'DTLSServer',
    r'TLSOptions',
    r'X509',
    r'Crypto',
    r'HMACContext',
    r'HashingContext',
    r'AESContext',
    r'IP$',
    r'Multiplayer',
    r'JNISingleton',
    r'JavaClass',
    r'JavaObject',
    r'NativeMenu',
    r'StatusIndicator',
    r'VirtualJoystick',
    r'TouchScreenButton',
    r'XR',
    r'Physic(s|al)',
    r'(Box|Capsule|Cylinder|Sphere|ConcavePolygon|ConvexPolygon|HeightMap|SeparationRay|WorldBoundary)Shape3D',
    r'Shape3D',
    r'Vehicle',
    r'SoftBody3D',
    r'SpringArm3D',
    r'RayCast',
    r'ShapeCast',
    r'(Slider|Pin|Hinge|ConeTwist|Generic6DOF)Joint3D',
    r'Joint3D',
    r'(Animatable|Character|Rigid|Static)Body',
    r'Area(2D|3D)',
    r'Collision',
    r'Navigation',
    r'Path(2D|3D|Follow)',
    r'(Capsule|Prism|Point|Text|TubeTrail|RibbonTrail)Mesh$',
    r'Trail3D',
    r'ImmediateMesh',
    r'ImporterMesh',
    r'MeshConvexDecomposition',
    r'MeshDataTool',
    r'MeshLibrary',
    r'MeshTexture',
    r'SceneFormat',
    r'ProceduralSkyMaterial',
    r'PanoramaSkyMaterial',
    r'PhysicalSkyMaterial',
    r'CompressedCubemap',
    r'CompressedTexture(2DArray|3D|Layered)',
    r'CurveXYZTexture',
    r'CurveTexture',
    r'DrawableTexture2D',
    r'ExternalTexture',
    r'Placeholder(Cubemap|Texture3D|TextureLayered|Texture2DArray)',
    r'PortableCompressedTexture2D',
    r'TextureStreaming',
    r'StreamedTexture2D',
    r'RD',
    r'RenderingDevice',
    r'Texture(2D|3D|2DArray|Cubemap|CubemapArray|Layered)RD',
    r'UniformSetCacheRD',
    r'FramebufferCacheRD',
    r'(AcceptDialog|ConfirmationDialog|FileDialog|ColorPicker|ColorPickerButton|CodeEdit|CodeHighlighter|SyntaxHighlighter|TextEdit|RichText|GraphE|GraphF|GraphN|Tree$|TreeItem|TabBar|TabContainer|ItemList|SpinBox|OptionButton|MenuBar|MenuButton|LinkButton|CheckButton|CheckBox|LineEdit|Foldable|SplitContainer|HSplit|VSplit|TextureProgressBar|NinePatchRect|ReferenceRect|SubViewportContainer|AspectRatioContainer|FlowContainer|HFlow|VFlow|ProgressBar|HSlider|VSlider|Slider|PopupMenu|PopupPanel)',
    r'(FuzzySearch|PolygonPathFinder|PackedDataContainer|PCKPacker|OptimizedTranslation|UndoRedo|XMLParser|Expression|RegEx|ConfigFile|AStar(2D|3D)|ColorPalette|ShaderGlobalsOverride|VisibleOnScreen|RemoteTransform|RootMotionView|InstancePlaceholder|MissingNode|MissingResource|ResourcePreloader|TriangleMesh$|EncodedObjectAsID|Geometry2D|InputEventMIDI|InputEventJoypad|InputEventShortcut|ButtonGroup)',
]
# Las necesita el propio motor aunque el juego no las nombre.
KEEP = {'TriangleMesh', 'ResourceFormatLoader', 'ColorPalette'}


def main():
    source, project, out = sys.argv[1:4]
    classes = {f[:-4] for f in os.listdir(f'{source}/doc/classes')}
    text = ''
    for folder, _, files in os.walk(project):
        if any(part in ('.godot', 'web', 'banco', 'build', 'plantilla') for part in folder.split(os.sep)):
            continue
        for name in files:
            if name.endswith(('.gd', '.tscn', '.gdshader', '.godot')):
                with open(os.path.join(folder, name), encoding='utf-8') as f:
                    text += f.read()
    used = set(re.findall(r'\b[A-Z]\w+\b', text)) & classes
    rx = re.compile('^(' + '|'.join(OFF) + ')')
    off = sorted(c for c in classes - used - KEEP if rx.match(c))
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'disabled_classes': off}, f, indent=1)
    print(f'{len(off)} de {len(classes)} clases fuera')


if __name__ == '__main__':
    main()

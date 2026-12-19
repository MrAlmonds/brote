// Dibujo final: escena, desenfoque de profundidad (solo al acercarse a alguien) y, encima y siempre
// nítida, la capa de símbolos (capa 1). Con la calidad media o baja se dibuja directamente.

import * as THREE from 'three';

const SAMPLES = 16;

export class Post {
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly quad: THREE.Mesh;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat: THREE.ShaderMaterial;
  private strength = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.mat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        texel: { value: new THREE.Vector2() },
        near: { value: 0.5 },
        far: { value: 500 },
        focus: { value: 10 },
        range: { value: 1 },
        radius: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tColor; uniform sampler2D tDepth;
        uniform vec2 texel; uniform float near, far, focus, range, radius;
        float dist(vec2 uv){
          float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
          return 2.0 * near * far / (far + near - z * (far - near));
        }
        float coc(float d){ return clamp((abs(d - focus) - range) / (focus * 0.32), 0.0, 1.0); }
        void main(){
          float d0 = dist(vUv);
          float c0 = coc(d0);
          vec3 sum = texture2D(tColor, vUv).rgb; float w = 1.0;
          for (int i = 1; i <= ${SAMPLES}; i++) {
            float r = sqrt(float(i) / ${SAMPLES}.0);
            float a = float(i) * 2.39996323;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * radius * texel;
            float d = dist(uv);
            // Lo nítido no mancha lo desenfocado que tiene detrás, ni al revés.
            float c = d > d0 ? min(coc(d), c0) : coc(d);
            float k = smoothstep(r - 0.18, r + 0.02, c);
            sum += texture2D(tColor, uv).rgb * k; w += k;
          }
          float occ=0.0;
          for(int i=0;i<10;i++){
            float a=float(i)*2.399963;
            float diff=d0-dist(vUv+vec2(cos(a),sin(a))*texel*(3.0+float(i)*1.12));
            occ+=smoothstep(.004,.033,diff)*(1.0-smoothstep(.04,.19,diff));
          }
          vec2 offset=vUv-.5;
          vec3 color=(sum/w)*(1.0-occ*.038)*(1.0-.26*dot(offset,offset));
          gl_FragColor = vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** `focus` es la distancia a lo que debe verse nítido (null = todo nítido). */
  render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    background: THREE.Color,
    focus: number | null,
    dt: number,
    enabled: boolean,
  ): void {
    const { renderer } = this;
    renderer.setClearColor(background);
    const goal = enabled && focus !== null ? 1 : 0;
    this.strength += (goal - this.strength) * (1 - Math.exp(-dt * 5));
    const u = this.mat.uniforms;
    if (focus !== null) u.focus!.value += (focus - u.focus!.value) * (1 - Math.exp(-dt * 8));
    if (!enabled || this.strength < 0.02) {
      if (!enabled) this.release();
      camera.layers.enable(1);
      renderer.render(scene, camera);
      return;
    }
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!this.target || this.target.width !== size.x || this.target.height !== size.y) {
      this.release();
      this.target = new THREE.WebGLRenderTarget(size.x, size.y, {
        type: THREE.HalfFloatType,
        samples: 2,
        depthTexture: new THREE.DepthTexture(size.x, size.y),
      });
    }
    u.tColor!.value = this.target.texture;
    u.tDepth!.value = this.target.depthTexture;
    u.texel!.value.set(1 / size.x, 1 / size.y);
    u.near!.value = camera.near;
    u.far!.value = camera.far;
    u.range!.value = u.focus!.value * 0.11;
    u.radius!.value = this.strength * Math.min(18, size.y * 0.007);
    camera.layers.set(0);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    // Los símbolos y los vínculos, encima y sin desenfocar.
    renderer.autoClear = false;
    camera.layers.set(1);
    renderer.render(scene, camera);
    camera.layers.enableAll();
    renderer.autoClear = true;
  }

  private release(): void {
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
  }

  dispose(): void {
    this.release();
    this.quad.geometry.dispose();
    this.mat.dispose();
  }
}

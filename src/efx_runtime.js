/**
 * KartEFX Three.js Runtime Engine (v2.0 — AAA Stylized GLSL + Dual-Kawase HDR Bloom)
 *
 * Drop-in modular VFX engine for KartRider / Bay22 (Three.js) & Game_EFX Workbench.
 * Zero external dependencies — pure Three.js + custom GLSL shaders.
 *
 * Highlights:
 *  - Built-in 5-mip Dual-Kawase HDR Bloom + ACES Filmic Tone Mapping + Boost Speed Vignette
 *  - Simplex/FBM + Voronoi Erosion GLSL 3D Jet Plumes with Vertex Wobble & Mach Shock Diamonds
 *  - Mario Kart / KartRider Glowing Curved Rear-Wheel Drift Arcs (`wheel_arc`)
 *  - True 3D Conical Mach Sonic Boom Shockwaves with Polar Plasma Streaks
 *  - HDR Core-Glow Energy Ribbons, Molten Sparks, Electric Arcs & Cel-Lit Cartoon Smoke
 */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function randRange(pair, fallback) {
    if (Array.isArray(pair) && pair.length >= 2) {
      return pair[0] + Math.random() * (pair[1] - pair[0]);
    }
    return typeof pair === 'number' ? pair : fallback;
  }

  function evalCurve3(curve, t) {
    if (!Array.isArray(curve) || curve.length === 0) return 1;
    if (curve.length === 1) return curve[0];
    if (curve.length === 2) return lerp(curve[0], curve[1], t);
    if (t < 0.5) return lerp(curve[0], curve[1], t * 2);
    return lerp(curve[1], curve[2], (t - 0.5) * 2);
  }

  function getBlending(THREE, blend) {
    return blend === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending;
  }

  function resolveColors(THREE, layer, palette) {
    const cStart = new THREE.Color();
    const cEnd = new THREE.Color();
    const cDeep = new THREE.Color();
    const role = layer.color_role || 'core_to_primary';
    const pal = palette || {
      core: '#ffffff',
      primary: '#2bf6ff',
      secondary: '#006dff',
      accent: '#ffdf38',
      smoke: '#e2f1ff',
      multicolor: ['#ff4739', '#ffbf09', '#39fff6', '#58e858', '#c64dff'],
    };

    cDeep.set(pal.secondary || pal.primary || '#006dff');

    if (role === 'custom' && Array.isArray(layer.custom_colors) && layer.custom_colors.length >= 2) {
      cStart.set(layer.custom_colors[0]);
      cEnd.set(layer.custom_colors[1]);
      cDeep.copy(cEnd);
    } else if (role === 'primary_to_secondary') {
      cStart.set(pal.primary);
      cEnd.set(pal.secondary);
    } else if (role === 'accent') {
      cStart.set(pal.core);
      cEnd.set(pal.accent || pal.primary);
    } else if (role === 'smoke') {
      cStart.set(pal.smoke || '#e8f4ff');
      cEnd.set(pal.smoke || '#d0e4f5').multiplyScalar(0.84);
    } else if (role === 'multicolor') {
      const list = pal.multicolor && pal.multicolor.length ? pal.multicolor : [pal.primary, pal.accent, pal.secondary];
      const pick = list[Math.floor(Math.random() * list.length)];
      cStart.set(pick);
      cEnd.set(pick);
      cDeep.set(pick);
    } else {
      cStart.set(pal.core || '#ffffff');
      cEnd.set(pal.primary || '#2bf6ff');
    }
    return { cStart, cEnd, cDeep, pal };
  }

  // -------------------------------------------------------------------------
  // Shared GLSL Procedural Noise & Voronoi Library (WebGL 1/2 safe)
  // -------------------------------------------------------------------------
  const GLSL_NOISE = /* glsl */ `
    float kHash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    vec2 kHash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }
    float kNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = kHash21(i);
      float b = kHash21(i + vec2(1.0, 0.0));
      float c = kHash21(i + vec2(0.0, 1.0));
      float d = kHash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    float kFbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 3; i++) {
        v += amp * kNoise(p);
        p = rot * p * 2.04 + vec2(13.1, 7.7);
        amp *= 0.5;
      }
      return v;
    }
    float kVoronoi(vec2 x) {
      vec2 n = floor(x);
      vec2 f = fract(x);
      float md = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = kHash22(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < md) md = d;
        }
      }
      return sqrt(md);
    }
  `;

  // -------------------------------------------------------------------------
  // Built-in Multi-Mip Dual-Kawase HDR Bloom + ACES Tone Mapping Pipeline
  // -------------------------------------------------------------------------
  class BloomPipeline {
    constructor(THREE, renderer, width, height, options = {}) {
      this.THREE = THREE;
      this.renderer = renderer;
      this.enabled = options.enabled !== false;
      this.strength = options.strength ?? 0.36;
      this.threshold = options.threshold ?? 1.25;
      this.softKnee = options.softKnee ?? 0.35;
      this.exposure = options.exposure ?? 1.02;
      this.iterations = options.iterations ?? 5;

      const isWebGL2 = renderer.capabilities && renderer.capabilities.isWebGL2;
      const rtType = isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const rtOpts = {
        format: THREE.RGBAFormat,
        type: rtType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      };
      this.rtOpts = rtOpts;

      const w = Math.max(2, Math.floor(width));
      const h = Math.max(2, Math.floor(height));
      this.sceneRT = new THREE.WebGLRenderTarget(w, h, Object.assign({}, rtOpts, {
        depthBuffer: true,
        stencilBuffer: false,
        samples: isWebGL2 ? 4 : 0,
      }));
      this.brightRT = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), rtOpts);

      this.downRTs = [];
      this.upRTs = [];
      let mw = Math.max(2, w >> 1);
      let mh = Math.max(2, h >> 1);
      for (let i = 0; i < this.iterations; i++) {
        mw = Math.max(2, mw >> 1);
        mh = Math.max(2, mh >> 1);
        this.downRTs.push(new THREE.WebGLRenderTarget(mw, mh, rtOpts));
        this.upRTs.push(new THREE.WebGLRenderTarget(mw, mh, rtOpts));
      }

      // Lightweight fullscreen quad
      this.fsScene = new THREE.Scene();
      this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
      this.fsQuad.frustumCulled = false;
      this.fsScene.add(this.fsQuad);

      const baseVert = /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `;

      // 1. Soft-knee HDR bright-pass extraction
      this.brightMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tScene: { value: null },
          uThreshold: { value: this.threshold },
          uSoftKnee: { value: this.softKnee },
        },
        vertexShader: baseVert,
        fragmentShader: /* glsl */ `
          uniform sampler2D tScene;
          uniform float uThreshold;
          uniform float uSoftKnee;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tScene, vUv).rgb;
            // Sanitize any Inf/NaN and clamp runaway HDR peaks for clean saturated bloom
            c = clamp(c, vec3(0.0), vec3(8.0));
            float br = max(c.r, max(c.g, c.b));
            float knee = uThreshold * uSoftKnee + 0.0001;
            float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
            soft = (soft * soft) / (4.0 * knee);
            float contrib = max(soft, br - uThreshold) / max(br, 0.0001);
            gl_FragColor = vec4(c * clamp(contrib, 0.0, 2.5), 1.0);
          }
        `,
      });

      // 2. Dual-Kawase 5-tap Downsample
      this.downMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tDiffuse: { value: null },
          uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
        },
        vertexShader: baseVert,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse;
          uniform vec2 uTexel;
          varying vec2 vUv;
          void main() {
            vec2 o = uTexel * 1.1;
            vec3 s = texture2D(tDiffuse, vUv).rgb * 4.0;
            s += texture2D(tDiffuse, vUv + vec2(-o.x, -o.y)).rgb;
            s += texture2D(tDiffuse, vUv + vec2( o.x, -o.y)).rgb;
            s += texture2D(tDiffuse, vUv + vec2(-o.x,  o.y)).rgb;
            s += texture2D(tDiffuse, vUv + vec2( o.x,  o.y)).rgb;
            gl_FragColor = vec4(s * 0.125, 1.0);
          }
        `,
      });

      // 3. Dual-Kawase 9-tap Tent Upsample + Mip Accumulation
      this.upMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tDiffuse: { value: null },
          tAdd: { value: null },
          uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
        },
        vertexShader: baseVert,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse;
          uniform sampler2D tAdd;
          uniform vec2 uTexel;
          varying vec2 vUv;
          void main() {
            vec2 d = uTexel * 1.35;
            vec3 acc = texture2D(tDiffuse, vUv + vec2(-d.x,  d.y)).rgb;
            acc += texture2D(tDiffuse, vUv + vec2( 0.0,  d.y * 1.5)).rgb * 2.0;
            acc += texture2D(tDiffuse, vUv + vec2( d.x,  d.y)).rgb;
            acc += texture2D(tDiffuse, vUv + vec2(-d.x * 1.5, 0.0)).rgb * 2.0;
            acc += texture2D(tDiffuse, vUv).rgb * 4.0;
            acc += texture2D(tDiffuse, vUv + vec2( d.x * 1.5, 0.0)).rgb * 2.0;
            acc += texture2D(tDiffuse, vUv + vec2(-d.x, -d.y)).rgb;
            acc += texture2D(tDiffuse, vUv + vec2( 0.0, -d.y * 1.5)).rgb * 2.0;
            acc += texture2D(tDiffuse, vUv + vec2( d.x, -d.y)).rgb;
            vec3 base = texture2D(tAdd, vUv).rgb;
            gl_FragColor = vec4(base + acc / 16.0, 1.0);
          }
        `,
      });

      // 4. Final Composite: Scene + HDR Bloom + ACES Filmic Tone Mapping + Optional Boost Chromatic Edge
      this.compositeMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tScene: { value: null },
          tBloom: { value: null },
          uStrength: { value: this.strength },
          uExposure: { value: this.exposure },
          uBoost: { value: 0.0 },
        },
        vertexShader: baseVert,
        fragmentShader: /* glsl */ `
          uniform sampler2D tScene;
          uniform sampler2D tBloom;
          uniform float uStrength;
          uniform float uExposure;
          uniform float uBoost;
          varying vec2 vUv;

          vec3 acesFilmic(vec3 x) {
            const float a = 2.51;
            const float b = 0.03;
            const float c = 2.43;
            const float d = 0.59;
            const float e = 0.14;
            return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
          }

          void main() {
            vec2 dir = vUv - vec2(0.5);
            float dist = length(dir);
            // Subtle racing chromatic edge pull when boosting
            vec3 sceneCol;
            if (uBoost > 0.01) {
              vec2 shift = dir * (0.0055 * uBoost * dist);
              sceneCol.r = texture2D(tScene, vUv + shift).r;
              sceneCol.g = texture2D(tScene, vUv).g;
              sceneCol.b = texture2D(tScene, vUv - shift).b;
            } else {
              sceneCol = texture2D(tScene, vUv).rgb;
            }

            vec3 bloomCol = texture2D(tBloom, vUv).rgb;
            vec3 hdr = sceneCol + bloomCol * uStrength;

            // Subtle cinema vignette
            float vig = 1.0 - smoothstep(0.58, 1.15, dist) * (0.18 + 0.14 * uBoost);
            hdr *= vig * uExposure;

            vec3 mapped = acesFilmic(hdr);
            // Output sRGB gamma (safe positive clamp)
            mapped = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
            gl_FragColor = vec4(mapped, 1.0);
          }
        `,
      });
    }

    setSize(width, height) {
      const w = Math.max(2, Math.floor(width));
      const h = Math.max(2, Math.floor(height));
      this.sceneRT.setSize(w, h);
      this.brightRT.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
      let mw = Math.max(2, w >> 1);
      let mh = Math.max(2, h >> 1);
      for (let i = 0; i < this.iterations; i++) {
        mw = Math.max(2, mw >> 1);
        mh = Math.max(2, mh >> 1);
        this.downRTs[i].setSize(mw, mh);
        this.upRTs[i].setSize(mw, mh);
      }
    }

    render(scene, camera, opts = {}) {
      if (!this.enabled) {
        this.renderer.setRenderTarget(null);
        this.renderer.render(scene, camera);
        return;
      }

      const r = this.renderer;
      const prevTarget = r.getRenderTarget();

      // 1. Render main scene into HDR sceneRT
      r.setRenderTarget(this.sceneRT);
      r.clear();
      r.render(scene, camera);

      // 2. Extract bright HDR pixels
      this.brightMat.uniforms.tScene.value = this.sceneRT.texture;
      this.brightMat.uniforms.uThreshold.value = this.threshold;
      this.brightMat.uniforms.uSoftKnee.value = this.softKnee;
      this.fsQuad.material = this.brightMat;
      r.setRenderTarget(this.brightRT);
      r.render(this.fsScene, this.fsCam);

      // 3. Downsample pyramid
      let prevTex = this.brightRT.texture;
      let prevW = this.brightRT.width;
      let prevH = this.brightRT.height;
      this.fsQuad.material = this.downMat;
      for (let i = 0; i < this.iterations; i++) {
        const dst = this.downRTs[i];
        this.downMat.uniforms.tDiffuse.value = prevTex;
        this.downMat.uniforms.uTexel.value.set(1 / prevW, 1 / prevH);
        r.setRenderTarget(dst);
        r.render(this.fsScene, this.fsCam);
        prevTex = dst.texture;
        prevW = dst.width;
        prevH = dst.height;
      }

      // 4. Upsample & accumulate pyramid
      this.fsQuad.material = this.upMat;
      let curTex = this.downRTs[this.iterations - 1].texture;
      for (let i = this.iterations - 2; i >= 0; i--) {
        const dst = this.upRTs[i];
        const srcLower = this.downRTs[i + 1];
        this.upMat.uniforms.tDiffuse.value = curTex;
        this.upMat.uniforms.tAdd.value = this.downRTs[i].texture;
        this.upMat.uniforms.uTexel.value.set(1 / srcLower.width, 1 / srcLower.height);
        r.setRenderTarget(dst);
        r.render(this.fsScene, this.fsCam);
        curTex = dst.texture;
      }

      // 5. Final composite to screen
      this.compositeMat.uniforms.tScene.value = this.sceneRT.texture;
      this.compositeMat.uniforms.tBloom.value = curTex;
      this.compositeMat.uniforms.uStrength.value = this.strength;
      this.compositeMat.uniforms.uExposure.value = this.exposure;
      this.compositeMat.uniforms.uBoost.value = opts.boostIntensity ?? 0.0;
      this.fsQuad.material = this.compositeMat;
      r.setRenderTarget(prevTarget);
      r.render(this.fsScene, this.fsCam);
    }

    dispose() {
      this.sceneRT.dispose();
      this.brightRT.dispose();
      for (const rt of this.downRTs) rt.dispose();
      for (const rt of this.upRTs) rt.dispose();
      this.brightMat.dispose();
      this.downMat.dispose();
      this.upMat.dispose();
      this.compositeMat.dispose();
      this.fsQuad.geometry.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Texture Cache
  // -------------------------------------------------------------------------
  class TextureLibrary {
    constructor(THREE, pack, baseUrl) {
      this.THREE = THREE;
      this.pack = pack;
      this.baseUrl = baseUrl || '';
      this.metaMap = new Map();
      this.textures = new Map();
      this.loader = new THREE.TextureLoader();

      for (const meta of pack.textures || []) {
        this.metaMap.set(meta.id, meta);
      }
    }

    getMeta(id) {
      return this.metaMap.get(id) || { id, cols: 1, rows: 1, wrap_s: 'clamp', wrap_t: 'clamp' };
    }

    get(id) {
      if (this.textures.has(id)) return this.textures.get(id);
      const THREE = this.THREE;
      const meta = this.getMeta(id);
      const uris = this.pack.texture_data_uris || {};
      const src = uris[id] || (this.baseUrl ? `${this.baseUrl}/${meta.file || `textures/${id}.png`}` : '');

      const tex = this.loader.load(src);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = meta.wrap_s === 'repeat' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tex.wrapT = meta.wrap_t === 'repeat' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      this.textures.set(id, tex);
      return tex;
    }

    cloneForScroll(id) {
      const base = this.get(id);
      const cloned = base.clone();
      cloned.needsUpdate = true;
      return cloned;
    }

    dispose() {
      for (const tex of this.textures.values()) tex.dispose();
      this.textures.clear();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 1 & 2: HDR Molten Sparks / Cel-Lit Smoke / Flipbook Particles
  // -------------------------------------------------------------------------
  class ParticleLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.palette = palette;
      this.params = layer.params || {};
      this.meta = ctx.textures.getMeta(layer.texture);
      this.cols = this.meta.cols || 1;
      this.rows = this.meta.rows || 1;
      this.totalFrames = this.cols * this.rows;
      this.worldSpace = this.params.world_space !== false;
      this.isAdditive = layer.blend !== 'normal';
      this.maxParticles = Math.max(64, Math.min(420, Math.ceil((this.params.rate || this.params.burst_count || 32) * 3.4)));

      this.particles = [];
      for (let i = 0; i < this.maxParticles; i++) {
        this.particles.push({
          alive: false,
          age: 0,
          life: 1,
          pos: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          sizeScale: 1,
          rot: 0,
          spin: 0,
          frameOffset: 0,
          seed: Math.random() * 100,
          cStart: new THREE.Color(1, 1, 1),
          cEnd: new THREE.Color(1, 1, 1),
        });
      }

      const maxVerts = this.maxParticles * 4;
      const maxIndices = this.maxParticles * 6;
      this.positions = new Float32Array(maxVerts * 3);
      this.uvs = new Float32Array(maxVerts * 2);
      this.colors = new Float32Array(maxVerts * 4);
      const indices = new Uint16Array(maxIndices);
      for (let i = 0; i < this.maxParticles; i++) {
        const v = i * 4;
        const k = i * 6;
        indices[k] = v;
        indices[k + 1] = v + 1;
        indices[k + 2] = v + 2;
        indices[k + 3] = v;
        indices[k + 4] = v + 2;
        indices[k + 5] = v + 3;
      }

      this.geom = new THREE.BufferGeometry();
      this.geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
      this.geom.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
      this.geom.setAttribute('color', new THREE.BufferAttribute(this.colors, 4));
      this.geom.setIndex(new THREE.BufferAttribute(indices, 1));
      this.geom.setDrawRange(0, 0);

      const tex = ctx.textures.get(layer.texture);
      const hdr = this.isAdditive ? (this.params.hdr ?? 2.35) : 1.0;

      this.mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uMap: { value: tex },
          uHdr: { value: hdr },
          uIsAdditive: { value: this.isAdditive ? 1.0 : 0.0 },
        },
        vertexShader: /* glsl */ `
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vColor;
          void main() {
            vUv = uv;
            vColor = color;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uHdr;
          uniform float uIsAdditive;
          varying vec2 vUv;
          varying vec4 vColor;
          void main() {
            vec4 texel = texture2D(uMap, vUv);
            float a = texel.a * vColor.a;
            if (a < 0.008) discard;
            vec3 col;
            if (uIsAdditive > 0.5) {
              // Hot white core boosted into HDR bloom, colored outer aura
              float core = smoothstep(0.55, 0.96, texel.r * texel.a);
              col = mix(vColor.rgb * (uHdr * 0.78), mix(vColor.rgb, vec3(1.0), 0.72) * uHdr, core);
            } else {
              // Stylized 2-tone cel lighting for smoke / droplets / confetti
              float shade = smoothstep(0.68, 0.92, texel.r);
              col = vColor.rgb * mix(0.78, 1.12, shade);
            }
            gl_FragColor = vec4(col, a);
          }
        `,
      });

      this.mesh = new THREE.Mesh(this.geom, this.mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = this.isAdditive ? 14 : 8;
      this.parent = this.worldSpace ? ctx.worldRoot : ctx.attachTarget;
      this.parent.add(this.mesh);

      this.emitAcc = 0;
      this.burstTimer = 0;
      this.didInitialBurst = false;
      this.time = 0;

      this._camRight = new THREE.Vector3();
      this._camUp = new THREE.Vector3();
      this._camFwd = new THREE.Vector3();
      this._tmpPos = new THREE.Vector3();
      this._tmpDir = new THREE.Vector3();
      this._tmpAxis = new THREE.Vector3();
      this._tmpSide = new THREE.Vector3();
      this._tmpQuat = new THREE.Quaternion();
      this._tmpColor = new THREE.Color();
    }

    spawnAt(localPoint, socketDir) {
      let slot = null;
      for (let i = 0; i < this.particles.length; i++) {
        if (!this.particles[i].alive) {
          slot = this.particles[i];
          break;
        }
      }
      if (!slot) return;

      const THREE = this.THREE;
      const p = this.params;
      const off = this.layer.offset || [0, 0, 0];
      this._tmpPos.set(localPoint[0] + off[0], localPoint[1] + off[1], localPoint[2] + off[2]);

      const dirArr = p.direction || socketDir || [0, 0, -1];
      this._tmpDir.set(dirArr[0], dirArr[1], dirArr[2]);
      if (this._tmpDir.lengthSq() < 1e-5) this._tmpDir.set(0, 1, 0);
      this._tmpDir.normalize();

      const spread = p.spread ?? 0.3;
      this._tmpDir.x += (Math.random() - 0.5) * 2 * spread;
      this._tmpDir.y += (Math.random() - 0.5) * 2 * spread;
      this._tmpDir.z += (Math.random() - 0.5) * 2 * spread;
      this._tmpDir.normalize();

      const spd = randRange(p.speed, 5.0) * (this.layer.scale || 1);
      this._tmpDir.multiplyScalar(spd);

      if (this.worldSpace) {
        this.ctx.attachTarget.localToWorld(this._tmpPos);
        this.ctx.attachTarget.getWorldQuaternion(this._tmpQuat);
        this._tmpDir.applyQuaternion(this._tmpQuat);
      }

      slot.alive = true;
      slot.age = 0;
      slot.life = Math.max(0.05, randRange(p.lifetime, 0.4));
      slot.pos.copy(this._tmpPos);
      slot.vel.copy(this._tmpDir);
      slot.sizeScale = (0.76 + Math.random() * 0.48) * (this.layer.scale || 1);
      slot.rot = Math.random() * Math.PI * 2;
      slot.spin = randRange(p.spin, 0);
      slot.frameOffset = p.random_frame ? Math.floor(Math.random() * this.totalFrames) : 0;

      const resolved = resolveColors(THREE, this.layer, this.palette);
      slot.cStart.copy(resolved.cStart);
      slot.cEnd.copy(resolved.cEnd);
    }

    update(dt, camera, emitting, flowVel) {
      this.time += dt;
      const p = this.params;
      const socket = this.ctx.getSocket(this.layer.socket);
      const pts = socket.points;

      if (emitting && this.layer.enabled) {
        if (this.layer.kind === 'particle_burst') {
          const interval = p.interval ?? 1.2;
          const burstCount = Math.max(1, Math.round((p.burst_count ?? 24) / pts.length));
          this.burstTimer += dt;
          if (!this.didInitialBurst || (interval > 0 && this.burstTimer >= interval)) {
            this.didInitialBurst = true;
            this.burstTimer = 0;
            for (const pt of pts) {
              for (let k = 0; k < burstCount; k++) this.spawnAt(pt, socket.dir);
            }
          }
        } else {
          const rate = p.rate ?? 24;
          this.emitAcc += rate * dt;
          const count = Math.min(28, Math.floor(this.emitAcc));
          this.emitAcc -= count;
          for (let k = 0; k < count; k++) {
            const pt = pts[k % pts.length];
            this.spawnAt(pt, socket.dir);
          }
        }
      }

      this._camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      this._camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      this._camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (!this.worldSpace) {
        this.ctx.attachTarget.getWorldQuaternion(this._tmpQuat).invert();
        this._camRight.applyQuaternion(this._tmpQuat);
        this._camUp.applyQuaternion(this._tmpQuat);
        this._camFwd.applyQuaternion(this._tmpQuat);
      }

      const gravity = p.gravity ?? 0;
      const drag = p.drag ?? 0.5;
      const bounceY = p.bounce_y;
      const stretch = p.stretch ?? 0;
      const sizeCurve = p.size || [0.3, 0.5, 0.1];
      const alphaCurve = p.alpha_curve || [0.2, 1.0, 0.0];
      const opacity = this.layer.opacity ?? 1.0;

      let aliveCount = 0;
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (!pt.alive) continue;
        pt.age += dt;
        if (pt.age >= pt.life) {
          pt.alive = false;
          continue;
        }

        // Subtle aerodynamic curl turbulence so sparks & smoke weave organically
        const curl = Math.sin(this.time * 9.0 + pt.seed) * 1.4;
        pt.vel.x += curl * dt;
        pt.vel.y += gravity * dt;
        const damp = Math.exp(-drag * dt);
        pt.vel.multiplyScalar(damp);
        pt.pos.addScaledVector(pt.vel, dt);
        if (this.worldSpace && flowVel) {
          pt.pos.addScaledVector(flowVel, dt);
        }
        if (this.worldSpace && typeof bounceY === 'number' && pt.pos.y < bounceY) {
          pt.pos.y = bounceY;
          pt.vel.y = Math.abs(pt.vel.y) * 0.48;
          pt.vel.x *= 0.86;
          pt.vel.z *= 0.86;
        }
        pt.rot += pt.spin * dt;

        const t = clamp(pt.age / pt.life, 0, 1);
        const sz = Math.max(0.01, evalCurve3(sizeCurve, t) * pt.sizeScale);
        const alpha = clamp(evalCurve3(alphaCurve, t) * opacity, 0, 1);

        let axX, axY, axZ, upX, upY, upZ;
        if (stretch > 0.05) {
          this._tmpAxis.copy(pt.vel);
          if (this.worldSpace && flowVel) this._tmpAxis.addScaledVector(flowVel, 0.35);
          const vLen = this._tmpAxis.length();
          if (vLen > 0.05) this._tmpAxis.divideScalar(vLen);
          else this._tmpAxis.copy(this._camRight);

          this._tmpSide.crossVectors(this._tmpAxis, this._camFwd);
          if (this._tmpSide.lengthSq() < 1e-4) this._tmpSide.copy(this._camUp);
          else this._tmpSide.normalize();

          const halfLen = sz * 0.5 * (1 + stretch * clamp(vLen * 0.14, 0.3, 2.6));
          const halfWid = sz * 0.42;
          axX = this._tmpAxis.x * halfLen;
          axY = this._tmpAxis.y * halfLen;
          axZ = this._tmpAxis.z * halfLen;
          upX = this._tmpSide.x * halfWid;
          upY = this._tmpSide.y * halfWid;
          upZ = this._tmpSide.z * halfWid;
        } else {
          const c = Math.cos(pt.rot);
          const s = Math.sin(pt.rot);
          const hs = sz * 0.5;
          axX = (this._camRight.x * c + this._camUp.x * s) * hs;
          axY = (this._camRight.y * c + this._camUp.y * s) * hs;
          axZ = (this._camRight.z * c + this._camUp.z * s) * hs;
          upX = (-this._camRight.x * s + this._camUp.x * c) * hs;
          upY = (-this._camRight.y * s + this._camUp.y * c) * hs;
          upZ = (-this._camRight.z * s + this._camUp.z * c) * hs;
        }

        const vBase = aliveCount * 4;
        const px = pt.pos.x, py = pt.pos.y, pz = pt.pos.z;
        const posArr = this.positions;
        posArr[(vBase + 0) * 3 + 0] = px - axX - upX;
        posArr[(vBase + 0) * 3 + 1] = py - axY - upY;
        posArr[(vBase + 0) * 3 + 2] = pz - axZ - upZ;

        posArr[(vBase + 1) * 3 + 0] = px + axX - upX;
        posArr[(vBase + 1) * 3 + 1] = py + axY - upY;
        posArr[(vBase + 1) * 3 + 2] = pz + axZ - upZ;

        posArr[(vBase + 2) * 3 + 0] = px + axX + upX;
        posArr[(vBase + 2) * 3 + 1] = py + axY + upY;
        posArr[(vBase + 2) * 3 + 2] = pz + axZ + upZ;

        posArr[(vBase + 3) * 3 + 0] = px - axX + upX;
        posArr[(vBase + 3) * 3 + 1] = py - axY + upY;
        posArr[(vBase + 3) * 3 + 2] = pz - axZ + upZ;

        let frame = pt.frameOffset;
        if (this.totalFrames > 1 && !p.random_frame) {
          frame = Math.min(this.totalFrames - 1, Math.floor(t * this.totalFrames));
        }
        const col = frame % this.cols;
        const row = Math.floor(frame / this.cols);
        const du = 1 / this.cols;
        const dv = 1 / this.rows;
        const u0 = col * du;
        const u1 = u0 + du;
        const v1 = 1.0 - row * dv;
        const v0 = v1 - dv;

        const uvArr = this.uvs;
        uvArr[(vBase + 0) * 2 + 0] = u0; uvArr[(vBase + 0) * 2 + 1] = v0;
        uvArr[(vBase + 1) * 2 + 0] = u1; uvArr[(vBase + 1) * 2 + 1] = v0;
        uvArr[(vBase + 2) * 2 + 0] = u1; uvArr[(vBase + 2) * 2 + 1] = v1;
        uvArr[(vBase + 3) * 2 + 0] = u0; uvArr[(vBase + 3) * 2 + 1] = v1;

        this._tmpColor.copy(pt.cStart).lerp(pt.cEnd, t);
        const cr = this._tmpColor.r, cg = this._tmpColor.g, cb = this._tmpColor.b;
        const colArr = this.colors;
        for (let k = 0; k < 4; k++) {
          const ci = (vBase + k) * 4;
          colArr[ci + 0] = cr;
          colArr[ci + 1] = cg;
          colArr[ci + 2] = cb;
          colArr[ci + 3] = alpha;
        }

        aliveCount++;
      }

      this.geom.attributes.position.needsUpdate = true;
      this.geom.attributes.uv.needsUpdate = true;
      this.geom.attributes.color.needsUpdate = true;
      this.geom.setDrawRange(0, aliveCount * 6);
      return aliveCount > 0;
    }

    dispose() {
      this.parent.remove(this.mesh);
      this.geom.dispose();
      this.mat.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 3: AAA Stylized GLSL Jet Plume (FBM + Voronoi Erosion + Mach Diamonds)
  // -------------------------------------------------------------------------
  class JetConeLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.params = layer.params || {};
      this.group = new THREE.Group();
      this.time = 0;

      const resolved = resolveColors(THREE, layer, palette);
      const radius = (this.params.radius ?? 0.25) * (layer.scale || 1);
      const length = (this.params.length ?? 2.75) * (layer.scale || 1);
      const innerRatio = this.params.inner_ratio ?? 0.54;
      const hdr = this.params.hdr ?? 2.7;
      const erosion = this.params.erosion ?? 0.62;
      const machDiamonds = this.params.mach_diamonds ?? 3.5;

      const maskTex = ctx.textures.get(layer.texture);
      const flareTex = ctx.textures.get('glow_flare_anamorphic');

      const makeJetGeo = (r, len) => {
        const geo = new THREE.CylinderGeometry(r * 0.86, r * 0.02, len, 28, 18, true);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i); // +len/2 (nozzle) to -len/2 (tip)
          const t = (len * 0.5 - y) / len; // 0 at nozzle, 1 at tip
          const bulge = 1.0 + 0.48 * Math.sin(Math.pow(Math.max(0,t), 0.68) * Math.PI) * (1.0 - t * 0.42);
          pos.setX(i, pos.getX(i) * bulge);
          pos.setZ(i, pos.getZ(i) * bulge);
        }
        geo.rotateX(Math.PI / 2); // +Y (nozzle, uv.y=1) -> +Z, -Y (tip, uv.y=0) -> -Z
        geo.translate(0, 0, -len * 0.5);
        geo.computeVertexNormals();
        return geo;
      };

      this.outerGeo = makeJetGeo(radius, length);
      this.innerGeo = makeJetGeo(radius * innerRatio * 0.62, length * 0.66);
      this.auraGeo = makeJetGeo(radius * 1.28, length * 0.88);
      this.flareGeo = new THREE.PlaneGeometry(radius * 3.6, radius * 2.1);

      const jetVertexShader = /* glsl */ `
        uniform float uTime;
        uniform float uWobble;
        varying vec2 vUv;
        varying float vT;
        varying vec3 vNormalV;
        varying vec3 vViewDir;

        void main() {
          vUv = uv;
          float t = 1.0 - uv.y; // 0 at nozzle root, 1 at flame tail tip
          vT = t;

          vec3 pos = position;
          // Organic high-pressure roaring flame whip increasing toward the tip
          float tSafe = max(t, 0.0001);
          float sway = pow(tSafe, 1.35) * uWobble;
          float w1 = sin(t * 10.0 - uTime * 28.0 + position.x * 5.0);
          float w2 = cos(t * 14.0 - uTime * 34.0 + position.y * 5.0);
          pos.x += w1 * sway;
          pos.y += w2 * sway * 0.85;
          // High-frequency breathing radial ripple
          float radialPulse = 1.0 + 0.08 * sin(t * 18.0 - uTime * 38.0) * sin(clamp(t, 0.0, 1.0) * 3.14159);
          pos.xy *= radialPulse;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `;

      // Stylized Outer Flame Plume: FBM + Voronoi Erosion + Mach Shock Diamonds + Fresnel
      this.outerMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uMap: { value: maskTex },
          uTime: { value: 0 },
          uScroll: { value: this.params.scroll_speed ?? 8.0 },
          uWobble: { value: radius * 0.34 },
          uColorCore: { value: resolved.cStart },
          uColorMid: { value: resolved.cEnd },
          uColorOuter: { value: resolved.cDeep },
          uHdr: { value: hdr },
          uErosion: { value: erosion },
          uMach: { value: machDiamonds },
          uOpacity: { value: layer.opacity ?? 0.98 },
        },
        vertexShader: jetVertexShader,
        fragmentShader: /* glsl */ `
          ${GLSL_NOISE}
          uniform sampler2D uMap;
          uniform float uTime;
          uniform float uScroll;
          uniform vec3 uColorCore;
          uniform vec3 uColorMid;
          uniform vec3 uColorOuter;
          uniform float uHdr;
          uniform float uErosion;
          uniform float uMach;
          uniform float uOpacity;
          varying vec2 vUv;
          varying float vT;
          varying vec3 vNormalV;
          varying vec3 vViewDir;

          void main() {
            // Seamless polar wrap via sin/cos of vUv.x so zero seam exists on cylinder!
            float ang = vUv.x * 6.2831853;
            vec2 flowCoord = vec2(cos(ang) * 1.4 + sin(ang) * 0.8, vT * 4.2 - uTime * uScroll * 0.55);

            // Domain-warped FBM + Cellular Voronoi (stylized game VFX erosion signature)
            float f = kFbm(flowCoord * 1.6);
            float v = kVoronoi(vec2(cos(ang) * 2.1, vT * 5.2 - uTime * uScroll * 0.72) + vec2(f * 0.7));
            float texMask = texture2D(uMap, vec2(vUv.x * 2.0, clamp(1.0 - vT, 0.01, 0.99))).r;
            float pattern = mix(f, 1.0 - v * 0.85, 0.42) * 0.75 + texMask * 0.35;

            // Stylized flame tongue erosion: solid at nozzle (vT=0), carved tongues near tail (vT->1)
            float thresh = vT * (0.68 + uErosion * 0.55) - 0.16;
            float shape = smoothstep(thresh - 0.12, thresh + 0.14, pattern + (1.0 - vT) * 0.45);
            // Crisp cel-like secondary flame lick cutoff
            float celFlame = mix(shape, smoothstep(0.28, 0.58, shape), 0.55);

            // Soft silhouette fresnel so cone never looks polygonal
            float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
            float edgeSoft = smoothstep(0.06, 0.48, ndv);

            // Mach shock diamonds compressed near exhaust root
            float mc = max(0.0, cos(vT * uMach * 6.28318 - uTime * 20.0));
            float machWave = mc * mc * mc * mc * mc;
            float machMask = machWave * (1.0 - smoothstep(0.05, 0.82, vT));

            // 3-stop rich saturated temperature color ramp (preserves vivid hue, avoids whiteout!)
            float heat = clamp((1.0 - vT * 0.92) * 0.52 + celFlame * 0.35 + machMask * 0.42, 0.0, 1.0);
            vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.10, 0.58, heat));
            col = mix(col, uColorCore, smoothstep(0.76, 0.98, heat));

            // Focused HDR radiance on Mach diamonds & nozzle root only
            float rootHot = 1.0 - smoothstep(0.0, 0.20, vT);
            float radiance = mix(0.85, uHdr * 0.68, clamp(heat * 0.55 + rootHot * 0.35 + machMask * 0.55, 0.0, 1.0));
            col *= radiance;

            float tipFade = 1.0 - smoothstep(0.76, 1.0, vT);
            float rootFade = smoothstep(0.0, 0.045, vT);
            float alpha = celFlame * edgeSoft * tipFade * rootFade * uOpacity * 0.86;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      // Blazing Inner White-Hot Core Cone
      this.innerMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uWobble: { value: radius * 0.14 },
          uColorCore: { value: resolved.cStart },
          uColorMid: { value: resolved.cEnd },
          uHdr: { value: hdr * 1.35 },
          uMach: { value: machDiamonds },
          uOpacity: { value: layer.opacity ?? 0.98 },
        },
        vertexShader: jetVertexShader,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColorCore;
          uniform vec3 uColorMid;
          uniform float uHdr;
          uniform float uMach;
          uniform float uOpacity;
          varying float vT;
          varying vec3 vNormalV;
          varying vec3 vViewDir;

          void main() {
            float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
            float coreBeam = pow(max(ndv, 0.0001), 1.85);
            float mc = max(0.0, cos(vT * uMach * 6.28318 - uTime * 24.0));
            float mach = 0.65 + 0.55 * (mc * mc * mc * mc);
            float fade = (1.0 - smoothstep(0.08, 0.95, vT)) * smoothstep(0.0, 0.05, vT);
            vec3 col = mix(uColorMid, uColorCore, 0.62) * (uHdr * 0.62 * mach);
            float alpha = coreBeam * fade * uOpacity * 0.82;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      // Soft Outer Plasma Heat-Aura Halo (gives luxurious volumetric depth!)
      this.auraMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uWobble: { value: radius * 0.25 },
          uColorMid: { value: resolved.cEnd },
          uColorOuter: { value: resolved.cDeep },
          uOpacity: { value: (layer.opacity ?? 0.95) * 0.36 },
        },
        vertexShader: jetVertexShader,
        fragmentShader: /* glsl */ `
          uniform vec3 uColorMid;
          uniform vec3 uColorOuter;
          uniform float uOpacity;
          varying float vT;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
            float glow = pow(max(ndv, 0.0001), 2.2) * (1.0 - smoothstep(0.0, 0.95, vT)) * smoothstep(0.0, 0.08, vT);
            vec3 col = mix(uColorOuter, uColorMid, 1.0 - vT) * 1.25;
            gl_FragColor = vec4(col, glow * uOpacity);
          }
        `,
      });

      // Nozzle Anamorphic Core Flare
      this.flareMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uMap: { value: flareTex },
          uColor: { value: resolved.cStart },
          uHdr: { value: hdr * 1.15 },
          uOpacity: { value: 0.9 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform vec3 uColor;
          uniform float uHdr;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec4 t = texture2D(uMap, vUv);
            gl_FragColor = vec4(uColor * uHdr, t.a * uOpacity);
          }
        `,
      });

      const socket = ctx.getSocket(layer.socket);
      const off = layer.offset || [0, 0, 0];
      this.nozzles = [];
      for (const pt of socket.points) {
        const pivot = new THREE.Group();
        pivot.position.set(pt[0] + off[0], pt[1] + off[1], pt[2] + off[2]);
        const aura = new THREE.Mesh(this.auraGeo, this.auraMat);
        const outer = new THREE.Mesh(this.outerGeo, this.outerMat);
        const inner = new THREE.Mesh(this.innerGeo, this.innerMat);
        const flare = new THREE.Mesh(this.flareGeo, this.flareMat);
        flare.position.z = -0.06;
        aura.renderOrder = 10;
        outer.renderOrder = 11;
        inner.renderOrder = 12;
        flare.renderOrder = 13;
        pivot.add(aura, outer, inner, flare);
        this.group.add(pivot);
        this.nozzles.push({ pivot, aura, outer, inner, flare });
      }
      this.fade = 0;
      ctx.attachTarget.add(this.group);
    }

    update(dt, _cam, emitting) {
      const target = emitting && this.layer.enabled ? 1 : 0;
      this.fade += (target - this.fade) * Math.min(1, dt * 14);
      this.group.visible = this.fade > 0.01;
      if (!this.group.visible) return false;

      this.time += dt;
      const p = this.params;
      const pulseSpeed = p.pulse_speed ?? 26.0;
      const pulseAmp = p.pulse_amp ?? 0.14;
      const flutter = p.flutter ?? 0.045;

      this.outerMat.uniforms.uTime.value = this.time;
      this.innerMat.uniforms.uTime.value = this.time;
      this.auraMat.uniforms.uTime.value = this.time;

      const op = (this.layer.opacity ?? 0.98) * this.fade;
      this.outerMat.uniforms.uOpacity.value = op;
      this.innerMat.uniforms.uOpacity.value = op;
      this.auraMat.uniforms.uOpacity.value = op * 0.16;
      this.flareMat.uniforms.uOpacity.value = op * 0.45;

      for (let i = 0; i < this.nozzles.length; i++) {
        const n = this.nozzles[i];
        const phase = this.time * pulseSpeed + i * 2.1;
        const zScale = (0.35 + 0.65 * this.fade) * (1.0 + Math.sin(phase) * pulseAmp + Math.cos(phase * 1.71) * pulseAmp * 0.4);
        const xyScale = (0.55 + 0.45 * this.fade) * (1.0 + Math.sin(phase * 0.73) * pulseAmp * 0.28);
        n.outer.scale.set(xyScale, xyScale, zScale);
        n.inner.scale.set(xyScale * 0.96, xyScale * 0.96, zScale * (1.03 + Math.sin(phase * 1.3) * 0.07));
        n.aura.scale.set(xyScale * 1.04, xyScale * 1.04, zScale * 0.96);
        n.pivot.rotation.y = Math.sin(this.time * 18 + i * 2.3) * flutter;
        n.pivot.rotation.x = Math.cos(this.time * 14 + i * 1.4) * flutter * 0.6;
        const fs = 0.85 + 0.24 * Math.sin(phase * 1.2);
        n.flare.scale.set(fs, fs, 1);
      }
      return true;
    }

    dispose() {
      this.ctx.attachTarget.remove(this.group);
      this.outerGeo.dispose();
      this.innerGeo.dispose();
      this.auraGeo.dispose();
      this.flareGeo.dispose();
      this.outerMat.dispose();
      this.innerMat.dispose();
      this.auraMat.dispose();
      this.flareMat.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 4: NEW — Mario Kart / KartRider Glowing Curved Rear-Wheel Drift Arcs
  // -------------------------------------------------------------------------
  class WheelArcLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.params = layer.params || {};
      this.group = new THREE.Group();
      this.time = 0;
      this.fade = 0;

      const resolved = resolveColors(THREE, layer, palette);
      const radius = (this.params.radius ?? 0.52) * (layer.scale || 1);
      const tube = (this.params.tube ?? 0.15) * (layer.scale || 1);
      const arcAngle = this.params.arc_angle ?? 2.35;
      const hdr = this.params.hdr ?? 2.6;

      // Sculpted partial curved plasma arc ribbon hugging rear tire
      this.geom = new THREE.TorusGeometry(radius, tube, 10, 28, arcAngle);
      // Taper both ends of the torus arc cleanly into sleek flame tips
      const pos = this.geom.attributes.position;
      const uv = this.geom.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i); // 0..1 along arc
        const taper = Math.sin(u * Math.PI);
        const angle = u * arcAngle;
        const cx = Math.cos(angle) * radius;
        const cy = Math.sin(angle) * radius;
        const dx = pos.getX(i) - cx;
        const dy = pos.getY(i) - cy;
        const dz = pos.getZ(i);
        const scale = 0.12 + 0.88 * Math.pow(taper, 0.65);
        pos.setXYZ(i, cx + dx * scale, cy + dy * scale, dz * scale);
      }
      this.geom.computeVertexNormals();

      this.mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uTime: { value: 0 },
          uScroll: { value: this.params.scroll_speed ?? 6.5 },
          uColorCore: { value: resolved.cStart },
          uColorMid: { value: resolved.cEnd },
          uColorDeep: { value: resolved.cDeep },
          uHdr: { value: hdr },
          uOpacity: { value: layer.opacity ?? 0.96 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalV = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          ${GLSL_NOISE}
          uniform float uTime;
          uniform float uScroll;
          uniform vec3 uColorCore;
          uniform vec3 uColorMid;
          uniform vec3 uColorDeep;
          uniform float uHdr;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;

          void main() {
            float u = vUv.x;
            float env = smoothstep(0.0, 0.22, u) * (1.0 - smoothstep(0.68, 1.0, u));
            vec2 flow = vec2(u * 6.0 - uTime * uScroll, vUv.y * 2.5);
            float f = kFbm(flow);
            float v = 1.0 - kVoronoi(flow * 1.4);
            float fire = smoothstep(0.22, 0.78, mix(f, v, 0.45) + env * 0.45);
            float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
            float core = pow(max(ndv, 0.0001), 1.5) * fire;

            vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.1, 0.55, fire));
            col = mix(col, uColorCore, smoothstep(0.62, 0.94, core));
            col *= mix(0.95, uHdr * 0.82, core);

            float alpha = fire * env * smoothstep(0.05, 0.45, ndv) * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const socket = ctx.getSocket(layer.socket);
      const off = layer.offset || [0, 0.16, 0];
      this.arcs = [];
      for (const pt of socket.points) {
        const holder = new THREE.Group();
        holder.position.set(pt[0] + off[0], pt[1] + off[1], pt[2] + off[2]);
        const sign = pt[0] >= 0 ? 1 : -1;
        // Orient arc around the rear tire's outer/rear circumference!
        const m1 = new THREE.Mesh(this.geom, this.mat);
        m1.rotation.y = Math.PI / 2;
        m1.rotation.x = 0.22;
        m1.rotation.z = Math.PI * 0.62;
        m1.position.x = sign * 0.16;
        m1.renderOrder = 13;

        // Secondary slightly flared electric wing-arc
        const m2 = new THREE.Mesh(this.geom, this.mat);
        m2.rotation.y = Math.PI / 2 + sign * 0.28;
        m2.rotation.z = Math.PI * 0.56;
        m2.scale.set(1.18, 1.18, 0.85);
        m2.position.x = sign * 0.22;
        m2.renderOrder = 13;

        holder.add(m1, m2);
        this.group.add(holder);
        this.arcs.push({ holder, m1, m2, sign });
      }
      ctx.attachTarget.add(this.group);
    }

    update(dt, _cam, emitting) {
      const target = emitting && this.layer.enabled ? 1 : 0;
      this.fade += (target - this.fade) * Math.min(1, dt * 12);
      this.group.visible = this.fade > 0.01;
      if (!this.group.visible) return false;

      this.time += dt;
      this.mat.uniforms.uTime.value = this.time;
      this.mat.uniforms.uOpacity.value = (this.layer.opacity ?? 0.96) * this.fade;
      const pSpeed = this.params.pulse_speed ?? 22.0;

      for (let i = 0; i < this.arcs.length; i++) {
        const a = this.arcs[i];
        const pulse = 0.92 + 0.14 * Math.sin(this.time * pSpeed + i * 1.7);
        a.holder.scale.setScalar((0.5 + 0.5 * this.fade) * pulse);
        a.m2.rotation.x = 0.15 + 0.08 * Math.sin(this.time * 16 + i);
      }
      return true;
    }

    dispose() {
      this.ctx.attachTarget.remove(this.group);
      this.geom.dispose();
      this.mat.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 5: AAA World-Space 3D HDR Ribbon Trail (Core + Plasma Noise Dissolve)
  // -------------------------------------------------------------------------
  class RibbonTrailLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.palette = palette;
      this.params = layer.params || {};
      this.segments = Math.max(10, Math.min(64, this.params.segments || 28));
      this.horizontal = !!this.params.horizontal;
      this.isAdditive = layer.blend !== 'normal';
      this.time = 0;

      const resolved = resolveColors(THREE, layer, palette);
      this.cStart = resolved.cStart;
      this.cEnd = resolved.cEnd;
      this.multicolor = layer.color_role === 'multicolor';
      this.pal = resolved.pal;

      const hdr = this.isAdditive ? (this.params.hdr ?? 2.3) : 1.0;
      this.tex = ctx.textures.cloneForScroll(layer.texture);

      this.mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uMap: { value: this.tex },
          uScroll: { value: 0 },
          uTime: { value: 0 },
          uHdr: { value: hdr },
          uIsAdditive: { value: this.isAdditive ? 1.0 : 0.0 },
        },
        vertexShader: /* glsl */ `
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vColor;
          void main() {
            vUv = uv;
            vColor = color;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          ${GLSL_NOISE}
          uniform sampler2D uMap;
          uniform float uScroll;
          uniform float uTime;
          uniform float uHdr;
          uniform float uIsAdditive;
          varying vec2 vUv;
          varying vec4 vColor;
          void main() {
            vec2 uv = vec2(vUv.x + uScroll, vUv.y);
            vec4 texel = texture2D(uMap, uv);
            // Smooth head-in fade so ribbon attaches cleanly to wingtip/wheel
            float headIn = smoothstep(0.0, 0.14, vUv.x);
            float a = texel.a * vColor.a * headIn;
            if (a < 0.008) discard;

            vec3 col;
            if (uIsAdditive > 0.5) {
              float dy = abs(vUv.y * 2.0 - 1.0);
              float hotCore = exp(-dy * dy * 18.0);
              float shimmer = 0.85 + 0.28 * kNoise(vec2(vUv.x * 5.0 - uTime * 9.0, vUv.y * 3.0));
              col = mix(vColor.rgb * (uHdr * 0.72), mix(vColor.rgb, vec3(1.0), 0.76) * uHdr, hotCore * texel.r) * shimmer;
            } else {
              col = texel.rgb * vColor.rgb;
            }
            gl_FragColor = vec4(col, a);
          }
        `,
      });

      const socket = ctx.getSocket(layer.socket);
      this.trails = [];
      for (const pt of socket.points) {
        const vertCount = this.segments * 2;
        const positions = new Float32Array(vertCount * 3);
        const uvs = new Float32Array(vertCount * 2);
        const colors = new Float32Array(vertCount * 4);
        const indices = [];
        for (let i = 0; i < this.segments - 1; i++) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geom.setAttribute('color', new THREE.BufferAttribute(colors, 4));
        geom.setIndex(indices);
        geom.setDrawRange(0, 0);

        const mesh = new THREE.Mesh(geom, this.mat);
        mesh.frustumCulled = false;
        mesh.renderOrder = this.horizontal ? 6 : 12;
        ctx.worldRoot.add(mesh);

        this.trails.push({
          localPoint: pt,
          nodes: [],
          geom,
          mesh,
          positions,
          uvs,
          colors,
          sampleAcc: 0,
        });
      }

      this._tmpPos = new THREE.Vector3();
      this._tmpDir = new THREE.Vector3();
      this._tmpSide = new THREE.Vector3();
      this._tmpCam = new THREE.Vector3();
      this._tmpColor = new THREE.Color();
    }

    update(dt, camera, emitting, flowVel) {
      this.time += dt;
      const p = this.params;
      const life = p.lifetime ?? 0.45;
      const width = (p.width ?? 0.30) * (this.layer.scale || 1);
      const scrollSpeed = p.scroll_speed ?? 4.2;
      const taper = p.taper !== false;
      const opacity = this.layer.opacity ?? 0.92;
      const off = this.layer.offset || [0, 0, 0];
      const sampleStep = life / this.segments;

      this.mat.uniforms.uScroll.value = -(this.time * scrollSpeed);
      this.mat.uniforms.uTime.value = this.time;

      let anyAlive = false;
      for (const tr of this.trails) {
        for (let i = tr.nodes.length - 1; i >= 0; i--) {
          const node = tr.nodes[i];
          node.age += dt;
          if (flowVel) node.pos.addScaledVector(flowVel, dt);
          if (node.age >= life) tr.nodes.splice(i, 1);
        }

        if (emitting && this.layer.enabled) {
          this._tmpPos.set(
            tr.localPoint[0] + off[0],
            tr.localPoint[1] + off[1],
            tr.localPoint[2] + off[2]
          );
          this.ctx.attachTarget.localToWorld(this._tmpPos);

          tr.sampleAcc += dt;
          if (tr.nodes.length === 0) {
            tr.nodes.unshift({ pos: this._tmpPos.clone(), age: 0 });
          } else {
            tr.nodes[0].pos.copy(this._tmpPos);
            tr.nodes[0].age = 0;
            if (tr.sampleAcc >= sampleStep) {
              tr.sampleAcc = 0;
              tr.nodes.unshift({ pos: this._tmpPos.clone(), age: 0 });
              if (tr.nodes.length > this.segments) tr.nodes.pop();
            }
          }
        }

        const n = tr.nodes.length;
        if (n < 2) {
          tr.geom.setDrawRange(0, 0);
          continue;
        }
        anyAlive = true;

        for (let i = 0; i < n; i++) {
          const cur = tr.nodes[i];
          const prev = tr.nodes[Math.max(0, i - 1)];
          const next = tr.nodes[Math.min(n - 1, i + 1)];
          this._tmpDir.subVectors(prev.pos, next.pos);
          if (this._tmpDir.lengthSq() < 1e-6) this._tmpDir.set(0, 0, 1);
          else this._tmpDir.normalize();

          if (this.horizontal) {
            this._tmpSide.set(-this._tmpDir.z, 0, this._tmpDir.x);
            if (this._tmpSide.lengthSq() < 1e-6) this._tmpSide.set(1, 0, 0);
            else this._tmpSide.normalize();
          } else {
            this._tmpCam.subVectors(camera.position, cur.pos).normalize();
            this._tmpSide.crossVectors(this._tmpDir, this._tmpCam);
            if (this._tmpSide.lengthSq() < 1e-5) this._tmpSide.set(0, 1, 0);
            else this._tmpSide.normalize();
          }

          const t = i / (n - 1);
          const ageT = clamp(cur.age / life, 0, 1);
          const halfW = width * 0.5 * (taper ? Math.pow(1.0 - t, 0.72) : 1.0);
          const a = opacity * Math.pow(1.0 - ageT, 1.25) * (1.0 - t * 0.55);

          if (this.multicolor) {
            const hue = ((this.time * 0.7 - t * 0.9) % 1 + 1) % 1;
            this._tmpColor.setHSL(hue, 0.95, 0.62);
          } else {
            this._tmpColor.copy(this.cStart).lerp(this.cEnd, t);
          }

          const vi = i * 2;
          tr.positions[(vi + 0) * 3 + 0] = cur.pos.x - this._tmpSide.x * halfW;
          tr.positions[(vi + 0) * 3 + 1] = cur.pos.y - this._tmpSide.y * halfW;
          tr.positions[(vi + 0) * 3 + 2] = cur.pos.z - this._tmpSide.z * halfW;

          tr.positions[(vi + 1) * 3 + 0] = cur.pos.x + this._tmpSide.x * halfW;
          tr.positions[(vi + 1) * 3 + 1] = cur.pos.y + this._tmpSide.y * halfW;
          tr.positions[(vi + 1) * 3 + 2] = cur.pos.z + this._tmpSide.z * halfW;

          const u = t * 2.5;
          tr.uvs[(vi + 0) * 2 + 0] = u; tr.uvs[(vi + 0) * 2 + 1] = 0;
          tr.uvs[(vi + 1) * 2 + 0] = u; tr.uvs[(vi + 1) * 2 + 1] = 1;

          for (let k = 0; k < 2; k++) {
            const ci = (vi + k) * 4;
            tr.colors[ci + 0] = this._tmpColor.r;
            tr.colors[ci + 1] = this._tmpColor.g;
            tr.colors[ci + 2] = this._tmpColor.b;
            tr.colors[ci + 3] = a;
          }
        }

        tr.geom.attributes.position.needsUpdate = true;
        tr.geom.attributes.uv.needsUpdate = true;
        tr.geom.attributes.color.needsUpdate = true;
        tr.geom.setDrawRange(0, (n - 1) * 6);
      }
      return anyAlive;
    }

    dispose() {
      for (const tr of this.trails) {
        this.ctx.worldRoot.remove(tr.mesh);
        tr.geom.dispose();
      }
      this.mat.dispose();
      this.tex.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 6: Razor-Sharp 3D Conical Mach Sonic Boom & Polar Plasma Shockwave
  // -------------------------------------------------------------------------
  class ShockwaveRingLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.params = layer.params || {};
      this.resolved = resolveColors(THREE, layer, palette);
      this.orient = this.params.orientation || 'rear';
      this.hdr = this.params.hdr ?? 2.5;

      // True 3D Mach sonic-boom cone for rear exhaust, sharp radial disc for ground/billboard!
      if (this.orient === 'rear') {
        const cone = new THREE.CylinderGeometry(0.42, 1.0, 0.78, 36, 4, true);
        cone.rotateX(Math.PI / 2); // narrow lead forward (+Z), flared rim trailing (-Z)
        this.geom = cone;
      } else {
        this.geom = new THREE.PlaneGeometry(2, 2);
      }

      this.rings = [];
      this.timer = 0;
      this.didFirst = false;
    }

    _makeRingMaterial() {
      const THREE = this.THREE;
      if (this.orient === 'rear') {
        // 3D Mach Vapor / Energy Shock Cone Shader (Fighter-jet / KartRider Drift style!)
        return new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: getBlending(THREE, this.layer.blend),
          uniforms: {
            uProgress: { value: 0 },
            uColorCore: { value: this.resolved.cStart },
            uColorMid: { value: this.resolved.cEnd },
            uHdr: { value: this.hdr },
            uOpacity: { value: this.layer.opacity ?? 0.92 },
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalV;
            varying vec3 vViewDir;
            void main() {
              vUv = uv;
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormalV = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: /* glsl */ `
            ${GLSL_NOISE}
            uniform float uProgress;
            uniform vec3 uColorCore;
            uniform vec3 uColorMid;
            uniform float uHdr;
            uniform float uOpacity;
            varying vec2 vUv;
            varying vec3 vNormalV;
            varying vec3 vViewDir;

            void main() {
              // vUv.y = 1 is leading sharp Mach edge, vUv.y = 0 is feathered wake rim
              float ang = vUv.x * 6.2831853;
              float streaks = kFbm(vec2(cos(ang) * 3.2 + sin(ang) * 1.4, vUv.y * 4.5 - uProgress * 4.0));
              // Razor-sharp leading shock lip + secondary harmonic ring (safe squared exp, no pow(neg))
              float dLead = (vUv.y - 0.86) * 11.0;
              float dSub = (vUv.y - 0.44) * 16.0;
              float leadRing = exp(-(dLead * dLead));
              float subRing = exp(-(dSub * dSub)) * 0.52;
              float wake = smoothstep(0.06, 0.86, vUv.y) * smoothstep(0.32, 0.78, streaks) * 0.44;
              float edge = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));

              float energy = (leadRing * 1.15 + subRing + wake) * edge;
              float lifeFade = (1.0 - smoothstep(0.35, 1.0, uProgress)) * smoothstep(0.0, 0.12, uProgress);
              float alpha = clamp(energy * lifeFade * uOpacity, 0.0, 1.0);
              if (alpha < 0.01) discard;

              vec3 col = mix(uColorMid, uColorCore, clamp(leadRing * 0.82, 0.0, 1.0)) * mix(1.0, uHdr * 0.85, leadRing);
              gl_FragColor = vec4(col, alpha);
            }
          `,
        });
      }

      // Ground / Billboard Polar Plasma Shockwave Ring (crisp hollow center, zero misty fog!)
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, this.layer.blend),
        uniforms: {
          uProgress: { value: 0 },
          uColorCore: { value: this.resolved.cStart },
          uColorMid: { value: this.resolved.cEnd },
          uHdr: { value: this.hdr },
          uOpacity: { value: this.layer.opacity ?? 0.92 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          ${GLSL_NOISE}
          uniform float uProgress;
          uniform vec3 uColorCore;
          uniform vec3 uColorMid;
          uniform float uHdr;
          uniform float uOpacity;
          varying vec2 vUv;

          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0 || r < 0.35) discard;
            float ang = atan(p.y, p.x);
            float rays = 0.72 + 0.38 * kNoise(vec2(cos(ang) * 4.0 + uProgress * 2.0, sin(ang) * 4.0));
            // Crisp outer leading ring + thin trailing harmonic ring (safe squared exp)
            float dMain = (r - 0.84) * 19.0;
            float dInner = (r - 0.65) * 26.0;
            float mainRing = exp(-(dMain * dMain));
            float innerRing = exp(-(dInner * dInner)) * 0.48;
            float band = smoothstep(0.58, 0.84, r) * (1.0 - smoothstep(0.84, 0.95, r)) * rays * 0.36;
            float intensity = mainRing * 1.05 + innerRing + band;
            float lifeFade = (1.0 - smoothstep(0.35, 1.0, uProgress)) * smoothstep(0.0, 0.12, uProgress);
            float alpha = clamp(intensity * lifeFade * uOpacity, 0.0, 1.0);
            if (alpha < 0.01) discard;
            vec3 col = mix(uColorMid, uColorCore, clamp(mainRing * 0.72, 0.0, 1.0)) * mix(0.95, uHdr * 0.82, mainRing);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
    }

    spawnRing(pt) {
      const THREE = this.THREE;
      const off = this.layer.offset || [0, 0, 0];
      const mat = this._makeRingMaterial();
      const mesh = new THREE.Mesh(this.geom, mat);
      mesh.renderOrder = 15;
      if (this.orient === 'ground') mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pt[0] + off[0], pt[1] + off[1], pt[2] + off[2]);
      this.ctx.attachTarget.add(mesh);
      this.rings.push({
        mesh,
        mat,
        age: 0,
        originZ: pt[2] + off[2],
      });
    }

    update(dt, camera, emitting) {
      const p = this.params;
      const interval = p.interval ?? 0.9;
      const duration = Math.max(0.1, p.duration ?? 0.36);
      const rStart = (p.start_radius ?? 0.35) * (this.layer.scale || 1);
      const rEnd = (p.end_radius ?? 1.95) * (this.layer.scale || 1);
      const driftZ = p.drift_z ?? -2.6;

      if (emitting && this.layer.enabled) {
        this.timer += dt;
        if (!this.didFirst || (interval > 0 && this.timer >= interval)) {
          this.didFirst = true;
          this.timer = 0;
          const socket = this.ctx.getSocket(this.layer.socket);
          if (socket.points.length === 2 && this.orient === 'rear') {
            const a = socket.points[0], b = socket.points[1];
            this.spawnRing([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]);
          } else {
            for (const pt of socket.points) this.spawnRing(pt);
          }
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.age += dt;
        if (r.age >= duration) {
          this.ctx.attachTarget.remove(r.mesh);
          r.mat.dispose();
          this.rings.splice(i, 1);
          continue;
        }
        const t = r.age / duration;
        const ease = 1 - Math.pow(1 - t, 3);
        const radius = lerp(rStart, rEnd, ease);
        if (this.orient === 'rear') {
          r.mesh.scale.set(radius, radius, lerp(0.55, 1.45, ease));
        } else {
          r.mesh.scale.setScalar(radius);
        }
        r.mesh.position.z = r.originZ + driftZ * t;
        r.mat.uniforms.uProgress.value = t;
        if (this.orient === 'billboard') r.mesh.lookAt(camera.position);
      }
      return this.rings.length > 0;
    }

    dispose() {
      for (const r of this.rings) {
        this.ctx.attachTarget.remove(r.mesh);
        r.mat.dispose();
      }
      this.rings = [];
      this.geom.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 7: Sleek Razor-Thin HDR Warp Speed Streaks
  // -------------------------------------------------------------------------
  class SpeedStreaksLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.params = layer.params || {};
      this.group = new THREE.Group();
      this.fade = 0;

      const resolved = resolveColors(THREE, layer, palette);
      const count = Math.max(8, Math.min(64, this.params.count || 32));
      const length = (this.params.length ?? 5.6) * (layer.scale || 1);
      const thickness = (this.params.thickness ?? 0.065) * (layer.scale || 1);
      const hdr = this.params.hdr ?? 2.2;

      this.geom = new THREE.PlaneGeometry(length, thickness);
      this.geom.rotateY(Math.PI / 2);

      this.mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uColorCore: { value: resolved.cStart },
          uColorOuter: { value: resolved.cEnd },
          uHdr: { value: hdr },
          uOpacity: { value: layer.opacity ?? 0.78 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColorCore;
          uniform vec3 uColorOuter;
          uniform float uHdr;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float along = smoothstep(0.0, 0.72, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
            float dy = (vUv.y * 2.0 - 1.0) * 2.8;
            float across = exp(-(dy * dy));
            float a = along * across * uOpacity;
            if (a < 0.01) discard;
            vec3 col = mix(uColorOuter, uColorCore, along * across) * uHdr;
            gl_FragColor = vec4(col, a);
          }
        `,
      });

      this.lines = [];
      const rMin = this.params.radius_min ?? 2.4;
      const rMax = this.params.radius_max ?? 5.4;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(this.geom, this.mat);
        mesh.renderOrder = 16;
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const rad = lerp(rMin, rMax, Math.random());
        const z = lerp(-14, 14, Math.random());
        mesh.position.set(Math.cos(ang) * rad, Math.max(0.35, 1.3 + Math.sin(ang) * rad * 0.52), z);
        mesh.rotation.z = ang;
        this.group.add(mesh);
        this.lines.push({ mesh, ang, rad, speedMul: 0.75 + Math.random() * 0.55 });
      }
      ctx.attachTarget.add(this.group);
    }

    update(dt, _cam, emitting) {
      const target = emitting && this.layer.enabled ? 1 : 0;
      this.fade += (target - this.fade) * Math.min(1, dt * 10);
      this.group.visible = this.fade > 0.01;
      if (!this.group.visible) return false;

      const spd = this.params.speed ?? 44.0;
      const rMin = this.params.radius_min ?? 2.4;
      const rMax = this.params.radius_max ?? 5.4;
      this.mat.uniforms.uOpacity.value = (this.layer.opacity ?? 0.78) * this.fade;

      for (const item of this.lines) {
        item.mesh.position.z -= spd * item.speedMul * dt;
        if (item.mesh.position.z < -14) {
          item.mesh.position.z = 12 + Math.random() * 5;
          item.rad = lerp(rMin, rMax, Math.random());
          item.ang = Math.random() * Math.PI * 2;
          item.mesh.position.x = Math.cos(item.ang) * item.rad;
          item.mesh.position.y = Math.max(0.35, 1.3 + Math.sin(item.ang) * item.rad * 0.52);
          item.mesh.rotation.z = item.ang;
        }
      }
      return true;
    }

    dispose() {
      this.ctx.attachTarget.remove(this.group);
      this.geom.dispose();
      this.mat.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Layer 8: AAA Sci-Fi Fresnel Hex Force-Field Shield with Scan Wave
  // -------------------------------------------------------------------------
  class EnergyDomeLayerController {
    constructor(THREE, ctx, layer, palette) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.layer = layer;
      this.params = layer.params || {};
      this.time = 0;
      this.fade = 0;

      const resolved = resolveColors(THREE, layer, palette);
      this.tex = ctx.textures.cloneForScroll(layer.texture);
      this.tex.repeat.set(2.5, 2.0);
      this.geom = new THREE.SphereGeometry(1, 36, 24);

      this.mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: getBlending(THREE, layer.blend),
        uniforms: {
          uMap: { value: this.tex },
          uTime: { value: 0 },
          uColorCore: { value: resolved.cStart },
          uColorOuter: { value: resolved.cEnd },
          uColorDeep: { value: resolved.cDeep },
          uOffset: { value: new THREE.Vector2(0, 0) },
          uHdr: { value: this.params.hdr ?? 2.2 },
          uOpacity: { value: layer.opacity ?? 0.65 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          varying vec3 vLocalPos;
          void main() {
            vUv = uv;
            vLocalPos = position;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalV = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform vec3 uColorCore;
          uniform vec3 uColorOuter;
          uniform vec3 uColorDeep;
          uniform vec2 uOffset;
          uniform float uHdr;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          varying vec3 vLocalPos;
          void main() {
            float ndv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
            float fresnel = pow(max(1.0 - ndv, 0.0001), 2.5);
            vec4 hex = texture2D(uMap, vUv * vec2(3.0, 2.0) + uOffset);
            // Sweeping horizontal energy scanline wave (safe squared exp)
            float scanPos = fract(uTime * 0.45) * 2.2 - 1.1;
            float ds = (vLocalPos.y - scanPos) * 7.0;
            float scanWave = exp(-(ds * ds));

            float energy = fresnel * 1.05 + hex.r * (0.24 + 0.62 * fresnel + scanWave * 0.85);
            vec3 col = mix(uColorDeep, uColorOuter, fresnel * 0.72 + hex.r * 0.28);
            col = mix(col, uColorCore, clamp(fresnel * 0.65 + scanWave * 0.65, 0.0, 1.0));
            col *= mix(0.92, uHdr * 0.85, clamp(fresnel + scanWave * 0.55, 0.0, 1.0));

            float alpha = clamp(energy * uOpacity, 0.0, 1.0);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      this.mesh = new THREE.Mesh(this.geom, this.mat);
      this.mesh.renderOrder = 17;
      const socket = ctx.getSocket(layer.socket);
      const pt = socket.points[0] || [0, 0.85, 0];
      const off = layer.offset || [0, 0, 0];
      this.mesh.position.set(pt[0] + off[0], pt[1] + off[1], pt[2] + off[2]);
      ctx.attachTarget.add(this.mesh);
    }

    update(dt, _cam, emitting) {
      const target = emitting && this.layer.enabled ? 1 : 0;
      this.fade += (target - this.fade) * Math.min(1, dt * 10);
      this.mesh.visible = this.fade > 0.01;
      if (!this.mesh.visible) return false;

      this.time += dt;
      const p = this.params;
      const s = this.layer.scale || 1;
      const pulse = 1 + Math.sin(this.time * (p.pulse_speed ?? 4.5)) * (p.pulse_amp ?? 0.035);
      this.mesh.scale.set(
        (p.radius_x ?? 1.85) * s * pulse,
        (p.radius_y ?? 1.35) * s * pulse,
        (p.radius_z ?? 2.85) * s * pulse
      );
      this.mat.uniforms.uTime.value = this.time;
      this.mat.uniforms.uOffset.value.set(
        this.time * (p.scroll_u ?? 0.35),
        this.time * (p.scroll_v ?? 0.55)
      );
      this.mat.uniforms.uOpacity.value = (this.layer.opacity ?? 0.65) * this.fade;
      return true;
    }

    dispose() {
      this.ctx.attachTarget.remove(this.mesh);
      this.geom.dispose();
      this.mat.dispose();
      this.tex.dispose();
    }
  }

  // -------------------------------------------------------------------------
  // Composite Effect Instance
  // -------------------------------------------------------------------------
  class EffectInstance {
    constructor(THREE, ctx, recipe) {
      this.THREE = THREE;
      this.ctx = ctx;
      this.recipe = recipe;
      this.emitting = true;
      this.remainingDuration = null;
      this.controllers = [];

      const basePalette = ctx.getPalette(recipe.palette);
      for (const layer of recipe.layers || []) {
        const pal = layer.palette_override ? ctx.getPalette(layer.palette_override) : basePalette;
        let ctrl = null;
        if (layer.kind === 'particle_stream' || layer.kind === 'particle_burst') {
          ctrl = new ParticleLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'jet_cone') {
          ctrl = new JetConeLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'wheel_arc') {
          ctrl = new WheelArcLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'ribbon_trail') {
          ctrl = new RibbonTrailLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'shockwave_ring') {
          ctrl = new ShockwaveRingLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'speed_streaks') {
          ctrl = new SpeedStreaksLayerController(THREE, ctx, layer, pal);
        } else if (layer.kind === 'energy_dome') {
          ctrl = new EnergyDomeLayerController(THREE, ctx, layer, pal);
        }
        if (ctrl) this.controllers.push(ctrl);
      }

      // Reactive dynamic accent light illuminating asphalt & rear chassis
      this.light = null;
      if ((recipe.light_intensity ?? 0) > 0.05) {
        this.light = new THREE.PointLight(basePalette.glow_light || basePalette.primary, 0, 15, 1.5);
        this.light.position.set(0, 1.05, -2.5);
        ctx.attachTarget.add(this.light);
      }
      this.lightFade = 0;
    }

    update(dt, camera, flowVel) {
      if (this.remainingDuration !== null) {
        this.remainingDuration -= dt;
        if (this.remainingDuration <= 0) this.emitting = false;
      }

      let anyAlive = false;
      for (const ctrl of this.controllers) {
        if (ctrl.update(dt, camera, this.emitting, flowVel)) anyAlive = true;
      }

      if (this.light) {
        const target = this.emitting ? (this.recipe.light_intensity || 1.6) * 2.2 : 0;
        this.lightFade += (target - this.lightFade) * Math.min(1, dt * 12);
        this.light.intensity = this.lightFade;
      }

      return this.emitting || anyAlive;
    }

    dispose() {
      for (const ctrl of this.controllers) ctrl.dispose();
      this.controllers = [];
      if (this.light) {
        this.ctx.attachTarget.remove(this.light);
        this.light = null;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Public VFXManager
  // -------------------------------------------------------------------------
  class VFXManager {
    constructor(THREE, scene, attachTarget, pack, options = {}) {
      this.THREE = THREE;
      this.scene = scene;
      this.attachTarget = attachTarget;
      this.pack = pack;
      this.worldRoot = new THREE.Group();
      this.worldRoot.name = 'KartEFXWorldRoot';
      scene.add(this.worldRoot);

      this.textures = new TextureLibrary(THREE, pack, options.textureBaseUrl || '');
      this.palettes = new Map();
      this.presets = new Map();
      this.sockets = Object.assign({}, pack.sockets || {}, options.socketOverrides || {});

      for (const p of pack.palettes || []) this.palettes.set(p.id, p);
      for (const pr of pack.presets || []) this.presets.set(pr.id, pr);

      this.activeMap = new Map();
      this.oneShots = [];
    }

    getPalette(id) {
      return this.palettes.get(id) || this.palettes.values().next().value || {
        id: 'default',
        core: '#ffffff',
        primary: '#2bf6ff',
        secondary: '#006dff',
        accent: '#ffdf38',
        smoke: '#e6f5ff',
        glow_light: '#2bf6ff',
      };
    }

    getSocket(id) {
      return this.sockets[id] || { points: [[0, 0.85, 0]], dir: [0, 0, -1] };
    }

    registerPreset(recipe) {
      this.presets.set(recipe.id, recipe);
    }

    setActive(presetId, active, options = {}) {
      const existing = this.activeMap.get(presetId);
      if (active) {
        if (!existing) {
          const base = this.presets.get(presetId);
          if (!base) return null;
          const recipe = options.palette ? Object.assign({}, base, { palette: options.palette }) : base;
          const inst = new EffectInstance(this.THREE, this, recipe);
          this.activeMap.set(presetId, inst);
          return inst;
        }
        existing.emitting = true;
        return existing;
      } else if (existing) {
        existing.emitting = false;
      }
      return null;
    }

    trigger(presetId, options = {}) {
      const base = this.presets.get(presetId);
      if (!base) return null;
      const recipe = options.palette ? Object.assign({}, base, { palette: options.palette }) : base;
      const inst = new EffectInstance(this.THREE, this, recipe);
      inst.remainingDuration = options.duration ?? 0.9;
      this.oneShots.push(inst);
      return inst;
    }

    playRecipe(recipe, { replace = true } = {}) {
      if (replace) this.clearAll();
      const inst = new EffectInstance(this.THREE, this, recipe);
      this.activeMap.set(recipe.id || '__live__', inst);
      return inst;
    }

    clearAll() {
      for (const inst of this.activeMap.values()) inst.dispose();
      this.activeMap.clear();
      for (const inst of this.oneShots) inst.dispose();
      this.oneShots = [];
    }

    update(dt, camera, options = {}) {
      const clampedDt = clamp(dt, 0.001, 0.05);
      const flowVel = options.worldFlowVelocity || null;

      for (const [id, inst] of this.activeMap.entries()) {
        const alive = inst.update(clampedDt, camera, flowVel);
        if (!alive && !inst.emitting) {
          inst.dispose();
          this.activeMap.delete(id);
        }
      }

      for (let i = this.oneShots.length - 1; i >= 0; i--) {
        const inst = this.oneShots[i];
        const alive = inst.update(clampedDt, camera, flowVel);
        if (!alive) {
          inst.dispose();
          this.oneShots.splice(i, 1);
        }
      }
    }

    dispose() {
      this.clearAll();
      this.textures.dispose();
      this.scene.remove(this.worldRoot);
    }
  }

  global.KartEFX = {
    VFXManager,
    BloomPipeline,
    EffectInstance,
    TextureLibrary,
  };
})(typeof window !== 'undefined' ? window : globalThis);

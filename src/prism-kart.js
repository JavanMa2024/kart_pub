var PrismKart = (function(exports, three) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") {
			for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	let three$1 = __toESM(three, 1);
	three = __toESM(three);
	// tools/visual-lab/node_modules/three/examples/jsm/postprocessing/Pass.js
	const _camera = new three.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	var FullscreenTriangleGeometry = class extends three.BufferGeometry {
		constructor() {
			super();
			this.setAttribute("position", new three.Float32BufferAttribute([
				-1,
				3,
				0,
				-1,
				-1,
				0,
				3,
				-1,
				0
			], 3));
			this.setAttribute("uv", new three.Float32BufferAttribute([
				0,
				2,
				0,
				0,
				2,
				0
			], 2));
		}
	};
	const _geometry = new FullscreenTriangleGeometry();
	/**
	* This module is a helper for passes which need to render a full
	* screen effect which is quite common in context of post processing.
	*
	* The intended usage is to reuse a single full screen quad for rendering
	* subsequent passes by just reassigning the `material` reference.
	*
	* This module can only be used with {@link WebGLRenderer}.
	*
	* @augments Mesh
	* @three_import import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
	*/
	var FullScreenQuad = class {
		/**
		* Constructs a new full screen quad.
		*
		* @param {?Material} material - The material to render te full screen quad with.
		*/
		constructor(material) {
			this._mesh = new three.Mesh(_geometry, material);
		}
		/**
		* Frees the GPU-related resources allocated by this instance. Call this
		* method whenever the instance is no longer used in your app.
		*/
		dispose() {
			this._mesh.geometry.dispose();
		}
		/**
		* Renders the full screen quad.
		*
		* @param {WebGLRenderer} renderer - The renderer.
		*/
		render(renderer) {
			renderer.render(this._mesh, _camera);
		}
		/**
		* The quad's material.
		*
		* @type {?Material}
		*/
		get material() {
			return this._mesh.material;
		}
		set material(value) {
			this._mesh.material = value;
		}
	};
	// libraries/filters/bloom.ts
	function createBloom() {
		const target = () => new three.WebGLRenderTarget(1, 1, {
			type: three.HalfFloatType,
			depthBuffer: false
		});
		const levels = Array.from({ length: 5 }, () => ({
			x: target(),
			y: target()
		}));
		const uniforms = {
			source: { value: null },
			stepUV: { value: new three.Vector2() },
			extract: { value: false },
			gain: { value: 1 },
			threshold: { value: 1 }
		};
		const material = new three.ShaderMaterial({
			uniforms,
			toneMapped: false,
			depthWrite: false,
			depthTest: false,
			vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
			fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D source;
      uniform vec2 stepUV;
      uniform float gain, threshold;
      uniform bool extract;
      vec3 readTap(float offset) {
        vec3 c = texture2D(source, vUv + stepUV * offset).rgb;
        if(any(isnan(c))||any(isinf(c)))return vec3(0.);
        c=clamp(c,vec3(0.),vec3(24.));
        if (!extract) return c;
        c *= gain;
        float y = dot(c, vec3(.2126,.7152,.0722));
        return c * smoothstep(threshold, threshold+.36, y);
      }
      void main() {
        vec3 sum = .227027 * readTap(0.);
        sum += .316216 * (readTap(1.384615) + readTap(-1.384615));
        sum += .070270 * (readTap(3.230769) + readTap(-3.230769));
        gl_FragColor = vec4(sum,1.);
      }
    `
		});
		const quad = new FullScreenQuad(material);
		return {
			textures: levels.map((l) => l.y.texture),
			resize(width, height) {
				for (const { x, y } of levels) {
					width = Math.max(1, Math.ceil(width / 2));
					height = Math.max(1, Math.ceil(height / 2));
					x.setSize(width, height);
					y.setSize(width, height);
				}
			},
			render(renderer, input, gain, threshold) {
				uniforms.gain.value = gain;
				uniforms.threshold.value = threshold;
				uniforms.source.value = input;
				uniforms.extract.value = true;
				for (const { x, y } of levels) {
					uniforms.stepUV.value.set(1 / x.width, 0);
					renderer.setRenderTarget(x);
					quad.render(renderer);
					uniforms.source.value = x.texture;
					uniforms.extract.value = false;
					uniforms.stepUV.value.set(0, 1 / y.height);
					renderer.setRenderTarget(y);
					quad.render(renderer);
					uniforms.source.value = y.texture;
				}
			},
			dispose() {
				for (const { x, y } of levels) {
					x.dispose();
					y.dispose();
				}
				material.dispose();
				quad.dispose();
			}
		};
	}
	const bloomGLSL = `
  uniform sampler2D levels[5];
  vec3 halo(vec2 uv, float radius) {
    return texture2D(levels[0], uv).rgb * mix(.62,.04,radius)
         + texture2D(levels[1], uv).rgb * mix(.25,.08,radius)
         + texture2D(levels[2], uv).rgb * mix(.10,.16,radius)
         + texture2D(levels[3], uv).rgb * mix(.03,.28,radius)
         + texture2D(levels[4], uv).rgb * (.44*radius);
  }
`;
	// libraries/filters/color-grade.ts
	const colorGradeGLSL = `
  vec3 grade(vec3 rgb, vec3 settings) {
    vec3 balanced = rgb * exp2(settings.x * vec3(.65,.04,-.74));
    float y = dot(balanced, vec3(.2126,.7152,.0722));
    float luma = .18 * pow(max(y,.000001)/.18, settings.y);
    vec3 chroma = (balanced-y) / max(y,.000001);
    return clamp(luma * (1. + settings.z * chroma), 0., 1.);
  }
`;
	// libraries/filters/exposure.ts
	function exposureGain(effect) {
		return effect.enabled ? 2 ** effect.ev : 1;
	}
	const toneMappingGLSL = `
  #include <tonemapping_pars_fragment>
  vec3 mapHighlights(vec3 hdr, bool filmic) {
    return filmic ? ACESFilmicToneMapping(hdr) : NeutralToneMapping(hdr);
  }
`;
	// libraries/filters/vignette.ts
	const vignetteGLSL = `
  uniform vec3 vignette;
  float transmission(vec2 uv, vec2 resolution) {
    float r = length((uv * 2. - 1.) * resolution) / length(resolution);
    return 1. - vignette.x * smoothstep(vignette.y, vignette.y + max(.001,vignette.z), r);
  }
`;
	// libraries/lighting/rim-light.ts
	function createRim() {
		const uniforms = {
			rimColor: { value: new three.Color() },
			rimDirection: { value: new three.Vector3() },
			rimPower: { value: 1 }
		};
		return {
			uniforms,
			update(cfg) {
				uniforms.rimColor.value.set(cfg.color).multiplyScalar(cfg.enabled ? cfg.intensity : 0);
				uniforms.rimPower.value = cfg.power;
				uniforms.rimDirection.value.setFromSphericalCoords(1, 1.05, cfg.angle * Math.PI / 180);
			}
		};
	}
	const rimGLSL = `
  uniform vec3 rimColor, rimDirection;
  uniform float rimPower;
  vec3 rim(vec3 n, vec3 viewDir, float surface) {
    float f = pow(1. - clamp(dot(n,viewDir),0.,1.),rimPower);
    float key = max(0.,dot(n, mat3(viewMatrix)*rimDirection));
    return rimColor * f * (.12 + key) * surface;
  }
`;
	// libraries/lighting/spill.ts
	const surface = `
uniform vec3 bounceOrigin, bounceTint;
uniform vec2 bouncePower;
uniform vec3 baffleMin[4],baffleMax[4];
uniform int baffleCount;
float openPath(vec3 p,vec3 ray){
  vec3 inv=1./mix(ray,vec3(.00001),lessThan(abs(ray),vec3(.00001)));
  for(int i=0;i<4;i++){
    if(i>=baffleCount)break;
    vec3 a=(baffleMin[i]-p)*inv,b=(baffleMax[i]-p)*inv;
    vec3 lo=min(a,b),hi=max(a,b);
    float first=max(max(lo.x,lo.y),max(lo.z,.002));
    float last=min(min(hi.x,hi.y),min(hi.z,.998));
    if(first<last)return 0.;
  }
  return 1.;
}
vec3 localBounce(vec3 p,vec3 n,vec3 v,vec3 albedo,float rough){
  vec3 ray=bounceOrigin-p;
  float dist=length(ray),R=bouncePower.x;
  vec3 L=ray/max(.001,dist);
  float facing=max(0.,dot(L,n));
  if(facing<=0.||dist>=R||bouncePower.y<=0.)return vec3(0.);
  float atten=pow(1.-smoothstep(.06,1.,dist/R),1.4)*openPath(p+n*.005,ray);
  vec3 h=(L+v)/max(length(L+v),.0001);
  float sheen=pow(max(dot(n,h),0.),mix(42.,6.,rough));
  return bounceTint*bouncePower.y*atten*facing*(.05+sqrt(max(albedo,vec3(.0)))*.82+sheen*.64);
}`;
	function createSpill(site) {
		if (site.blockers.length > 4) throw Error("Spill supports at most four baffles");
		const uniforms = {
			bounceOrigin: { value: site.origin },
			bouncePower: { value: new three.Vector2() },
			bounceTint: { value: new three.Color() },
			baffleCount: { value: site.blockers.length },
			baffleMin: { value: Array.from({ length: 4 }, (_, i) => site.blockers[i]?.min ?? new three.Vector3()) },
			baffleMax: { value: Array.from({ length: 4 }, (_, i) => site.blockers[i]?.max ?? new three.Vector3()) }
		};
		const variants = /* @__PURE__ */ new Map();
		function get(src) {
			const saved = variants.get(src);
			if (saved) return saved;
			const mat = src.clone();
			mat.customProgramCacheKey = () => src.customProgramCacheKey() + "-local-bounce";
			mat.onBeforeCompile = (s, r) => {
				src.onBeforeCompile.call(mat, s, r);
				Object.assign(s.uniforms, uniforms);
				s.fragmentShader = surface + "\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
        vec3 bounceView=(vec4(vViewPosition,0.)*viewMatrix).xyz;
        outgoingLight+=localBounce(cameraPosition-bounceView,
          normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(bounceView),diffuseColor.rgb,roughnessFactor);
        #include <opaque_fragment>`);
			};
			variants.set(src, mat);
			return mat;
		}
		function capture(cfg, draw) {
			if (!cfg.enabled || !cfg.intensity) return draw();
			uniforms.bouncePower.value.set(cfg.radius, cfg.intensity);
			uniforms.bounceTint.value.set(cfg.color);
			const saved = [];
			try {
				for (const mesh of site.receivers) {
					if (!(mesh.material instanceof three.MeshStandardMaterial) || mesh.material.transparent) continue;
					saved.push([mesh, mesh.material]);
					mesh.material = get(mesh.material);
				}
				draw();
			} finally {
				for (const [mesh, src] of saved) mesh.material = src;
			}
		}
		return {
			capture,
			dispose() {
				variants.forEach((m) => m.dispose());
				variants.clear();
			}
		};
	}
	// tools/visual-lab/kart/sunlit.json
	var sunlit_default = {
		rim: {
			"color": "#ffe3af",
			"intensity": 1.18,
			"power": 2.95,
			"angle": 54
		},
		spill: {
			"color": "#17ddff",
			"driftColor": "#ffa046",
			"radius": 3.85,
			"intensity": 1.2
		},
		bloom: {
			"threshold": 1.02,
			"strength": .24,
			"radius": .44
		},
		exposure: {
			"ev": .17,
			"filmicMix": .4
		},
		grade: {
			"warmth": .018,
			"contrast": 1.028,
			"saturation": 1.12
		},
		vignette: {
			"amount": .16,
			"onset": .32,
			"softness": .66,
			"extra": .12
		},
		edgeBlur: .49
	};
	// libraries/atmosphere/daylight.ts
	function airAt(w, time, low) {
		const a = w.enabled ? w.angle * Math.PI / 180 : 0;
		const speed = w.enabled ? w.speed : 0, g = w.enabled ? w.gust : 0;
		const x = Math.cos(a), z = Math.sin(a);
		const phases = low ? [[1.8, .44]] : [
			[1.8, .44],
			[3.71, .18],
			[.74, .27]
		];
		let surge = 1, distance = time;
		for (const [hz, gain] of phases) {
			surge += g * gain * Math.sin(time * hz);
			distance += g * gain * (1 - Math.cos(time * hz)) / hz;
		}
		const run = w.enabled ? distance * speed * .36 : time * 1.45;
		return {
			x,
			z,
			speed,
			surge,
			run
		};
	}
	function vapour() {
		const n = 256, pixels = new Uint8Array(n * n);
		const tex = new three.DataTexture(pixels, n, n, three.RedFormat);
		tex.wrapS = tex.wrapT = three.RepeatWrapping;
		tex.magFilter = three.LinearFilter;
		tex.minFilter = three.LinearMipmapLinearFilter;
		tex.generateMipmaps = true;
		let previous = -1;
		function seed(value) {
			if (value === previous) return;
			previous = value;
			const data = new Float32Array(n * n);
			const ease = (a) => a * a * (3 - 2 * a);
			const mix = (a, b, k) => a + (b - a) * k;
			for (let f = 4, amp = .56; f <= 128; f *= 2, amp *= .5) {
				const grid = Float32Array.from({ length: f * f }, () => (value = Math.imul(value, 1664525) + 0x3c6ef35f >>> 0) / 4294967296 - .5);
				const at = (x, y) => grid[y % f * f + x % f];
				for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
					const a = x * f / n, b = y * f / n, i = Math.floor(a), j = Math.floor(b);
					data[y * n + x] += amp * mix(mix(at(i, j), at(i + 1, j), ease(a - i)), mix(at(i, j + 1), at(i + 1, j + 1), ease(a - i)), ease(b - j));
				}
			}
			for (let i = 0; i < data.length; i++) pixels[i] = Math.min(255, Math.max(0, 128 + data[i] * 340));
			tex.needsUpdate = true;
		}
		return {
			tex,
			seed
		};
	}
	const fieldGLSL = `
  uniform sampler2D cloudField;
  uniform vec3 sunRay;
  uniform vec2 current;
  uniform float cloudScale,cloudAmount,cloudCover,cloudEdge;
  uniform bool simpleLayer;
  const float ceilingHeight=23.;
  float densityAt(vec2 point){
    vec2 uv=(point-current)/cloudScale;
    float f=texture2D(cloudField,uv).r;
    if(!simpleLayer) f=.83*f+.17*texture2D(cloudField,uv*2.7+current*.006).r;
    return f;
  }`;
	const lightGLSL = fieldGLSL + `
  varying vec3 cloudWorld;
  uniform float cloudContrast;
  float transmittance(){
    vec2 hit=cloudWorld.xz+sunRay.xz*((ceilingHeight-cloudWorld.y)/sunRay.y);
    float center=1.-cloudCover;
    float mask=smoothstep(center-cloudEdge,center+cloudEdge,densityAt(hit));
    return 1.-.95*mask*smoothstep(0.,.09,cloudCover);
  }`;
	const skyGLSL = fieldGLSL + `
  varying vec3 sight;
  void main(){
    vec3 d=normalize(sight);
    float y=max(.001,d.y);
    vec2 hit=cameraPosition.xz+d.xz*((ceilingHeight-cameraPosition.y)/max(.04,y));
    float f=densityAt(hit);
    float cover=smoothstep(.89,1.14,f+cloudAmount)*smoothstep(.008,.16,y);
    float facing=max(0.,dot(d,sunRay));
    vec3 light=vec3(1.,.72,.39);
    vec3 air=mix(vec3(1.79,1.73,1.30),vec3(.058,.34,.64),smoothstep(-.065,.49,y));
    air+=light*(pow(facing,9.)*.69+pow(facing,190.)*2.3+smoothstep(.99955,.99972,facing)*9.);
    float sunEdge=simpleLayer?0.:f-densityAt(hit+sunRay.xz*1.58);
    float rim=clamp(.52-3.4*(f+cloudAmount-1.02)+sunEdge*2.1,0.,1.);
    vec3 cloud=mix(vec3(.28,.49,.71),vec3(2.52,2.12,1.55),rim);
    cloud+=vec3(.47,.37,.27)*(1.-smoothstep(1.,1.18,f+cloudAmount));
    cloud+=light*pow(facing,12.)*(.52+rim*2.);
    gl_FragColor=vec4(mix(air,cloud,cover),1.);
  }`;
	const windGLSL = `
  uniform vec4 breeze;
  uniform float breezeTime;
  uniform bool nearOnly;
  vec3 bendPlant(vec3 local,float grass,float leaf){
    mat4 frame=modelMatrix;
    #ifdef USE_INSTANCING
      frame=frame*instanceMatrix;
    #endif
    vec3 p=(frame*vec4(local,1.)).xyz;
    float stem=grass>1.5?smoothstep(.0,.4,local.y):grass>.5?pow(clamp(local.y*.5+.5,0.,1.),2.):smoothstep(1.6,7.8,p.y);
    if(nearOnly)stem*=smoothstep(-4.,-.5,p.z);
    float phase=breezeTime*2.8-dot(p.xz,breeze.xy)*.52;
    float sway=.58+.34*sin(phase)+.08*cos(phase*1.7);
    if(!nearOnly)sway+=leaf*.13*sin(phase*3.2+p.y*3.);
    float bend=stem*breeze.z*breeze.w*sway*mix(.106,.038,min(1.,grass));
    return local+inverse(mat3(frame))*vec3(breeze.x*bend,-bend*bend*.12,breeze.y*bend);
  }`;
	function createDaylight(host) {
		const field = vapour();
		const u = {
			cloudField: { value: field.tex },
			sunRay: { value: new three.Vector3() },
			current: { value: new three.Vector2() },
			cloudScale: { value: 34 },
			cloudAmount: { value: .54 },
			cloudCover: { value: .5 },
			cloudEdge: { value: .12 },
			cloudContrast: { value: 0 },
			simpleLayer: { value: false },
			nearOnly: { value: false },
			breeze: { value: new three.Vector4() },
			breezeTime: { value: 0 }
		};
		const sky = new three.ShaderMaterial({
			uniforms: u,
			side: three.BackSide,
			depthWrite: false,
			vertexShader: `varying vec3 sight;
    void main(){
      sight=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
			fragmentShader: skyGLSL
		});
		const variants = /* @__PURE__ */ new Map();
		const sunChunk = three.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight );\n if (UNROLLED_LOOP_INDEX == 0) directLight.color*=cloudLight;");
		function material(source, shade, growth, depth = false) {
			const suffix = "-daylight-" + Number(shade) + "-" + (growth ?? "stone") + "-" + Number(depth);
			const key = (depth ? "depth" : source.uuid) + suffix;
			const cached = variants.get(key);
			if (cached) return cached;
			const mat = depth ? new three.MeshDepthMaterial({ depthPacking: three.RGBADepthPacking }) : source.clone();
			mat.customProgramCacheKey = () => source.customProgramCacheKey() + suffix;
			mat.onBeforeCompile = (shader, renderer) => {
				if (!depth) source.onBeforeCompile.call(mat, shader, renderer);
				Object.assign(shader.uniforms, u);
				if (growth) shader.vertexShader = windGLSL + "\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed=bendPlant(transformed,${growth === "frond" ? "2." : growth === "blade" ? "1." : "0."},${growth === "leaf" ? "1." : "0."});`);
				if (shade) {
					shader.vertexShader = "varying vec3 cloudWorld;\n" + shader.vertexShader.replace("#include <project_vertex>", `
          #include <project_vertex>
          cloudWorld=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition;`);
					shader.fragmentShader = lightGLSL + "\n" + shader.fragmentShader.replace("#include <lights_fragment_begin>", "float cloudLight=transmittance();\n" + sunChunk).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
            vec3 cloudTint=mix(vec3(1.),mix(vec3(.29,.39,.55),vec3(1.36,1.26,1.14),cloudLight),cloudContrast);
            reflectedLight.indirectDiffuse*=cloudTint;
            reflectedLight.directDiffuse*=cloudTint;`);
				}
			};
			variants.set(key, mat);
			return mat;
		}
		function capture(cfg, low, seed, time, sun, draw) {
			const a = airAt(cfg.wind, time, low);
			const { sky: cloud, shade, wind } = cfg;
			const run = a.run * (cloud.enabled ? cloud.rate : 1);
			if (shade.enabled || cloud.enabled) field.seed(seed);
			u.sunRay.value.copy(sun);
			u.current.value.set(a.x * run, a.z * run);
			u.cloudScale.value = shade.enabled ? shade.scale : 34;
			u.cloudCover.value = shade.coverage;
			u.cloudEdge.value = shade.softness;
			u.cloudContrast.value = shade.contrast ?? 0;
			u.cloudAmount.value = cloud.amount;
			u.simpleLayer.value = u.nearOnly.value = low;
			u.breeze.value.set(a.x, a.z, a.speed, a.surge);
			u.breezeTime.value = time;
			const original = host.dome?.material;
			const saved = [];
			try {
				if (cloud.enabled && host.dome) host.dome.material = sky;
				for (const { mesh, material: source, growth } of host.receivers) {
					const moving = wind.enabled && wind.speed > 0 ? growth : void 0;
					if (!shade.enabled && !moving) continue;
					saved.push([
						mesh,
						mesh.material,
						mesh.customDepthMaterial
					]);
					mesh.material = material(source, shade.enabled, moving);
					if (moving) mesh.customDepthMaterial = material(source, false, moving, true);
				}
				draw();
			} finally {
				for (const [mesh, source, depth] of saved) {
					mesh.material = source;
					mesh.customDepthMaterial = depth;
				}
				if (host.dome && original) host.dome.material = original;
			}
		}
		return {
			capture,
			dispose() {
				field.tex.dispose();
				sky.dispose();
				variants.forEach((mat) => mat.dispose());
				variants.clear();
			}
		};
	}
	// libraries/filters/camera-fx.ts
	const fragmentShader = `
uniform sampler2D image,depthMap;
uniform vec2 clip;
uniform vec3 focus,vent;
uniform vec4 flow;
uniform float metres;
uniform bool radial;
uniform mat3 toLocal;
uniform int mode,taps;
float zAt(ivec2 p){
  float d=texelFetch(depthMap,p,0).x;
  return d>=.9999999 ? 1e5 : (clip.x*clip.y)/(clip.y-d*(clip.y-clip.x));
}
float wave(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 v=fract(sin(dot(i,vec2(41.,289.))+vec4(0.,41.,289.,330.))*4375.5);
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y)*2.-1.;
}
// Signed circle of confusion in pixels. Negative radii are in front of
// the focal band. Each foreground texel owns its footprint, even across
// a depth discontinuity onto an otherwise perfectly sharp image.
float cocAt(float z){
  if(z>9999.)return 0.;
  float delta=z-focus.x;
  float gap=max(0.,abs(delta)-focus.y*.5);
  return sign(delta)*focus.z*(1.-exp(-gap*3.8/max(z,.5)));
}
// Exact integral of a compact parabolic kernel over a whole pixel. The
// weights sum to one on a flat layer, including at subpixel radii.
float integral(float x){
  x=clamp(x,-1.,1.);
  return .5+x*(.75-.25*x*x);
}
float coverage(float x,float radius){
  float inv=1./max(.001,radius);
  return integral((x+.5)*inv)-integral((x-.5)*inv);
}
#ifdef HORIZONTAL
layout(location=1) out highp vec4 backgroundRadius;
#else
uniform sampler2D nearLayer,backdrop;
#endif
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(image,0);
  vec4 original=texelFetch(image,p,0);
  float z=zAt(p);
  gl_FragColor=original;
  if(mode>=2){
    // An oriented emitter follows its aperture in perspective. Local
    // coordinates come from intersecting each view ray with its plane.
    vec2 d=(gl_FragCoord.xy-vent.xy)*metres;
    float frontZ=vent.z;
    if(radial){
      vec3 h=toLocal*vec3(gl_FragCoord.xy/vec2(size)*2.-1.,1.);
      frontZ=1./max(h.z,.00001);
      d=h.xy*frontZ;
    }
    float visible=step(vent.z-.03,zAt(clamp(ivec2(vent.xy),ivec2(0),size-1)));
    float area=radial?1.-smoothstep(.45,1.,length(d)/flow.w):
      smoothstep(-.08,.12,d.y)*(1.-smoothstep(.06,1.,length(d*vec2(2.05,1.))/flow.w));
    float mask=visible*smoothstep(frontZ,frontZ+.18,z)*area*step(z,9999.);
    vec2 edge=min(gl_FragCoord.xy,vec2(size)-gl_FragCoord.xy);
    mask*=smoothstep(1.,18.,min(edge.x,edge.y));
    if(mode==3){gl_FragColor=vec4(vec3(mask),1.);return;}
    if(mask<=0.||z>9999.)return;
    vec2 q=(d-vec2(0.,flow.y))/flow.z;
    vec2 drift=vec2(wave(q*3.2)+.42*wave(q*7.1+1.),.55*wave(q*4.1+17.));
    vec2 tap=gl_FragCoord.xy+drift*mask*flow.x;
    ivec2 a=ivec2(floor(tap-.5));
    if(any(lessThan(a,ivec2(0)))||any(greaterThanEqual(a+1,size)))return;
    float front=min(min(zAt(a),zAt(a+ivec2(1,0))),min(zAt(a+ivec2(0,1)),zAt(a+1)));
    if(front>frontZ)gl_FragColor=texture2D(image,tap/vec2(size));
    return;
  }
  float center=cocAt(z);
  if(mode==1){
    float amount=abs(center)/max(.001,focus.z);
    gl_FragColor=vec4(mix(vec3(.025),vec3(.24,.91,.75),1.-amount),1.);return;
  }
  int bound=int(ceil(focus.z));
  vec4 layer=vec4(0.);
  // Two separable passes cover every pixel in the support. A single
  // bright texel no longer turns into a set of isolated spiral samples.
  bool sky=z>9999.;
  float reach=sky?focus.z:center;
  vec3 farSum=vec3(0.);
  float farWeight=0.;
#ifndef HORIZONTAL
  vec3 skyDelta=vec3(0.);
#endif
#ifdef HORIZONTAL
  float moment=0.;
#endif
  for(int i=-bound;i<=bound;++i){
    float x=float(i),edgeDistance=abs(x)-.5;
#ifdef HORIZONTAL
    ivec2 at=ivec2(clamp(p.x+i,0,size.x-1),p.y);
    float depth=zAt(at),radius=cocAt(depth);
    float r=-radius;
    if(r>0.&&r>edgeDistance){
      float a=coverage(x,r)*smoothstep(0.,1.,r);
      layer+=vec4(texelFetch(image,at,0).rgb,1.)*a;
      moment+=r*a;
    }
#else
    ivec2 at=ivec2(p.x,clamp(p.y+i,0,size.y-1));
    vec4 horizontal=texelFetch(backdrop,at,0);
    float r=horizontal.a;
    if(r>0.&&r>edgeDistance)layer+=texelFetch(nearLayer,at,0)*coverage(x,r);
    if(reach<=.5||reach<=edgeDistance)continue;
    float depth=zAt(at),radius=cocAt(depth);
#endif
    // The smaller circle limits cross-depth influence. Focused and
    // foreground surfaces never enter the far layer, even at silhouettes.
    bool clearDepth=depth>9999.;
    float support=clearDepth?reach:min(reach,radius);
    if(support<=.5||support<=edgeDistance)continue;
#ifdef HORIZONTAL
    if(sky&&clearDepth)continue;
    vec3 color=texelFetch(image,at,0).rgb;
#else
    vec3 color=horizontal.rgb;
    // Propagate only the change deposited by geometry on clear depth.
    // Filtering the entire colour here would blur unrelated sky texture.
    if(sky&&clearDepth){
      skyDelta+=(color-texelFetch(image,at,0).rgb)*coverage(x,support);
      continue;
    }
#endif
    float amount=coverage(x,support);
    farSum+=color*amount;
    farWeight+=amount;
  }
  vec3 back=original.rgb;
  if(farWeight>.00001){
    vec3 filtered=farSum/farWeight;
    back=sky?mix(original.rgb,filtered,min(farWeight,1.)):filtered;
  }
#ifdef HORIZONTAL
  gl_FragColor=layer;
  backgroundRadius=vec4(back,moment/max(layer.a,.00001));
#else
  if(sky)back+=skyDelta;
  vec3 nearColor=layer.rgb/max(layer.a,.00001);
  if(layer.a>=.9999){gl_FragColor=vec4(nearColor,original.a);return;}
  if(center<-.5&&layer.a>.00001){
    // Continue the nearest visible backdrop under a partially covered
    // silhouette. Inverse distance avoids a jump to an unrelated bright
    // feature when advancing by one pixel across the old depth edge.
    vec3 sum=vec3(0.);
    float weight=0.;
    vec2 dir=vec2(1.,0.);
    int count=taps/2;
    for(int i=-8;i<count;++i){
      vec2 offset;
      if(i<0){
        int j=i+8+(i>=-4?1:0);
        offset=vec2(j%3-1,j/3-1);
      }else{
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        offset=round(dir*max(1.5,-center*sqrt((float(i)+.5)/float(count))));
      }
      ivec2 at=clamp(p+ivec2(offset),ivec2(0),size-1);
      if(cocAt(zAt(at))<-.5)continue;
      float r2=dot(offset,offset);
      float a=1./(r2*r2);
      sum+=a*texelFetch(backdrop,at,0).rgb;
      weight+=a;
    }
    // A sparse spiral can miss the last few percent of coverage on
    // straight edges. Check the full footprint before declaring it opaque.
    if(weight==0.){
      int span=int(ceil(-center));
      for(int j=0;j<9;++j){
        if(j==4)continue;
        ivec2 at=clamp(p+ivec2(j%3-1,j/3-1)*span,ivec2(0),size-1);
        if(cocAt(zAt(at))<-.5)continue;
        sum+=texelFetch(backdrop,at,0).rgb;
        weight+=1.;
      }
    }
    back=weight>0.?sum/weight:nearColor;
  }
  if(layer.a>0.)back=mix(back,nearColor,clamp(layer.a,0.,1.));
  gl_FragColor=vec4(back,original.a);
#endif
}`;
	function createCameraPass(camera) {
		const temp = () => new three.WebGLRenderTarget(1, 1, {
			type: three.HalfFloatType,
			depthBuffer: false
		});
		const refracted = temp(), blurred = temp();
		const horizontal = new three.WebGLRenderTarget(1, 1, {
			type: three.HalfFloatType,
			count: 2,
			depthBuffer: false
		});
		const u = {
			radial: { value: false },
			toLocal: { value: new three.Matrix3() },
			nearLayer: { value: horizontal.textures[0] },
			backdrop: { value: horizontal.textures[1] },
			image: { value: null },
			depthMap: { value: null },
			clip: { value: new three.Vector2() },
			focus: { value: new three.Vector3() },
			vent: { value: new three.Vector3() },
			metres: { value: 0 },
			flow: { value: new three.Vector4() },
			mode: { value: 0 },
			taps: { value: 48 }
		};
		const material = new three.ShaderMaterial({
			uniforms: u,
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
			vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
			fragmentShader
		});
		const prep = new three.ShaderMaterial({
			uniforms: u,
			defines: { HORIZONTAL: 1 },
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
			vertexShader: material.vertexShader,
			fragmentShader
		});
		const quad = new FullScreenQuad(material);
		function composite(renderer, input, source, config, distance, vent, time, standard, debug, radial = false) {
			if (!input.depthTexture) return source;
			const { width, height } = input, { dof, heat } = config;
			u.depthMap.value = input.depthTexture;
			u.clip.value.set(camera.near, camera.far);
			u.focus.value.set(distance, dof.width, dof.radius);
			u.taps.value = standard ? 16 : 48;
			function pass(target, mode) {
				u.image.value = source;
				u.mode.value = mode;
				target.setSize(width, height);
				renderer.setRenderTarget(target);
				quad.render(renderer);
				source = target.texture;
			}
			if (heat.enabled && vent && (heat.offset || debug === "heat")) {
				const proj = vent.clone().project(camera);
				const z = -vent.clone().applyMatrix4(camera.matrixWorldInverse).z;
				if (z > camera.near && Math.max(Math.abs(proj.x), Math.abs(proj.y), Math.abs(proj.z)) < 1) {
					u.vent.value.set((proj.x + 1) * width * .5, (proj.y + 1) * height * .5, z);
					u.radial.value = radial;
					if (radial) {
						const vp = new three.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
						const e = vp.elements, c = new three.Vector4(...vent.toArray(), 1).applyMatrix4(vp);
						u.toLocal.value.set(e[0], e[4], c.x, e[1], e[5], c.y, e[3], e[7], c.w).invert();
					}
					u.metres.value = 2 * z / (height * camera.projectionMatrix.elements[5]);
					u.flow.value.set(heat.offset, heat.speed * time * .65, heat.scale, heat.falloff);
					pass(refracted, debug === "heat" ? 3 : 2);
				}
			}
			if (dof.enabled && (dof.radius || debug === "focus") && debug !== "heat") {
				if (debug !== "focus") {
					horizontal.setSize(width, height);
					u.image.value = source;
					u.mode.value = 0;
					renderer.setRenderTarget(horizontal);
					quad.material = prep;
					try {
						quad.render(renderer);
					} finally {
						quad.material = material;
					}
				}
				pass(blurred, debug === "focus" ? 1 : 0);
			}
			return source;
		}
		return {
			composite,
			dispose() {
				quad.dispose();
				prep.dispose();
				horizontal.dispose();
				material.dispose();
				refracted.dispose();
				blurred.dispose();
			}
		};
	}
	// libraries/filters/lens-lights.ts
	const vertexShader = "void main(){gl_Position=vec4(position.xy,0.,1.);}";
	const common = `
  uniform int count;
  uniform vec4 lightDisk[4];
  uniform vec3 emission[4];
  uniform sampler2D frame;
  uniform vec2 sizePx;
  uniform vec3 flare;
  uniform vec4 strip;
  uniform vec2 soil;
`;
	const probe = common + `
  uniform sampler2D depthMap;
  uniform int taps;
  uniform vec2 clip;
  void main(){
    int i=int(gl_FragCoord.x);
    vec4 disk=lightDisk[i];
    float visible=0.,radiance=0.;
    for(int j=0;j<32;j++){
      if(j>=taps)break;
      float a=float(j)*2.399963;
      vec2 v=vec2(cos(a),sin(a))*sqrt((float(j)+.5)/float(taps));
      vec2 uv=disk.xy+v*disk.w*sizePx.y/sizePx;
      if(any(lessThanEqual(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))continue;
      float z=texture2D(depthMap,uv).r;
      float dist=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      float pass=smoothstep(-.065,-.012,dist-disk.z);
      float lum=dot(texture2D(frame,uv).rgb,vec3(.2126,.7152,.0722));
      visible+=pass;
      radiance+=pass*min(lum,16.);
    }
    radiance/=max(visible,1.);
    visible/=float(taps);
    float penumbra=smoothstep(.015,.985,visible);
    float gain=penumbra*smoothstep(.82,2.35,radiance);
    float shaped=pow(penumbra,mix(.52,3.,flare.z))*smoothstep(.82,2.35,radiance);
    gl_FragColor=vec4(shaped,gain*smoothstep(strip.z,strip.z+.65,radiance),gain,visible);
  }`;
	const lens = (legacy) => common + `
  uniform sampler2D weights;
  uniform sampler2D dust;
  float glow(vec2 d,float r){
    vec2 q=d/r;
    return 1./(1.+dot(q,q));
  }
${legacy ? `  float iris(vec2 p,float r){
    float a=atan(p.y,p.x)+.15;
    float d=length(p)*cos(mod(a+.392699,.785398)-.392699)/r;
    return (1.-smoothstep(.77,1.1,d))*(.25+.6*smoothstep(.5,.92,d));
  }
  vec3 ghosts(vec2 p,vec2 s,float scale){
    vec2 d=(p-s)/scale;
    float r=length(d);
    float a=atan(d.y,d.x);
    float star=pow(abs(cos(a*4.+.7)),54.)*exp(-r*24.);
    float aura=(glow(d,.034)*.69+glow(d,.009)*1.45+star*.78)*(1.-smoothstep(.15,.39,r));
    vec3 chain=vec3(.77,1.,.98)*iris(p+s*.43,.044*scale)*.145
              +vec3(1.,.63,.41)*iris(p+s*1.1,.091*scale)*.077
              +vec3(.29,.66,1.)*iris(p-s*.31,.024*scale)*.19
              +vec3(.6,.92,1.)*glow(p+s*.75,.012*scale)*.17*(1.-smoothstep(.04,.13,length(p+s*.75)));
    float ring=abs(length(p+s*.97)-.14*scale);
    chain+=vec3(.89,.58,.39)*.032*exp(-ring*240.)*smoothstep(.06,.31,length(s));
    return aura+chain;
  }
  vec3 anamorphic(vec2 d){
    vec2 q=abs(d)/vec2(strip.x,strip.y);
    float t=pow(max(.0,1.-q.x),2.)*exp(-q.y*1.7);
    float core=exp(-q.y*.42-q.x*10.);
    float fringe=exp(-abs(q.y-2.1)*2.5-q.x*7.);
    return vec3(.53,.81,1.)*(t*1.85+core*.43)+vec3(.22,.61,1.)*fringe*.105;
  }` : `
  // Gaussian cross sections feather along and across the aperture rays.
  float ray(vec2 d,vec2 axis,float reach){
    float x=dot(d,axis),y=dot(d,vec2(-axis.y,axis.x));
    float width=.0035+.058*abs(x);
    return exp(-abs(x)/reach-.5*y*y/(width*width));
  }
  vec3 reflection(vec2 p,vec2 shift,float radius){
    // Slightly different focal points per wavelength. No hard iris outlines.
    vec2 a=(p+shift)/radius,b=.018*shift/radius;
    return exp(-vec3(dot(a+b,a+b),dot(a,a),dot(a-b,a-b))*1.7);
  }
  vec3 ghosts(vec2 p,vec2 s,float scale){
    vec2 d=(p-s)/scale;
    float r=length(d);
    float rays=.42*ray(d,vec2(.985,-.174),.052)+.28*ray(d,vec2(.174,.985),.044)
              +.16*ray(d,vec2(.819,.574),.041)+.19*ray(d,vec2(-.574,.819),.05);
    float envelope=exp(-r*10.);
    float aura=1.2*glow(d,.011)+.43*glow(d,.037)+.042*envelope;
    vec3 chain=vec3(.052,.09,.078)*reflection(p,.43*s,.053*scale)
              +vec3(.038,.024,.012)*reflection(p,1.08*s,.106*scale)
              +vec3(.018,.052,.086)*reflection(p,-.32*s,.026*scale)
              +vec3(.065,.105,.143)*reflection(p,.76*s,.016*scale);
    return vec3((aura+rays)*(1.-smoothstep(.15,.4,r)))+chain*smoothstep(.015,.27,length(s));
  }
  vec3 anamorphic(vec2 d){
    // The wide shoulder is concentrated near the lamp. The narrow part
    // loses contrast and broadens towards the tips of the streak.
    vec2 q=d/strip.xy;
    float x2=q.x*q.x, y2=q.y*q.y;
    float spine=exp(-6.1*x2-1.05*y2/(1.+2.4*x2));
    float shoulder=exp(-13.*x2-.118*y2);
    float nearGlow=exp(-44.*x2-.026*y2);
    return vec3(.56,.83,1.)*(.52*spine+.168*shoulder)+vec3(.085,.125,.146)*nearGlow;
  }`}
  void main(){
    vec2 uv=gl_FragCoord.xy/sizePx;
    vec2 p=(uv-.5)*sizePx/sizePx.y;
    vec4 base=texelFetch(frame,ivec2(gl_FragCoord.xy),0);
    vec3 total=vec3(.0);
    float spots=0.;
    if(soil.y>0.)spots=texture2D(dust,.5+p/(1.85*soil.x)).r;
    for(int i=0;i<4;i++){
      if(i>=count)break;
      vec3 w=texelFetch(weights,ivec2(i,0),0).xyz;
      vec2 s=(lightDisk[i].xy-.5)*sizePx/sizePx.y;
      vec2 d=p-s;
      vec3 c=vec3(0.);
      if(flare.x>0.&&w.x>0.)c+=ghosts(p,s,flare.y)*w.x*flare.x;
      if(strip.x>0.&&w.y>0.)c+=anamorphic(d)*w.y*strip.w;
      if(soil.y>0.)c+=w.z*spots*soil.y*${legacy ? "glow(d,.175)" : "glow(d,.168)*(1.-smoothstep(.23,.57,length(d)))"};
      total+=c*emission[i];
    }
    // Saturate the lens contribution only. Scene radiance stays untouched.
    gl_FragColor=vec4(base.rgb+total/(1.+max(total.r,max(total.g,total.b))*.46),base.a);
  }`;
	function residue(seed) {
		const n = 1024, field = new Float32Array(n * n);
		const random = () => (seed = Math.imul(seed, 1664525) + 0x3c6ef35f >>> 0) / 4294967296;
		const centered = () => random() + random() - 1;
		function dab(x, y, rx, ry, a, weight) {
			const c = Math.cos(a), s = Math.sin(a);
			const dx = Math.abs(c) * rx + Math.abs(s) * ry, dy = Math.abs(s) * rx + Math.abs(c) * ry;
			for (let j = Math.ceil(y - dy); j <= y + dy; j++) for (let i = Math.ceil(x - dx); i <= x + dx; i++) {
				const u = ((i - x) * c + (j - y) * s) / rx, v = ((j - y) * c - (i - x) * s) / ry;
				const f = Math.max(0, 1 - u * u - v * v);
				field[(j & 1023) * n + (i & 1023)] += weight * f * f * f;
			}
		}
		for (let i = 0; i < 168; i++) {
			const x = random() * n, y = random() * n, angle = 1 + centered() * .93;
			const c = Math.cos(angle), s = Math.sin(angle), span = 12 + random() * 42;
			const pressure = .5 + random(), curve = centered() * .39;
			for (let j = 0; j < 26; j++) {
				const t = centered(), u = t * span, v = centered() * 12 + t * t * curve * span;
				dab(x + c * u - s * v, y + s * u + c * v, 4 + random() * 14, 2.1 + random() * 5, angle + curve * t + .16 * centered(), pressure * (1.5 + random() * 3.2));
			}
			for (let j = 0; j < 24; j++) {
				const u = centered() * span, v = centered() * 19;
				const a = angle + centered(), r = 1.12 + random() ** 3 * 2.6;
				dab(x + c * u - s * v, y + s * u + c * v, r * (1 + random()), r, a, pressure * (7 + random() ** 2 * 50));
			}
		}
		for (let i = 0; i < 5700; i++) {
			const r = 1.1 + random() ** 4 * 2.2;
			dab(random() * n, random() * n, r * (1 + random() * .74), r, random() * Math.PI, 7 + random() ** 3 * 61);
		}
		const data = new Uint8Array(field.length);
		for (let i = 0; i < data.length; i++) {
			const v = field[i] * (1.12 + .72 * random());
			data[i] = Math.round(v / (1 + v / 106));
		}
		return texture(data, n);
	}
	function oldPlate(seed) {
		const n = 1024, data = new Uint8Array(n * n);
		const random = () => (seed = Math.imul(seed, 1664525) + 0x3c6ef35f >>> 0) / 4294967296;
		for (let i = 0; i < 4300; i++) {
			const x = random() * n, y = random() * n;
			const r = 1.1 + random() ** 4 * (i < 420 ? 19 : 4);
			const opacity = 26 + random() ** 2 * 152;
			const stretch = .8 + random() * .4;
			for (let v = Math.floor(y - r * 1.55); v <= y + r * 1.55; v++) for (let u = Math.floor(x - r * 1.35); u <= x + r * 1.35; u++) {
				const d = Math.sqrt((u - x) ** 2 + ((v - y) * stretch) ** 2) / r;
				const a = r < 4 ? Math.exp(-d * d * 2.6) : (.14 * Math.exp(-d * d * 1.8) + .29 * Math.exp(-((d - .76) ** 2) * 23)) * (.97 + (v - y) / r * .41);
				const k = (v & 1023) * n + (u & 1023);
				data[k] = Math.min(255, data[k] + opacity * a);
			}
		}
		return texture(data, n);
	}
	function texture(data, n) {
		const tex = new three.DataTexture(data, n, n, three.RedFormat);
		tex.wrapS = tex.wrapT = three.RepeatWrapping;
		tex.generateMipmaps = true;
		tex.minFilter = three.LinearMipmapLinearFilter;
		tex.magFilter = three.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	}
	function createLensLights(camera, sources) {
		if (sources.length > 4) throw Error("Lens lights support up to four selected emitters");
		const weights = new three.WebGLRenderTarget(4, 1, {
			type: three.HalfFloatType,
			depthBuffer: false
		});
		const result = new three.WebGLRenderTarget(1, 1, {
			type: three.HalfFloatType,
			depthBuffer: false
		});
		const u = {
			lightDisk: { value: Array.from({ length: 4 }, () => new three.Vector4()) },
			emission: { value: Array.from({ length: 4 }, () => new three.Color()) },
			sizePx: { value: new three.Vector2() },
			count: { value: 0 },
			taps: { value: 32 },
			clip: { value: new three.Vector2() },
			frame: { value: null },
			depthMap: { value: null },
			flare: { value: new three.Vector3() },
			strip: { value: new three.Vector4() },
			soil: { value: new three.Vector2() },
			dust: { value: null },
			weights: { value: weights.texture }
		};
		const shader = (fragmentShader) => new three.ShaderMaterial({
			uniforms: u,
			vertexShader,
			fragmentShader,
			depthTest: false,
			depthWrite: false,
			toneMapped: false
		});
		const measure = shader(probe), apply = shader(lens(false)), archived = shader(lens(true));
		const quad = new FullScreenQuad(measure);
		const eye = new three.Vector3(), toEye = new three.Vector3();
		const plates = /* @__PURE__ */ new Map();
		function composite(renderer, input, cfg, quality, seed, source = input.texture, legacy = false) {
			const { flare, streak, dirt } = cfg;
			if (!input.depthTexture || quality === "low" || !(flare.enabled || streak.enabled || dirt.enabled)) return source;
			camera.updateMatrixWorld();
			let count = 0;
			for (const light of sources) {
				const z = -eye.copy(light.center).applyMatrix4(camera.matrixWorldInverse).z;
				if (z <= camera.near || z >= camera.far) continue;
				const angle = toEye.subVectors(camera.position, light.center).normalize().dot(light.normal);
				if (angle <= 0) continue;
				eye.applyMatrix4(camera.projectionMatrix);
				const fade = 1 - three.MathUtils.smoothstep(Math.max(Math.abs(eye.x), Math.abs(eye.y)), .86, 1);
				if (!fade) continue;
				const radius = light.radius * camera.projectionMatrix.elements[5] * .5 / z;
				u.lightDisk.value[count].set(.5 + .5 * eye.x, .5 + .5 * eye.y, z, radius);
				u.emission.value[count++].copy(light.tint).multiplyScalar(fade * light.gain * three.MathUtils.smoothstep(angle, 0, .55));
			}
			if (!count) return source;
			if (dirt.enabled && dirt.intensity > 0) {
				let plate = plates.get(legacy);
				if (plate?.seed !== seed) {
					plate?.tex.dispose();
					plate = {
						seed,
						tex: legacy ? oldPlate(seed) : residue(seed)
					};
					plates.set(legacy, plate);
				}
				u.dust.value = plate.tex;
			}
			const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
			u.frame.value = source;
			u.depthMap.value = input.depthTexture;
			u.count.value = count;
			u.sizePx.value.set(input.width, input.height);
			u.clip.value.set(camera.near, camera.far);
			u.flare.value.set(flare.enabled ? flare.brightness : 0, flare.size, flare.enabled ? flare.fade : .4);
			u.strip.value.set(streak.enabled ? streak.length : 0, streak.width, streak.threshold, streak.strength ?? 1);
			u.soil.value.set(dirt.scale, dirt.enabled ? dirt.intensity : 0);
			u.taps.value = quality === "high" ? 32 : 10;
			weights.setSize(count, 1);
			result.setSize(input.width, input.height);
			try {
				quad.material = measure;
				renderer.setRenderTarget(weights);
				quad.render(renderer);
				quad.material = legacy ? archived : apply;
				renderer.setRenderTarget(result);
				quad.render(renderer);
				return result.texture;
			} finally {
				renderer.setRenderTarget(target, face, level);
			}
		}
		return {
			composite,
			dispose() {
				weights.dispose();
				result.dispose();
				measure.dispose();
				apply.dispose();
				archived.dispose();
				quad.dispose();
				plates.forEach((p) => p.tex.dispose());
				plates.clear();
			}
		};
	}
	// libraries/materials/wet-surface.ts
	function createReflection() {
		const view = new three.PerspectiveCamera();
		const image = new three.WebGLRenderTarget(1, 1, {
			type: three.HalfFloatType,
			minFilter: three.LinearMipmapLinearFilter,
			generateMipmaps: true
		});
		const projection = new three.Matrix4();
		const direction = new three.Vector3();
		const size = new three.Vector2();
		const plane = new three.Plane(new three.Vector3(0, 1, 0));
		function capture(renderer, scene, eye, height, hidden) {
			renderer.getDrawingBufferSize(size);
			const scale=Math.min(.65,1536/Math.max(size.x,size.y));
            image.setSize(Math.max(1,Math.round(size.x*scale)),Math.max(1,Math.round(size.y*scale)));
			const target = renderer.getRenderTarget(), clip = renderer.clippingPlanes;
			const visible = hidden.map((o) => o.visible);
			eye.updateMatrixWorld();
			view.projectionMatrix.copy(eye.projectionMatrix);
			eye.getWorldPosition(view.position);
			eye.getWorldDirection(direction);
			if (typeof height === "number") {
				plane.setComponents(0, 1, 0, -height);
				view.up.set(0, 1, 0);
			} else {
				plane.copy(height).normalize();
				view.up.setFromMatrixColumn(eye.matrixWorld, 1).reflect(plane.normal).negate();
				view.projectionMatrix.elements[0] *= .88;
				view.projectionMatrix.elements[5] *= .88;
			}
			view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
			view.position.addScaledVector(plane.normal, -2 * plane.distanceToPoint(view.position));
			direction.reflect(plane.normal);
			view.lookAt(direction.add(view.position));
			view.updateMatrixWorld();
			projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
			try {
				hidden.forEach((o) => o.visible = false);
				renderer.clippingPlanes = [plane];
				renderer.setRenderTarget(image);
				renderer.render(scene, view);
			} finally {
				renderer.clippingPlanes = clip;
				renderer.setRenderTarget(target);
				hidden.forEach((o, i) => o.visible = visible[i]);
			}
		}
		return {
			image,
			projection,
			capture,
			dispose: () => image.dispose()
		};
	}
	function createWetSurface(source, map, shared) {
		const reflection = shared ?? createReflection();
		const material = source.clone();
		const uniforms = {
			basin: { value: map.surface },
			fineNoise: { value: map.detail },
			limits: { value: map.bounds },
			coating: { value: new three.Vector3() },
			planar: { value: reflection.image.texture },
			viewMirror: { value: reflection.projection },
			baked: { value: map.fallback },
			simple: { value: false },
			waveField: { value: null },
			disturb: { value: false }
		};
		material.customProgramCacheKey = () => source.customProgramCacheKey() + "-wet-film-v1";
		material.onBeforeCompile = (shader, renderer) => {
			source.onBeforeCompile.call(material, shader, renderer);
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = "varying vec3 wetPoint;\n" + shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      vec4 wetPos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wetPos=instanceMatrix*wetPos;
      #endif
      wetPoint=(modelMatrix*wetPos).xyz;`);
			shader.fragmentShader = `
      varying vec3 wetPoint;
      uniform vec3 coating;
      uniform vec4 limits;
      uniform mat4 viewMirror;
      uniform sampler2D basin,fineNoise,planar,baked,waveField;
      uniform bool simple,disturb;
    ` + shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      vec2 st=(wetPoint.xz-limits.xy)/limits.zw;
      vec4 mask=texture2D(basin,st);
      vec2 grainUV=wetPoint.xz*vec2(.46,.36);
      float fleck=texture2D(fineNoise,grainUV).r-.5;
      float metal=mask.b;
      diffuseColor.rgb*=mix(.35,1.,metal)*max(.32,1.+fleck*2.);
      float film=coating.x*mask.a;
      float elevation=mask.r+fleck*.13;
      float pool=coating.y*mask.g*mask.a*(1.-smoothstep(coating.y*.64-.032,coating.y*.64+.032,elevation));
      pool=clamp(pool*1.65,0.,1.);
      float gloss=max(film*.64,pool);
      diffuseColor.rgb*=1.-film*mix(.54,.19,smoothstep(.27,.63,diffuseColor.r));
      roughnessFactor=clamp(mix(roughnessFactor+fleck*.63,coating.z,gloss),.05,1.);
    `).replace("#include <opaque_fragment>", `
      if(gloss>.001){
        vec3 sight=normalize(cameraPosition-wetPoint);
        float rim=pow(clamp(1.-sight.y,0.,1.),3.);
        vec2 detail=vec2(fleck,texture2D(fineNoise,grainUV.yx*.73).g-.5);
        vec2 offset=detail*mix(.12,.018,pool);
        vec3 wave=vec3(0.);
        if(disturb&&pool>.001) {
          wave=texture2D(waveField,st).rgb;
          offset+=pool*wave.xy;
        }
        vec3 shine;
        if(simple){
          vec3 ray=reflect(-sight,normalize(vec3(offset.x,1.,offset.y)));
          vec2 uv=vec2(.5+atan(ray.x,-ray.z)*.15915494,asin(clamp(ray.y,0.,1.))*.63662);
          shine=texture2D(baked,uv).rgb;
        }else{
          vec4 p=viewMirror*vec4(wetPoint,1.);
          vec2 uv=p.xy/max(.035,p.w)*.5+.5+offset;
          float lod=clamp(.18+coating.z*4.7+(1.-pool)*2.25,.1,6.);
          shine=textureLod(planar,clamp(uv,.002,.998),lod).rgb;
          float edge=smoothstep(.0,.055,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
          shine=mix(vec3(.08,.14,.20),shine,edge*smoothstep(.035,.32,p.w));
        }
        float scatter=1.-.69*coating.z;
        float f=clamp((.23+.68*rim)*gloss*scatter,0.,.89);
        outgoingLight=mix(outgoingLight,shine,f)+pool*wave.z*vec3(.28,.54,.72);
      }
      #include <opaque_fragment>`);
		};
		return {
			material,
			reflection,
			update(cfg, simple, field) {
				uniforms.coating.value.set(cfg.enabled ? cfg.moisture : 0, cfg.enabled ? cfg.coverage : 0, cfg.roughness);
				uniforms.simple.value = simple;
				uniforms.waveField.value = field;
				uniforms.disturb.value = !!field;
			},
			dispose() {
				if (!shared) reflection.dispose();
				material.dispose();
			}
		};
	}
	// libraries/atmosphere/rain-optics.ts
	const incident = `
  uniform vec4 lightsAt[6];
  uniform vec3 emission[6];
  uniform vec2 resolution;
  uniform vec3 motion;
  uniform vec3 appearance; // relative width, light response and splash intensity
  uniform vec4 roofRect;
  uniform float roofY;
  float hash(float p){
    p=fract(p*.1031);
    p*=p+33.33;
    return fract(p*(p+p));
  }
  vec3 scatter(vec3 p){
    vec3 ambient=vec3(.46,.61,.74);
    vec3 v=normalize(cameraPosition-p);
    for(int i=0;i<6;i++){
      vec3 d=lightsAt[i].xyz-p;
      float r2=dot(d,d)+.1;
      float falloff=1.-smoothstep(.0,lightsAt[i].w,r2);
      float forward=max(0.,-dot(v,d*inversesqrt(r2)));
      ambient+=emission[i]*(falloff*(.48+1.35*forward*forward)/(.85+r2));
    }
    return ambient;
  }
`;
	const cover = `
  uniform vec4 roofRect;
  uniform float roofY;
  bool covered(vec3 p){
    return p.y<roofY&&all(greaterThan(p.xz,roofRect.xy))&&all(lessThan(p.xz,roofRect.zw));
  }
`;
	const streakVS = incident + `
  attribute vec4 impact;
  varying vec2 uvRain;
  varying vec3 worldRain;
  varying vec4 lightRain;
  varying float sparkle;
  void main(){
    float q=impact.w;
    float size=.38+.71*q*q;
    float shift=hash(q*431.+.3);
    float along=position.y*.5+.5;
    float lengthM=motion.y*(.72+.44*q+.19*shift);
    vec3 velocity=vec3(motion.x,-1.,motion.z);
    vec3 trail=-velocity*lengthM;
    vec3 p=impact.xyz+along*trail;
    worldRain=p;
    vec4 eye=viewMatrix*vec4(p,1.);
    vec3 axis=mat3(viewMatrix)*trail;
    vec2 tangent=axis.xy*eye.z-eye.xy*axis.z;
    vec2 side=vec2(-tangent.y,tangent.x)*inversesqrt(dot(tangent,tangent)+1e-8);
    float z=max(.12,-eye.z);
    float metre=resolution.y*.5*projectionMatrix[1].y/z;
    float radius=metre*(.00113+.0018*size)*appearance.x;
    float defocus=1.-smoothstep(.22,2.42,z);
    float blur=.92+defocus*defocus*5.4;
    // Narrow the core in focus while retaining a smooth subpixel footprint.
    blur*=mix(.78,1.,smoothstep(.4,1.,appearance.x));
    float spread=clamp(sqrt(radius*radius+blur*blur),.82,8.5);
    eye.xy+=side*position.x*(spread*2.05/metre);
    gl_Position=projectionMatrix*eye;
    uvRain=vec2(position.x,along);
    float energy=min(1.,radius/spread);
    float depth=smoothstep(.28,1.5,z)*(1.-smoothstep(8.,25.,z));
    float variance=.58+.52*hash(q*73.4);
    float alpha=depth*variance*(.27+.49*size)*pow(energy,.58);
    sparkle=shift;
    lightRain=vec4(scatter(impact.xyz+.5*trail)*appearance.y,alpha);
  }
`;
	const streakFS = cover + `
  varying vec2 uvRain;
  varying vec3 worldRain;
  varying vec4 lightRain;
  varying float sparkle;
  void main(){
    if(covered(worldRain))discard;
    float u=uvRain.x,t=uvRain.y;
    float core=exp(-u*u*7.2)+.095*exp(-u*u*2.45);
    float envelope=smoothstep(.0,.105,t)*(1.-smoothstep(.54,1.,t));
    float bead=1.-smoothstep(.0,.12,abs(t-.13-.28*sparkle));
    float a=core*envelope*(.94-.49*t+.44*bead);
    gl_FragColor=vec4(lightRain.rgb*1.21,min(.86,a*lightRain.a));
  }
`;
	const sprayVS = incident + `
  attribute vec4 impact;
  varying vec2 uvSpray;
  varying vec3 worldSpray;
  varying vec4 lightSpray;
  void main(){
    vec3 origin=impact.xyz;
    float age=impact.w*.16;
    float id=position.z;
    float seed=fract(dot(fract(origin.xz*vec2(13.71,33.17)),vec2(17.21,12.73)));
    float mass=hash(89.*seed+.65);
    vec3 tone=scatter(origin+vec3(0.,.055,0.));
    float energy=(.34+.73*mass)*appearance.z;
    if(id<0.){
      float t=clamp(age/(.026+.032*mass),.0,1.);
      float a=position.x;
      float h=position.y;
      float peaks=.58+.29*cos((5.+floor(seed*4.))*a+seed*18.)+.13*sin(3.*a+4.*seed);
      float r=(.004+.021*sqrt(t)+.008*h)*(.69+.57*mass)*(.88+.15*peaks);
      vec3 p=origin+vec3(cos(a)*r,.0008+h*peaks*t*(1.-t)*(.032+.046*mass),sin(a)*r);
      worldSpray=p;
      uvSpray=vec2(h,-2.);
      lightSpray=vec4(tone,energy*peaks*(1.-smoothstep(.17,.98,t))*(.09+.32*h));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }else{
      float k=seed*197.+id*8.71;
      float az=id*2.39996+seed*6.283+hash(k)*.86;
      float life=.061+.095*hash(k+5.93);
      float t=clamp(age/life,.0,1.);
      float radial=(.23+.51*hash(k+1.76))*(.77+.49*mass);
      vec2 dir=vec2(cos(az),sin(az))*radial+motion.xz*.25;
      vec3 p=origin+vec3(dir.x*age,4.905*age*max(.0,life-age),dir.y*age);
      worldSpray=p;
      vec4 eye=viewMatrix*vec4(p,1.);
      float metre=resolution.y*.5*projectionMatrix[1].y/max(.1,-eye.z);
      vec3 v=mat3(viewMatrix)*vec3(dir.x,4.905*(life-2.*age),dir.y);
      vec2 axis=normalize(v.xy+vec2(1e-5));
      float size=(.00053+.00152*hash(k+3.32))*energy;
      float blur=sqrt(size*size+.56/(metre*metre));
      eye.xy+=vec2(axis.y,-axis.x)*position.x*blur*1.74+axis*position.y*(blur*1.76+length(v.xy)*.0042);
      gl_Position=projectionMatrix*eye;
      uvSpray=position.xy;
      float fade=smoothstep(.0,.09,t)*(1.-smoothstep(.37,.985,t));
      lightSpray=vec4(tone,fade*.69*min(1.,size/blur)*energy);
    }
  }
`;
	const sprayFS = cover + `
  varying vec2 uvSpray;
  varying vec3 worldSpray;
  varying vec4 lightSpray;
  void main(){
    if(covered(worldSpray))discard;
    float a=uvSpray.y< -1.5?.35+.65*smoothstep(.35,.95,uvSpray.x):exp(-3.8*dot(uvSpray,uvSpray));
    gl_FragColor=vec4(lightSpray.rgb*1.24,min(.9,lightSpray.a*a));
  }
`;
	function rainMaterials(scene, motion, rect, height) {
		const resolution = new three.Vector2(1280, 720);
		const lightsAt = Array.from({ length: 6 }, () => new three.Vector4(0, 0, 0, 1));
		const emission = lightsAt.map(() => new three.Color(0));
		const lamps = [];
		scene?.traverse((o) => {
			if (o instanceof three.PointLight && lamps.length < 6) lamps.push(o);
		});
		const appearance = new three.Vector3(1, 1, 1);
		function setAppearance(width, brightness, splash) {
			appearance.set(width, brightness, splash);
		}
		const uniforms = {
			motion,
			appearance: { value: appearance },
			roofRect: { value: rect },
			roofY: { value: height },
			resolution: { value: resolution },
			lightsAt: { value: lightsAt },
			emission: { value: emission }
		};
		function shader(vertexShader, fragmentShader) {
			return new three.ShaderMaterial({
				transparent: true,
				depthWrite: false,
				side: three.DoubleSide,
				forceSinglePass: true,
				uniforms,
				vertexShader,
				fragmentShader
			});
		}
		function update(renderer) {
			renderer.getDrawingBufferSize(resolution);
			lamps.forEach((l, i) => {
				const v = lightsAt[i];
				const m = l.matrixWorld.elements;
				v.set(m[12], m[13], m[14], 1);
				v.w = l.distance > 0 ? l.distance * l.distance : 100;
				emission[i].copy(l.color).multiplyScalar(l.visible ? Math.min(10, l.intensity * .27) : 0);
			});
		}
		return {
			streak: shader(streakVS, streakFS),
			splash: shader(sprayVS, sprayFS),
			update,
			setAppearance
		};
	}
	function impactGeometry(geom) {
		const xyz = [], indices = [];
		for (let id = 0; id < 7; id++) {
			const n = xyz.length / 3;
			xyz.push(-1, -1, id, 1, -1, id, 1, 1, id, -1, 1, id);
			indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
		}
		for (let i = 0; i <= 22; i++) {
			const n = xyz.length / 3, a = i * Math.PI / 11;
			xyz.push(a, 0, -1, a, 1, -1);
			if (i) indices.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
		}
		geom.setAttribute("position", new three.Float32BufferAttribute(xyz, 3));
		geom.setIndex(indices);
	}
	// libraries/atmosphere/rain.ts
	function quads(count, material) {
		const geom = new three.InstancedBufferGeometry();
		const values = new three.InstancedBufferAttribute(new Float32Array(4 * count), 4);
		values.setUsage(three.DynamicDrawUsage);
		geom.setAttribute("impact", values);
		geom.setAttribute("position", new three.Float32BufferAttribute([
			-1,
			-1,
			0,
			1,
			-1,
			0,
			1,
			1,
			0,
			-1,
			1,
			0
		], 3));
		geom.setIndex([
			0,
			1,
			2,
			0,
			2,
			3
		]);
		const mesh = new three.Mesh(geom, material);
		mesh.frustumCulled = false;
		let n = 0;
		return {
			mesh,
			clear() {
				n = 0;
			},
			push(x, y, z, w) {
				if (n < count) values.setXYZW(n++, x, y, z, w);
			},
			commit() {
				geom.instanceCount = n;
				mesh.visible = n > 0;
				values.clearUpdateRanges();
				if (n) {
					values.addUpdateRange(0, n * 4);
					values.needsUpdate = true;
				}
				return n;
			},
			dispose() {
				geom.dispose();
				material.dispose();
			}
		};
	}
	// tools/visual-lab/kart/weather.ts
	function pattern(n, fn) {
		const data = new Uint8Array(n * n * 4);
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
			const v = fn(x / n, y / n);
			for (let k = 0; k < 4; k++) data[4 * (x + n * y) + k] = Math.round(three$1.MathUtils.clamp(v[k] ?? 1, 0, 1) * 255);
		}
		const tex = new three$1.DataTexture(data, n, n);
		tex.wrapS = tex.wrapT = three$1.RepeatWrapping;
		tex.generateMipmaps = true;
		tex.magFilter = three$1.LinearFilter;
		tex.minFilter = three$1.LinearMipmapLinearFilter;
		tex.anisotropy = 4;
		tex.needsUpdate = true;
		return tex;
	}
	function asphalt() {
		let seed = 73301;
		const rand = () => (seed = Math.imul(seed, 1664525) + 0x3c6ef35f >>> 0) / 4294967296;
		function field(n) {
			const grid = Float32Array.from({ length: n * n }, () => rand() - .5);
			const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
			return (x, z) => {
				const u = (x + 2) * n, v = (z + 2) * n, i = Math.floor(u), j = Math.floor(v);
				const a = i % n, b = (i + 1) % n, r = j % n * n, s = (j + 1) % n * n;
				return mix(mix(grid[r + a], grid[r + b], u - i), mix(grid[s + a], grid[s + b], u - i), v - j);
			};
		}
		const wx = field(9), wz = field(11), base = field(13), mid = field(29), fine = field(63), grain = field(151);
		const surface = pattern(512, (x, z) => {
			const u = x + .071 * wx(x, z) + .014 * fine(z, x), v = z + .064 * wz(x, z) + .012 * mid(z, x);
			const depth = .55 * base(u, v) + .31 * mid(u, v) + .19 * fine(u, v) + .1 * grain(x, z);
			const pool = three$1.MathUtils.smoothstep(depth, -.23, .25);
			return [
				.025,
				.32 + .55 * pool,
				1,
				.69 + .3 * pool
			];
		});
		const detail = pattern(128, () => [.46 + .08 * rand(), .45 + .1 * rand()]);
		return {
			surface,
			detail,
			fallback: detail,
			bounds: new three$1.Vector4(-35, -31, 70, 62),
			height: 0
		};
	}
	function smoothDeck(src) {
		const geo = src.clone(), pos = geo.getAttribute("position"), normals = geo.getAttribute("normal");
		const groups = /* @__PURE__ */ new Map();
		const sums = [], n = new three$1.Vector3();
		for (let i = 0; i < pos.count; i++) {
			n.fromBufferAttribute(normals, i);
			if (Math.abs(n.y) < .75) continue;
			const key = [
				pos.getX(i),
				pos.getY(i),
				pos.getZ(i),
				Math.sign(n.y)
			].map((x) => Math.round(x * 1e3)).join(",");
			let sum = groups.get(key);
			if (!sum) {
				sum = new three$1.Vector3();
				groups.set(key, sum);
			}
			sums[i] = sum.add(n);
		}
		groups.forEach((v) => v.normalize());
		sums.forEach((v, i) => normals.setXYZ(i, v.x, v.y, v.z));
		return geo;
	}
	function rainField(h) {
		const optics = rainMaterials(void 0, { value: new three$1.Vector3(.19, .52, .08) }, new three$1.Vector4(), -100);
		const drops = quads(11e3, optics.streak), spray = quads(1600, optics.splash);
		impactGeometry(spray.mesh.geometry);
		const group = new three$1.Group();
		group.add(drops.mesh, spray.mesh);
		drops.mesh.renderOrder = 810;
		spray.mesh.renderOrder = 805;
		const rand = (i) => (Math.imul(i ^ i >>> 16, 0x9e3779b1) >>> 0) / 4294967296;
		const seeds = Array.from({ length: 11e3 }, (_, i) => [
			rand(i * 751),
			rand(i * 1517 + 9),
			rand(i * 4379 + 74),
			rand(i * 1289 + 990)
		]);
		function rain(state, power) {
			if (!power) return;
			const eye = h.cam.position, base = state.ground, wrap = (a) => a - 40 * Math.floor(a / 40) - 20;
			optics.setAppearance(1.9, 1.85, 1.8);
			optics.update(h.renderer);
			drops.clear();
			spray.clear();
			for (let i = 0; i < Math.min(seeds.length, 7900 * power); i++) {
				const [a, b, c, w] = seeds[i], y = (1 - (state.time * (1.08 + .17 * w) + c) % 1) * 13;
				const x = eye.x + wrap(a * 40 - eye.x - .19 * y), z = eye.z + wrap(b * 40 - eye.z - .08 * y);
				drops.push(x, base + y, z, w);
				const dx = x - state.center.x, dz = z - state.center.z;
				if (y < 2.25 && Math.abs(dx * state.right.x + dz * state.right.z) < 7.8 && dx * dx + dz * dz < 155) spray.push(x, base + .026, z, (2.25 - y) / 2.25);
			}
			drops.commit();
			spray.commit();
			h.scene.add(group);
		}
		return {
			group,
			rain,
			dispose() {
				drops.dispose();
				spray.dispose();
			}
		};
	}
	 // Prism-FX libraries/atmosphere/sand.ts, adapted to the rolling canyon road.
 const sand58=(function(T){
 // Tileable value noise. Bake the small eddies once instead of evaluating
// five octaves at every sample along every view ray.
function billows(random           ){
  const size=256,field=new Float32Array(size*size)
  const fade=(t       )=>t*t*(3-2*t)
  for(let n=8,weight=.51;n<=128;n*=2,weight*=.5){
    const layer=Float32Array.from({length:n*n},random)
    for(let y=0;y<size;y++){
      const v=y*n/size,j=Math.floor(v),fy=fade(v-j)
      const a=j*n,b=((j+1)%n)*n
      for(let x=0;x<size;x++){
        const u=x*n/size,i=Math.floor(u),fx=fade(u-i),k=(i+1)%n
        field[y*size+x]+=weight*((1-fy)*T.MathUtils.lerp(layer[a+i],layer[a+k],fx)
          +fy*T.MathUtils.lerp(layer[b+i],layer[b+k],fx))
      }
    }
  }
  const map=new T.DataTexture(Uint8Array.from(field,v=>Math.round(v*255)),size,size,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

const ray=`
  varying vec2 vUv;
  uniform mat4 inverseVP;
  uniform vec3 eye;
  vec3 worldOffset(float depth){
    vec4 p=inverseVP*vec4(vUv*2.-1.,depth*2.-1.,1.);
    return p.xyz/p.w-eye;
  }
`
// Four distance intervals share one low-resolution RGBA texture. Integrate
// independent of opaque geometry, so foliage and railings never bleed their
// depths into the sky when the full-resolution pass samples this texture.
const column=`
  ${ray}
  uniform sampler2D eddies;
  uniform vec2 wind;
  uniform float run,lift,ground,surge;
  uniform int samplesPerBand;
  float noiseAt(vec2 p){return texture2D(eddies,p*.125).r;}
  float dust(vec3 p){
    float h=max(p.y-ground,0.);
    vec2 q=vec2(dot(p.xz,wind),dot(p.xz,vec2(-wind.y,wind.x)));
    // Large rolling banks lift smaller, faster wind-aligned sheets.
    float bank=noiseAt(vec2((q.x-run)*.14,q.y*.23+h*.09));
    float curl=noiseAt(vec2((q.x-1.24*run)*.28+bank,h*.52+q.y*.13-bank));
    float streak=noiseAt(vec2((q.x-1.54*run)*.29+.4*curl,q.y*.16+h*2.18-1.65*curl));
    float front=smoothstep(.37,.68,.58*bank+.42*curl);
    float height=h/lift;
    float rolling=1.-smoothstep(.16,1.24+.98*front,height);
    float veil=.10*exp(-height*.31);
    float plumes=(.035+1.71*front*front)*rolling;
    float drift=3.5*smoothstep(.49,.77,streak+.22*(curl-.5))*exp(-height*1.4);
    return (veil+(plumes+drift)*surge)*(.31+1.37*curl);
  }
  void main(){
    vec3 d=normalize(worldOffset(1.));
    vec4 bands=vec4(0.);
    float start=0.;
    for(int i=0;i<4;i++){
      float width=vec4(4.,7.,12.,24.)[i];
      float stepSize=width/float(samplesPerBand);
      float sum=0.;
      for(int j=0;j<samplesPerBand;j++){
        float t=start+(float(j)+.5)*stepSize;
        sum+=dust(eye+d*t)*smoothstep(.35,2.4,t);
      }
      bands[i]=sum*stepSize;
      start+=width;
    }
    gl_FragColor=bands;
  }
`

const scatter=`
  ${ray}
  uniform sampler2D front,source,thickness;
  uniform float density,direct;
  uniform vec3 tint,sun;
  void main(){
    ivec2 pixel=ivec2(gl_FragCoord.xy);
    vec4 base=texelFetch(source,pixel,0);
    vec3 r=worldOffset(texelFetch(front,pixel,0).r);
    float dist=length(r);
    vec4 fraction=clamp((dist-vec4(0.,4.,11.,23.))/vec4(4.,7.,12.,24.),0.,1.);
    float path=dot(fraction,texture2D(thickness,vUv));
    // Leave the local kart clear, then build optical depth across the racing line.
    float tau=path*density*(.044+.101*density)*mix(.02,.74,smoothstep(17.,78.,dist));
    // Cap even peak gusts through corners. Keep more blowing dust at the edges.
    float edge=smoothstep(.20,.49,abs(vUv.x-.5));
    float limit=.10*smoothstep(4.,48.,dist)+.66*smoothstep(45.,138.,dist);
    tau+=smoothstep(64.,166.,dist)*density*.42;
    tau=min(tau,limit+edge*.28*smoothstep(9.,52.,dist));
    // Stronger extinction in blue, warm forward scattering near the sun.
    vec3 transmittance=exp(-tau*vec3(.94,1.,1.32));
    float glow=pow(max(0.,dot(normalize(r),sun)),8.)*direct;
    vec3 colour=mix(vec3(.53,.217,.064),vec3(.95,.55,.196),smoothstep(-.25,.47,normalize(r).y));
    vec3 light=tint*(colour*(.88+.2*direct)+vec3(.79,.51,.26)*glow);
    gl_FragColor=vec4(mix(light,base.rgb,transmittance),base.a);
  }
`

// Ground-relative, seeded grains. Wrap the field well outside the visible
// radius so orbiting the camera never drags particles along with the lens.
const grainsVertex=`
  attribute vec4 salt;
  uniform vec2 wind;
  uniform float run,speed,lift,ground,density,viewport;
  uniform vec3 tint;
  varying vec2 local;
  varying vec4 grain;
  void main(){
    float phase=6.283185*salt.w;
    float t=run*(.77+salt.z*.52);
    vec2 across=vec2(-wind.y,wind.x);
    vec2 p=salt.xy*30.+wind*(t*1.84)+across*.25*sin(phase+t*.81);
    p=mod(p-cameraPosition.xz+15.,30.)-15.;
    float level=salt.z*salt.z;
    float y=ground+.05+lift*(level*1.84+(.045+level*.19)*(1.+sin(phase+t*.93)));
    vec3 world=vec3(p.x+cameraPosition.x,y,p.y+cameraPosition.z);
    vec4 view=viewMatrix*vec4(world,1.);
    float d=max(.1,-view.z);
    vec3 velocity=mat3(viewMatrix)*vec3(wind.x,.15*cos(phase+t*.93),wind.y);
    vec2 screenWind=velocity.xy+view.xy*velocity.z/d;
    vec2 axis=normalize(screenWind+vec2(.00001,0.));
    float size=clamp((.005+.011*salt.w)*viewport/d,1.28,5.);
    float trail=clamp(length(screenWind)*speed*viewport*.005/d,0.,15.);
    local=position.xy*2.;
    vec2 offset=axis*local.x*(size+trail)+vec2(-axis.y,axis.x)*local.y*size;
    gl_Position=projectionMatrix*view;
    gl_Position.xy+=offset*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*2.*gl_Position.w/viewport;
    float weight=smoothstep(.65,2.7,d)*(1.-smoothstep(8.,14.9,length(p)));
    float bright=step(.48,fract(phase*5.71));
    vec3 sand=mix(vec3(.073,.032,.011),vec3(2.3,1.31,.53),bright);
    grain=vec4(sand*tint,weight*.76*sqrt(density)*(.55+.45*salt.w));
  }
`

function createSand(camera                    ,seed       ,floor       ){
  let x=seed
  const random=()=> (x=Math.imul(x,1664525)+1013904223>>>0)/4294967296
  const noise=billows(random)
  const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const bands=target(),result=target()
  const u={
    eddies:{value:noise},wind:{value:new T.Vector2()},run:{value:0},surge:{value:1},
    ground:{value:floor},lift:{value:1},density:{value:0},speed:{value:0},viewport:{value:1},
    tint:{value:new T.Color()},sun:{value:new T.Vector3()},direct:{value:0},
    inverseVP:{value:new T.Matrix4()},eye:{value:camera.position},samplesPerBand:{value:4},
    thickness:{value:bands.texture},front:{value:null                  },source:{value:null                  }
  }
  const pass=(fragmentShader       )=>new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader
  })
  const integrate=pass(column),resolve=pass(scatter)
  const quad=new FullScreenQuad(integrate)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setIndex([0,1,2,2,3,0])
  geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
  const count=22000
  geometry.setAttribute('salt',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},random),4))
  const grainMaterial=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:grainsVertex,fragmentShader:`
      varying vec2 local;
      varying vec4 grain;
      void main(){
        float r=dot(local,local);
        gl_FragColor=vec4(grain.rgb,grain.a*exp(-r*3.5)*(1.-smoothstep(.6,1.,r)));
      }`})
  const particles=new T.Mesh(geometry,grainMaterial)
  particles.frustumCulled=false
  particles.renderOrder=1501
  function prepare(cfg     ,time       ,quality        ,height       ,light        ,sun          ,direct       ){
    const air=airAt({enabled:true,angle:cfg.direction,speed:cfg.speed,gust:cfg.gust},time,false)
    u.wind.value.set(air.x,air.z)
    u.run.value=air.run
    u.speed.value=air.speed*air.surge
    u.surge.value=1+(air.surge-1)*.54*Math.min(1,air.speed)
    u.ground.value=cfg.ground
    u.lift.value=cfg.lift
    u.density.value=cfg.density
    u.viewport.value=height
    u.tint.value.copy(light)
    u.sun.value.copy(sun)
    u.direct.value=direct
    u.samplesPerBand.value=quality==='high'?5:quality==='standard'?3:2
    geometry.instanceCount=Math.floor(count*cfg.grains*(quality==='high'?1:quality==='standard'?.72:.42))
    particles.visible=geometry.instanceCount>0
  }
  function composite(renderer                ,input                    ,source          ){
    const scale=u.samplesPerBand.value===5?2:u.samplesPerBand.value===3?4:5
    bands.setSize(Math.ceil(input.width/scale),Math.ceil(input.height/scale))
    result.setSize(input.width,input.height)
    u.inverseVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    u.front.value=input.depthTexture
    u.source.value=source
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(bands)
      quad.material=integrate
      quad.render(renderer)
      renderer.setRenderTarget(result)
      quad.material=resolve
      quad.render(renderer)
      return result.texture
    }finally{renderer.setRenderTarget(previous)}
  }
  return {prepare,particles,composite,dispose(){
    particles.removeFromParent()
    geometry.dispose();grainMaterial.dispose();noise.dispose()
    bands.dispose();result.dispose();integrate.dispose();resolve.dispose();quad.dispose()
  }}
}

 return createSand
 })(three$1)

 function weather(h, c) {
		const { scene, cam, body, renderer, surfaces } = h;
		const skySun = scene.getObjectByName("Panorama").material.uniforms.skySun;
		const panoramaSun = skySun.value;
		const receivers = [.../* @__PURE__ */ new Set([...surfaces, ...scene.children.filter((m) => m instanceof three$1.InstancedMesh || m.name === "LayeredCoast")])].filter((m) => m.material instanceof three$1.MeshStandardMaterial).map((mesh) => ({
			mesh,
			material: mesh.material
		}));
		const day = createDaylight({ receivers });
		const field = c.puddles ? rainField(h) : null;
		const mirror = c.puddles ? createReflection() : null;
		const map = c.puddles ? asphalt() : null;
		const roadPlane = new three$1.Plane(), normal = new three$1.Vector3();
		const roads = c.puddles ? [surfaces[0], surfaces.at(-1)] : [];
		const dryDeck = roads.map((m) => m.geometry), wetDeck = dryDeck.map(smoothDeck);
		const wet = roads.map((m) => createWetSurface(m.material, map, mirror));
		const sun = new three$1.Vector3(.94, .255, .34).normalize(), oldSun = panoramaSun.clone().normalize();
		if(h.environment?.weather==="desert"){sun.copy(oldSun);oldSun.set(.77,.39,.57).normalize()}
		const sky = {
			center: new three$1.Vector3(),
			normal: new three$1.Vector3(),
			tint: new three$1.Color("#ffdc9f"),
			radius: 3.6,
			gain: 1.8
		};
		const jets = [-1, 1].map(() => ({
			center: new three$1.Vector3(),
			normal: new three$1.Vector3(),
			tint: new three$1.Color("#8deaff"),
			radius: .17,
			gain: .7
		}));
		const lens = createLensLights(cam, [sky, ...jets]);
		const heat = createCameraPass(cam);
		const vent = new three$1.Vector3();
		const config = {
			dof: {
				enabled: false,
				distance: 0,
				width: 0,
				radius: 0,
				target: "near",
				mode: "manual"
			},
			adapt: {
				enabled: false,
				bright: 0,
				dark: 0,
				minEV: 0,
				maxEV: 0,
				compensation: 0
			},
			heat: {
				enabled: true,
				source: "core",
				offset: 4,
				speed: 2.8,
				scale: .52,
				falloff: 1.55
			}
		};
				// Single-scattering approximation. Sample the static PCF map in world space
		// so the arch, ledges and buildings cast shadows through the suspended dust.
		const canyon = h.environment?.weather === 'desert', alpine56=h.environment?.weather==='alpine';
		let storm58
        const cfg58={density:.44,speed:17,direction:73,gust:.65,lift:4.2,grains:.49,ground:0}
        const light58=new three$1.Color(0xffedda)
        const fallback58=canyon?scene.getObjectByName('CanyonWind'):null
        const shafts = (canyon||alpine56) ? new three$1.WebGLRenderTarget(1,1,{
			type:three$1.HalfFloatType,depthBuffer:false,format:three$1.RGFormat
		}) : null;
		const scatter = (canyon||alpine56) ? new three$1.ShaderMaterial({
			depthWrite:false,depthTest:false,toneMapped:false,
			uniforms:{
				cameraDepth:{value:null},sunDepth:{value:null},toWorld:{value:new three$1.Matrix4()},
				toLight:{value:h.light.shadow.matrix},eye:{value:cam.position},direction:{value:sun}
			},
			vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader:`
      varying vec2 q;
      uniform highp sampler2DShadow sunDepth;
      uniform sampler2D cameraDepth;
      uniform mat4 toWorld,toLight;
      uniform vec3 eye,direction;
      void main(){
        float raw=texture2D(cameraDepth,q).r;
        vec4 pos=toWorld*vec4(q*2.-1.,1.,1.);
        vec3 ray=normalize(pos.xyz/pos.w-eye);
        float z=.1/max(.000153846,1.-raw*.999846154);
        float range=min(128.,z);
        float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec3 start=(toLight*vec4(eye,1.)).xyz;
        vec3 stepUV=(toLight*vec4(ray,0.)).xyz;
        float scatterSum=0.;
        for(int i=0;i<36;i++){
          float t=(float(i)+.5+.72*(offset-.5))/36.;
          float lengthAlong=range*t*(.55+.45*t);
          vec3 uvz=start+stepUV*lengthAlong;
          float inside=smoothstep(0.,.035,min(min(uvz.x,1.-uvz.x),min(uvz.y,1.-uvz.y)));
          float lit=texture(sunDepth,uvz-vec3(0.,0.,.00014))*inside;
          // Shafts follow the light projection. Vary extinction across the sun,
          // never with screen position or frame number.
          vec2 plane=uvz.xy*vec2(800.,320.);
          float gap=sin(plane.x*.33+plane.y*.19+sin(plane.y*.46))+.47*sin(plane.x*.89-plane.y*.24);
          float medium=mix(.21,1.22,smoothstep(-.66,.82,gap));
          float attenuation=exp2(-lengthAlong*.017)*smoothstep(1.,8.,lengthAlong);
          scatterSum+=lit*medium*attenuation*(.55+.90*t);
        }
        float facing=max(0.,dot(ray,direction));
        float phase=.27+.48*pow(facing,4.)+1.3*pow(facing,18.);
        gl_FragColor=vec4(scatterSum*(range/36.)*.013*phase,range,0.,1.);
      }`
		}) : null;
		const shaftQuad=scatter ? new FullScreenQuad(scatter) : null;


		const haze = new three$1.WebGLRenderTarget(1, 1, {
			type: three$1.HalfFloatType,
			depthBuffer: false
		});
		const u = {
			frame: { value: null },
			depth: { value: null },
			sun: { value: new three$1.Vector2() },
			beam: { value: 0 },
            volume:{value:null},sunDust:{value:0},tap:{value:new three$1.Vector2()},
			rain: { value: 0 }
		};
		const mist = new three$1.ShaderMaterial({
			uniforms: u,
			depthWrite: false,
			depthTest: false,
			toneMapped: false,
			vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
			fragmentShader: `
    varying vec2 q;
    uniform vec2 sun;
    uniform sampler2D frame,depth;
    uniform float beam,rain,sunDust;
    const bool snowLight56=${alpine56?"true":"false"};
    uniform vec2 tap;
    uniform sampler2D volume;
    void main(){
      vec3 rgb=texture2D(frame,q).rgb;
      float z=.1/max(.000154,1.-texture2D(depth,q).r*.999846);
      float veil=rain*smoothstep(5.,115.,z);
      rgb=mix(rgb*mix(vec3(1.),vec3(.73,.86,.99),rain),vec3(.29,.43,.58),min(.64,veil*.65));
      if(sunDust>0.){
        float sum=0.,weights=0.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 delta=vec2(float(i),float(j));
          vec2 sampleRG=texture2D(volume,q+tap*delta).rg;
          float w=exp2(-abs(sampleRG.y-min(z,128.))*4./max(z,2.)-.8*dot(delta,delta));
          sum+=sampleRG.x*w;weights+=w;
        }
        float scatter=min(.85,sum/max(weights,.01))*sunDust;
        float roadway=mix(.48,1.,smoothstep(.28,.64,q.y));
        rgb+=(snowLight56?vec3(1.,.87,.65):vec3(1.,.65,.26))*scatter*roadway*smoothstep(3.,15.,z);
      }
      if(beam>0.){
        vec2 ray=sun-q;
        float light=0.;
        for(int i=0;i<32;i++){
          float t=(float(i)+.5)/32.;
          vec2 p=q+ray*t*.91;
          float clear=smoothstep(.99946,.99997,texture2D(depth,p).x);
          float lum=dot(texture2D(frame,p).rgb,vec3(.25,.64,.11));
          light+=clear*smoothstep(.55,1.85,lum)*(1.-.62*t);
        }
        float a=atan(ray.x,ray.y+1.e-7);
        float slits=snowLight56?.63:.54+.22*sin(a*31.)+.13*sin(a*55.)+.11*cos(a*101.);
        rgb+=vec3(1.,.78,.43)*beam*light*.019*slits*exp(-dot(ray,ray)*1.95)*smoothstep(2.3,18.,z);
      }
      gl_FragColor=vec4(rgb,1.);
    }`
		});
		const quad = new FullScreenQuad(mist);
		const uv = new three$1.Vector3();
		function render(state, input, draw, reduce) {
			const rain = c.rain * .01, cloud = c.cloud * .01;
			const dir = cloud ? sun : oldSun;
            const blowing=canyon&&h.environment.storm
            if(blowing){
                storm58??=sand58(cam,4581,state.ground)
                cfg58.ground=state.ground
                cfg58.density=state.menu?.36:.44
                cfg58.grains=state.menu?.32:.49
                storm58.prepare(cfg58,state.time*(reduce?.48:1),reduce?'low':'standard',input.height,light58,dir,.36)
                fallback58.visible=false
                scene.add(storm58.particles)
            }
			sky.center.copy(cam.position).addScaledVector(dir, 300);
			sky.normal.copy(dir).negate();
			const original = roads.map((m) => m.material);
			try {
				skySun.value = cloud ? sun : panoramaSun;
				if (c.wet) {
					normal.crossVectors(state.right, state.forward).normalize();
					roadPlane.setFromNormalAndCoplanarPoint(normal, state.center);
					mirror.capture(renderer, scene, cam, roadPlane, [...surfaces,cam]);
					for (let i = 0; i < roads.length; i++) {
						wet[i].update({
							enabled: true,
							moisture: Math.min(1, c.wet * .0105),
							coverage: Math.min(1, c.wet * .0078),
							roughness: .21
						}, false, null);
						roads[i].material = wet[i].material;
						roads[i].geometry = wetDeck[i];
					}
				}
				field?.rain(state, rain);
				if (cloud) {
					for (const r of receivers) r.material = r.mesh.material;
					const contrast = three$1.MathUtils.smoothstep(cloud, 1, 1.25);
					const coverage = three$1.MathUtils.lerp(.27 + .32 * cloud, .48, contrast);
					day.capture({
						shade: {
							enabled: true,
							coverage,
							scale: 108 - 48 * contrast,
							softness: .108 - .047 * contrast,
							contrast
						},
						sky: {
							enabled: true,
							amount: coverage - .03 - .005 * cloud,
							rate: 2.3,
							azimuth: 0,
							elevation: 0
						},
						wind: {
							enabled: false,
							speed: 0,
							angle: 0,
							gust: 0
						}
					}, false, 8212, state.time, dir, draw);
				} else draw();
			} finally {
				skySun.value = panoramaSun;
				field?.group.removeFromParent();
                if(blowing){storm58.particles.removeFromParent();fallback58.visible=true}
				roads.forEach((m, i) => {
					m.material = original[i];
					m.geometry = dryDeck[i];
				});
			}
			let src = blowing?storm58.composite(renderer,input,input.texture):input.texture;
			uv.copy(sky.center).project(cam);
			u.sun.value.set(.5 + .5 * uv.x, .5 + .5 * uv.y);
			u.beam.value = uv.z < 1 ? c.beam * .01 * (1 - three$1.MathUtils.smoothstep(Math.max(Math.abs(uv.x), Math.abs(uv.y)), 1, 1.85)) : 0;
			u.sunDust.value=0;
            const atlas=(canyon||alpine56) && c.beam && h.light.shadow.map?.depthTexture;
            if(atlas && atlas.compareFunction!=null){
                const k=Math.min(.5,900/input.width,510/input.height);
                shafts.setSize(Math.max(1,Math.ceil(input.width*k)),Math.max(1,Math.ceil(input.height*k)));
                const v=scatter.uniforms;
                v.toWorld.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
                v.cameraDepth.value=input.depthTexture;
                v.sunDepth.value=atlas;
                renderer.setRenderTarget(shafts);
                shaftQuad.render(renderer);
                u.volume.value=shafts.texture;
                u.tap.value.set(.83/shafts.width,.83/shafts.height);
                u.sunDust.value=c.beam*.01*(state.menu ? .82 : 1)*(alpine56?.61:1);
                u.beam.value*=alpine56?.7:.59;
            }
            if (rain || u.beam.value || u.sunDust.value) {
				u.frame.value = src;
				u.depth.value = input.depthTexture;
				u.rain.value = rain;
				haze.setSize(input.width, input.height);
				renderer.setRenderTarget(haze);
				quad.render(renderer);
				src = haze.texture;
			}
			if (c.heat && !reduce && !state.menu) {
				body.localToWorld(vent.set(0, .84, -2.83));
				config.heat.offset = c.heat * .074 * (state.boost > 0 ? 1 : .55) * input.height / 900;
				src = heat.composite(renderer, input, src, config, 0, vent, state.time, true, "final");
			}
			if (c.flare || c.dirt) {
				jets.forEach((e, i) => {
					body.localToWorld(e.center.set(i ? .39 : -.39, .975, -2.6));
					e.normal.set(0, 0, -1).transformDirection(body.matrixWorld);
					e.gain = state.boost > 0 ? .8 : 0;
				});
				sky.gain = 1.5;
				const flare = c.flare * .01;
				src = lens.composite(renderer, input, {
					flare: {
						enabled: flare > 0,
						brightness: 1.32 * flare,
						size: 1.26,
						fade: .34
					},
					streak: {
						enabled: flare > 0,
						length: .56,
						width: .004,
						threshold: 1.1,
						strength: flare
					},
					dirt: {
						enabled: c.dirt > 0,
						scale: 1.12,
						intensity: c.dirt * .026
					}
				}, "standard", 8212, src);
			}
			return src;
		}
		return {
			render,
			dispose() {
				day.dispose();
				field?.dispose();storm58?.dispose();
				mirror?.dispose();
				wet.forEach((w) => w.dispose());
				wetDeck.forEach((g) => g.dispose());
				map?.surface.dispose();
				map?.detail.dispose();
				heat.dispose();
				lens.dispose();
				quad.dispose();
				mist.dispose();
				haze.dispose();shaftQuad?.dispose();scatter?.dispose();shafts?.dispose();
			}
		};
	}
	// tools/visual-lab/kart/fx.ts
	const fragment = `
  varying vec2 q;
  uniform sampler2D frame;
  uniform vec3 balance;
  uniform float gain, intensity, spread, thrust, sunMix;
  uniform vec2 kick;
  ${toneMappingGLSL}
  ${colorGradeGLSL}
  ${bloomGLSL}
  ${vignetteGLSL}
  void main(){
    vec2 size=vec2(textureSize(frame,0));
    vec3 c=texture2D(frame,q).rgb;
    vec2 delta=q-vec2(.5+.45*kick.y,.57);
    // Keep the driver, road centre, overhead signs and finish gate legible.
    float periphery=smoothstep(.225,.53,length(delta*vec2(1.,.58)));
    float speed=thrust*periphery;
    if(speed>.001){
      vec2 d=delta*speed*.011;
      vec3 sum=vec3(0.);
      for(int i=1;i<=7;i++) sum+=texture2D(frame,q-d*float(i)).rgb;
      c=mix(c,sum/7.,min(.85,periphery*1.35)*smoothstep(.0,.38,thrust));
    }
    c+=vec3(.037,.24,.38)*kick.x*periphery*periphery;
    vec3 glow=halo(q,spread);
    if(any(isnan(c))||any(isinf(c)))c=vec3(.07,.105,.15);
    if(any(isnan(glow))||any(isinf(glow)))glow=vec3(0.);
    vec3 hdr=clamp(c*gain+glow*intensity,vec3(0.),vec3(32.));
    // Balance warm keys and blue skylight before grading, then compress highlights.
    float y=dot(hdr,vec3(.2126,.7152,.0722));
    hdr*=mix(vec3(.87,1.015,1.12),vec3(1.07,1.016,.953),smoothstep(.08,.8,y));
    vec3 tone=mix(mapHighlights(hdr,false),mapHighlights(hdr,true),sunMix);
    vec3 color=grade(tone,balance)*transmission(q,size);
    gl_FragColor=sRGBTransferOETF(vec4(color,1.));
  }`;
	function carLighting(hero) {
		const rim = createRim();
		rim.update({
			enabled: true,
			...sunlit_default.rim
		});
		const meshes = /* @__PURE__ */ new Set();
		hero.forEach((node) => node.traverse((m) => {
			if (m instanceof three$1.Mesh && m.material instanceof three$1.MeshStandardMaterial && !m.material.transparent) meshes.add(m);
		}));
		const variants = /* @__PURE__ */ new Map();
		function material(src) {
			let m = variants.get(src);
			if (m) return m;
			m = src.clone();
			m.customProgramCacheKey = () => src.customProgramCacheKey() + "-prism-kart";
			m.onBeforeCompile = (shader, r) => {
				src.onBeforeCompile.call(m, shader, r);
				Object.assign(shader.uniforms, rim.uniforms);
				shader.fragmentShader = rimGLSL + "\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
        outgoingLight+=rim(normal,normalize(vViewPosition),.62+.38*diffuseColor.r);
        #include <opaque_fragment>`);
			};
			variants.set(src, m);
			return m;
		}
		const saved = /* @__PURE__ */ new Map();
		return {
			capture(draw) {
				try {
					for (const mesh of meshes) {
						saved.set(mesh, mesh.material);
						mesh.material = material(mesh.material);
					}
					draw();
				} finally {
					saved.forEach((m, mesh) => mesh.material = m);
					saved.clear();
				}
			},
			dispose() {
				variants.forEach((m) => m.dispose());
				variants.clear();
			}
		};
	}
	function createEnhancement(h, c) {
		const { renderer, scene, cam, body } = h;
		const hdr = new three$1.WebGLRenderTarget(1, 1, {
			type: three$1.HalfFloatType,
			depthTexture: new three$1.DepthTexture(1, 1)
		});
		const air = weather(h, c);
		const bloom = createBloom();
		const rim = carLighting(h.hero);
		const source = new three$1.Vector3();
		const spill = createSpill({
			origin: source,
			receivers: h.surfaces,
			blockers: []
		});
		const dims = new three$1.Vector2();
		const reduced = matchMedia("(prefers-reduced-motion: reduce)");
		const { exposure, grade, vignette } = sunlit_default;
		const gain = exposureGain({
			enabled: true,
			ev: exposure.ev,
			mapping: "neutral"
		});
		const u = {
			frame: { value: hdr.texture },
			levels: { value: bloom.textures },
			gain: { value: gain },
			balance: { value: new three$1.Vector3(grade.warmth, grade.contrast, grade.saturation) },
			spread: { value: sunlit_default.bloom.radius },
			intensity: { value: sunlit_default.bloom.strength },
			vignette: { value: new three$1.Vector3(vignette.amount, vignette.onset, vignette.softness) },
			thrust: { value: 0 },
            kick: { value: new three$1.Vector2() },
			sunMix: { value: exposure.filmicMix }
		};
		const shader = new three$1.ShaderMaterial({
			uniforms: u,
			vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
			fragmentShader: fragment,
			depthTest: false,
			depthWrite: false,
			toneMapped: false
		});
		const quad = new FullScreenQuad(shader);
		// Filter the tone-mapped garage image only. Single-sample scene depth
		// stays intact for the weather pass. DOM controls are never filtered.
		const garageTarget = new three$1.WebGLRenderTarget(1,1,{depthBuffer:false});
		const aa = new three$1.ShaderMaterial({
			uniforms:{image52:{value:garageTarget.texture},zoom52:{value:1}},
			toneMapped:false,depthWrite:false,depthTest:false,
			vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader:`
      varying vec2 q;
      uniform sampler2D image52;
      uniform float zoom52;
      float luma52(vec3 c){return dot(c,vec3(.299,.587,.114));}
      void main(){
        vec2 px=1./vec2(textureSize(image52,0));
        vec3 c=texture2D(image52,q).rgb;
        if(zoom52>1.05){
          vec2 a=px*zoom52*vec2(.125,.375),b=vec2(-a.y,a.x);
          c=.25*(texture2D(image52,q+a).rgb+texture2D(image52,q-a).rgb+texture2D(image52,q+b).rgb+texture2D(image52,q-b).rgb);
        }
        float l=luma52(c);
        float nw=luma52(texture2D(image52,q+px*vec2(-1.,1.)).rgb);
        float ne=luma52(texture2D(image52,q+px).rgb);
        float sw=luma52(texture2D(image52,q-px).rgb);
        float se=luma52(texture2D(image52,q+px*vec2(1.,-1.)).rgb);
        float lo=min(l,min(min(nw,ne),min(sw,se)));
        float hi=max(l,max(max(nw,ne),max(sw,se)));
        if(hi-lo>max(.033,.085*hi)){
          vec2 tangent=vec2(nw+ne-sw-se,nw+sw-ne-se);
          float softness=max(.008,(nw+ne+sw+se)*.028);
          vec2 v=px*clamp(tangent/(min(abs(tangent.x),abs(tangent.y))+softness),-7.,7.);
          vec3 nearPair=.5*(texture2D(image52,q-v/6.).rgb+texture2D(image52,q+v/6.).rgb);
          vec3 wide=.5*nearPair+.25*(texture2D(image52,q-v*.5).rgb+texture2D(image52,q+v*.5).rgb);
          float y=luma52(wide);
          c=mix(c,(y<lo||y>hi)?nearPair:wide,zoom52>1.05 ? .62 : .92);
        }
        gl_FragColor=vec4(c,1.);
      }`
		});
		const smoothGarage = new FullScreenQuad(aa);


		const draw = () => renderer.render(scene, cam);
		const bounce = {
			enabled: true,
			...sunlit_default.spill
		};
		function render(state) {
			renderer.getDrawingBufferSize(dims);
            // Supersample modest viewports. Never shrink a native high-DPI frame.
            const zoom=state.menu?Math.max(1,Math.min(1.55,Math.sqrt(4100000/(dims.x*dims.y)))):1;
            if(zoom>1)dims.multiplyScalar(zoom).round();
            aa.uniforms.zoom52.value=zoom;
			if (dims.x !== hdr.width || dims.y !== hdr.height) {
				hdr.samples = 0; // Always sample single-sample depth for fog and rain.
				hdr.setSize(dims.x, dims.y);
				bloom.resize(dims.x, dims.y);
			}
			const { speed, boost, chase, drift } = state;
			const turbo = three$1.MathUtils.smoothstep(boost, .05, .52);
			const force = chase && !reduced.matches ? (state.rush ?? turbo * three$1.MathUtils.smoothstep(speed, 22, 49)) : 0;
			u.thrust.value = force * .88;
            u.kick.value.set(force ? state.punch : 0,force ? state.offset : 0);
            u.spread.value = c.spread;
			u.vignette.value.x = vignette.amount + force * vignette.extra;
			body.localToWorld(source.set(0, .82, -2.82));
			const slide = three$1.MathUtils.smoothstep(drift, .24, .58);
			bounce.color = turbo > .01 ? sunlit_default.spill.color : sunlit_default.spill.driftColor;
			bounce.intensity = sunlit_default.spill.intensity * Math.max(turbo, slide * .54);
			if (!bounce.intensity) {
				bounce.color = "#000000";
				bounce.intensity = 1;
			}
			const clear = renderer.autoClear;
			try {
				renderer.setRenderTarget(hdr);
				const frame = air.render(state, hdr, () => rim.capture(() => spill.capture(bounce, draw)), reduced.matches);
				u.frame.value = frame;
				u.intensity.value = sunlit_default.bloom.strength * c.bloom * .01;
				bloom.render(renderer, frame, gain, c.threshold);
				if(state.menu)garageTarget.setSize(dims.x,dims.y);
                renderer.setRenderTarget(state.menu?garageTarget:null);
                quad.render(renderer);
                if(state.menu){
                    renderer.setRenderTarget(null);
                    smoothGarage.render(renderer);
                }
			} finally {
				renderer.autoClear = clear;
				renderer.setRenderTarget(null);
			}
		}
		return {
			render,
			dispose() {
				air.dispose();
				bloom.dispose();
				quad.dispose();
				shader.dispose();aa.dispose();smoothGarage.dispose();garageTarget.dispose();
				rim.dispose();
				spill.dispose();
				hdr.dispose();
			}
		};
	}
	function tailLamp(body) {
		const sum = new three$1.PointLight(0, 1, 15, 1.5);
		sum.position.set(0, 1.05, -2.5);
		const lamps = [];
		const rgb = new three$1.Color();
		body.add(sum);
		return {
			begin() {
				sum.color.setRGB(0, 0, 0);
				for (const m of body.children) {
					if (!(m instanceof three$1.PointLight) || m === sum || !m.visible || m.castShadow || m.distance !== sum.distance || m.decay !== sum.decay || !m.position.equals(sum.position)) continue;
					sum.color.add(rgb.copy(m.color).multiplyScalar(m.intensity));
					lamps.push(m);
					m.visible = false;
				}
			},
			end() {
				for (const m of lamps) m.visible = true;
				lamps.length = 0;
			},
			dispose() {
				body.remove(sum);
				sum.dispose();
			}
		};
	}
	function attach(host) {
  const mood=window.BayAtmosphere(host),lamp=tailLamp(host.body)
  const fx=host.supported?createEnhancement(host,mood.settings):null
  const fallbackRain=fx||!mood.settings.puddles?null:rainField(host)
  window.addEventListener("pagehide",e=>{
   if(!e.persisted){fx?.dispose();fallbackRain?.dispose();lamp.dispose()}
  })
  return {render(paused=false){
   if(paused)return
   const state=host.frame()
   mood.apply(state)
   host.renderer.info.reset()
   lamp.begin()
   try{
    if(fx)fx.render(state)
    else{
     fallbackRain?.rain(state,mood.settings.rain*.01)
     host.renderer.render(host.scene,host.cam)
    }
   }finally{
    fallbackRain?.group.removeFromParent()
    lamp.end()
   }
  }}
 }
 exports.attach = attach;
	return exports;
})({}, THREE);

// js/renderer_gl.js — WebGL2 延迟 2D 氛围光照引擎（法线 + 2D 光线步进阴影 + 水洼高光 + 多通 Bloom）
// 严格遵循 1 美术像素 = 1 内部像素（480×270），支持调试视图（final/albedo/normal/emissive/occluder/light）。

const MAX_LIGHTS = 32;

const VS_QUAD = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID & 1) << 2, (gl_VertexID & 2) << 1);
  vUv = p * 0.5;
  gl_Position = vec4(p - 1.0, 0.0, 1.0);
}`;

// Pass 1: 像素对齐延迟光照 + 射线体积光束 + 4×4 Bayer 抖动像素级衰减 + 2D 光线步进阴影
const FS_LIGHT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform sampler2D uMaterial;
uniform vec2 uRes;
uniform float uTime;
uniform int uDebugView; // 0=final, 1=albedo, 2=normal, 3=emissive, 4=occluder, 5=lightOnly

uniform int uLightCount;
uniform vec4 uLightPosR[${MAX_LIGHTS}];   // xy=screen px, z=height px, w=radius px
uniform vec4 uLightColI[${MAX_LIGHTS}];   // rgb=linear color, a=intensity

uniform float uFlashOn;
uniform vec2 uFlashPos;                   // screen px
uniform vec2 uFlashDir;                   // normalized 2D dir
uniform vec2 uPlayerPos;                  // screen px (for close awareness glow)
uniform float uPlayerVisible;             // 0 if hidden, 1 if visible

// 经典 4×4 Bayer 有序像素抖动矩阵（让射线光衰减呈现出大师级像素过渡，而非平滑矢量渐变！）
float bayer4(vec2 p) {
  ivec2 ip = ivec2(mod(floor(p), 4.0));
  int idx = ip.y * 4 + ip.x;
  const float M[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (M[idx] + 0.5) / 16.0;
}

// 精微像素阶梯抖动量化（保留放射状像素光束衰减感，同时绝不产生粗糙报纸网点！）
float pixelBand(float v, float bands, float bayer) {
  float x = clamp(v, 0.0, 1.5);
  float stepped = floor(x * bands + (bayer - 0.5) * 0.72 + 0.5) / bands;
  return mix(x, stepped, 0.52);
}

float sampleOcc(vec2 px) {
  vec2 uv = (floor(px) + 0.5) / uRes;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture(uMaterial, uv).b;
}

// 2D 光线步进阴影（整数像素采样，投射清晰硬朗的像素阴影）
float traceShadow(vec2 originPx, vec2 targetPx, int steps, float softFloor) {
  vec2 diff = targetPx - originPx;
  float dist = length(diff);
  if (dist < 4.0) return 1.0;
  float selfOcc = sampleOcc(originPx);
  float vis = 1.0;
  for (int i = 1; i < 32; i++) {
    if (i >= steps) break;
    float t = float(i) / float(steps);
    if (t * dist < 3.5) continue;
    if ((1.0 - t) * dist < 4.0) continue;
    vec2 p = originPx + diff * t;
    float o = sampleOcc(p);
    if (o > 0.55) {
      if (selfOcc > 0.55 && t * dist < 18.0) continue;
      vis -= 0.46;
      if (vis <= softFloor) return softFloor;
    }
  }
  return max(vis, softFloor);
}

void main() {
  // 严格锁死在 480×270 逻辑像素格中心！
  vec2 uvRaw = vec2(vUv.x, 1.0 - vUv.y);
  vec2 pix = floor(uvRaw * uRes);
  vec2 px = pix + 0.5;
  vec2 uv = px / uRes;
  float bayer = bayer4(pix);

  vec4 albSample = texture(uAlbedo, uv);
  vec4 nrmSample = texture(uNormal, uv);
  vec4 matSample = texture(uMaterial, uv);

  vec3 albedo = albSample.rgb;
  vec3 N = normalize(nrmSample.rgb * 2.0 - 1.0);
  if (nrmSample.a < 0.1) N = vec3(0.0, 0.0, 1.0);
  float emissive = matSample.r;
  float gloss = matSample.g;
  float occ = matSample.b;

  if (uDebugView == 1) { outColor = vec4(albedo, 1.0); return; }
  if (uDebugView == 2) { outColor = vec4(N * 0.5 + 0.5, 1.0); return; }
  if (uDebugView == 3) { outColor = vec4(vec3(emissive) * albedo * 1.4, 1.0); return; }
  if (uDebugView == 4) { outColor = vec4(vec3(occ, gloss, emissive), 1.0); return; }

  // 1) 接触环境遮蔽 (AO)：墙根与柱底柔和暗化接地
  float ao = 1.0;
  if (occ < 0.5) {
    float occN =
      sampleOcc(px + vec2(0.0, -3.0)) +
      sampleOcc(px + vec2(0.0, -6.0)) * 0.6 +
      sampleOcc(px + vec2(-3.0, 0.0)) * 0.45 +
      sampleOcc(px + vec2(3.0, 0.0)) * 0.45;
    ao = clamp(1.0 - occN * 0.14, 0.56, 1.0);
  }

  // 2) 深夜冷月环境光（严格保留原版 ~90% 黑暗压迫感）
  vec3 moonDir = normalize(vec3(-0.35, -0.42, 0.84));
  float moonWrap = clamp(dot(N, moonDir) * 0.45 + 0.55, 0.25, 1.0);
  vec3 lightAccum = vec3(0.044, 0.060, 0.098) * moonWrap * ao;

  vec3 V = normalize(vec3(0.0, 0.32, 0.95));

  // 3) 玩家贴身微光（像素阶梯抖动，无平滑模糊圈）
  if (uPlayerVisible > 0.5) {
    vec2 dp = uPlayerPos - px;
    float d = length(dp);
    if (d < 44.0) {
      float att = smoothstep(44.0, 4.0, d);
      att = pixelBand(att * att * 0.50, 7.0, bayer);
      vec3 L = normalize(vec3(dp, 26.0));
      float ndl = max(0.0, dot(N, L)) * 0.55 + 0.45;
      lightAccum += vec3(0.75, 0.80, 0.92) * att * ndl;
    }
  }

  // 4) 动态点光源（高压钠灯 / 亮窗 / 霓虹招牌 / 理发灯柱 / 彩电 / 台灯 / 电话亭）
  //    放射状体积像素光束 + Bayer 阶梯像素衰减！
  vec3 mistAccum = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec4 pr = uLightPosR[i];
    vec4 ci = uLightColI[i];
    vec2 dp = pr.xy - px;
    float dist = length(dp);
    float rad = pr.w;
    if (dist > rad) continue;

    float q = 1.0 - dist / rad;
    // 放射状空气微光束纹（从灯芯沿极角射出的细密像素光线感！）
    float ang = atan(dp.y, dp.x);
    float rayShaft = 0.88 + 0.12 * sin(ang * 14.0 + float(i) * 2.3) * sin(ang * 23.0 - uTime * 0.45);
    float rawAtt = q * q * (0.45 + 0.55 * q) * ci.a * rayShaft;

    float sh = 1.0;
    if (dist > 10.0) {
      sh = traceShadow(px, pr.xy, 18, 0.06);
    }

    // 用 4×4 Bayer 有序抖动将连续光衰减离散化为写实像素阶梯！
    float attPx = pixelBand(rawAtt * sh, 9.0, bayer);
    if (attPx <= 0.001) continue;

    vec3 L = normalize(vec3(dp, pr.z));
    float ndl = max(0.0, dot(N, L)) * 0.78 + 0.22;
    vec3 H = normalize(L + V);
    float specPow = mix(10.0, 56.0, gloss);
    float spec = pow(max(0.0, dot(N, H)), specPow) * gloss * 1.12;

    lightAccum += ci.rgb * attPx * (ndl + spec * 0.85);

    // 放射状潮湿夜雾散射射线（同样像素抖动！）
    float rawMist = pow(max(0.0, 1.0 - dist / (rad * 0.78)), 2.5) * ci.a * 0.145 * rayShaft * (0.30 + 0.70 * sh);
    mistAccum += ci.rgb * pixelBand(rawMist, 10.0, bayer);
  }

  // 5) 玩家手电筒聚光射线束（真实 2D 光线步进遮挡 + 射出光束条纹 + Bayer 阶梯像素衰减！）
  if (uFlashOn > 0.5 && uPlayerVisible > 0.5) {
    vec2 fromLamp = px - uFlashPos;
    float dist = length(fromLamp);
    float maxR = 238.0;
    if (dist < maxR) {
      vec2 dirP = dist > 0.001 ? (fromLamp / dist) : uFlashDir;
      float cosA = dot(dirP, uFlashDir);
      // 手电射线光束：沿光锥角度带细微放射光束纹理 + 空气微尘感
      float perpA = atan(dirP.y * uFlashDir.x - dirP.x * uFlashDir.y, cosA);
      float beamRay = 0.89 + 0.11 * sin(perpA * 38.0 + uTime * 0.5) * cos(perpA * 19.0 - dist * 0.03);
      float cone = smoothstep(0.840, 0.935, cosA);
      float hot = smoothstep(0.945, 0.988, cosA);
      float nearSpill = smoothstep(24.0, 2.0, dist) * 0.42;
      float beamMask = max(cone * beamRay, nearSpill);
      if (beamMask > 0.005) {
        float distAtt = pow(1.0 - dist / maxR, 1.42);
        float sh = traceShadow(px, uFlashPos, 28, 0.02);
        float rawStrength = (1.38 * cone * beamRay + 0.56 * hot + nearSpill) * distAtt * sh;
        // 像素级阶梯抖动衰减（射出去逐级衰减的颗粒像素光束！）
        float strengthPx = pixelBand(rawStrength, 10.0, bayer);
        if (strengthPx > 0.001) {
          vec3 L = normalize(vec3(-fromLamp, 22.0));
          float ndl = max(0.0, dot(N, L)) * 0.80 + 0.20;
          vec3 H = normalize(L + V);
          float spec = pow(max(0.0, dot(N, H)), mix(12.0, 64.0, gloss)) * gloss * 1.45;
          vec3 flashCol = mix(vec3(1.0, 0.89, 0.70), vec3(1.0, 0.97, 0.88), hot);
          lightAccum += flashCol * strengthPx * (ndl + spec * 0.88);
          float rawBeamMist = cone * beamRay * distAtt * sh * 0.095;
          mistAccum += flashCol * pixelBand(rawBeamMist, 9.0, bayer);
        }
      }
    }
  }

  if (uDebugView == 5) {
    outColor = vec4(lightAccum * 0.78 + mistAccum, 1.0);
    return;
  }

  vec3 lit = albedo * lightAccum + albedo * emissive * 1.48 + mistAccum;
  outColor = vec4(lit, 1.0);
}`;

// Pass 2a: Bloom 亮部提取
const FS_BLOOM_EXTRACT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uLit;
uniform sampler2D uMaterial;
void main() {
  vec3 c = texture(uLit, vUv).rgb;
  vec2 uvM = vec2(vUv.x, 1.0 - vUv.y);
  float em = texture(uMaterial, uvM).r;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float mask = smoothstep(0.58, 1.15, lum) + em * 0.82;
  outColor = vec4(c * clamp(mask, 0.0, 1.35), 1.0);
}`;

// Pass 2b: 可分离 9-tap 高斯模糊
const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uDir;
void main() {
  vec3 s = texture(uSrc, vUv).rgb * 0.227027;
  s += (texture(uSrc, vUv + uDir * 1.3846).rgb + texture(uSrc, vUv - uDir * 1.3846).rgb) * 0.316216;
  s += (texture(uSrc, vUv + uDir * 3.2308).rgb + texture(uSrc, vUv - uDir * 3.2308).rgb) * 0.070270;
  outColor = vec4(s, 1.0);
}`;

// Pass 3: 真实屏幕空间雨水水洼倒影 + 像素抖动辉光 + 80年代电影胶片色调
const FS_PRESENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uLit;
uniform sampler2D uBloom;
uniform sampler2D uMaterial;
uniform vec2 uRes;
uniform float uTime;
uniform int uDebugView;

float bayer4(vec2 p) {
  ivec2 ip = ivec2(mod(floor(p), 4.0));
  int idx = ip.y * 4 + ip.x;
  const float M[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (M[idx] + 0.5) / 16.0;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  // 锁死整数艺术像素采样
  vec2 pix = floor(vUv * uRes);
  vec2 uvSnap = (pix + 0.5) / uRes;
  vec3 lit = texture(uLit, uvSnap).rgb;
  if (uDebugView > 0) {
    outColor = vec4(lit, 1.0);
    return;
  }

  float bayer = bayer4(pix);
  vec2 uvMat = vec2(uvSnap.x, 1.0 - uvSnap.y);
  vec4 mat = texture(uMaterial, uvMat);
  float gloss = mat.g;
  float occ = mat.b;

  // 真实雨水水洼倒影（核心倒映上方招牌/亮窗/路灯，外圈随像素抖动自然融入潮湿暗柏油！）
  if (gloss > 0.88 && occ < 0.5) {
    float ripPx = floor(sin(pix.y * 0.72 + uTime * 2.6 + floor(pix.x * 0.25) * 0.8) * 1.45);
    vec2 rUv1 = clamp(uvSnap + vec2(ripPx / uRes.x, 22.0 / uRes.y), 0.002, 0.998);
    vec2 rUv2 = clamp(uvSnap + vec2(-ripPx / uRes.x, 42.0 / uRes.y), 0.002, 0.998);
    vec2 rUv3 = clamp(uvSnap + vec2(ripPx / uRes.x, 66.0 / uRes.y), 0.002, 0.998);
    vec3 s1 = texture(uLit, rUv1).rgb;
    vec3 s2 = texture(uLit, rUv2).rgb;
    vec3 s3 = texture(uLit, rUv3).rgb;
    vec3 refl = max(s1 * 0.68, max(s2 * 0.86, s3 * 0.62));
    float reflStrength = smoothstep(0.88, 0.98, gloss);
    float ditherEdge = smoothstep(0.0, 0.45, reflStrength + (bayer - 0.5) * 0.28);
    vec3 wetTint = lit * 0.58 + vec3(0.008, 0.014, 0.024);
    lit = mix(lit, wetTint + refl * (0.68 * reflStrength), ditherEdge * 0.82);
  }

  // 柔和像素化辉光（精致不糊）
  vec3 bloom = texture(uBloom, uvSnap).rgb;
  vec3 bloomPx = mix(bloom, floor(bloom * 18.0 + bayer) / 18.0, 0.45);
  vec3 col = lit + bloomPx * 0.46;

  // Filmic 电影压缩
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);

  // 冷青暗部 / 暖琥珀高光 80年代复古港片恐怖分色调
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col += vec3(-0.003, 0.002, 0.011) * (1.0 - smoothstep(0.0, 0.35, lum));
  col = pow(max(col, 0.0), vec3(0.95));

  // 柔和暗角（像素抖动防色带）
  vec2 c = uvSnap - 0.5;
  float vig = clamp(1.0 - dot(c, c) * 0.76, 0.44, 1.0);
  col *= vig;

  // 极轻微胶片噪点（保持像素边缘锐利）
  float grain = (hash12(pix + fract(uTime * 11.3) * 97.0) - 0.5) * 0.016;
  col = clamp(col + grain, 0.0, 1.0);

  outColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader compile failed: ' + log);
  }
  return sh;
}

function link(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

function makeTex(gl, w, h, filter = gl.NEAREST, float16 = false) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (float16) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  return t;
}

function makeFBO(gl, w, h, filter = gl.LINEAR, float16 = false) {
  const tex = makeTex(gl, w, h, filter, float16);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, w, h };
}

export class DeferredGLRenderer {
  constructor(canvas, w, h) {
    this.canvas = canvas;
    this.w = w; this.h = h;
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: true, powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    const hasFloat = !!gl.getExtension('EXT_color_buffer_float');

    this.vao = gl.createVertexArray();
    this.lightProg = link(gl, VS_QUAD, FS_LIGHT);
    this.extractProg = link(gl, VS_QUAD, FS_BLOOM_EXTRACT);
    this.blurProg = link(gl, VS_QUAD, FS_BLUR);
    this.presentProg = link(gl, VS_QUAD, FS_PRESENT);

    // G-Buffer 输入纹理（从 2D 离屏 Canvas 实时上传）
    this.texAlbedo = makeTex(gl, w, h, gl.NEAREST, false);
    this.texNormal = makeTex(gl, w, h, gl.NEAREST, false);
    this.texMaterial = makeTex(gl, w, h, gl.NEAREST, false);

    // 渲染目标：全分辨率光照缓冲 + 半分辨率 Bloom Ping-Pong
    this.fboLit = makeFBO(gl, w, h, gl.NEAREST, hasFloat);
    const bw = Math.max(1, w >> 1), bh = Math.max(1, h >> 1);
    this.fboBloomA = makeFBO(gl, bw, bh, gl.LINEAR, hasFloat);
    this.fboBloomB = makeFBO(gl, bw, bh, gl.LINEAR, hasFloat);

    // Uniform 缓存
    const U = (p, name) => gl.getUniformLocation(p, name);
    this.uL = {
      albedo: U(this.lightProg, 'uAlbedo'),
      normal: U(this.lightProg, 'uNormal'),
      material: U(this.lightProg, 'uMaterial'),
      res: U(this.lightProg, 'uRes'),
      time: U(this.lightProg, 'uTime'),
      debug: U(this.lightProg, 'uDebugView'),
      count: U(this.lightProg, 'uLightCount'),
      posR: U(this.lightProg, 'uLightPosR'),
      colI: U(this.lightProg, 'uLightColI'),
      flashOn: U(this.lightProg, 'uFlashOn'),
      flashPos: U(this.lightProg, 'uFlashPos'),
      flashDir: U(this.lightProg, 'uFlashDir'),
      playerPos: U(this.lightProg, 'uPlayerPos'),
      playerVis: U(this.lightProg, 'uPlayerVisible'),
    };
    this.uE = {
      lit: U(this.extractProg, 'uLit'),
      material: U(this.extractProg, 'uMaterial'),
    };
    this.uB = {
      src: U(this.blurProg, 'uSrc'),
      dir: U(this.blurProg, 'uDir'),
    };
    this.uP = {
      lit: U(this.presentProg, 'uLit'),
      bloom: U(this.presentProg, 'uBloom'),
      material: U(this.presentProg, 'uMaterial'),
      res: U(this.presentProg, 'uRes'),
      time: U(this.presentProg, 'uTime'),
      debug: U(this.presentProg, 'uDebugView'),
    };

    this.posBuf = new Float32Array(MAX_LIGHTS * 4);
    this.colBuf = new Float32Array(MAX_LIGHTS * 4);
  }

  uploadGBuffer(albedoCv, normalCv, materialCv) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, this.texAlbedo);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, albedoCv);
    gl.bindTexture(gl.TEXTURE_2D, this.texNormal);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, normalCv);
    gl.bindTexture(gl.TEXTURE_2D, this.texMaterial);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, materialCv);
  }

  renderFrame(state) {
    const gl = this.gl;
    const { lights, flashOn, flashPos, flashDir, playerPos, playerVisible, time, debugView = 0 } = state;

    const n = Math.min(MAX_LIGHTS, lights.length);
    for (let i = 0; i < n; i++) {
      const l = lights[i];
      this.posBuf[i * 4 + 0] = l.x;
      this.posBuf[i * 4 + 1] = l.y;
      this.posBuf[i * 4 + 2] = l.z || 34;
      this.posBuf[i * 4 + 3] = l.r;
      this.colBuf[i * 4 + 0] = l.color[0];
      this.colBuf[i * 4 + 1] = l.color[1];
      this.colBuf[i * 4 + 2] = l.color[2];
      this.colBuf[i * 4 + 3] = l.i;
    }

    gl.bindVertexArray(this.vao);

    // ---- Pass 1: Deferred Lighting ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboLit.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.lightProg);

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texAlbedo); gl.uniform1i(this.uL.albedo, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texNormal); gl.uniform1i(this.uL.normal, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texMaterial); gl.uniform1i(this.uL.material, 2);

    gl.uniform2f(this.uL.res, this.w, this.h);
    gl.uniform1f(this.uL.time, time);
    gl.uniform1i(this.uL.debug, debugView);
    gl.uniform1i(this.uL.count, n);
    if (n > 0) {
      gl.uniform4fv(this.uL.posR, this.posBuf);
      gl.uniform4fv(this.uL.colI, this.colBuf);
    }
    gl.uniform1f(this.uL.flashOn, flashOn ? 1.0 : 0.0);
    gl.uniform2f(this.uL.flashPos, flashPos[0], flashPos[1]);
    gl.uniform2f(this.uL.flashDir, flashDir[0], flashDir[1]);
    gl.uniform2f(this.uL.playerPos, playerPos[0], playerPos[1]);
    gl.uniform1f(this.uL.playerVis, playerVisible ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- Pass 2: Bloom Extract + Separable Blur (仅 final 模式) ----
    if (debugView === 0) {
      const bw = this.fboBloomA.w, bh = this.fboBloomA.h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBloomA.fbo);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(this.extractProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fboLit.tex); gl.uniform1i(this.uE.lit, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texMaterial); gl.uniform1i(this.uE.material, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(this.blurProg);
      for (let pass = 0; pass < 2; pass++) {
        const spread = pass === 0 ? 1.0 : 2.1;
        // Horizontal
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBloomB.fbo);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fboBloomA.tex); gl.uniform1i(this.uB.src, 0);
        gl.uniform2f(this.uB.dir, spread / bw, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // Vertical
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBloomA.fbo);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fboBloomB.tex); gl.uniform1i(this.uB.src, 0);
        gl.uniform2f(this.uB.dir, 0.0, spread / bh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    // ---- Pass 3: Present to Screen ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.presentProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fboLit.tex); gl.uniform1i(this.uP.lit, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fboBloomA.tex); gl.uniform1i(this.uP.bloom, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texMaterial); gl.uniform1i(this.uP.material, 2);
    gl.uniform2f(this.uP.res, this.w, this.h);
    gl.uniform1f(this.uP.time, time);
    gl.uniform1i(this.uP.debug, debugView);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

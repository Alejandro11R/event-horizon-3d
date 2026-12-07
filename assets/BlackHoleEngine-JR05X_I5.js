import{a as e,i as t,n,o as r,r as i,t as a}from"./three-render-Cighr8-T.js";import{A as o,E as s,F as c,G as l,H as u,Ht as d,I as f,K as p,Kt as m,L as h,N as g,O as _,P as v,Qt as y,T as b,W as x,Wt as S,Y as C,Yt as w,Z as T,Zt as E,_ as ee,a as D,bn as O,c as k,d as A,en as te,h as ne,k as j,nn as M,on as re,r as ie,rn as N,s as ae,sn as P,tt as F,wn as I,x as oe,yn as L}from"./three-nucleo-BERp8620.js";import{a as R,c as z,i as se,n as ce,o as B,r as V,s as H,t as U}from"./index--ncVvnaN.js";var W=`
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,G=`
uniform mat4 uInvProjection;
uniform mat4 uCameraWorld;
uniform vec3 uCameraPos;
const float EPS = 0.0001;
vec3 unitVector(vec3 a) { return a * inversesqrt(max(dot(a,a), EPS * EPS)); }
vec3 viewRay(vec2 uv) {
  vec4 view = uInvProjection * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  return unitVector(mat3(uCameraWorld) * view.xyz);
}
`,K=`
uniform float uCompareEnabled, uCompareSplit;
`,q=`
${K}
uniform float uHorizon, uIsco, uSpin;
struct Metric { float horizon; float isco; float spin; };
Metric metricAt(float x) {
  if (uCompareEnabled < 0.5) return Metric(uHorizon, uIsco, uSpin);
  if (x < uCompareSplit) return Metric(1.0, 3.0, 0.0);
  return Metric(0.571, 0.727, max(uSpin, 0.99));
}
`,J=`
vec2 sameSide(vec2 uv, float centreX, float width) {
  if (uCompareEnabled > 0.5 && width > 1.0) {
    float boundary = clamp(ceil(uCompareSplit * width - 0.5), 1.0, width - 1.0);
    uv.x = centreX < uCompareSplit ? min(uv.x, (boundary-0.5)/width) : max(uv.x, (boundary+0.5)/width);
  }
  return uv;
}
`,Y=`
uniform highp sampler3D uLattice;
float power(float a, float b) { return pow(max(a, EPS), b); }
float noise3(vec3 p) { return texture(uLattice, (p+0.5) / 64.0).r; }
float fbm(vec3 p) {
  return 0.54*noise3(p) + 0.26*noise3(p*2.04+11.7)
    + 0.13*noise3(p*4.15+28.5) + 0.07*noise3(p*8.29+3.8);
}
`,le=`
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031,0.1030,0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 stars(vec2 uv, float scale, float chance, float radius, float seed) {
  vec2 grid = uv * scale;
  vec2 id = floor(grid) + seed;
  float roll = hash(id);
  if (roll > chance) return vec3(0.0);
  vec2 center = 0.19 + 0.62 * vec2(hash(id+53.17),hash(id+14.52));
  vec2 q = fract(grid) - center;
  float light = power(hash(id+31.2),3.0);
  float size = radius * (0.56 + 0.76 * light);
  float d = length(q) / max(size,EPS);
  float core = exp(-2.6*d*d);
  float glow = light * exp(-1.5*d) * 0.24;
  vec3 tint = mix(vec3(0.57,0.74,1.0),vec3(1.0,0.86,0.66),hash(id+5.7));
  return tint * (core+glow) * (0.18 + 2.9*light);
}
vec3 deepSpace(vec3 d) {
  vec3 a = abs(d);
  vec2 uv; float face;
  if (a.x > max(a.y,a.z)) { uv=d.yz/max(a.x,EPS); face=sign(d.x)*17.0; }
  else if (a.y > a.z) { uv=d.xz/max(a.y,EPS); face=sign(d.y)*37.0; }
  else { uv=d.xy/max(a.z,EPS); face=sign(d.z)*61.0; }
  float dust = fbm(d*8.0 + 19.0);
  float lane = dot(d,vec3(-0.37,0.91,-0.13)) + 0.10*(dust-0.5);
  float band = exp(-lane*lane*25.0);
  float cloud = power(fbm(d*13.0 + 23.7), 3.0);
  vec3 bg = vec3(0.0038,0.0051,0.0073);
  bg += band * cloud * mix(vec3(0.035,0.055,0.082), vec3(0.092,0.060,0.039), dust);
  return bg + stars(uv,148.0,0.115,0.088,face)
    + stars(uv,68.0,0.105,0.062,face+13.0)
    + stars(uv,33.0,0.085,0.052,face+76.0);
}
`,ue=`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 plasma;
const float EPS=0.0001;
${Y}
void main() {
  float lr = mix(-0.92,2.84,vUv.y);
  float r = exp(lr), orbitalPhase = vUv.x * 6.28318530718;
  vec2 az = vec2(cos(orbitalPhase),sin(orbitalPhase));
  vec3 flow = vec3(az*2.5, lr*8.2);
  float eddy = fbm(flow + 9.1);
  float turbulence = fbm(vec3(az*5.8, lr*23.0+2.2*eddy));
  float wisps = fbm(vec3(az*(7.0+0.6*r),lr*49.0 + 5.0*eddy + turbulence));
  float clumps = smoothstep(0.22,0.78,0.58*wisps+0.42*turbulence);
  float warp = 7.0*eddy + 4.5*turbulence + 3.8*wisps;
  float phase = lr*109.0 + warp*2.7 + 2.4*sin(orbitalPhase*3.0+lr*9.0);
  float threads = power(0.5+0.5*sin(phase),3.7);
  float fine = power(0.5+0.5*sin(lr*318.0+15.0*turbulence+phase*0.16),5.0);
  float structure = 0.12 + 0.99*clumps + (0.11+0.34*clumps)*threads + 0.11*fine;
  plasma = vec4(structure,0.0,0.0,1.0);
}`,de=`
precision highp float;
precision highp int;
in vec2 vUv;
layout(location=0) out vec4 firstDisk;
layout(location=1) out vec4 secondDisk;
layout(location=2) out vec4 thirdDisk;
layout(location=3) out vec4 skyAndJet;
${G}
${q}
uniform float uOuter, uLensing, uJets, uDoppler, uDensity;
uniform int uSteps, uVisionMode;
${Y}
${le}

vec3 acceleration(vec3 p, vec3 v, float spin) {
  float r2 = max(dot(p,p), EPS);
  float invR3 = inversesqrt(r2) / r2;
  vec3 l = cross(p,v);
  vec3 field = vec3(0.0,1.0,0.0) - (3.0 * p.y / r2) * p;
  return -1.5 * dot(l,l) * invR3 / r2 * p + 0.5 * spin * invR3 * cross(v,field);
}
// Densidad y primeros momentos. Dos nodos de Gauss integran exactamente
// el perfil vertical parabólico y su baricentro en cada tramo de altura constante.
vec4 volumeMoment(vec3 q, vec3 sight, float isco) {
  float rho = max(length(q.xz),EPS);
  float h = 0.032+0.039*rho;
  float heightWeight = max(0.0,1.0-q.y*q.y/(h*h));
  float radialWeight = smoothstep(isco,isco+0.24,rho)*(1.0-smoothstep(0.88*uOuter,uOuter,rho));
  float los = dot(vec3(q.z,0.0,-q.x)/rho,sight);
  return vec4(q.x,q.z,1.0,los)*(heightWeight*radialWeight);
}
vec4 finishColumn(vec4 k) {
  return vec4(k.xy / max(k.z, EPS), k.z, k.w / max(k.z, EPS));
}
// Sustituto didáctico de la emisión milimétrica de un flujo compacto y ópticamente delgado.
float radioColumn(vec4 k, Metric m) {
  if (k.z < EPS) return 0.0;
  float r = max(length(k.xy), m.horizon + EPS);
  float beta = min(0.73, sqrt(0.5 / (r - m.horizon)));
  float boost = sqrt(1.0-beta*beta) / max(1.0-beta*k.w, EPS);
  float compact = exp(-max(0.0,r-m.isco)*0.70);
  return (1.0-exp(-3.5*k.z)) * compact * mix(1.0, boost*boost, uDoppler);
}
void main() {
  Metric m = metricAt(vUv.x);
  vec3 p = uCameraPos;
  vec3 v = viewRay(vUv);
  vec4 c0 = vec4(0.0), c1 = vec4(0.0), c2 = vec4(0.0);
  float escapeR = max(length(p) + 3.0, 42.0);
  float jetLight = 0.0, jetMoment = 0.0, coronaPath = 0.0, radioPath = 0.0;
  bool inside = false, captured = false;
  int layer = -1;
  float stepScale = 150.0 / max(float(uSteps), 1.0);
  for (int i = 0; i < 210; i++) {
    if (i >= uSteps) break;
    float r = max(length(p), EPS);
    float h = r * mix(0.047, 0.20, smoothstep(1.45, 11.0, r)) * stepScale;
    vec3 nextP, nextV;
    if (uLensing > 0.5) {
      vec3 a = acceleration(p,v,m.spin);
      vec3 halfV = v + 0.5 * h * a;
      nextP = p + h * halfV;
      nextV = halfV + 0.5 * h * acceleration(nextP, halfV, m.spin);
    } else {
      nextP = p + h * v;
      nextV = v;
    }
    float nextR = length(nextP);
    bool hit = nextR <= m.horizon;
    if (hit) nextP = mix(p, nextP, clamp((r-m.horizon) / max(r-nextR,EPS), 0.0, 1.0));
    vec3 dp = nextP - p;
    float ds = length(dp);
    if (r<3.5 && uLensing>0.5) {
      float shell = (0.5*(r+nextR)-1.62)*2.8;
      coronaPath += ds * exp(-shell*shell);
    }
    if (uVisionMode == 1 && r < 6.0) {
      vec3 mid = 0.5*(p+nextP);
      float radius = max(length(mid),EPS);
      float shell = (radius-max(2.15,0.82*m.isco))/0.75;
      float latitude = mid.y/radius;
      float los = dot(vec3(mid.z,0.0,-mid.x)/max(length(mid.xz),EPS),-unitVector(v+nextV));
      radioPath += ds * exp(-shell*shell) * (1.0-0.32*latitude*latitude) * (1.0+0.62*uDoppler*los);
    }
    float dy = dp.y;
    float boundHeight = 0.032+0.039*max(length(p.xz),length(nextP.xz));
    bool inDisk = false;
    if (min(p.y,nextP.y)<boundHeight && max(p.y,nextP.y)>-boundHeight) {
      float begin = 0.0, end = 1.0;
      if (abs(dy)>EPS) {
        float safeDy = sign(dy)*max(abs(dy),EPS);
        float t0 = (-boundHeight-p.y)/safeDy, t1 = (boundHeight-p.y)/safeDy;
        begin = clamp(min(t0,t1),0.0,1.0); end = clamp(max(t0,t1),0.0,1.0);
      }
      float mid = 0.5*(begin+end), offset = 0.28867513*(end-begin);
      vec3 sight = -unitVector(v+nextV);
      vec4 sampleM = (volumeMoment(p+(mid-offset)*dp,sight,m.isco)+volumeMoment(p+(mid+offset)*dp,sight,m.isco))
        * (0.5*ds*(end-begin));
      inDisk = sampleM.z > 0.000001;
      if (inDisk) {
        if (!inside) layer++;
        if (layer == 0) c0 += sampleM;
        else if (layer == 1) c1 += sampleM;
        else if (layer == 2) c2 += sampleM;
      }
    }
    inside = inDisk;
    if (uJets > 0.5) {
      vec3 mid = 0.5 * (p + nextP);
      float y = abs(mid.y);
      if (y > m.horizon && y < 17.0) {
        float width = 0.13 + 0.085 * y;
        vec2 spine = 0.35 * width * vec2(cos(y * 2.6),sin(y * 2.6));
        float d2 = dot(mid.xz-spine,mid.xz-spine) / max(width*width,EPS);
        float j = (exp(-d2 * 3.1) + 0.15 * exp(-d2 * 0.58)) * exp(-0.20*y)
          * smoothstep(m.horizon,m.horizon+0.8,y) * ds;
        jetLight += j;
        jetMoment += j * y;
      }
    }
    p = nextP; v = nextV;
    if (hit) { captured = true; break; }
    if (length(p) > escapeR && dot(p,v) > 0.0) break;
    if (i == uSteps-1 && length(p) < 4.0) captured = true;
  }
  firstDisk = finishColumn(c0);
  secondDisk = finishColumn(c1);
  thirdDisk = finishColumn(c2);
  float jetY = jetMoment / max(jetLight, EPS);
  float ring = smoothstep(2.6,8.8,coronaPath);
  vec3 sky;
  if (uVisionMode == 1) {
    float disk = radioColumn(firstDisk,m) + radioColumn(secondDisk,m) + radioColumn(thirdDisk,m);
    // Los rayos capturados sólo recogen la emisión de primer plano.
    float halo = (1.0-exp(-0.48*radioPath)) * (captured ? 0.12 : 1.0);
    sky = vec3((0.28*disk + 1.05*halo) * uDensity + 0.12*jetLight);
  } else {
    sky = captured ? vec3(0.0) : deepSpace(unitVector(v));
    sky += ring*ring * vec3(0.79,0.33,0.075);
  }
  float packedData = 1.0 + 4.0*floor(jetY*32.0) + float(clamp(layer+1,0,3)) + min(jetLight*0.125,0.999);
  skyAndJet = vec4(sky, captured ? -packedData : packedData);
}`,fe=`
precision highp float;
in vec2 vUv;
out vec4 intensity;
uniform sampler2D uSky;
${K}
${J}
float source(vec2 uv) {
  return texture(uSky, sameSide(uv, vUv.x, float(textureSize(uSky,0).x))).r;
}
void main() {
  vec2 offset = 0.5 / vec2(textureSize(uSky,0));
  float sum = source(vUv+offset) + source(vUv-offset)
    + source(vUv+vec2(offset.x,-offset.y)) + source(vUv+vec2(-offset.x,offset.y));
  intensity = vec4(0.25*sum,0.0,0.0,1.0);
}`,pe=`
precision highp float;
in vec2 vUv;
out vec4 beam;
uniform sampler2D uIntensity;
uniform vec2 uBeamStep;
${K}
${J}
void main() {
  float flux = 0.0, norm = 0.0;
  vec2 footprint = uBeamStep * vec2(textureSize(uIntensity,0));
  float mip = uCompareEnabled > 0.5 ? 0.0 : log2(max(1.0,min(footprint.x,footprint.y)));
  for (int y=-4; y<=4; y++) {
    for (int x=-4; x<=4; x++) {
      vec2 tap = 0.75*vec2(float(x),float(y));
      float weight = exp(-dot(tap,tap)/3.92);
      vec2 uv = sameSide(vUv+tap*uBeamStep, vUv.x, float(textureSize(uIntensity,0).x));
      flux += weight * textureLod(uIntensity,uv,mip).r;
      norm += weight;
    }
  }
  beam = vec4(flux/norm,0.0,0.0,1.0);
}`,me=`
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,he=`
precision highp sampler3D;
varying vec2 vUv;
${G}
${q}
${J}
uniform sampler2D uPrimary, uSecondary, uTertiary, uSky;
${Y}
uniform sampler2D uPlasma;
uniform mat4 uViewProjection;
uniform float uTime, uOuter, uDensity, uTemperature, uDoppler;
uniform int uVisionMode;
uniform sampler2D uRadio;
// Los colores de las dos escalas se definen en sRGB y se componen en luz lineal.
vec3 linearColor(vec3 srgb) {
  return mix(srgb / 12.92, pow((srgb + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), srgb));
}
vec3 shiftPalette(float g) {
  vec3 red = vec3(0.957,0.247,0.369), yellow = vec3(1.0,0.820,0.400);
  vec3 green = vec3(0.204,0.827,0.600), blue = vec3(0.220,0.741,0.973);
  vec3 indigo = vec3(0.173,0.255,0.710);
  vec3 c = mix(red,yellow,smoothstep(0.38,0.72,g));
  c = mix(c,green,smoothstep(0.72,1.0,g));
  c = mix(c,blue,smoothstep(1.0,1.22,g));
  return linearColor(mix(c,indigo,smoothstep(1.22,1.60,g)));
}
vec3 radioImage(vec2 uv) {
  uv = sameSide(uv, uv.x, float(textureSize(uRadio,0).x));
  float intensity = 1.0-exp(-2.6*texture2D(uRadio,uv).r);
  vec3 orange = vec3(1.0,0.478,0.094), gold = vec3(1.0,0.820,0.400);
  vec3 hue = mix(vec3(0.93,0.24,0.055),orange,smoothstep(0.08,0.64,intensity));
  return linearColor(mix(hue,gold,smoothstep(0.55,0.98,intensity)) * intensity);
}
// Radiancia espectral de Planck en tres bandas, normalizada para la pantalla.
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 850.0, 30000.0);
  vec3 lambda = vec3(0.70,0.55,0.445);
  vec3 exponent = 14387.77 / max(lambda*t, vec3(EPS));
  vec3 radiance = vec3(1.0) / max(pow(lambda,vec3(5.0))*(exp(exponent)-1.0),vec3(EPS));
  vec3 rgb = radiance * vec3(1.0,0.52,0.32);
  return rgb / max(max(rgb.r,rgb.g),max(rgb.b,EPS));
}
vec4 diskEmission(vec4 sampleM, Metric m) {
  if (sampleM.z < 0.0003 || uDensity < EPS) return vec4(0.0);
  vec2 xz = sampleM.xy;
  float r = max(length(xz), EPS);
  float lr = log(max(r,EPS));
  float orbitalPhase = atan(xz.y,abs(xz.x)+abs(xz.y)>EPS ? xz.x : EPS) + uTime * 0.7071 / power(r,1.5);
  float structure = texture2D(uPlasma,vec2(orbitalPhase/6.28318530718,(lr+0.92)/3.76)).r;
  float rim = smoothstep(m.isco, m.isco+0.65,r);
  float edge = 1.0-smoothstep(uOuter*0.53,uOuter,r);
  float height = 0.032 + 0.039*r;
  float column = sampleM.z / max(height,EPS);
  float opacity = 1.0-exp(-uDensity*column*rim*edge*0.57*(0.6+structure));
  float beta = clamp(sqrt(max(0.5 / max(r-m.horizon, EPS),EPS)),0.0,0.73);
  float doppler = sqrt(max(1.0-beta*beta,EPS)) / max(1.0-beta*sampleM.w,EPS);
  float gravity = sqrt(max(1.0-m.horizon/r,EPS));
  if (uVisionMode == 2) {
    float coverage = smoothstep(0.0,0.16,opacity);
    return vec4(shiftPalette(gravity * mix(1.0,doppler,uDoppler)) * coverage, coverage);
  }
  float g = mix(1.0, gravity*doppler, uDoppler);
  float innerFlux = max(0.0,1.0-sqrt(max(m.isco/r,EPS)));
  float thermal = uTemperature * power(r/max(m.isco+1.1,2.7),-0.75)*power(innerFlux,0.25);
  vec3 spectrum = blackbody(thermal*g*(0.83+0.32*structure));
  float blue = smoothstep(1.13,1.65,g)*smoothstep(6500.0,14500.0,thermal*g);
  spectrum = mix(spectrum, vec3(0.58,0.86,1.0),blue*0.91);
  float radialLight = power(3.1 / max(r,1.65),0.88);
  float emission = (0.12+1.65*structure*structure)*radialLight*power(g,2.8)*edge*sqrt(max(innerFlux,EPS));
  return vec4(spectrum * emission * opacity, opacity);
}
void main() {
  Metric m = metricAt(vUv.x);
  vec4 transfer = texture2D(uSky,vUv);
  float data = max(abs(transfer.w)-1.0,0.0);
  int layers = int(mod(floor(data),4.0));
  bool captured = transfer.w < 0.0;
  vec3 color = uVisionMode == 2 ? vec3(0.002,0.003,0.005) : transfer.rgb;
  float jetLight = fract(data)*8.0;
  if (uVisionMode == 0 && jetLight > EPS) {
    float h = floor(data/4.0)/32.0;
    float streak = fbm(vec3(h*2.1-uTime*0.85, jetLight*9.0, h*0.38));
    color += jetLight * (0.35+2.2*streak) * vec3(0.14,0.65,1.5);
  }
  if (uVisionMode == 1) {
    color = radioImage(vUv);
  } else {
    vec4 c;
    if (layers>2) { c=diskEmission(texture2D(uTertiary,vUv),m); color=c.rgb+(1.0-c.a)*color; }
    if (layers>1) { c=diskEmission(texture2D(uSecondary,vUv),m); color=c.rgb+(1.0-c.a)*color; }
    if (layers>0) { c=diskEmission(texture2D(uPrimary,vUv),m); color=c.rgb+(1.0-c.a)*color; }
  }
  gl_FragDepth = 1.0;
  if (captured) {
    // Profundidad óptica de la sombra en el plano de máxima aproximación.
    vec3 ray = viewRay(vUv);
    vec3 closest = uCameraPos + ray * dot(-uCameraPos,ray);
    vec4 clip = uViewProjection * vec4(closest,1.0);
    gl_FragDepth = clamp(0.5 + 0.5*clip.z/max(clip.w,EPS),0.0,1.0);
  }
  gl_FragColor = vec4(color,1.0);
  if (uVisionMode == 0) {
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
}`,ge={captured:0xff4768,"photon-ring":0xffcf72,deflected:4911289},X=new A(3718648),_e=new A(0xf59e0b),ve=new A(0xaa1236),Z=new O(0,1,0),ye=new A(0xffffff);function Q(e,t){return e.copy(X).lerp(_e,u.smoothstep(t,.08,.65)).lerp(ve,u.smoothstep(t,.65,3.5))}function be(){let e=new Uint8Array(16384);for(let t=0;t<64;t++)for(let n=0;n<64;n++){let r=Math.hypot((n+.5)/64-.5,(t+.5)/64-.5)*2,i=(t*64+n)*4;e[i]=e[i+1]=e[i+2]=255,e[i+3]=Math.round(255*Math.max(0,Math.exp(-r*r*7)-.001))}let t=new ee(e,64,64);return t.magFilter=f,t.needsUpdate=!0,t}function $(e){let t=new Set;e.traverse(e=>{e instanceof M?t.add(e.material):(e instanceof l||e instanceof g)&&(e.geometry.dispose(),Array.isArray(e.material)?e.material.forEach(e=>t.add(e)):t.add(e.material))}),t.forEach(e=>e.dispose()),e.removeFromParent()}var xe=class{root=new j;horizon=new l(new te(1,64,40),new p({colorWrite:!1,depthWrite:!0}));glow=be();rays=new Map;probe=null;radial=new O;grid=new j;lastGrid=``;constructor(){this.horizon.renderOrder=-10,this.root.add(this.horizon,this.grid)}configure(e,t,n){let r=V(e);this.horizon.scale.setScalar(r),this.grid.visible=n;let i=e+`/`+t;if(!n||i===this.lastGrid)return;this.lastGrid=i,$(this.grid),this.grid=new j,this.root.add(this.grid);let a=.75+.075*Math.log10(t),o=(e,t)=>[e*Math.cos(t),-1.35+a*(Math.sqrt(Math.max(0,e-r))-Math.sqrt(15-r)),e*Math.sin(t)],s=[],l=[];for(let e=0;e<=35;e++){let t=r+(15-r)*(e/35)**1.4,n=e%5==0?s:l;for(let e=0;e<144;e++)n.push(...o(t,e*Math.PI/72),...o(t,(e+1)*Math.PI/72))}for(let e=0;e<80;e++){let t=e/80*2*Math.PI,n=e%4==0?s:l;for(let e=0;e<35;e++){let i=r+(15-r)*(e/35)**1.4,a=r+(15-r)*((e+1)/35)**1.4;n.push(...o(i,t),...o(a,t))}}for(let[e,t]of[[s,.39],[l,.15]]){let n=new D;n.setAttribute(`position`,new b(e,3)),this.grid.add(new c(n,new v({color:7646653,transparent:!0,opacity:t,depthWrite:!1})))}}add(e,t,n){let r=new A(ge[t.outcome]),i=new k(t.points.map(e=>new O(...e)));i.arcLengthDivisions=Math.max(300,t.points.length);let a=new j,o=new g(new D().setFromPoints(i.points),new v({color:r.clone().multiplyScalar(1.7),transparent:!0,opacity:.93,depthWrite:!1})),s=new l(new P(i,Math.min(440,t.points.length),.029,5,!1),new p({color:r,transparent:!0,opacity:.19,depthWrite:!1,blending:2})),c=new M(new N({map:this.glow,color:r.clone().multiplyScalar(3),transparent:!0,depthWrite:!1,blending:2}));c.scale.setScalar(.43),c.position.copy(i.points[0]),a.add(o,s,c),this.root.add(a),this.rays.set(e,{curve:i,head:c,group:a,length:i.getLength(),born:n})}setProbe(e,t,n=!1){if(e&&n&&this.probe?.orbit.preset===e.preset)return this.probe.orbit=e,this.updateProbe(t);if(this.probe&&$(this.probe.group),this.probe=null,!e)return null;let r=new j,i=e.samples.map(e=>new O(...e.position)),a=new D().setFromPoints(i),o=new A,s=e.samples.flatMap(e=>Q(o,e.redshift).multiplyScalar(1.8).toArray());a.setAttribute(`color`,new b(s,3));let c=new g(a,new v({vertexColors:!0,transparent:!0,opacity:.92,depthWrite:!1})),u=new k(i);u.arcLengthDivisions=i.length;let d=new l(new P(u,Math.min(i.length,e.outcome===`precession`?720:220),.038,5,!1),new p({color:X,transparent:!0,opacity:.14,depthWrite:!1,blending:2})),f=new j,m=new C({color:0xb9d6df,metalness:.38,roughness:.45,flatShading:!0,emissive:X,emissiveIntensity:.65,transparent:!0}),h=new p({color:X,transparent:!0});f.add(new l(new ae(.14,.29,5,12),m));for(let e of[-.15,.12]){let t=new l(new re(.143,.025,5,16),h);t.rotation.x=Math.PI/2,t.position.y=e,f.add(t)}for(let e of[-1,1]){let t=new l(new ie(.19,.07,.18),m);t.position.set(e*.18,-.14,0),t.rotation.z=e*.3,f.add(t)}let _=new M(new N({map:this.glow,color:X,transparent:!0,opacity:.5,depthWrite:!1,blending:2}));_.scale.setScalar(.85);let y=new oe(0xedf7ff,2);return y.position.set(-3,6,4),r.add(c,d,f,_,y),this.root.add(r),this.probe={orbit:e,group:r,capsule:f,hull:m,trim:h,glow:_,born:t},this.updateProbe(t)}updateProbe(e){if(!this.probe)return null;let{orbit:t,capsule:n,hull:r,trim:i,glow:a,born:o}=this.probe,s=t.outcome===`captured`?2.8:16,c=(e-o)*s,l=ce(t,c);n.position.fromArray(l.position),n.quaternion.setFromUnitVectors(Z,this.radial.copy(n.position).normalize());let u=1+Math.min(3.8,Math.log1p(l.tidalG/5)*.7),d=1/Math.sqrt(u);n.scale.set(d,u,d),Q(r.emissive,l.redshift),r.color.copy(r.emissive).lerp(ye,.16),i.color.copy(r.emissive).multiplyScalar(2.4);let f=Math.max(0,c-l.t)/s,p=Math.exp(-f/1.5)/(1+l.redshift*.42);return r.opacity=i.opacity=p,a.position.copy(n.position),a.material.color.copy(i.color),a.material.opacity=p*.58,n.visible=a.visible=p>.005,l}update(e){return this.rays.forEach(t=>{let n=(e-t.born)*3.4/Math.max(t.length,.01)%1;t.curve.getPointAt(Math.max(0,n),t.head.position),t.head.scale.setScalar(.42+.035*Math.sin(4*(e-t.born)))}),this.updateProbe(e)}clear(){this.rays.forEach(e=>$(e.group)),this.rays.clear()}remove(e){let t=this.rays.get(e);t&&($(t.group),this.rays.delete(e))}dispose(){this.clear(),this.setProbe(null,0),$(this.root),this.glow.dispose()}};function Se(){let e=new Uint8Array(64**3),t=73619;for(let n=0;n<e.length;n++)t=Math.imul(1664525,t)+0x3c6ef35f>>>0,e[n]=t>>>24;let n=new ne(e,64,64,64);return n.format=S,n.minFilter=n.magFilter=f,n.wrapR=n.wrapS=n.wrapT=m,n.needsUpdate=!0,n}var Ce=class{host;callbacks;renderer;camera=new F(44,1,.1,300);controls;world=new E;transferScene=new E;radioScene=new E;radioTarget=new I(1,1,{type:o,format:S,minFilter:h,magFilter:f,generateMipmaps:!0,depthBuffer:!1});radioSource;radioBeam;radioQuad;beamTarget=new I(1,1,{type:o,format:S,depthBuffer:!1,minFilter:f,magFilter:f});transferTarget;plasmaAtlas=new I(1024,1024,{type:o,format:S,wrapS:m,minFilter:f,magFilter:f,depthBuffer:!1});transfer;surface;triangle=new D;lattice=Se();composer;renderPass;bloom;output=new a;geodesics=new xe;observer;viewProjection=new x;preset;settings;quality;width=1;height=1;transferDirty=!0;dirty=!0;drawAnnotations=!1;grid=!1;cinema=!1;paused=!1;orbit=!1;frame=0;disposed=!1;contextLost=!1;previous=0;sampleStart=0;frames=0;elapsed=0;signalAt=0;probeFrame=null;plasmaTime=1.5;flight=null;constructor(a,c,f,p){this.host=a,this.callbacks=p,this.preset=c,this.settings={...c.settings},this.quality=f;let m=document.createElement(`canvas`);m.setAttribute(`aria-label`,`Vista tridimensional del agujero negro. Arrastra para orbitar y usa la rueda para acercar.`);let h=m.getContext(`webgl2`,{alpha:!1,antialias:!1,powerPreference:`high-performance`});if(!h||!h.getExtension(`EXT_color_buffer_float`))throw Error(`Se requiere WebGL 2 con color flotante`);this.renderer=new r({canvas:m,context:h,antialias:!1,alpha:!1}),this.renderer.toneMapping=4,this.renderer.outputColorSpace=w,this.renderer.setClearColor(329483),this.controls=new e(this.camera,m),this.controls.enablePan=!1,this.controls.enableDamping=!0,this.controls.dampingFactor=.1,this.controls.rotateSpeed=.52,this.controls.zoomSpeed=.8,this.controls.autoRotateSpeed=.35,this.controls.minDistance=B.distance[0],this.controls.maxDistance=B.distance[1],this.controls.minPolarAngle=u.degToRad(B.inclination[0]),this.controls.maxPolarAngle=u.degToRad(B.inclination[1]),this.controls.addEventListener(`change`,this.invalidateView),this.controls.addEventListener(`start`,this.cancelFlight),this.transferTarget=new I(1,1,{count:4,type:o,minFilter:T,magFilter:T,depthBuffer:!1}),this.transferTarget.textures[3].type=s;let g={uCompareEnabled:{value:0},uCompareSplit:{value:.5}},v={...g,uInvProjection:{value:this.camera.projectionMatrixInverse},uCameraWorld:{value:this.camera.matrixWorld},uCameraPos:{value:this.camera.position},uHorizon:{value:1},uIsco:{value:3},uSpin:{value:0},uOuter:{value:c.outerRadius},uVisionMode:{value:0},uDensity:{value:1},uDoppler:{value:1}};this.transfer=new d({glslVersion:_,vertexShader:W,fragmentShader:de,depthTest:!1,depthWrite:!1,uniforms:{...v,uLattice:{value:this.lattice},uLensing:{value:1},uJets:{value:0},uSteps:{value:H[f].steps}}}),this.surface=new y({vertexShader:me,fragmentShader:he,depthTest:!0,depthWrite:!0,uniforms:{...v,uViewProjection:{value:this.viewProjection},uPrimary:{value:this.transferTarget.textures[0]},uSecondary:{value:this.transferTarget.textures[1]},uTertiary:{value:this.transferTarget.textures[2]},uSky:{value:this.transferTarget.textures[3]},uRadio:{value:this.beamTarget.texture},uPlasma:{value:this.plasmaAtlas.texture},uLattice:{value:this.lattice},uTime:{value:this.plasmaTime},uTemperature:{value:6500}}}),this.triangle.setAttribute(`position`,new b([-1,-1,0,3,-1,0,-1,3,0],3)),this.radioSource=new d({glslVersion:_,vertexShader:W,fragmentShader:fe,uniforms:{...g,uSky:{value:this.transferTarget.textures[3]}},depthTest:!1,depthWrite:!1}),this.radioBeam=new d({glslVersion:_,vertexShader:W,fragmentShader:pe,uniforms:{...g,uIntensity:{value:this.radioTarget.texture},uBeamStep:{value:new L}},depthTest:!1,depthWrite:!1}),this.radioQuad=new l(this.triangle,this.radioSource),this.radioQuad.frustumCulled=!1,this.radioScene.add(this.radioQuad);let x=new d({glslVersion:_,vertexShader:W,fragmentShader:ue,uniforms:{uLattice:{value:this.lattice}},depthTest:!1,depthWrite:!1}),S=new l(this.triangle,x);S.frustumCulled=!1,this.transferScene.add(S),this.renderer.setRenderTarget(this.plasmaAtlas),this.renderer.render(this.transferScene,this.camera),this.renderer.setRenderTarget(null),this.transferScene.remove(S),x.dispose();let C=new l(this.triangle,this.transfer),E=new l(this.triangle,this.surface);C.frustumCulled=E.frustumCulled=!1,E.renderOrder=-100,this.transferScene.add(C),this.world.add(E,this.geodesics.root),this.composer=new t(this.renderer),this.renderPass=new i(this.world,this.camera),this.bloom=new n(new L(1,1),.16,.45,1),this.composer.addPass(this.renderPass),this.composer.addPass(this.bloom),this.composer.addPass(this.output),a.append(m),m.addEventListener(`webglcontextlost`,this.onContextLost),document.addEventListener(`visibilitychange`,this.onVisibility),this.observer=new ResizeObserver(this.resize),this.observer.observe(a),this.applyPreset(c,z(c),!1),this.resize(),this.frame=requestAnimationFrame(this.tick)}invalidateView=()=>{this.transferDirty=this.dirty=!0};onContextLost=e=>{e.preventDefault(),this.contextLost=!0,cancelAnimationFrame(this.frame),this.callbacks.lost()};onVisibility=()=>{cancelAnimationFrame(this.frame),document.hidden||this.disposed||this.contextLost||(this.previous=this.sampleStart=this.frames=0,this.frame=requestAnimationFrame(this.tick))};resize=()=>{this.width=Math.max(1,Math.round(this.host.clientWidth)),this.height=Math.max(1,Math.round(this.host.clientHeight));let e=H[this.quality].dpr;this.renderer.setPixelRatio(e),this.renderer.setSize(this.width,this.height,!1),this.composer.setPixelRatio(e),this.composer.setSize(this.width,this.height),this.bloom.setSize(this.width*e*.5,this.height*e*.5),this.transferTarget.setSize(this.renderer.domElement.width,this.renderer.domElement.height),this.radioTarget.setSize(Math.max(1,Math.ceil(this.transferTarget.width/2)),Math.max(1,Math.ceil(this.transferTarget.height/2))),this.beamTarget.setSize(Math.ceil(this.radioTarget.width/2),Math.ceil(this.radioTarget.height/2)),this.camera.aspect=this.width/this.height,this.camera.fov=u.radToDeg(2*Math.atan(Math.tan(u.degToRad(22))*Math.max(1,1.28/this.camera.aspect)));let t=this.cinema?0:this.height*(this.width<650?.018:.025);this.camera.setViewOffset(this.width,this.height,0,t,this.width,this.height),this.camera.updateProjectionMatrix();let n=this.camera.projectionMatrix.elements;this.radioBeam.uniforms.uBeamStep.value.set(.014*n[0],.0115*n[5]),this.invalidateView()};applyPreset(e,t=z(e),n=!0){this.preset=e,this.grid=e.grid,this.transfer.uniforms.uOuter.value=e.outerRadius,this.configure(e.settings),this.focusCamera(t,n),this.invalidateView()}configure(e){let t=this.settings;(t.spin!==e.spin||t.lensing!==e.lensing||t.jets!==e.jets||t.visionMode!==e.visionMode||e.visionMode===1&&(t.doppler!==e.doppler||t.density!==e.density))&&this.invalidateView(),this.settings={...e};let n=this.transfer.uniforms,r=this.surface.uniforms;n.uSpin.value=e.spin,n.uLensing.value=Number(e.lensing),n.uJets.value=Number(e.jets),n.uHorizon.value=V(e.spin),n.uIsco.value=R(e.spin),r.uDensity.value=e.density,r.uTemperature.value=e.temperature,r.uDoppler.value=Number(e.doppler),r.uVisionMode.value=e.visionMode,this.renderer.toneMappingExposure=e.exposure,this.geodesics.configure(e.spin,e.mass,this.grid),this.dirty=!0}clearDamping(){let e=this.controls.autoRotate,t=this.camera.position.clone();this.controls.autoRotate=this.controls.enableDamping=!1,this.controls.update(0),this.camera.position.copy(t),this.controls.update(0),this.controls.enableDamping=!0,this.controls.autoRotate=e}getCameraView(){let e=this.camera.position,t=e.length();return{distance:t,inclination:u.radToDeg(Math.acos(u.clamp(e.y/t,-1,1))),azimuth:u.radToDeg(Math.atan2(e.x,e.z))}}aimCamera(e,t){let n=u.degToRad(t);this.camera.up.set(-Math.sin(n),Math.cos(n),0),this.camera.position.setFromSphericalCoords(e.distance,u.degToRad(e.inclination),u.degToRad(e.azimuth)),this.controls.update(0),this.invalidateView()}cancelFlight=()=>{this.flight=null};focusCamera(e,t=!0){this.clearDamping(),this.cancelFlight(),!t||window.matchMedia(`(prefers-reduced-motion: reduce)`).matches?this.aimCamera(e,this.preset.roll):this.flight={from:this.getCameraView(),to:e,fromRoll:u.radToDeg(Math.atan2(-this.camera.up.x,this.camera.up.y)),start:performance.now()}}advanceFlight(e){if(!this.flight)return;let{from:t,to:n,fromRoll:r,start:i}=this.flight,a=u.smoothstep((e-i)/850,0,1),o=u.euclideanModulo(n.azimuth-t.azimuth+180,360)-180;this.aimCamera({distance:u.lerp(t.distance,n.distance,a),inclination:u.lerp(t.inclination,n.inclination,a),azimuth:t.azimuth+a*o},u.lerp(r,this.preset.roll,a)),a===1&&this.cancelFlight()}setQuality(e){e!==this.quality&&(this.quality=e,this.transfer.uniforms.uSteps.value=H[e].steps,this.resize())}setView(e,t,n,r,i){this.grid!==e&&this.geodesics.configure(this.settings.spin,this.settings.mass,e),this.grid=e,this.drawAnnotations=t&&!r,this.orbit=n,this.paused=i,r!==this.cinema&&(this.cinema=r,this.resize()),this.dirty=!0}addRay(e,t){this.geodesics.add(e,t,this.elapsed),this.dirty=!0}removeRay(e){this.geodesics.remove(e),this.dirty=!0}clearRays(){this.geodesics.clear(),this.dirty=!0}setProbe(e,t=!1){return this.probeFrame=this.geodesics.setProbe(e,this.elapsed,t),this.dirty=!0,this.signalAt=0,this.probeFrame}setComparison(e,t){let{uCompareEnabled:n,uCompareSplit:r}=this.transfer.uniforms,i=u.clamp(t,.05,.95);(n.value!==Number(e)||r.value!==i)&&(n.value=Number(e),r.value=i,this.invalidateView())}async captureSnapshot(e){if(this.disposed||this.contextLost)return!1;this.renderScene(0);let t=this.renderer.domElement,n=document.createElement(`canvas`),r=t.width/this.width,i=Math.round(48*r),a=Math.round(16*r);n.width=t.width,n.height=t.height+i;let o=n.getContext(`2d`);if(!o)return!1;o.drawImage(t,0,0);let{uCompareEnabled:s,uCompareSplit:c}=this.surface.uniforms;s.value>.5&&(o.fillStyle=`#9dddf1`,o.fillRect(Math.round(n.width*c.value),0,Math.max(1,r),t.height)),o.fillStyle=`#080d14`,o.fillRect(0,t.height,n.width,i),o.fillStyle=`#f59e0b`,o.fillRect(a,t.height+i*.28,2*r,i*.44);let l=n.width-2*a-12*r,u=14*r;o.font=`500 `+u+`px "JetBrains Mono", monospace`,u*=Math.min(1,l/o.measureText(e).width),o.font=`500 `+u+`px "JetBrains Mono", monospace`,o.fillStyle=`#e2e8f0`,o.textBaseline=`middle`,o.fillText(e,a+12*r,t.height+i/2);let d=`event-horizon-`+this.preset.id+`.png`,f=await new Promise(e=>n.toBlob(e,`image/png`));if(!f)return!1;let p=URL.createObjectURL(f),m=document.createElement(`a`);return m.href=p,m.download=d,document.body.append(m),m.click(),m.remove(),window.setTimeout(()=>URL.revokeObjectURL(p),1e3),!0}reportAnchors(){let{spin:e}=this.settings,t=V(e),n=se(e),r=R(e),i=this.camera.position,a=new O(i.z,0,-i.x).normalize(),o=new O(i.x,0,i.z).normalize(),s=[[`horizon`,o.clone().multiplyScalar(t),-1],[`photons`,a.clone().multiplyScalar(n),1],[`isco`,o.clone().multiplyScalar(r),1],[`blue`,a.clone().multiplyScalar(-U(e)),-1],[`red`,a.clone().multiplyScalar(U(e)),1]];this.callbacks.annotations(s.filter((e,t)=>t<3||this.settings.doppler).map(([e,t,n])=>(t.project(this.camera),{id:e,side:n,x:(t.x+1)*this.width/2,y:(1-t.y)*this.height/2,visible:Math.abs(t.x)<1&&Math.abs(t.y)<1&&Math.abs(t.z)<1})))}tick=e=>{if(this.disposed||this.contextLost)return;this.frame=requestAnimationFrame(this.tick);let t=this.previous?Math.min(.1,(e-this.previous)/1e3):0;this.previous=e,this.controls.autoRotate=this.orbit&&!this.paused&&!this.flight,this.flight?this.advanceFlight(e):this.controls.update(t),this.paused||(this.elapsed+=t,this.plasmaTime+=t*this.settings.speed,this.surface.uniforms.uTime.value=this.plasmaTime,this.probeFrame=this.geodesics.update(this.elapsed)),e-this.signalAt>=100&&(this.callbacks.signal(this.probeFrame,this.camera.position.length()),this.signalAt=e),(this.transferDirty||this.dirty||!this.paused)&&(this.renderScene(t),this.frames++),this.sampleStart===0&&(this.sampleStart=e),e-this.sampleStart>=700&&(this.callbacks.metrics({fps:Math.round(this.frames*1e3/(e-this.sampleStart)),...this.getCameraView()}),this.frames=0,this.sampleStart=e)};renderScene(e){this.camera.updateMatrixWorld(),this.viewProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse),this.transferDirty&&(this.renderer.setRenderTarget(this.transferTarget),this.renderer.render(this.transferScene,this.camera),this.settings.visionMode===1&&(this.radioQuad.material=this.radioSource,this.renderer.setRenderTarget(this.radioTarget),this.renderer.render(this.radioScene,this.camera),this.radioQuad.material=this.radioBeam,this.renderer.setRenderTarget(this.beamTarget),this.renderer.render(this.radioScene,this.camera)),this.renderer.setRenderTarget(null)),this.drawAnnotations&&(this.transferDirty||this.dirty)&&this.reportAnchors(),this.settings.bloom&&this.settings.visionMode===0?this.composer.render(e):this.renderer.render(this.world,this.camera),this.transferDirty=this.dirty=!1}dispose(){this.disposed=!0,cancelAnimationFrame(this.frame),this.observer.disconnect(),document.removeEventListener(`visibilitychange`,this.onVisibility),this.renderer.domElement.removeEventListener(`webglcontextlost`,this.onContextLost),this.controls.removeEventListener(`change`,this.invalidateView),this.controls.removeEventListener(`start`,this.cancelFlight),this.controls.dispose(),this.geodesics.dispose(),this.transferTarget.dispose(),this.radioTarget.dispose(),this.radioSource.dispose(),this.beamTarget.dispose(),this.radioBeam.dispose(),this.plasmaAtlas.dispose(),this.triangle.dispose(),this.surface.dispose(),this.transfer.dispose(),this.lattice.dispose(),this.bloom.dispose(),this.output.dispose(),this.renderPass.dispose(),this.composer.dispose(),this.world.clear(),this.transferScene.clear(),this.radioScene.clear(),this.renderer.dispose(),this.renderer.forceContextLoss(),this.renderer.domElement.remove()}};export{Ce as BlackHoleEngine};
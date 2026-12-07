// La primera pasada guarda la transferencia geodésica en cuatro texturas flotantes.
// Las tres primeras contienen encuentros consecutivos con el volumen del disco.
// La cuarta conserva el cielo muestreado en la dirección asintótica y la emisión polar.
// Una cámara inmóvil reutiliza estas integrales mientras el plasma sigue orbitando.
export const transferVertex = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

const cameraRay = /* glsl */ `
uniform mat4 uInvProjection;
uniform mat4 uCameraWorld;
uniform vec3 uCameraPos;
const float EPS = 0.0001;
vec3 unitVector(vec3 a) { return a * inversesqrt(max(dot(a,a), EPS * EPS)); }
vec3 viewRay(vec2 uv) {
  vec4 view = uInvProjection * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  return unitVector(mat3(uCameraWorld) * view.xyz);
}
`

const compareControls = /* glsl */ `
uniform float uCompareEnabled, uCompareSplit;
`
const metricSelection = /* glsl */ `
${compareControls}
uniform float uHorizon, uIsco, uSpin;
struct Metric { float horizon; float isco; float spin; };
Metric metricAt(float x) {
  if (uCompareEnabled < 0.5) return Metric(uHorizon, uIsco, uSpin);
  if (x < uCompareSplit) return Metric(1.0, 3.0, 0.0);
  return Metric(0.571, 0.727, max(uSpin, 0.99));
}
`

// El último téxel de cada lado pertenece a la métrica de su centro.
// Limitar las muestras a esos centros evita que la interpolación mezcle modelos.
const splitSampling = /* glsl */ `
vec2 sameSide(vec2 uv, float centreX, float width) {
  if (uCompareEnabled > 0.5 && width > 1.0) {
    float boundary = clamp(ceil(uCompareSplit * width - 0.5), 1.0, width - 1.0);
    uv.x = centreX < uCompareSplit ? min(uv.x, (boundary-0.5)/width) : max(uv.x, (boundary+0.5)/width);
  }
  return uv;
}
`

const noiseField = /* glsl */ `
uniform highp sampler3D uLattice;
float power(float a, float b) { return pow(max(a, EPS), b); }
float noise3(vec3 p) { return texture(uLattice, (p+0.5) / 64.0).r; }
float fbm(vec3 p) {
  return 0.54*noise3(p) + 0.26*noise3(p*2.04+11.7)
    + 0.13*noise3(p*4.15+28.5) + 0.07*noise3(p*8.29+3.8);
}
`

const stellarField = /* glsl */ `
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
`

// Atlas polar periódico de la turbulencia, muestreada en el sistema comóvil del plasma.
export const plasmaAtlasFragment = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 plasma;
const float EPS=0.0001;
${noiseField}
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
}`

export const transferFragment = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vUv;
layout(location=0) out vec4 firstDisk;
layout(location=1) out vec4 secondDisk;
layout(location=2) out vec4 thirdDisk;
layout(location=3) out vec4 skyAndJet;
${cameraRay}
${metricSelection}
uniform float uOuter, uLensing, uJets, uDoppler, uDensity;
uniform int uSteps, uVisionMode;
${noiseField}
${stellarField}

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
}`

// Pirámide de intensidad independiente del canal alfa que codifica captura y profundidad.
export const radioIntensityFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 intensity;
uniform sampler2D uSky;
${compareControls}
${splitSampling}
float source(vec2 uv) {
  return texture(uSky, sameSide(uv, vUv.x, float(textureSize(uSky,0).x))).r;
}
void main() {
  vec2 offset = 0.5 / vec2(textureSize(uSky,0));
  float sum = source(vUv+offset) + source(vUv-offset)
    + source(vUv+vec2(offset.x,-offset.y)) + source(vUv+vec2(-offset.x,offset.y));
  intensity = vec4(0.25*sum,0.0,0.0,1.0);
}`

// Convolución angular con un haz gaussiano elíptico. La integral se guarda al cambiar de vista.
export const radioBeamFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 beam;
uniform sampler2D uIntensity;
uniform vec2 uBeamStep;
${compareControls}
${splitSampling}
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
}`

export const displayVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

export const displayFragment = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv;
${cameraRay}
${metricSelection}
${splitSampling}
uniform sampler2D uPrimary, uSecondary, uTertiary, uSky;
${noiseField}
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
}`

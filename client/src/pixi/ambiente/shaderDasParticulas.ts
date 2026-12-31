/**
 * O SHADER DAS PARTÍCULAS DO AMBIENTE (saiu de `drawAmbiente.ts` na Fase 3 da
 * arrumação, 11/12/2026): o vértice que calcula cada partícula pelo número
 * dela e o pixel de cada forma (chuva, neve, brasas, folhas, cinzas, fumaça).
 * O programa (`programaDoAmbiente`), o véu do relâmpago e quem aquece ficam
 * em `drawAmbiente.ts`. Teste: `drawAmbiente.shader.test.ts` (o hash do texto).
 */

export const VERTICE_DAS_PARTICULAS = `#version 300 es
precision highp float;
precision highp int;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uMundo;
// largura e altura do ladrilho (px de mundo), primeiro ladrilho à vista (x, y)
uniform vec4 uLadrilho;
// ladrilhos por linha, -, escala (casa / 40), 1 px de tela na régua do protótipo
uniform vec4 uGrade;
uniform float uTempo;
uniform float uTipo;
uniform float uPorLadrilho;
uniform vec2 uVento;
// mapa inteiro, pincel (0 a 1)
uniform vec2 uInt;
// quanto do mapa inteiro cai também dentro da caverna: só o que o mestre ligou, sem a atmosfera (1 = o mesmo)
uniform float uNaCaverna;
uniform float uNoite;
uniform vec4 uCaixaDoPincel;
uniform sampler2D uPincel;
uniform sampler2D uSeco;
// FUMAÇA TINGIDA (lib/corDoAmbiente.ts): a cor do mapa inteiro (w = 1 quando há) e a do pincel,
// pré-multiplicada pela força (uGasDoPincel = 1 quando alguma pincelada tem cor).
uniform vec4 uGas;
uniform float uGasDoPincel;
uniform sampler2D uPincelDaCor;
out vec2 vLocal;
out vec2 vMundo;
out vec4 vParam;
out vec3 vCor;
out float vAlfa;
out float vDoPincel;
out float vNaCaverna;
flat out int vForma;

uint hsh(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float r01(uint x) { return float(hsh(x) >> 8u) * (1.0 / 16777216.0); }
vec2 girar(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

void main() {
  int tipo = int(uTipo + 0.5);
  int porLadrilho = max(1, int(uPorLadrilho + 0.5));
  int nx = max(1, int(uGrade.x + 0.5));
  float E = uGrade.z;
  float uPx = uGrade.w;
  int ladrilho = gl_InstanceID / porLadrilho;
  int indice = gl_InstanceID - ladrilho * porLadrilho;
  ivec2 lt = ivec2(int(uLadrilho.z) + ladrilho - (ladrilho / nx) * nx, int(uLadrilho.w) + ladrilho / nx);
  uint semente = hsh(uint(lt.x + 4096) * 0x9E3779B1u ^ hsh(uint(lt.y + 4096) * 0x85EBCA77u));
  uint base = hsh(uint(indice) * 16u + uint(tipo) * 0x01000193u + 0x5bd1e995u + semente);
  float h1 = r01(base + 1u), h2 = r01(base + 2u), h3 = r01(base + 3u), h4 = r01(base + 4u), h5 = r01(base + 5u);
  float periodo = tipo == 0 ? mix(0.5, 0.75, h2) : tipo == 1 ? mix(7.0, 11.0, h2) : tipo == 2 ? mix(2.8, 5.2, h2) : tipo == 3 ? mix(6.0, 10.0, h2) : tipo == 4 ? mix(8.0, 13.0, h2) : tipo == 6 ? mix(0.7, 1.5, h2) : mix(6.0, 10.0, h2);
  float tt = uTempo / periodo + h1;
  float k = floor(tt);
  float fase = tt - k;
  uint sk = hsh(base + uint(mod(k, 65536.0)) * 0x9E3779B9u + 7u);
  vec2 L = (vec2(lt) + vec2(r01(sk + 11u), r01(sk + 23u))) * uLadrilho.xy;
  vec2 m = L / uMundo;
  float noMapa = (m.x >= 0.0 && m.y >= 0.0 && m.x <= 1.0 && m.y <= 1.0) ? 1.0 : 0.0;
  float pin = textureLod(uPincel, (L - uCaixaDoPincel.xy) * uCaixaDoPincel.zw, 0.0).a * uInt.y;
  float I = max(uInt.x, pin);
  float existe = smoothstep(h3, h3 + 0.05, I) * noMapa;
  vDoPincel = step(uInt.x, h3);
  // Chuva, neve, cinza e areia não pousam no seco (dentro de casa de teto fechado e de cômodo fechado); a parte da atmosfera, nem na caverna.
  vNaCaverna = step(h3, max(min(uInt.x, uNaCaverna), pin));
  vec4 seco = textureLod(uSeco, clamp(m, 0.0, 1.0), 0.0);
  if (tipo == 0 || tipo == 1 || tipo == 4 || tipo == 6) existe *= 1.0 - step(0.5, seco.r);
  existe *= 1.0 - step(0.5, seco.a - seco.r) * (1.0 - vNaCaverna);
  float forca = length(uVento);
  vec2 desl = vec2(0.0);
  vec2 meio = vec2(1.0);
  float ang = 0.0;
  float alfa = 0.0;
  vec3 cor = vec3(1.0);
  vec4 par = vec4(0.0);
  int forma = 0;
  if (tipo == 0) {
    float queda = 0.8;
    vec2 caida = vec2(uVento.x * 95.0, max(30.0, 105.0 + uVento.y * 45.0));
    if (fase < queda) {
      float u = fase / queda;
      float len = mix(8.0, 22.0, I) * mix(0.8, 1.2, h4);
      vec2 dir = normalize(caida);
      desl = -caida * (1.0 - u) - dir * len * 0.5;
      meio = vec2(len * 0.5 + 1.5, 0.65 + 2.0 + uPx);
      ang = atan(dir.y, dir.x);
      alfa = existe * smoothstep(0.0, 0.15, u) * mix(0.5, 0.8, I);
      par = vec4(len * 0.5, 0.65, 0.0, 0.0);
      forma = 0;
    } else {
      float s = (fase - queda) / (1.0 - queda);
      float r = mix(1.0, mix(2.5, 6.0, I) * mix(0.8, 1.2, h4), sqrt(s));
      meio = vec2(r + 2.5, r * 0.62 + 2.5);
      alfa = existe * pow(1.0 - s, 1.5) * mix(0.4, 0.75, I);
      par = vec4(r, 0.55, 0.0, 0.0);
      forma = 1;
    }
  } else if (tipo == 1) {
    float queda = 0.86;
    vec2 caida = vec2(uVento.x * 230.0, max(50.0, 120.0 + uVento.y * 80.0));
    float r = mix(1.2, 2.6, h4) * mix(0.9, 1.15, I);
    float bal = sin(uTempo * mix(0.9, 1.7, h5) + h1 * 6.2832) * mix(3.0, 9.0, h2);
    float u = min(fase / queda, 1.0);
    desl = -caida * (1.0 - u) + vec2(bal * (1.0 - u * u), 0.0);
    if (fase < queda) {
      alfa = existe * smoothstep(0.0, 0.08, u) * mix(0.8, 1.0, h2);
    } else {
      float s = (fase - queda) / (1.0 - queda);
      r *= 1.0 - 0.35 * s;
      alfa = existe * (1.0 - s) * 0.8;
    }
    meio = vec2(r + 1.0 + uPx);
    par = vec4(r, 0.0, 0.0, 0.0);
    forma = 2;
  } else if (tipo == 2) {
    float t = fase;
    float sobe = mix(90.0, 190.0, h4);
    desl = vec2(uVento.x * 200.0 * t + sin(t * 4.0 + h1 * 6.2832) * 9.0 + sin(t * 11.0 + h5 * 6.2832) * 3.0,
                -sobe * t + uVento.y * 110.0 * t);
    float r = mix(1.0, 1.9, h5) * (1.0 - 0.45 * t);
    float halo = mix(2.6, 4.6, uNoite);
    meio = vec2(r * halo + uPx);
    float pisca = 0.72 + 0.28 * sin(uTempo * mix(12.0, 20.0, h2) + h1 * 40.0);
    alfa = existe * smoothstep(0.0, 0.08, t) * (1.0 - t * t) * pisca;
    // Nasce laranja-claro, esfria para laranja e termina vermelho-escuro (brasa, não vaga-lume).
    cor = mix(mix(vec3(1.0, 0.74, 0.36), vec3(1.0, 0.47, 0.13), smoothstep(0.0, 0.4, t)), vec3(0.78, 0.2, 0.06), smoothstep(0.4, 1.0, t));
    par = vec4(r, halo, 0.0, 0.0);
    forma = 3;
  } else if (tipo == 3) {
    float t = fase;
    vec2 dirV = forca > 0.04 ? uVento / forca : vec2(0.0, 1.0);
    vec2 perp = vec2(-dirV.y, dirV.x);
    float D = mix(70.0, 460.0, forca) * mix(0.8, 1.2, h4);
    float laco = sin(t * 6.2832 * mix(1.0, 2.2, h5) + h1 * 6.2832) * mix(10.0, 24.0, h3);
    desl = dirV * (t - 0.5) * D + perp * laco + vec2(0.0, (t - 0.5) * 50.0 * (1.0 - forca));
    float giro = (h5 > 0.5 ? 1.0 : -1.0) * mix(1.2, 3.5, h2) * (0.5 + forca);
    ang = h1 * 6.2832 + uTempo * giro;
    float vira = cos(uTempo * mix(2.0, 4.5, h3) + h4 * 6.2832);
    float hl = mix(4.2, 6.8, h4);
    meio = vec2(hl + 3.0, hl * 0.6 + 1.5 + uPx);
    par = vec4(hl, hl * 0.42 * (0.3 + 0.7 * abs(vira)), vira, 0.0);
    alfa = existe * smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.88, 1.0, t));
    int q = int(h3 * 4.0);
    cor = q == 0 ? vec3(0.70, 0.45, 0.24) : q == 1 ? vec3(0.78, 0.59, 0.29) : q == 2 ? vec3(0.55, 0.40, 0.22) : vec3(0.60, 0.56, 0.31);
    forma = 4;
  } else if (tipo == 4) {
    float queda = 0.9;
    vec2 caida = vec2(uVento.x * 200.0, max(35.0, 85.0 + uVento.y * 60.0));
    float bal = sin(uTempo * mix(0.7, 1.4, h5) + h1 * 6.2832) * mix(4.0, 11.0, h2);
    float u = min(fase / queda, 1.0);
    desl = -caida * (1.0 - u) + vec2(bal * (1.0 - u), 0.0);
    ang = h4 * 6.2832 + uTempo * mix(-2.0, 2.0, h3) * (1.0 - u);
    float tam = mix(0.8, 1.8, h4);
    meio = vec2(tam * 1.4 + 1.5 + uPx, tam + 1.5 + uPx);
    par = vec4(tam * 1.4, tam * mix(0.45, 0.8, h5), 0.0, 0.0);
    float s = fase < queda ? 0.0 : (fase - queda) / (1.0 - queda);
    alfa = existe * smoothstep(0.0, 0.08, u) * (1.0 - s) * mix(0.55, 0.85, h2);
    float g = mix(0.52, 0.8, h3);
    cor = h5 > 0.94 ? vec3(0.7, 0.52, 0.42) : vec3(g, g * 0.97, g * 0.93);
    forma = 5;
  } else if (tipo == 6) {
    // Areia: o grão corre deitado no rumo do vento, rente ao chão, aos pulos; em cada passada, um tom do barro.
    float t = fase;
    vec2 dirV = forca > 0.04 ? uVento / forca : vec2(1.0, 0.0);
    vec2 perp = vec2(-dirV.y, dirV.x);
    float D = mix(90.0, 420.0, forca) * mix(0.75, 1.25, h4);
    float pulo = abs(sin(t * 3.1416 * mix(1.0, 2.6, h5))) * mix(2.0, 9.0, h3);
    desl = dirV * (t - 0.5) * D + perp * sin(t * 5.0 + h1 * 6.2832) * 4.0 - vec2(0.0, pulo);
    float len = mix(2.0, 15.0, forca * h4);
    ang = atan(dirV.y, dirV.x);
    meio = vec2(len * 0.5 + 1.5, 0.5 + 1.0 + uPx);
    par = vec4(len * 0.5, mix(0.35, 0.65, h5), 0.0, 0.0);
    alfa = existe * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.0, t)) * mix(0.35, 0.8, h2);
    vec3 barro = uGas.w > 0.5 ? uGas.rgb : vec3(0.77, 0.6, 0.38);
    cor = min(barro * mix(0.72, 1.22, h3), vec3(1.0));
    forma = 7;
  } else {
    // Fumaça: um novelo escuro que sobe devagar, cresce e vai com o vento.
    float t = fase;
    float g = mix(0.16, 0.26, h2);
    cor = vec3(g, g * 0.97, g * 0.95);
    // Tingida, ela é GÁS: o novelo é largo, quase não sobe e fica rente ao chão, um por cima do outro.
    // Cada um num tom da cor (um pouco mais claro ou mais escuro), para a nuvem não ficar chapada.
    float gas = 0.0;
    float tom = mix(0.78, 1.06, h2);
    if (vDoPincel > 0.5) {
      if (uGasDoPincel > 0.5) {
        vec4 c = textureLod(uPincelDaCor, (L - uCaixaDoPincel.xy) * uCaixaDoPincel.zw, 0.0);
        if (c.a > 0.004) {
          gas = clamp(c.a / max(pin, 0.004), 0.0, 1.0);
          cor = mix(cor, min(c.rgb / c.a * tom, vec3(1.0)), gas);
        }
      }
    } else if (uGas.w > 0.5) {
      gas = 1.0;
      cor = min(uGas.rgb * tom, vec3(1.0));
    }
    float sobe = mix(mix(50.0, 110.0, h4), mix(6.0, 22.0, h4), gas);
    desl = vec2(uVento.x * 160.0 * t + sin(t * 3.0 + h1 * 6.2832) * mix(6.0, 16.0, gas), -sobe * t + uVento.y * 90.0 * t);
    float r = mix(mix(6.0, 10.0, h5) * (1.0 + 1.6 * t), mix(58.0, 96.0, h5) * (1.0 + 0.5 * t), gas);
    meio = vec2(r * 1.3 + uPx);
    alfa = existe * smoothstep(0.0, mix(0.2, 0.35, gas), t) * (1.0 - smoothstep(0.55, 1.0, t)) * mix(0.25, 0.45, I);
    // O gás leva para o pixel o quanto é gás e o pedaço de ruído dele, que escorre devagar.
    par = vec4(r, gas, h1 * 37.0 + uTempo * 0.05, h4 * 41.0);
    forma = 6;
  }
  vec2 local = aPosition * meio;
  vec2 mundo = L + E * (desl + girar(local, ang));
  vLocal = local;
  vMundo = mundo;
  vParam = par;
  vCor = cor;
  vAlfa = alfa;
  vForma = forma;
  if (alfa <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(mundo, 1.0)).xy, 0.0, 1.0);
}
`

export const PIXEL_DAS_PARTICULAS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec2 vMundo;
in vec4 vParam;
in vec3 vCor;
in float vAlfa;
in float vDoPincel;
in float vNaCaverna;
flat in int vForma;
uniform vec2 uMundo;
uniform vec4 uGrade;
uniform float uNoite;
uniform vec4 uCaixaDoPincel;
uniform sampler2D uPincel;
uniform sampler2D uSeco;
uniform sampler2D uAr;
out vec4 finalColor;
float acaso(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acaso(i), acaso(i + vec2(1.0, 0.0)), f.x), mix(acaso(i + vec2(0.0, 1.0)), acaso(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 m = vMundo / uMundo;
  float fora = (m.x < 0.0 || m.y < 0.0 || m.x > 1.0 || m.y > 1.0) ? 1.0 : 0.0;
  vec2 mc = clamp(m, 0.0, 1.0);
  // Brasas e fumaça usam o abrigo do ar (entram pela porta aberta); o resto, o seco.
  vec4 seco = texture(uSeco, mc);
  float abrigo = (vForma == 3 || vForma == 6) ? texture(uAr, mc).a : seco.r;
  float a = vAlfa * (1.0 - abrigo) * (1.0 - clamp(seco.a - seco.r, 0.0, 1.0) * (1.0 - vNaCaverna)) * (1.0 - fora);
  if (vDoPincel > 0.5) a *= smoothstep(0.02, 0.3, texture(uPincel, (vMundo - uCaixaDoPincel.xy) * uCaixaDoPincel.zw).a);
  float aa = uGrade.w;
  vec3 prem;
  float al;
  if (vForma == 0) {
    float hl = vParam.x, hw = vParam.y;
    float y = abs(vLocal.y), x = vLocal.x;
    float nucleo = 1.0 - smoothstep(hw - aa * 0.5, hw + aa, y);
    float borda = max((1.0 - smoothstep(hw + 0.8, hw + 1.8 + aa, y)) - nucleo, 0.0);
    float aoLongo = smoothstep(-hl, hl * 0.5, x) * (1.0 - smoothstep(hl - aa, hl + aa, x));
    float c1 = nucleo * 0.9, c2 = borda * 0.28 * (1.0 - uNoite);
    prem = (vec3(0.86, 0.91, 0.98) * c1 + vec3(0.28, 0.34, 0.44) * c2) * aoLongo;
    al = (c1 + c2) * aoLongo;
  } else if (vForma == 1) {
    float d = length(vLocal / vec2(1.0, 0.62));
    float r = vParam.x, th = vParam.y;
    float anel = 1.0 - smoothstep(th - aa * 0.5, th + aa, abs(d - r));
    float sombra = max((1.0 - smoothstep(th, th + 1.4 + aa, abs(d - r - 0.9))) * (1.0 - uNoite) * 0.3 - anel, 0.0);
    prem = vec3(0.88, 0.92, 0.98) * anel * 0.9 + vec3(0.28, 0.34, 0.44) * sombra;
    al = anel * 0.9 + sombra;
  } else if (vForma == 2) {
    float d = length(vLocal), r = vParam.x;
    float c = 1.0 - smoothstep(r - aa, r + aa, d);
    prem = mix(vec3(0.98, 0.99, 1.0), vec3(0.72, 0.78, 0.88), smoothstep(r * 0.25, r, d)) * c;
    al = c;
  } else if (vForma == 3) {
    float d = length(vLocal), r = vParam.x;
    float nucleo = 1.0 - smoothstep(r * 0.55, r + aa, d);
    float brilho = exp(-(d * d) / (r * r * vParam.y * 0.9));
    float g = mix(0.25, 0.85, uNoite);
    vec3 c = mix(vCor * vec3(1.0, 0.68, 0.46), vCor, uNoite);
    prem = c * (nucleo + brilho * g);
    // De dia a brasa é pintada por cima (contraste no chão claro); à noite ela soma luz, mas não ilumina nada.
    al = (nucleo + brilho * 0.3 * g) * (1.0 - mix(0.2, 0.95, uNoite));
  } else if (vForma == 4) {
    float hl = vParam.x, hw = vParam.y, x = vLocal.x, y = vLocal.y;
    float perfil = hw * pow(max(0.0, 1.0 - (x * x) / (hl * hl)), 0.75);
    float dentro = 1.0 - smoothstep(-aa, aa, abs(y) - perfil);
    float cabo = (1.0 - smoothstep(0.35, 0.35 + aa, abs(y))) * step(-hl - 2.2, x) * step(x, -hl + 0.5);
    float c = max(dentro, cabo);
    float nervura = 1.0 - smoothstep(0.25, 0.25 + aa, abs(y));
    float beira = smoothstep(-0.9, -0.1, abs(y) - perfil);
    vec3 base = vCor * (vParam.z < 0.0 ? 0.84 : 1.0) * (y > 0.0 ? 1.06 : 0.94);
    vec3 escuro = vCor * 0.6;
    vec3 cor = mix(base, escuro, max(nervura * 0.7 * dentro, beira * 0.8));
    cor = mix(cor, escuro, cabo * (1.0 - dentro));
    prem = cor * c;
    al = c;
  } else if (vForma == 5) {
    // Floco de cinza: um losango torto de beira macia.
    vec2 q = abs(vLocal) / vParam.xy;
    float d = (q.x + q.y * 1.15 - 1.0) * min(vParam.x, vParam.y);
    float c = 1.0 - smoothstep(-aa * 1.5, aa * 1.5, d);
    prem = vCor * c;
    al = c;
  } else if (vForma == 7) {
    float c = (1.0 - smoothstep(vParam.y - aa * 0.5, vParam.y + aa, abs(vLocal.y))) * smoothstep(-vParam.x - aa, vParam.x * 0.4, vLocal.x) * (1.0 - smoothstep(vParam.x - aa, vParam.x + aa, vLocal.x));
    prem = vCor * c;
    al = c;
  } else {
    float d = length(vLocal) / max(vParam.x, 0.001);
    float c = pow(max(0.0, 1.0 - d), 1.6);
    if (vParam.y > 0.0) {
      // Gás: a borda rasga e o miolo tem falhas, para a nuvem não ler como bolinha.
      vec2 q = vLocal / max(vParam.x, 0.001) * 2.1 + vParam.zw;
      float n = ruido(q) * 0.62 + ruido(q * 2.3 + 5.1) * 0.38;
      float nuvem = smoothstep(1.0, 0.1, d + (n - 0.5) * 1.5) * (1.0 - smoothstep(0.85, 1.25, d)) * mix(0.45, 1.0, n);
      c = mix(c, nuvem, vParam.y);
    }
    prem = vCor * c;
    al = c;
  }
  // À noite: chuva e neve pegam a pouca luz; folha escurece mais; cinza e fumaça ficam no meio.
  if (vForma != 3) prem *= vForma <= 2 ? mix(1.0, 0.72, uNoite) : vForma >= 5 ? mix(1.0, 0.78, uNoite) : mix(1.0, 0.5, uNoite);
  finalColor = vec4(prem, al) * a;
}
`

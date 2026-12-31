/**
 * O QUE SÓ A MINIATURA TEM (31/12/2026): a cidadezinha pintada por código e, em GLSL, a luz, a névoa e o que cai, que no mapa são do Ambiente e da
 * tinta da cena. O céu e o véu são os do mapa (`pixi/atmosfera/glsl.ts`).
 */

/** A cidade da miniatura, em casas. */
export const CIDADE = { largura: 44, altura: 33 } as const
const PX_POR_CASA = 7
const TELHADOS = ['#a9583d', '#8d6b4b', '#6f7b88', '#b27e4c', '#94503f'] as const
const LOTE = 5.4
const RUAS_EM_X = [3, 6] as const
const RUA_EM_Y = 3

const acaso = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function tela(): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas')
  canvas.width = CIDADE.largura * PX_POR_CASA
  canvas.height = CIDADE.altura * PX_POR_CASA
  const g = canvas.getContext('2d')
  g?.scale(PX_POR_CASA, PX_POR_CASA)
  return g
}

/** `cor` = a cidade de dia; `altos` = vermelho nos telhados (saem da névoa), verde nas janelas acesas. */
export function pintarCidade(): { readonly cor: HTMLCanvasElement; readonly altos: HTMLCanvasElement } | null {
  const [g, a] = [tela(), tela()]
  if (g === null || a === null) return null
  g.fillStyle = '#93906f'
  g.fillRect(0, 0, CIDADE.largura, CIDADE.altura)
  for (let i = 0; i < 90; i += 1) {
    g.fillStyle = i % 3 === 0 ? '#7f8a5c' : '#9f9a78'
    g.beginPath()
    g.ellipse(acaso(i, 1) * CIDADE.largura, acaso(i, 2) * CIDADE.altura, 0.6 + acaso(i, 3) * 2.2, 0.4 + acaso(i, 4) * 1.3, acaso(i, 5) * 3, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#c0b598'
  for (const coluna of RUAS_EM_X) g.fillRect(coluna * LOTE - 1.1, 0, 2.2, CIDADE.altura)
  g.fillRect(0, RUA_EM_Y * LOTE - 1.2, CIDADE.largura, 2.4)
  a.fillStyle = '#000'
  a.fillRect(0, 0, CIDADE.largura, CIDADE.altura)

  for (let linha = 0; linha * LOTE < CIDADE.altura; linha += 1) {
    for (let coluna = 0; coluna * LOTE < CIDADE.largura; coluna += 1) {
      const sorte = acaso(coluna + 9, linha + 4)
      if (sorte < 0.12) continue
      const [w, h] = [2.7 + acaso(coluna, linha + 20) * 0.9, 2.5 + acaso(coluna + 30, linha) * 0.9]
      const [x, y] = [coluna * LOTE + 1.3 + acaso(linha, coluna) * 0.4, linha * LOTE + 1.3 + acaso(coluna, linha) * 0.3]
      casa(g, a, { x, y, w, h, cor: TELHADOS[Math.floor(sorte * 97) % TELHADOS.length], deitada: w > h })
    }
  }
  torre(g, a, RUAS_EM_X[0] * LOTE + 3.4, RUA_EM_Y * LOTE - 3.2)
  return { cor: g.canvas, altos: a.canvas }
}

function casa(g: CanvasRenderingContext2D, a: CanvasRenderingContext2D, { x, y, w, h, cor, deitada }: { x: number; y: number; w: number; h: number; cor: string; deitada: boolean }): void {
  g.fillStyle = 'rgba(40, 34, 30, 0.34)'
  g.fillRect(x + 0.45, y + 0.5, w, h)
  g.fillStyle = cor
  g.fillRect(x, y, w, h)
  g.fillStyle = 'rgba(28, 18, 14, 0.24)'
  if (deitada) g.fillRect(x, y + h / 2, w, h / 2)
  else g.fillRect(x + w / 2, y, w / 2, h)
  g.fillStyle = 'rgba(255, 240, 214, 0.32)'
  if (deitada) g.fillRect(x, y + h / 2 - 0.12, w, 0.2)
  else g.fillRect(x + w / 2 - 0.12, y, 0.2, h)
  a.fillStyle = '#f00'
  a.fillRect(x, y, w, h)
  luz(a, x + w * 0.3, y + h + 0.12)
  if (acaso(x, y) > 0.4) luz(a, x + w + 0.12, y + h * 0.6)
}

function torre(g: CanvasRenderingContext2D, a: CanvasRenderingContext2D, x: number, y: number): void {
  const disco = (tinta: string, raio: number, dx = 0, dy = 0): void => {
    g.fillStyle = tinta
    g.beginPath()
    g.arc(x + dx, y + dy, raio, 0, Math.PI * 2)
    g.fill()
  }
  disco('rgba(40, 34, 30, 0.4)', 1.9, 0.9, 1)
  disco('#c9c2b2', 1.9)
  disco('#59606e', 1.45)
  disco('#7b8494', 0.7, -0.3, -0.3)
  a.fillStyle = '#f00'
  a.beginPath()
  a.arc(x, y, 1.9, 0, Math.PI * 2)
  a.fill()
  luz(a, x, y + 2)
}

function luz(a: CanvasRenderingContext2D, x: number, y: number): void {
  const brilho = a.createRadialGradient(x, y, 0, x, y, 1.1)
  brilho.addColorStop(0, 'rgba(0, 255, 0, 1)')
  brilho.addColorStop(0.3, 'rgba(0, 255, 0, 0.55)')
  brilho.addColorStop(1, 'rgba(0, 255, 0, 0)')
  a.globalCompositeOperation = 'lighter'
  a.fillStyle = brilho
  a.fillRect(x - 1.1, y - 1.1, 2.2, 2.2)
  a.globalCompositeOperation = 'source-over'
}

export const VERTICE_DA_MINIATURA = `#version 300 es
in vec2 aPosition;
out vec2 vTela;
void main() { vTela = aPosition; gl_Position = vec4(aPosition.x * 2.0 - 1.0, 1.0 - aPosition.y * 2.0, 0.0, 1.0); }
`

const COMUM = `#version 300 es
precision highp float;
in vec2 vTela;
uniform sampler2D uRuido;
uniform float uTempo;
// a névoa: cor e quanto dela
uniform vec4 uNevoa;
// a altura dela (0 no chão, 1 na cintura, 2 por cima), as janelas acesas, a neve no chão
uniform vec3 uBruma;
out vec4 finalColor;
float bruma() {
  float n = texture(uRuido, vTela * vec2(0.5, 0.36) + vec2(uTempo * 0.008, 0.2)).r * 0.6 + texture(uRuido, vTela * 1.2 - vec2(uTempo * 0.012, 0.0)).g * 0.4;
  return uNevoa.a * smoothstep(0.6 - 0.42 * uNevoa.a, 0.74, n);
}
`

/** A cidade com a cor da luz, as janelas acesas, a neve no chão e a névoa que fica embaixo dos telhados. */
export const PIXEL_DA_CIDADE = `${COMUM}
uniform sampler2D uCidade;
uniform sampler2D uAltos;
uniform vec4 uLuz;
void main() {
  vec3 cor = texture(uCidade, vTela).rgb;
  vec2 altos = texture(uAltos, vTela).rg;
  cor = mix(cor, vec3(0.93, 0.95, 0.97), uBruma.z * (0.5 + 0.3 * altos.r));
  cor *= mix(vec3(1.0), uLuz.rgb, uLuz.a);
  if (uBruma.x < 1.5) cor = mix(cor, uNevoa.rgb, bruma() * 0.92 * (1.0 - altos.r * (0.3 + 0.62 * uBruma.x)));
  cor += uBruma.y * altos.g * vec3(1.0, 0.7, 0.32);
  finalColor = vec4(cor, 1.0);
}
`

/** O que cai, a névoa que passa por cima de tudo e o risco do raio. */
export const PIXEL_DO_QUE_CAI = `${COMUM}
uniform float uAspecto;
uniform vec2 uVento;
// chuva, neve, cinzas, areia
uniform vec4 uCai;
// brasas, força do raio, semente do raio
uniform vec3 uMais;
float acaso(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec4 sobre(vec3 tom, float a, vec4 baixo) { return vec4(tom * a, a) + baixo * (1.0 - a); }
// Riscos ao longo do rumo: quantos cabem de lado, quantos no comprido, a velocidade, quanto cobre e a grossura.
float riscos(vec2 p, vec2 rumo, vec2 quantos, float vel, float cobre, float grosso) {
  vec2 g = vec2(dot(p, vec2(-rumo.y, rumo.x)) * quantos.x, 0.0);
  float coluna = floor(g.x);
  g.y = dot(p, rumo) * quantos.y - uTempo * vel * (0.8 + 0.5 * acaso(vec2(coluna, 3.0))) + acaso(vec2(coluna, 7.0)) * 9.0;
  float h = acaso(vec2(coluna, floor(g.y)));
  vec2 f = fract(g) - 0.5;
  return step(1.0 - cobre, h) * smoothstep(grosso, grosso * 0.3, abs(f.x - (h - 0.5) * 0.4)) * smoothstep(0.42, 0.18, abs(f.y));
}
void main() {
  vec2 p = vTela * vec2(uAspecto, 1.0);
  float forca = length(uVento);
  vec2 deitado = forca > 0.04 ? uVento / forca : vec2(1.0, 0.0);
  vec2 rumo = normalize(vec2(0.0, 1.0) * (1.0 - forca * 0.75) + deitado * forca * 1.2 + vec2(0.0, 0.001));
  vec4 cor = vec4(0.0);
  if (uCai.x > 0.0) cor = sobre(vec3(0.8, 0.85, 0.96), 0.62 * riscos(p, rumo, vec2(30.0, 4.0), 7.0, uCai.x * 0.75, 0.2), cor);
  if (uCai.y > 0.0) {
    vec2 alongado = mix(vec2(16.0, 16.0), vec2(22.0, 7.0), forca);
    cor = sobre(vec3(0.97, 0.98, 1.0), 0.9 * riscos(p, rumo, alongado, 2.2 + forca * 7.0, uCai.y * 0.6, 0.3), cor);
    cor = sobre(vec3(0.97, 0.98, 1.0), 0.7 * riscos(p + 3.7, rumo, alongado * 1.7, 3.0 + forca * 9.0, uCai.y * 0.55, 0.3), cor);
  }
  if (uCai.z > 0.0) {
    cor = sobre(vec3(0.72, 0.69, 0.66), 0.7 * riscos(p, rumo, vec2(17.0, 15.0), 1.6, uCai.z * 0.4, 0.26), cor);
    cor = sobre(vec3(0.12, 0.1, 0.1), 0.75 * riscos(p + 5.1, rumo, vec2(21.0, 19.0), 2.2, uCai.z * 0.4, 0.26), cor);
  }
  if (uCai.w > 0.0) cor = sobre(vec3(0.93, 0.76, 0.5), 0.5 * riscos(p, deitado, vec2(34.0, 2.2), 5.0, uCai.w * 0.75, 0.24), cor);
  if (uMais.x > 0.0) cor = sobre(vec3(1.0, 0.56, 0.18), riscos(p + 1.9, -rumo, vec2(13.0, 12.0), 1.3, uMais.x * 0.45, 0.2), cor);
  if (uBruma.x > 1.5) cor = sobre(uNevoa.rgb, bruma() * 0.62, cor);
  if (uMais.y > 0.0 && vTela.y < 0.62) {
    float torto = (texture(uRuido, vec2(vTela.y * 0.42 + uMais.z, uMais.z)).r - 0.5) * 0.5 + (texture(uRuido, vec2(vTela.y * 1.9, uMais.z + 0.3)).g - 0.5) * 0.12;
    float d = abs(vTela.x - (0.34 + 0.4 * fract(uMais.z * 5.0) + torto)) * uAspecto;
    cor.rgb += uMais.y * (vec3(0.52, 0.36, 1.0) * exp(-d * 26.0) * 0.8 + vec3(1.0) * smoothstep(0.022, 0.006, d));
  }
  finalColor = cor;
}
`

/** Arredonda os cantos: apaga o que passa deles. */
export const PIXEL_DOS_CANTOS = `#version 300 es
precision highp float;
in vec2 vTela;
// largura, altura e raio do canto, em px
uniform vec3 uCanto;
out vec4 finalColor;
void main() {
  vec2 q = abs(vTela - 0.5) * uCanto.xy - uCanto.xy * 0.5 + uCanto.z;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCanto.z;
  finalColor = vec4(clamp(0.5 - d, 0.0, 1.0));
}
`

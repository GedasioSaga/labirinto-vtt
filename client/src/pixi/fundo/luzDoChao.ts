/**
 * O CHÃO DOS FUNDOS SEM LADRILHO (27/12/2026): a luz que a duna, a neve e o recife dividem, e o sorteio de peça solta (pinheiro,
 * pedra, coral) feito no pixel da tela. A peça sai da posição no mapa, então fica nítida em qualquer zoom e não gasta textura.
 */

/** Passo 2 do chão: r = a luz do barranco; g = a sombra que ele joga; b = a altura; a = o segundo canal da altura, como veio. */
export const LUZ_DO_CHAO = `#version 300 es
precision highp float;
in vec2 vU;
out vec4 finalColor;
uniform sampler2D uAltura;
const float TEXEL = 1.0 / 2048.0;
const vec2 SOL = vec2(-0.62, -0.78);
float le(vec2 u, float l) { return textureLod(uAltura, u, l).r; }
void main() {
  vec2 aqui = textureLod(uAltura, vU, 0.0).rg;
  float fino = le(vU - SOL * TEXEL * 1.2, 0.0) - le(vU + SOL * TEXEL * 1.2, 0.0);
  float medio = le(vU - SOL * TEXEL * 5.0, 1.5) - le(vU + SOL * TEXEL * 5.0, 1.5);
  float s = fino * 13.0 + medio * 4.5;
  float tapa = 0.0;
  for (int i = 1; i <= 16; i++) {
    float d = TEXEL * float(i) * 2.2;
    tapa = max(tapa, (le(vU + SOL * d, float(i) * 0.12) - aqui.r - d * 9.0) * (1.0 - float(i) / 20.0));
  }
  finalColor = clamp(vec4(0.5 + 0.5 * s / (1.0 + abs(s)), smoothstep(0.0, 0.16, tapa), aqui.r * 0.8, aqui.g), 0.0, 1.0);
}
`

/**
 * Entra depois da câmera. `dentro` = o lugar no mapa, de -0,5 a 0,5 (fora disso, a margem): é ele que põe o bosque de um lado só
 * e o lago num canto só, em mapa de qualquer tamanho.
 */
export const PECAS_NO_PIXEL = `
precision highp int;
const vec2 SOL = vec2(-0.62, -0.78);
uint embaralha(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec4 sorte(ivec2 c, uint s) {
  uint a = embaralha(uint(c.x) * 73856093u ^ embaralha(uint(c.y) * 19349663u ^ (s * 2654435761u + 5u))), b = embaralha(a + 17u);
  return vec4(float(a & 0xffffu), float(a >> 16), float(b & 0xffffu), float(b >> 16)) / 65535.0;
}
// O ruído lido bem borrado, sem a quina do ponto da textura: a marca do vento e a ondinha da areia dobram por ele.
float mole(sampler2D t, vec2 u, float lado, float l) {
  float n = lado / exp2(l);
  vec2 p = u * n - 0.5, i = floor(p), f = p - i;
  return textureLod(t, (i + 0.5 + f * f * f * (f * (f * 6.0 - 15.0) + 10.0)) / n, l).r - 0.5;
}
// Correndo com o veículo, o mapa vai e volta: o bosque e o lago passam de novo, em vez de ficarem para trás para sempre.
vec2 dentro(vec2 b) {
  vec2 m = b * uLente.y / uMedida.w;
  return uVida.z > 0.5 ? 0.75 - abs(mod(m + 0.75, 3.0) - 1.5) : m;
}
`

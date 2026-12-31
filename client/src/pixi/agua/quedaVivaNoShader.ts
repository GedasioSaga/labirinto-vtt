/**
 * A QUEDA DA ÁGUA VIVA no shader da cachoeira (31/12/2026): a quina e o pé tortos, os lados rasgados, a pedra que fura a lâmina e a névoa
 * que sobe do pé, como no protótipo do relevo. `beira` e `nevoa` de 0 a 1; no 0 a queda sai a de sempre. Precisa do `R`, do `desce` e do
 * `sobre` do shader dela.
 */
export const QUEDA_VIVA_NO_SHADER = `// Quanto a quina (x) e o pé (y) saem do lugar aqui, em u: até uns 0,35 de casa.
vec2 beiraQuebrada(float uu, float beira) {
  float quina = clamp((R(vec2(uu / 26.0 + 3.3, 1.7)).r - 0.5) * 1.7, -0.5, 0.5) * 24.0 + (R(vec2(uu / 9.0, 5.1)).g - 0.5) * 9.0;
  float pe = clamp((R(vec2(uu / 21.0 + 8.1, 4.4)).b - 0.5) * 1.7, -0.5, 0.5) * 26.0 + (R(vec2(uu / 7.0 + 2.0, 6.3)).a - 0.5) * 9.0;
  return vec2(quina, pe) * beira;
}

// Quanto cada lado entra (na conta de 0 a 1 da largura): um canto que não anda e um rasgo que desce com a água.
float ladoRasgado(float f, float uu, float anda, float beira) {
  float lado = sign(uu) * 3.0;
  return ((R(vec2(f / 30.0 + 1.3, lado + 1.5)).g - 0.5) * 0.55 + (R(vec2((f - anda) / 40.0, lado + 0.5)).b - 0.5) * 0.35 - 0.1) * beira;
}

// A pedra que fura a lâmina no meio da queda. x = a pedra, y = a espuma que bate em volta dela.
vec2 pedraNaQueda(float f, float uu, float H, float beira) {
  float n = R(vec2(uu / 24.0 + 9.3, f / 30.0 + 2.6)).b + (R(vec2(uu / 9.0, f / 11.0)).a - 0.5) * 0.1;
  float onde = smoothstep(0.1, 0.24, f / H) * desce(0.7, 0.9, f / H) * smoothstep(0.15, 0.6, beira);
  return vec2(smoothstep(0.66, 0.8, n) * 0.8, smoothstep(0.56, 0.67, n)) * onde;
}

// A névoa do pé: duas nuvens que sobem devagar, uma por dentro da outra. d: do pé, para baixo (u).
float nevoaDoPe(float d, float uu, float W, vec2 w, float t) {
  float longe = length(vec2(uu / (W + 27.0), (d - 2.0) / (d < 2.0 ? 34.0 : 40.0)));
  float nuvem = R((w + vec2(t * 3.5, t * 6.0)) / 30.0 + 2.0).g * 0.6 + R((w + vec2(-t * 2.5, t * 9.0)) / 15.0 + 7.0).b * 0.4;
  return desce(0.12, 1.0, longe + (nuvem - 0.5) * 0.9) * (0.45 + 0.55 * smoothstep(0.35, 0.62, nuvem));
}

// A água caindo como no protótipo: fios brancos por cima do fundo escuro, mais cheios na quina e no pé.
vec3 fiosDaQueda(float f, float uu, float H, float t, vec3 base) {
  float fr = clamp(f / H, 0.0, 1.0);
  float mv = sqrt(max(f, 0.0) + 12.0) * 11.0 - t * 150.0;
  float fio = (R(vec2(uu / 11.8, mv / 95.0) + 1.3).r - 0.5) * 1.7 + (R(vec2(uu / 4.4, mv / 52.0) + 4.1).g - 0.5) * 1.05;
  float claro = clamp(0.5 + fio * 1.2 + desce(0.0, 0.14, fr) * 0.25 + smoothstep(0.62, 1.0, fr) * 0.35, 0.0, 1.0);
  return mix(base * vec3(0.49, 0.65, 0.72), vec3(0.925, 0.972, 0.965), claro);
}

`

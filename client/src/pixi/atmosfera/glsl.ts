/**
 * O CÉU E O VÉU DA ATMOSFERA (31/12/2026), em GLSL 300 es. O MESMO texto desenha o mapa (`ceuEVeu.ts`) e as miniaturas do cartão
 * (`miniaturas.ts`): a miniatura mostra o que o clique faz.
 *
 * - O CÉU multiplica o que está embaixo: a sombra das nuvens escurece; o clarão, o sol, os fachos e as meias-luas do eclipse clareiam. Preto
 *   vezes qualquer coisa é preto: nada disto mostra o que a jogadora não vê.
 * - O VÉU cobre: a massa de nuvem e a fumaça nas beiras da vista, o ar cheio de neve ou de areia, a aurora, a vinheta e a geada. O meio da
 *   tela fica quase limpo.
 *
 * O pedaço do céu que acende com o raio é um ponto da TELA (`uFoco`), nunca o lugar do raio: esse só vem em `uRaio`, a quem o vê.
 */

export const VERTICE_DO_CEU = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uVista;
out vec2 vPos;
void main() {
  vPos = uVista.xy + aPosition * uVista.zw;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(vPos, 1.0)).xy, 0.0, 1.0);
}
`

const COMUM = `#version 300 es
precision highp float;
in vec2 vPos;
// a vista em px de mundo (x, y, largura, altura)
uniform vec4 uVista;
uniform vec2 uMapa;
uniform float uGrade;
uniform float uTempo;
// o quanto cada camada de nuvem já andou, em ladrilhos (0 a 1)
uniform vec4 uDeriva;
uniform vec2 uVento;
// cor da luz, força dela
uniform vec4 uLuz;
// nuvens, tamanho, massa nas beiras, clarão de agora
uniform vec4 uNuvens;
// fachos, aurora, sol, eclipse
uniform vec4 uLuzes;
// geada, fumaça alta, quanto a casa protege, quanto esta tela está abafada
uniform vec4 uResto;
uniform vec4 uBranco;
uniform vec4 uVinheta;
// onde o céu acende, em fração da tela
uniform vec2 uFoco;
// o raio que esta tela vê: x, y, raio do clarão (px de mundo), força
uniform vec4 uRaio;
uniform sampler2D uRuido;
uniform sampler2D uSeco;
out vec4 finalColor;

vec2 girado(vec2 p) { return vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y); }
float acaso(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }

// De longe o desenho cresce em dobros, para a nuvem não virar chuvisco: o passo de agora e a fração até o próximo.
vec2 passoDaVista() {
  float z = max(0.0, log2(max(uVista.z, uVista.w) / uGrade / 46.0));
  return vec2(exp2(floor(z)), smoothstep(0.35, 1.0, fract(z)));
}
float massa(vec2 casa, float tam) {
  vec2 q = casa / tam;
  float a = texture(uRuido, q + uDeriva.xy).r;
  float b = texture(uRuido, girado(q) * 2.1 + uDeriva.zw + (a - 0.5) * 0.2).g;
  return a * 0.6 + b * 0.4;
}
// x = 1 no seco (casa, coberta, sala só de paredes e caverna); y = 1 só na caverna.
vec2 abrigoEm(vec2 p) {
  vec4 s = texture(uSeco, clamp(p / uMapa, 0.0, 1.0));
  return vec2(s.a, clamp(s.a - s.g, 0.0, 1.0));
}
vec2 daTela(vec2 p) { return (p - uVista.xy) / uVista.zw; }
float remendo(vec2 tela) {
  vec2 d = (tela - uFoco) * vec2(uVista.z / uVista.w, 1.0);
  return exp(-dot(d, d) * 3.2);
}

const vec3 COR_DO_FACHO = vec3(0.92, 0.98, 1.06);
// Quatro fachos por quadra, cada um no seu passo: x = o cone, y = a poça de luz no chão. O mapa pequeno é uma quadra só, com o pé dos fachos fora
// dele; no grande as quadras se repetem, senão quem olha de perto quase nunca veria um.
const vec2 QUADRA_EM_CASAS = vec2(68.0, 46.0);
vec2 fachos(vec2 lugar) {
  vec2 soma = vec2(0.0);
  vec2 quadra = uMapa / max(vec2(1.0), floor(uMapa / (QUADRA_EM_CASAS * uGrade)));
  vec2 qual = floor(lugar / quadra);
  vec2 p = lugar - qual * quadra;
  float vez = uTempo + acaso(qual + 5.3) * 400.0;
  float lado = max(quadra.x, quadra.y);
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 pe = i == 0 ? vec2(-0.06, 0.24) : i == 1 ? vec2(1.06, 0.38) : i == 2 ? vec2(0.3, 1.08) : vec2(0.74, -0.08);
    vec2 alvo = vec2(0.5 + 0.4 * sin(vez * (0.11 + f * 0.017) + f * 2.1), 0.5 + 0.4 * sin(vez * (0.083 + f * 0.013) + f * 1.3 + 0.8));
    vec2 a = pe * quadra, b = alvo * quadra;
    vec2 rumo = normalize(b - a);
    float longe = length(b - a);
    vec2 d = p - a;
    float ao = dot(d, rumo);
    float lateral = abs(d.x * rumo.y - d.y * rumo.x);
    float largo = uGrade * 0.4 + ao * 0.045;
    float cone = smoothstep(largo, largo * 0.2, lateral) * step(0.0, ao) * smoothstep(longe + uGrade * 2.0, longe - uGrade, ao) * mix(1.0, 0.45, clamp(ao / lado, 0.0, 1.0));
    float poca = uGrade * 1.4 + longe * 0.05;
    vec2 q = p - b;
    soma += vec2(cone, smoothstep(poca, poca * 0.55, length(vec2(dot(q, rumo) * 0.72, q.x * rumo.y - q.y * rumo.x))));
  }
  // Entre duas quadras a luz some aos poucos: sem isso o facho acabaria num corte reto. Na borda do mapa ele entra inteiro.
  vec2 deFora = max(step(qual, vec2(0.5)), smoothstep(vec2(0.0), 0.16 * quadra, p));
  vec2 ultima = step(uMapa / quadra - 1.5, qual);
  vec2 deLa = max(ultima, smoothstep(vec2(0.0), 0.16 * quadra, quadra - p));
  return soma * deFora.x * deFora.y * deLa.x * deLa.y;
}
`

export const PIXEL_DO_CEU = `${COMUM}
void main() {
  vec2 casa = vPos / uGrade;
  vec2 tela = daTela(vPos);
  vec2 abrigo = abrigoEm(vPos);
  float fora = (1.0 - abrigo.x * uResto.z) * (1.0 - abrigo.y);
  vec2 passo = passoDaVista();
  vec3 F = vec3(1.0);

  if (uNuvens.x > 0.0) {
    float tam = mix(16.0, 48.0, uNuvens.y) * passo.x;
    float n = mix(massa(casa, tam), massa(casa, tam * 2.0), passo.y);
    float limite = mix(0.66, 0.42, uNuvens.x);
    float sombra = smoothstep(limite - 0.08, limite + 0.1, n) * uNuvens.x * fora;
    F *= mix(vec3(1.0), mix(vec3(0.3, 0.31, 0.38), uLuz.rgb * 0.62, 0.45), sombra * 0.86);
  }
  if (uLuzes.z > 0.0) {
    // O sol baixo: faixas compridas entre as nuvens, atravessadas, que respiram devagar.
    vec2 rumo = vec2(0.86, 0.51);
    float u = dot(casa, vec2(-rumo.y, rumo.x)) / (58.0 * passo.x);
    float faixa = texture(uRuido, vec2(u + uTempo * 0.0011, dot(casa, rumo) / (460.0 * passo.x) + 0.31)).r;
    F *= 1.0 + uLuzes.z * fora * smoothstep(0.42, 0.74, faixa) * vec3(0.95, 0.5, 0.16);
  }
  if (uLuzes.w > 0.0) {
    // As meias-luas que o sol tapado projeta no chão, em cardumes.
    vec2 c = casa / 1.5;
    vec2 i = floor(c);
    float h = acaso(i + 3.7), k = acaso(i.yx + 11.3);
    vec2 d = fract(c) - 0.5 - (vec2(h, k) - 0.5) * 0.42;
    float r = 0.15 + 0.12 * k;
    float lua = smoothstep(r, r * 0.72, length(d)) * smoothstep(r * 0.7, r * 1.02, length(d - vec2(0.5, 0.32) * r));
    float cardume = smoothstep(0.46, 0.62, texture(uRuido, casa / 30.0 + uTempo * 0.0006).g);
    float perto = smoothstep(120.0, 60.0, uVista.z / uGrade);
    F += uLuzes.w * fora * lua * cardume * perto * vec3(1.5, 1.05, 0.62);
  }
  if (uLuzes.x > 0.0) {
    vec2 luz = fachos(vPos);
    F += uLuzes.x * fora * (luz.x * 0.75 + luz.y * 1.7) * COR_DO_FACHO;
  }
  if (uLuzes.y > 0.0) {
    float n = texture(uRuido, casa / (90.0 * passo.x) + uTempo * vec2(0.0021, 0.0013)).r;
    F += uLuzes.y * fora * 0.55 * smoothstep(0.3, 0.75, n) * mix(vec3(0.18, 0.95, 0.55), vec3(0.55, 0.35, 1.0), smoothstep(0.45, 0.85, n));
  }
  if (uNuvens.w > 0.0) F += uNuvens.w * (0.3 + 0.8 * remendo(tela)) * mix(1.0, 0.25, abrigo.x) * (1.0 - abrigo.y) * vec3(0.94, 0.86, 1.12);
  if (uRaio.w > 0.0) {
    float d = length(vPos - uRaio.xy) / uRaio.z;
    F += uRaio.w * exp(-d * d * 2.4) * 0.95 * mix(1.0, 0.3, abrigo.x) * vec3(1.0, 0.9, 1.15);
  }
  // Até 1 escurece com opacidade; acima de 1 clareia com a opacidade que falta (o dobro é o teto da placa).
  float topo = clamp(max(F.r, max(F.g, F.b)) - 1.0, 0.0, 1.0);
  finalColor = vec4(max(F - topo, 0.0), 1.0 - topo);
}
`

export const PIXEL_DO_VEU = `${COMUM}
vec4 sobre(vec4 cima, vec4 baixo) { return cima + baixo * (1.0 - cima.a); }

// Três cortinas: a barra de baixo é nítida, e a luz some para cima em raias.
vec3 cortinas(vec2 q) {
  vec3 soma = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float f = float(k);
    float onda = (texture(uRuido, vec2(q.x * 0.2 + f * 0.37 + uTempo * 0.0032, f * 0.31 + uTempo * 0.0021)).r - 0.5) * 0.85;
    float y = q.y - (0.2 + f * 0.33) - onda;
    float raia = 0.3 + 0.95 * smoothstep(0.25, 0.8, texture(uRuido, vec2(q.x * 1.9 + onda * 0.7 + f * 0.2, uTempo * 0.009 + f * 0.5)).g);
    float corpo = smoothstep(0.035, 0.0, y) * exp(min(y, 0.0) * 5.5);
    soma += corpo * raia * mix(vec3(0.2, 1.0, 0.55), vec3(0.62, 0.3, 1.0), smoothstep(0.02, 0.36, -y)) * (1.0 - f * 0.18);
  }
  return soma;
}

void main() {
  vec2 casa = vPos / uGrade;
  vec2 tela = daTela(vPos);
  float aspecto = uVista.z / uVista.w;
  vec2 abrigo = abrigoEm(vPos);
  float fora = (1.0 - abrigo.x * uResto.z) * (1.0 - abrigo.y);
  float beira = length((tela - 0.5) * vec2(1.0, 1.05)) * 1.42;
  // O céu pesa em cima da tela e nas beiras; o meio é do mapa.
  float peso = max(beira * 0.96, 1.08 - tela.y * 1.95);
  vec2 passo = passoDaVista();
  float forca = length(uVento);
  vec2 rumo = forca > 0.04 ? uVento / forca : vec2(1.0, 0.0);
  float ao = dot(casa, rumo), atravessado = dot(casa, vec2(-rumo.y, rumo.x));
  vec4 cor = vec4(0.0);

  if (uNuvens.z > 0.0) {
    // A massa de nuvem lá no alto, em bolotas: a luz vem de cima e da esquerda, e o clarão acende por dentro.
    float tam = mix(15.0, 30.0, uNuvens.y) * passo.x;
    vec2 q = casa * 0.92 + 41.0;
    float n = massa(q, tam) * 0.72 + texture(uRuido, girado(q) / tam * 4.3 + uDeriva.zw).r * 0.28;
    float m = massa(q - vec2(-0.05, -0.08) * tam, tam) * 0.72 + texture(uRuido, girado(q - vec2(-0.05, -0.08) * tam) / tam * 4.3 + uDeriva.zw).r * 0.28;
    float corpo = smoothstep(0.36, 0.74, n + (peso - 0.74) * 0.66);
    float relevo = clamp(0.5 + (n - m) * 2.3 + (n - 0.54) * 1.1, 0.0, 1.0);
    // Nuvem é cinza com um banho da cor da luz: na cor cheia ela vira copa de árvore roxa.
    vec3 cinza = mix(vec3(dot(uLuz.rgb, vec3(0.3, 0.45, 0.25)) + 0.12), uLuz.rgb, 0.34);
    vec3 tom = mix(cinza * 0.18, cinza * 0.74, relevo * relevo);
    tom += uNuvens.w * remendo(tela) * vec3(0.66, 0.55, 0.98) * (0.45 + 0.75 * relevo);
    float a = corpo * uNuvens.z * 0.92 * fora;
    cor = sobre(vec4(tom * a, a), cor);
  }
  if (uResto.y > 0.0) {
    // A fumaça das chaminés: rolos pretos deitados no vento, com a barriga mais clara.
    float s = 26.0 * passo.x;
    vec2 q = vec2(ao / s * 0.42 - uTempo * 0.0055, atravessado / s * 1.15 + 0.2 * sin(ao / s * 1.4));
    float a0 = texture(uRuido, q).r;
    float n = a0 * 0.62 + texture(uRuido, q * vec2(2.4, 2.1) + vec2(-uTempo * 0.004, a0 * 0.3)).g * 0.38;
    float corpo = smoothstep(0.5, 0.7, n + (peso - 0.62) * 0.3);
    vec3 tom = mix(vec3(0.055, 0.045, 0.035), uLuz.rgb * 0.42, smoothstep(0.72, 0.5, n) * 0.7);
    float a = corpo * uResto.y * mix(0.5, 0.96, smoothstep(0.35, 0.95, peso)) * fora;
    cor = sobre(vec4(tom * a, a), cor);
  }
  if (uBranco.a > 0.0) {
    // O ar cheio: ondas deitadas que passam no vento, com o meio da tela mais ralo.
    float s = 24.0 * passo.x;
    vec2 q = vec2(ao / s * 0.3 - uTempo * (0.05 + 0.16 * forca), atravessado / s * 1.3);
    float a0 = texture(uRuido, q).r;
    float onda = smoothstep(0.32, 0.74, a0 * 0.55 + texture(uRuido, q * vec2(1.7, 2.6) + vec2(-uTempo * 0.11 * (0.4 + forca), a0 * 0.25)).g * 0.45);
    float a = uBranco.a * (0.2 + 0.62 * onda) * mix(0.55, 1.0, smoothstep(0.2, 0.95, beira)) * fora;
    vec3 tom = uBranco.rgb * mix(0.9, 1.04, onda);
    cor = sobre(vec4(min(tom, vec3(1.0)) * a, a), cor);
  }
  if (uLuzes.x > 0.0) {
    vec2 luz = fachos(vPos);
    cor.rgb += uLuzes.x * fora * (luz.x * 0.13 + luz.y * 0.16) * COR_DO_FACHO;
  }
  if (uLuzes.y > 0.0) cor.rgb += uLuzes.y * 0.46 * cortinas(vec2(tela.x * aspecto, tela.y)) * fora;
  if (uNuvens.w > 0.0) cor.rgb += uNuvens.w * (0.03 + 0.12 * remendo(tela)) * vec3(0.72, 0.6, 1.0) * (1.0 - abrigo.y) * mix(1.0, 0.25, abrigo.x);
  cor *= 1.0 - uResto.w;

  if (uVinheta.a > 0.0) {
    float a = uVinheta.a * smoothstep(0.5, 1.12, beira) * 0.9 * (1.0 - uResto.w);
    cor = sobre(vec4(uVinheta.rgb * a, a), cor);
  }
  if (uResto.x > 0.0) {
    // A geada cresce da beira do vidro: agulhas finas e um miolo leitoso.
    vec2 q = tela * vec2(aspecto, 1.0);
    float n = texture(uRuido, q * 1.7).r * 0.5 + texture(uRuido, girado(q) * 6.3).g * 0.3 + texture(uRuido, q * 17.0).r * 0.2;
    vec2 e = min(tela, 1.0 - tela) * vec2(aspecto, 1.0);
    float gelo = smoothstep(0.0, 0.11, uResto.x * 0.24 * (0.25 + 1.35 * n) - min(e.x, e.y));
    float a = gelo * (0.5 + 0.4 * n) * (1.0 - uResto.w);
    cor = sobre(vec4(mix(vec3(0.78, 0.86, 0.94), vec3(0.97, 0.99, 1.0), n) * a, a), cor);
  }
  finalColor = cor;
}
`

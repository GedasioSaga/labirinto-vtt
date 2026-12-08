import { BufferImageSource, Container, Geometry, GlProgram, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import type { Agua, Periodo, Prop } from '../types/map'
import type { Caixa } from '../lib/texturas'
import { CASA_U, FORA, PASSO_DA_MEIA_U, VAGAS_DO_CAMPO, buracoDoCampo, campoDoCorpo, comporCampo, porOBuraco, unirCaixas, uPorPx, type CaixaEmTexels, type CampoComposto, type CampoDoCorpo, type CorpoDoCampo, type FormaDoBuraco } from '../lib/agua/campo'
import { chaveDoCorpo, chaveDoDesenho, comVaga, corpoDaAgua, formasDoBuraco, texelDasAguas } from '../lib/agua/corpos'
import { ehCaminhoSobreAAgua } from '../lib/agua/regra'
import { criarNiveisDasAguas } from '../lib/agua/trocaDeNivel'
import { rotationTrig } from '../lib/roomRotation'
import type { EntornoDaAgua } from '../lib/agua/entorno'
import { aquecerPrograma, programaPronto } from './aquecerPrograma'

/**
 * ÁGUA no palco (pedido de 12/11/2026, protótipo aprovado
 * `docs/design/agua/prototipo-agua.html`): rios, lagos e mares num SHADER SÓ,
 * no molde da neblina (`drawNeblina.ts`): um retângulo com o campo das águas
 * (`lib/agua/campo.ts`, refeito só quando uma água muda), um ruído que se
 * repete, e por quadro só o tempo muda.
 *
 * Fica numa faixa própria ACIMA das Texturas e do terreno do Chão
 * (`lib/camadas/ordem.ts`): a grama pintada não cobre mais a água. A margem
 * (praia do mar, barro do rio e do lago, beira molhada) é pintada por cima do
 * chão que já está ali, em transparência.
 *
 * RITMO (decisão do mestre, a recomendada): a água NÃO entra no `relogio` do
 * desenho sob pedido (que desenha todo quadro, a 60). Ela escuta o ticker cru,
 * troca o tempo do shader todo tique e pede um desenho a cada `MS_POR_QUADRO`
 * (30 por segundo) com `pedir()`. Se outra coisa já desenha todo quadro (fogo,
 * chafariz), o tempo novo vai em todo desenho: a água anda a 60 de graça. Sem
 * água na tela, com "menos movimento" ou com os efeitos do mapa desligados, a
 * água fica parada e não pede quadro nenhum.
 *
 * A linha tracejada creme da beira do mar no protótipo é a marca de "Barra a
 * passagem" da visão do mestre (`desenharPorCima`), não espuma: não vem para
 * o app.
 *
 * LAVA (pedido de 15/11/2026): o mesmo programa (um aquecimento só), pelo
 * peso da lava em cada texel (`f3.a`): placas de crosta que racham com fio de
 * brasa, o fundido laranja com miolo amarelo, bolhas que estouram, e a beira
 * de rocha queimada. Sem luz própria: de noite ela segue à vista, mas não
 * acende o chão em volta.
 */

/** 30 quadros por segundo quando só a água mexe. */
export const MS_POR_QUADRO = 1000 / 30
/** Espera depois da última mudança antes de refazer o campo (a mão ainda mexendo). */
export const ESPERA_DO_CAMPO_MS = 120
/** Quantas pontes (e degraus para o canal) a água cobre na Alta de uma vez: as primeiras do piso que tocam a água. */
export const PONTES_NA_AGUA = 16

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
// x, y, largura, altura (px de mundo) do retângulo desenhado.
uniform vec4 uCaixa;
out vec2 vPos;
void main() {
  vec2 p = uCaixa.xy + aPosition * uCaixa.zw;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(p, 1.0)).xy, 0.0, 1.0);
  vPos = p;
}
`

// O FRAG do protótipo, com a saída em transparência (pré-multiplicada) por cima do chão.
const PIXEL = `#version 300 es
precision highp float;
in vec2 vPos;
uniform sampler2D uF1;
uniform sampler2D uF2;
uniform sampler2D uF3;
// O chão das salas e do Chão Liso por cima da água (vermelho = cobertura), a areia tirada (verde) e a meia largura do rio (azul).
uniform sampler2D uF4;
uniform sampler2D uRuido;
// 08/12/2026: o peso do esgoto (vermelho), o da margem de pedra (verde) e a vaga da água + 1 (azul, lida sem filtro).
uniform sampler2D uF5;
// u por px de mundo, tempo (s), noite (0 ou 1), u por texel do campo.
uniform vec4 uAgua;
// origem do campo (texels), 1 / largura, 1 / altura (texels).
uniform vec4 uCampo;
// Por vaga (a água): o nível de agora (0 Baixa a 1 Alta), a laje molhada (0 a 1), a volta do anel (u; 0 = sem anel).
uniform vec4 uVagas[${VAGAS_DO_CAMPO}];
// x: 0 = a água; 1 = a água POR CIMA das pontes (a cobertura da Alta, num container acima dos objetos). y: quantas pontes.
uniform vec4 uModo;
// Por ponte, dois: o centro e a meia largura e altura (px de mundo); o cosseno e o seno do giro.
uniform vec4 uPontes[${2 * PONTES_NA_AGUA}];
out vec4 finalColor;
const float CASA = ${CASA_U.toFixed(1)};
const float FORA = ${FORA.toFixed(1)};
const float PI2 = 6.2831853;
// O rumo da luz do Meio-Termo: de cima à esquerda para baixo à direita.
const vec2 LUZ = vec2(0.70710678, 0.70710678);
const vec3 LIMO = vec3(90.0, 99.0, 60.0) / 255.0;
const vec3 PEDRA_DO_MEIO_FIO = vec3(170.0, 164.0, 148.0) / 255.0;

vec4 R(vec2 c) { return texture(uRuido, c / 8.0); }
float graoDoPapel(vec2 w) { vec3 q = fract(vec3(floor(w / 2.0).xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return (fract((q.x + q.y) * q.z) - 0.5) * 22.0 * 0.55 / 255.0; }
float contraste(float v, float k) { return clamp((v - 0.5) * k + 0.5, 0.0, 1.0); }
float desce(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
float sdCaixa(vec2 p, vec2 meia, float r) { vec2 q = abs(p) - meia + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
// Uma camada por cima da que já está (cores pré-multiplicadas).
vec4 sobre(vec4 baixo, vec3 c, float a) { return vec4(c * a, a) + baixo * (1.0 - a); }

// ---------- O ANEL (08/12/2026): a correnteza dá a volta sem emenda ----------

// Unidades por u ao longo do rio, cada uma com 'periodo' u. No anel ('volta' > 0) cabe um número inteiro delas na
// volta: o desenho repete exatamente onde o fim do traço encontra o começo. Fora do anel, a conta de sempre.
float porVolta(float periodo, float volta) { return volta > 0.0 ? max(1.0, floor(volta / periodo + 0.5)) / volta : 1.0 / periodo; }
// O ruído se repete a cada 8 unidades ('R'): no lugar de 's / lado'.
float noRuido(float lado, float volta) { return 8.0 * porVolta(8.0 * lado, volta); }
// Uma frequência (radianos por unidade) que fecha voltas inteiras em 'n' unidades (n = 0: a de sempre).
float fechaEm(float freq, float n) { return n > 0.0 ? PI2 * max(1.0, floor(n * freq / PI2 + 0.5)) / n : freq; }

// O comprimento ao longo do anel sem o filtro misturar a emenda (o fim da volta com o começo): o bilinear feito à
// mão, cada texel trazido para perto do primeiro.
float sDoAnel(vec2 uv, float volta) {
  ivec2 tam = textureSize(uF1, 0);
  vec2 p = uv * vec2(tam) - 0.5;
  vec2 i = floor(p), f = p - i;
  ivec2 a = ivec2(i), m = tam - 1;
  float s00 = texelFetch(uF1, clamp(a, ivec2(0), m), 0).y;
  float s10 = texelFetch(uF1, clamp(a + ivec2(1, 0), ivec2(0), m), 0).y;
  float s01 = texelFetch(uF1, clamp(a + ivec2(0, 1), ivec2(0), m), 0).y;
  float s11 = texelFetch(uF1, clamp(a + ivec2(1, 1), ivec2(0), m), 0).y;
  s10 -= volta * floor((s10 - s00) / volta + 0.5);
  s01 -= volta * floor((s01 - s00) / volta + 0.5);
  s11 -= volta * floor((s11 - s00) / volta + 0.5);
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}

float cintila(vec2 c, float t) {
  float a = R(c / 2.4 + vec2(t * 0.7, -t * 0.45)).b;
  float b = R(c / 3.1 - vec2(t * 0.4, t * 0.65) + 9.0).a;
  return smoothstep(0.455, 0.52, a * b);
}
// A mesma cintilação ao longo do rio (cs: ao longo, cn: de través), fechando no anel.
float cintilaNoRio(float cs, float cn, float t, float volta) {
  float a = R(vec2(cs * noRuido(2.4, volta), cn / 2.4) + vec2(t * 0.7, -t * 0.45)).b;
  float b = R(vec2(cs * noRuido(3.1, volta), cn / 3.1) - vec2(t * 0.4, t * 0.65) + 9.0).a;
  return smoothstep(0.455, 0.52, a * b);
}

// RIO: correnteza no rumo do traço, mais rápida no meio (dois tempos que se trocam, sem esticar). x luz, y risco, z brilho.
vec3 correnteza(float s, float n, float meiaLargura, float vel, float t, vec4 nl, float volta) {
  float lado = clamp(abs(n) / meiaLargura, 0.0, 1.0);
  float rapidez = mix(6.0, 80.0, vel) * (0.3 + 0.7 * (1.0 - lado * lado));
  float ciclo = 2.6;
  float pa = fract(t / ciclo), pb = fract(pa + 0.5);
  float peso = abs(2.0 * pa - 1.0);
  float sa = s - rapidez * ciclo * pa, sb = s - rapidez * ciclo * pb + 41.0;
  float k70 = noRuido(70.0, volta), k26 = noRuido(26.0, volta);
  float torce = (R(vec2(s * noRuido(160.0, volta), 0.5)).g - 0.5) * 10.0;
  float ma = R(vec2(sa * k70, (n + torce) / 11.0)).r, mb = R(vec2(sb * k70, (n + torce) / 11.0) + 2.7).r;
  float fa = R(vec2(sa * k26, n / 4.5) + 5.1).g, fb = R(vec2(sb * k26, n / 4.5) + 1.9).g;
  float k = 1.0 / sqrt(peso * peso + (1.0 - peso) * (1.0 - peso));
  float meio = (mix(ma, mb, peso) - 0.5) * k + 0.5;
  float fino = (mix(fa, fb, peso) - 0.5) * k + 0.5;
  float linhas = smoothstep(0.6, 0.72, contraste(meio, 1.8)) * 0.55 + smoothstep(0.62, 0.74, contraste(fino, 1.8)) * 0.3;
  float rLuz = (contraste(meio, 1.6) - 0.5) * 0.10 + linhas * 0.10 * (0.4 + 0.6 * vel);
  float rRisco = smoothstep(0.7, 0.8, contraste(fino, 2.0)) * smoothstep(0.15, 0.6, 1.0 - lado) * 0.35 * (0.3 + vel);
  float rBrilho = mix(cintilaNoRio(sa, n * 1.6, t, volta), cintilaNoRio(sb + 17.0, n * 1.6 + 17.0, t, volta), peso) * smoothstep(0.35, 0.65, nl.g);
  return vec3(rLuz, rRisco, rBrilho);
}

// ---------- LAVA (pedido de 15/11/2026): o mesmo programa, pelo peso da lava em cada texel ----------

// Sorteio sem seno (Dave Hoskins): o mesmo número em toda placa de vídeo.
vec2 sorteio(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

// As placas de crosta (Voronoi, F2 - F1): x = a distância (u) até a rachadura mais perto; y = a sorte da placa.
vec2 placas(vec2 q, float lado) {
  vec2 c = q / lado;
  vec2 g = floor(c), f = c - g;
  float d1 = 9.0, d2 = 9.0, sorte = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = sorteio(g + o);
      vec2 r = o + 0.12 + 0.76 * h - f;
      float dd = dot(r, r);
      if (dd < d1) { d2 = d1; d1 = dd; sorte = h.y; }
      else if (dd < d2) { d2 = dd; }
    }
  }
  return vec2((sqrt(d2) - sqrt(d1)) * 0.5 * lado, sorte);
}

// Uma bolha por célula de 1,4 casa, no máximo: incha devagar, estoura e some; na volta seguinte, outro lugar da
// célula (ou nenhum). x = a cúpula, y = a altura da cúpula (0 na pele, 1 no alto), z = o anel do estouro, w = o clarão.
vec4 bolha(vec2 q, float t, float quantas) {
  const float LADO = 56.0, INCHA = 1.5, ESTOURA = 0.45;
  vec2 g = floor(q / LADO);
  vec2 h = sorteio(g + 37.0);
  float periodo = mix(3.2, 7.5, h.x);
  float tt = t + h.y * periodo;
  float volta = floor(tt / periodo);
  float tau = tt - volta * periodo;
  vec2 k = sorteio(g + volta * vec2(7.31, 3.17));
  if (k.x >= quantas || tau > INCHA + ESTOURA) return vec4(0.0);
  vec2 m = sorteio(g * 1.7 + volta + 11.0);
  vec2 centro = (g + 0.35 + 0.3 * m) * LADO;
  float dist = length(q - centro);
  float raio = mix(4.5, 8.5, k.y);
  if (tau < INCHA) {
    float rb = raio * (0.3 + 0.7 * sqrt(tau / INCHA));
    float dentro = 1.0 - smoothstep(rb - 1.0, rb + 0.6, dist);
    // A cúpula: alta no meio, com o reflexo da luz do mapa no alto à esquerda.
    vec2 rel = (q - centro) / rb;
    float alto = sqrt(max(0.0, 1.0 - dot(rel, rel)));
    float realce = 1.0 - smoothstep(0.0, 0.5, length(rel + vec2(0.38, 0.38)));
    return vec4(dentro * smoothstep(0.0, 0.2, tau), clamp(alto * 0.75 + realce * 0.5, 0.0, 1.0), 0.0, 0.0);
  }
  float e = (tau - INCHA) / ESTOURA;
  // O anel abre rápido e assenta (ease-out): o estouro é a resposta, não um passeio.
  float anelR = mix(raio, raio * 1.85, 1.0 - (1.0 - e) * (1.0 - e));
  float anel = (1.0 - smoothstep(0.0, 1.8, abs(dist - anelR))) * (1.0 - e);
  float clarao = (1.0 - smoothstep(0.0, anelR, dist)) * (1.0 - e) * (1.0 - e);
  return vec4(0.0, 0.0, anel, clarao);
}

// A cor da lava num ponto. q: onde o ponto está NA LAVA (anda com ela, u); alongar: as placas compridas no rumo
// de q.x (o rio); lado: o tamanho das placas (u); calor: 0 (crosta fechada, só a rachadura fina) a 1 (mancha
// quente: ilhas de crosta no fundido); uPx: u por pixel da tela.
// Tudo por mistura normal: nada aditivo (vira neon), como o objeto Fogo.
vec3 corDaLava(vec2 q, float alongar, float lado, vec3 base, float calor, float t, float bolhas, float noite, float uPx) {
  // O laranja do fundido puxa para o amarelo no quente, de qualquer base (o magma não vira salmão).
  vec3 quente = mix(base, vec3(1.0, 0.72, 0.28), 0.6);
  vec3 branco = mix(quente, vec3(1.0, 0.86, 0.52), 0.45);
  vec3 escuro = base * vec3(0.55, 0.36, 0.3);
  vec2 qp = vec2(q.x / alongar, q.y);
  // O fundido: veios presos à lava, do vermelho escuro ao laranja; o brilho respira devagar, em manchas.
  float veio = contraste(R(qp / 30.0 + 3.7).r * 0.6 + R(qp / 11.0 + 1.3).g * 0.4, 1.9);
  float respira = 0.86 + 0.14 * sin(t * 0.9 + R(qp / 90.0).b * PI2);
  vec3 fundido = mix(escuro, base, smoothstep(0.15, 0.6, veio));
  fundido = mix(fundido, quente, smoothstep(0.55, 0.95, veio) * (0.35 + 0.65 * calor) * respira);
  // As placas, com a beira torta em duas escalas (tamanhos desiguais, nada de favo); a folga entre elas é a
  // rachadura fina na crosta fechada e abre nas manchas quentes.
  vec2 torto = (R(qp / 23.0).ab - 0.5) * 12.0 + (R(qp / 71.0 + 4.0).rg - 0.5) * 22.0;
  vec2 pl = placas(qp + torto, lado);
  float borda = pl.x, sorte = pl.y;
  float folga = mix(0.55, 6.5, pow(calor, 1.4)) * mix(0.75, 1.25, sorte);
  float aaq = max(uPx, 0.3);
  float naPlaca = smoothstep(folga - aaq, folga + aaq, borda);
  // De longe a rachadura fica menor que o pixel: vira a média, sem chuvisco.
  float longe = smoothstep(1.2, 3.5, uPx);
  naPlaca = mix(naPlaca, clamp(1.0 - folga / (lado * 0.3), 0.0, 1.0), longe);
  // A crosta: quase preta, marrom-avermelhada; a placa mais nova, na mancha quente, ainda guarda um vermelho apagado.
  vec3 crosta = mix(vec3(0.085, 0.06, 0.052), vec3(0.165, 0.1, 0.08), R(qp / 4.5).a);
  crosta = mix(crosta, base * 0.4, sorte * sorte * 0.5 * calor);
  crosta = mix(crosta, escuro * 0.85, (1.0 - smoothstep(folga, folga + 2.5, borda)) * 0.55);
  // Racha por dentro da placa: riscos finos que abrem (fio de brasa) e fecham devagar.
  float risca = 1.0 - smoothstep(0.0, 0.035, abs(R(qp / 13.0 + 7.7).r - 0.5));
  float abre = smoothstep(0.55, 0.85, R(qp / 70.0 + vec2(t * 0.03, -t * 0.02)).g);
  crosta = mix(crosta, mix(escuro, base, 0.6), risca * abre * 0.75 * (1.0 - longe));
  // A rachadura: o fio incandescente colado no meio dela; nas folgas largas, o fundido em volta.
  float fio = 1.0 - smoothstep(0.0, max(folga * 0.55, 1.0), borda);
  vec3 racha = mix(fundido, mix(quente, branco, fio), fio * 0.85 * respira);
  vec3 cor = mix(racha, crosta, naPlaca);
  // As bolhas (redondas: no espaço da lava, sem o alongar): a cúpula laranja que sobe, pele escura na volta;
  // o clarão e o anel de respingos ao estourar.
  vec4 b = bolha(q, t, bolhas);
  vec3 cupula = mix(escuro * 0.8, quente, smoothstep(0.1, 0.75, b.y));
  cupula = mix(cupula, branco, smoothstep(0.8, 1.0, b.y) * 0.8);
  cor = mix(cor, cupula, b.x);
  cor = mix(cor, branco, b.w * 0.8);
  cor = mix(cor, crosta * 0.8, b.z * 0.7);
  // De noite a lava continua à vista: o que é quente fica mais vivo, a crosta mais escura; ela não acende o chão.
  float quentura = max(1.0 - naPlaca, max(b.x, b.w));
  return cor * mix(1.0, mix(0.85, 1.2, quentura), noite);
}

// ---------- A SUJEIRA DO ESGOTO (08/12/2026): a película e os pontinhos à deriva, só na Água de esgoto ----------

// q: onde o ponto está na água que anda (u; no rio, x ao longo e y de través); volta: a do anel (0 = nenhum).
// x = a película (manchas largas e foscas), y = pontinho escuro, z = pontinho claro.
vec3 sujeiraBoiando(vec2 q, float volta, float uPx) {
  float pel = smoothstep(0.52, 0.8, R(vec2(q.x * noRuido(95.0, volta), q.y / 95.0) + 3.3).r * 0.65 + R(vec2(q.x * noRuido(31.0, volta), q.y / 31.0) + 8.1).b * 0.35);
  // Um pontinho por célula de 9 u, no máximo (no anel, um número inteiro de células na volta).
  float cs = porVolta(9.0, volta);
  float colunas = volta > 0.0 ? volta * cs : 0.0;
  vec2 c = vec2(q.x * cs, q.y / 9.0);
  vec2 cel = floor(c);
  if (colunas > 0.0) cel.x = mod(cel.x, colunas);
  vec2 h = sorteio(cel + 51.0);
  vec2 centro = cel + 0.2 + 0.6 * sorteio(cel * 1.3 + 7.0);
  vec2 dif = (c - (floor(c) - cel) - centro) * vec2(1.0 / cs, 9.0);
  float raio = mix(0.7, 1.6, h.y);
  float aa = max(uPx, 0.35);
  float ponto = desce(raio - aa, raio + aa, length(dif)) * step(0.72, h.x);
  // De longe o pontinho fica menor que o pixel: some (sem chuvisco).
  ponto *= desce(1.2, 2.6, uPx);
  float claro = step(0.9, h.x);
  return vec3(pel, ponto * (1.0 - claro), ponto * claro);
}

// ---------- O CANAL (08/12/2026): a margem de pedra, por cima da água ----------

// d: a distância com sinal até a água (+ dentro, u); s, n: ao longo e de través; banda: a parede à vista da beira de
// cima (u); marca: a parede molhada até onde a água chegou; limoK: o limo (esgoto). A cor e a cobertura.
vec4 pedraDoCanal(vec2 w, float d, float s, float n, float banda, float marca, float limoK, float volta) {
  const float MEIO_FIO = 9.0;
  float e = -d;
  if (e > MEIO_FIO + 6.0) return vec4(0.0);
  float lado = n < 0.0 ? -1.0 : 1.0;
  // O chão encostado no meio-fio: um nada mais escuro, úmido.
  if (e > MEIO_FIO) return vec4(0.0, 0.0, 0.0, desce(0.0, 6.0, e - MEIO_FIO) * 0.6 * 0.14);
  if (e > 0.0) {
    // O MEIO-FIO: blocos de comprimento desigual ao longo do canal, cada um do seu tom, as juntas retas no canal.
    float sb = s * porVolta(34.0, volta) + lado * 0.37;
    sb += 0.22 * sin(sb * fechaEm(2.1, volta > 0.0 ? volta * porVolta(34.0, volta) : 0.0) + lado * 1.7);
    float fr = fract(sb);
    float junta = min(fr, 1.0 - fr) * 34.0;
    vec3 pedra = PEDRA_DO_MEIO_FIO * (0.9 + 0.16 * sorteio(vec2(floor(sb), lado * 7.0)).x);
    pedra *= 1.0 + (R(w / 3.0).a - 0.5) * 0.12 + (R(w / 12.0 + 2.0).b - 0.5) * 0.08;
    float borda = min(e, MEIO_FIO - e);
    pedra = mix(pedra * 0.84, pedra, smoothstep(0.0, 2.4, borda));
    vec3 contorno = pedra * 0.5;
    pedra = mix(contorno, pedra, smoothstep(0.35, 1.25, borda));
    pedra = mix(contorno, pedra, smoothstep(0.45, 1.35, junta));
    float limo = limoK * desce(0.0, 2.0 + 2.5 * R(w / 4.0).r, e) * smoothstep(0.3, 0.42, R(w / 30.0 + 5.0).g);
    pedra = mix(pedra, LIMO, limo * 0.8);
    return vec4(pedra + graoDoPapel(w), desce(MEIO_FIO - 0.5, MEIO_FIO + 0.5, e));
  }
  if (d < banda) {
    // A PAREDE da beira de cima (vista de 3/4): escurece descendo, molhada embaixo, o limo na linha d'água.
    float v = d / max(banda, 0.001);
    vec3 pedra = vec3(104.0, 99.0, 86.0) / 255.0 * (1.0 + (R(w / 4.0).a - 0.5) * 0.14);
    pedra *= mix(1.0, 0.72, v);
    float sj = s * porVolta(28.0, volta) + (banda > 8.0 && d > banda * 0.5 ? 0.5 : 0.0);
    float frj = fract(sj);
    pedra = mix(pedra * 0.62, pedra, smoothstep(0.3, 1.1, min(frj, 1.0 - frj) * 28.0));
    if (banda > 8.0) pedra = mix(pedra * 0.66, pedra, smoothstep(0.3, 1.0, abs(d - banda * 0.5)));
    pedra = mix(pedra, pedra * 0.72, smoothstep(0.45, 0.95, v));
    pedra = mix(pedra, vec3(80.0, 90.0, 52.0) / 255.0, limoK * smoothstep(0.7, 1.0, v) * (0.5 + 0.5 * R(w / 5.0).g) * 0.7);
    pedra = mix(pedra, pedra * 0.72, marca * smoothstep(2.5, 3.5, d));
    pedra = mix(pedra, PEDRA_DO_MEIO_FIO * 0.5, desce(0.0, 1.0, d));
    return vec4(pedra + graoDoPapel(w), desce(banda - 0.5, banda + 0.5, d));
  }
  return vec4(0.0);
}

// ---------- A PONTE COBERTA (08/12/2026): na Alta, a água passa por cima da ponte e dos degraus ----------

// O rumo da correnteza aqui (de montante para jusante): o do traço no rio; no lago e no mar, da esquerda para a direita.
vec2 rumoDaCorrenteza(vec2 uv, float rio, float volta) {
  if (rio < 0.5) return vec2(1.0, 0.0);
  vec2 passo = uCampo.zw;
  float sx = texture(uF1, uv + vec2(passo.x, 0.0)).y - texture(uF1, uv - vec2(passo.x, 0.0)).y;
  float sy = texture(uF1, uv + vec2(0.0, passo.y)).y - texture(uF1, uv - vec2(0.0, passo.y)).y;
  if (volta > 0.0) {
    sx -= volta * floor(sx / volta + 0.5);
    sy -= volta * floor(sy / volta + 0.5);
  }
  vec2 g = vec2(sx, sy);
  return dot(g, g) > 1e-8 ? normalize(g) : vec2(1.0, 0.0);
}

// agua: a cor da água aqui (sem a ponte); alto: a água por cima (0 a 1); dentro: o vão (onde há água, 0 a 1).
// A laje some debaixo da água turva da beira de montante para a de jusante; a que esteve debaixo sai molhada.
vec4 cobrirPontes(vec2 w, vec3 agua, vec3 espuma, float alto, float molhada, float dentro, vec2 corre, float t) {
  vec4 acc = vec4(0.0);
  int quantas = int(uModo.y + 0.5);
  vec2 trav = vec2(-corre.y, corre.x);
  for (int i = 0; i < ${PONTES_NA_AGUA}; i++) {
    if (i >= quantas) break;
    vec4 a = uPontes[2 * i], b = uPontes[2 * i + 1];
    vec2 q = w - a.xy * uAgua.x;
    vec2 meia = a.zw * uAgua.x;
    vec2 ex = vec2(b.x, b.y), ey = vec2(-b.y, b.x);
    vec2 p = vec2(dot(q, ex), dot(q, ey));
    // A laje ao longo da correnteza (ao) e de través (tr), e quanto ela se estende em cada rumo.
    float ext = meia.x * abs(dot(ex, corre)) + meia.y * abs(dot(ey, corre));
    float extT = meia.x * abs(dot(ex, trav)) + meia.y * abs(dot(ey, trav));
    float ao = dot(q, corre), tr = dot(q, trav);
    if (abs(ao) > ext + 18.0 || abs(tr) > extT + 2.0) continue;
    float dl = sdCaixa(p, meia, 3.0) + (R(w / 3.0 + 1.0).r - 0.5) * 1.2;
    float naLaje = desce(-0.4, 0.8, dl);
    float pos = clamp((ao + ext) / max(2.0 * ext, 1.0), 0.0, 1.0);
    float limiar = 0.1 + 0.8 * pos + (R(w / 6.0).r - 0.5) * 0.3;
    float coberta = smoothstep(limiar - 0.1, limiar + 0.1, alto * 1.15) * dentro;
    vec3 sob = agua * 0.66;
    sob = mix(sob * 0.72, sob, desce(-3.0, -1.0, dl));
    sob = mix(sob, espuma, contraste(R(vec2((ao - t * 30.0) / 7.0, tr / 2.5) + 6.0).g, 2.4) * 0.2);
    // A água que entorna por cima da beira de montante.
    float entorna = desce(0.0, 6.0, ao + ext) * contraste(R(vec2((ao - t * 38.0) / 4.0, tr / 3.0) + 9.0).b, 2.0);
    sob = mix(sob, espuma, entorna * 0.6);
    // A laje encharcada (só o trecho que ficou debaixo d'água) com um brilho fosco; seca devagar.
    float encharca = molhada * dentro * naLaje * (1.0 - coberta);
    acc = sobre(acc, vec3(0.03, 0.04, 0.02), encharca * 0.85 * 0.33);
    acc = sobre(acc, vec3(1.0), encharca * 0.035 * smoothstep(0.55, 0.75, R(w / 18.0 + 2.0).b));
    acc = sobre(acc, sob, coberta * naLaje);
    // Fora da laje, na Alta: a espuma junta na frente dela e a esteira fica atrás.
    float naFaixa = desce(extT - 2.0, extT + 2.0, abs(tr));
    float frente = desce(0.0, 8.0, -(ao + ext)) * step(ao, -ext);
    float esteira = desce(0.0, 16.0, ao - ext) * step(ext, ao);
    float mexe = contraste(R(vec2((ao - t * 38.0) / 5.0, tr / 3.5) + 2.0).b, 2.2);
    acc = sobre(acc, espuma, (frente * 0.9 + esteira * 0.5) * mexe * alto * dentro * naFaixa * (1.0 - naLaje));
  }
  return acc;
}

void main() {
  vec2 w = vPos * uAgua.x;
  vec2 uv = (w / uAgua.w - uCampo.xy) * uCampo.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  vec4 f1 = texture(uF1, uv);
  float d = f1.x;
  if (d <= -FORA) discard;
  vec4 f2 = texture(uF2, uv), f3 = texture(uF3, uv);
  vec4 f4 = texture(uF4, uv), f5 = texture(uF5, uv);
  // A VAGA da água que manda aqui (sem filtro: o número não se mistura na beira entre duas águas).
  ivec2 tam5 = textureSize(uF5, 0);
  int vaga = int(texelFetch(uF5, clamp(ivec2(uv * vec2(tam5)), ivec2(0), tam5 - 1), 0).b * 255.0 + 0.5) - 1;
  vec4 daVaga = vaga >= 0 && vaga < ${VAGAS_DO_CAMPO} ? uVagas[vaga] : vec4(0.0);
  float nivel = daVaga.x, molhada = daVaga.y, volta = daVaga.z;
  // O LAGO PARADO (alfa de f4), o ESGOTO e a MARGEM DE PEDRA (f5).
  float parada = f4.a, esgoto = f5.r, pedra = f5.g;
  float t = uAgua.y * (1.0 - parada);
  float noite = uAgua.z;
  vec3 base = f2.rgb;
  float mar = f2.a, rio = f1.w, lago = clamp(1.0 - mar - rio, 0.0, 1.0);
  float vel = f3.r, ondas = f3.g, espuma = f3.b;
  // LAVA: o peso (1 = lava), misturado na foz como as ondas. Na lava, as "ondas" são as bolhas.
  float lava = f3.a;
  // u por pixel da tela, medido FORA dos ramos (derivada dentro de if de pixel é indefinida).
  float uPx = length(fwidth(w)) * 0.7071;
  vec3 raso = clamp(base * 1.17 + vec3(0.03, 0.04, 0.035), 0.0, 1.0);
  vec3 fundo = base * 0.64;
  // A espuma da água de esgoto sai encardida.
  vec3 corDaEspuma = mix(mix(vec3(0.94, 0.95, 0.92), base, 0.08), mix(vec3(0.80, 0.82, 0.72), base, 0.3), esgoto);
  vec4 nl = R(w / 220.0);
  vec4 nm = R(w / 46.0 + vec2(13.0, 7.0));
  // O comprimento ao longo do rio; no anel, sem a emenda misturada pelo filtro.
  float sRio = volta > 0.0 && rio > 0.01 ? sDoAnel(uv, volta) : f1.y;

  // O CANAL: a parede da beira de cima (a que olha para quem vê, vista de 3/4) desce do chão até a água; 13 u na
  // Baixa e 3 na Alta. 'rumo': da beira para dentro da água (o gradiente da distância).
  vec2 rumo = vec2(0.0, 1.0);
  float banda = 0.0;
  float paredeDoCanal = mix(13.0, 3.0, nivel);
  if (pedra > 0.01) {
    vec2 passo = uCampo.zw;
    float gx = texture(uF1, uv + vec2(passo.x, 0.0)).x - texture(uF1, uv - vec2(passo.x, 0.0)).x;
    float gy = texture(uF1, uv + vec2(0.0, passo.y)).x - texture(uF1, uv - vec2(0.0, passo.y)).x;
    rumo = normalize(vec2(gx, gy) + vec2(0.0, 1e-6));
    banda = paredeDoCanal * max(0.0, rumo.y);
  }
  float dAgua = d - banda;

  // Beira irregular (rio e lago): a grama entra na água em tufos; a do mar é a praia. O lago parado não lambe.
  float tufo = R(vec2(w.x / 1.6, w.y / 5.5) / 4.0 + 3.1).a;
  float irregular = (nm.r - 0.5) * 9.0 + (R(w / 9.0).g - 0.5) * 3.0;
  float lambida = sin(t * 1.3 + nl.g * 12.0) * 1.4 * (1.0 - parada);
  float de = d + (irregular + lambida * lago) * (1.0 - mar) - smoothstep(0.62, 0.8, tufo) * 3.5 * (1.0 - mar);

  // Mar: a água sobe na areia e volta (sobe rápido, desce devagar), fora de fase ao longo da praia.
  float sobe = mix(7.0, 18.0, ondas);
  float fase = fract(t / 5.2 + nl.r * 2.3 + nl.b);
  float e = fase < 0.32 ? 1.0 - pow(1.0 - fase / 0.32, 2.0) : 1.0 - smoothstep(0.0, 1.0, (fase - 0.32) / 0.68);
  float frente = sobe * e - sobe * 0.25;
  float deMar = d + frente + (nm.g - 0.5) * 4.0;
  de = mix(de, deMar, mar);
  // LAVA: a beira não lambe nem sobe na areia; mexe quase nada (a lava esfria na margem).
  de = mix(de, d + irregular * 0.7 + sin(t * 0.21 + nl.g * 9.0) * 0.5, lava);
  // O canal: a beira é a pedra reta, e a água começa onde a parede acaba.
  de = mix(de, dAgua, pedra);

  // O chão da beira, por cima do chão que já está: praia de areia no mar, barro no rio e no lago (no canal, nada).
  vec4 acc = vec4(0.0);
  // O pincel "Tirar areia" (verde do uF4): a areia some no trecho tirado, com a beira quebrada pelo ruído; a água e a espuma ficam.
  // Também é a beira que não é margem (borda do mapa, junto de sala): ali nem areia nem rocha.
  float semAreia = f4.g;
  if (lava < 0.99) {
    vec3 areia = mix(vec3(214., 194., 134.) / 255., vec3(191., 167., 116.) / 255., contraste(R(w / 30.0).b, 1.6));
    float bordaDaPraia = -d + (nl.a - 0.5) * 26.0 + (nm.b - 0.5) * 12.0 + (R(w / 6.0).g - 0.5) * 7.0 - smoothstep(0.6, 0.8, tufo) * 6.0;
    float praia = mar * (1.0 - smoothstep(33.0, 37.0, bordaDaPraia)) * (1.0 - smoothstep(0.25, 0.75, semAreia + (nm.r - 0.5) * 0.4 * step(0.002, semAreia)));
    acc = sobre(acc, areia + graoDoPapel(w), praia);
    float molhadaDoMar = mar * smoothstep(-sobe * 0.85, -sobe * 0.85 + 6.0, d);
    acc = sobre(acc, vec3(0.0), molhadaDoMar * 0.2);
    float natural = (1.0 - mar) * (1.0 - pedra);
    float barro = natural * (1.0 - smoothstep(0.0, 9.0 + nm.b * 8.0, -de));
    acc = sobre(acc, vec3(0.2, 0.15, 0.03), barro * 0.85 * 0.4);
    acc = sobre(acc, fundo * 0.85, natural * (1.0 - smoothstep(0.0, 1.6, -de)) * 0.55);
  }
  // LAVA: a beira é rocha queimada (basalto) escura sobre uma fuligem rala, com um fio de brasa colado na lava.
  if (lava > 0.01) {
    vec4 accL = vec4(0.0);
    float temBeira = 1.0 - smoothstep(0.25, 0.75, semAreia);
    float largura = mix(11.0 + nm.b * 9.0, 22.0 + nm.b * 12.0, mar);
    float fora = -de + (R(w / 7.0).g - 0.5) * 6.0 + (nl.a - 0.5) * 8.0;
    accL = sobre(accL, vec3(0.17, 0.13, 0.11), (1.0 - smoothstep(largura, largura + 9.0, fora)) * 0.18 * temBeira);
    vec3 basalto = mix(vec3(0.115, 0.098, 0.092), vec3(0.235, 0.2, 0.185), contraste(R(w / 8.0).b * 0.65 + R(w / 2.6).a * 0.35, 1.9));
    accL = sobre(accL, basalto + graoDoPapel(w), (1.0 - smoothstep(largura * 0.82, largura, fora)) * 0.93 * temBeira);
    // O fio de brasa: fino, vermelho-alaranjado, mais vivo onde a pedra ainda está quente, mudando devagar (nunca pisca).
    float fio = 1.0 - smoothstep(0.1, 1.5 + nm.g * 1.2, -de);
    float vivo = 0.55 + 0.45 * smoothstep(0.3, 0.7, R(w / 16.0 + vec2(t * 0.02, -t * 0.015)).r);
    accL = sobre(accL, mix(base, vec3(0.8, 0.3, 0.12), 0.5) * mix(0.8, 1.0, vivo), fio * vivo * 0.85 * temBeira);
    acc = mix(acc, accL, lava);
  }

  // Profundidade em três tons macios.
  float meiaLargura = max(d + abs(f1.z), 4.0);
  float prof = mix(mix(d / (2.2 * CASA), d / (5.0 * CASA), mar), d / meiaLargura, rio);
  prof = clamp(prof, 0.0, 1.0);
  float degrau = mix(smoothstep(0.03, 0.22, prof) * 0.5 + smoothstep(0.38, 0.78, prof) * 0.5, smoothstep(0.0, 1.0, prof) * 0.85, rio);
  // O canal é fundo até a beira (a pedra corta seco, sem raso).
  degrau = mix(degrau, 0.58 + 0.34 * smoothstep(0.0, 0.8, clamp(d / meiaLargura, 0.0, 1.0)), pedra);
  vec3 agua = mix(raso, base, smoothstep(0.0, 0.5, degrau));
  agua = mix(agua, fundo, smoothstep(0.5, 1.0, degrau));
  float luz = 0.0, risco = 0.0, brilho = 0.0;

  // RIO: correnteza no rumo do traço, mais rápida no meio (dois tempos que se trocam, sem esticar); no anel, dá a volta.
  // Onde é só lava, o movimento da água nem é feito (a lava tem o dela, abaixo).
  if (rio > 0.01 && lava < 0.99) {
    vec3 c = correnteza(sRio, f1.z, meiaLargura, vel, t, nl, volta);
    luz += c.x * rio; risco += c.y * rio; brilho += c.z * rio;
  }
  // LAGO: duas camadas lentas se cruzando.
  float tamanho = mix(0.6, 1.5, ondas);
  if (lago > 0.01 && lava < 0.99) {
    float l1 = R((w + vec2(7.0, 3.0) * t) / (70.0 * tamanho)).r, l2 = R((w + vec2(-4.0, 6.0) * t) / (48.0 * tamanho) + 4.4).g;
    float ond = (l1 + l2) * 0.5;
    float lLuz = (contraste(ond, 2.0) - 0.5) * 0.07 * (0.6 + 0.6 * ondas);
    float lRisco = smoothstep(0.66, 0.74, contraste(ond, 2.2)) * 0.18 * (0.5 + ondas);
    float lBrilho = cintila(w + vec2(2.0, 1.0) * t, t * 0.6) * smoothstep(0.4, 0.7, l1);
    luz += lLuz * lago; risco += lRisco * lago; brilho += lBrilho * lago;
  }
  // MAR: ondas largas que andam para a praia, quebradas pelo ruído (nunca listras), espuma na arrebentação.
  float rendaMar = 0.0;
  if (mar > 0.01 && lava < 0.99) {
    float dd = max(d, 0.0);
    float lambda = mix(48.0, 120.0, ondas);
    float torto = (nl.b - 0.5) * lambda * 1.3 + (nm.r - 0.5) * lambda * 0.25;
    float ph = (dd + torto) / lambda + t * 0.21;
    float onda = 0.5 + 0.5 * cos(PI2 * ph);
    float trecho = smoothstep(0.3, 0.7, R(w / 150.0 + vec2(t * 0.012, -t * 0.008)).a);
    float aoFundo = smoothstep(0.0, 4.0 * CASA, dd);
    float mLuz = (onda - 0.5) * 0.16 * trecho * (0.5 + 0.5 * ondas) * (1.0 - 0.4 * aoFundo);
    float crista = smoothstep(0.86, 0.97, onda) * trecho * (1.0 - aoFundo * 0.7);
    float m1 = R((w + vec2(9.0, 4.0) * t) / 90.0).r, m2 = R((w + vec2(-6.0, 7.0) * t) / 60.0 + 2.2).g;
    mLuz += (contraste((m1 + m2) * 0.5, 2.0) - 0.5) * 0.05 * aoFundo;
    float renda = contraste(R((w + vec2(t * 3.0, -t * 2.0)) / 9.0).b * 0.6 + R(w / 4.0 + t * 0.15).a * 0.4, 2.2);
    float quebra = crista * (1.0 - smoothstep(0.35 * CASA, 1.5 * CASA, dd)) * smoothstep(0.08 * CASA, 0.3 * CASA, dd);
    float mRisco = crista * 0.3 * smoothstep(0.3, 0.6, renda) + quebra * smoothstep(0.4, 0.6, renda) * 0.9;
    float frenteLarga = mix(4.0, 13.0, espuma);
    float naFrente = smoothstep(-0.5, 1.5, deMar) * (1.0 - smoothstep(frenteLarga * 0.4, frenteLarga, deMar));
    float sobra = (1.0 - smoothstep(0.0, 2.2, abs(d + sobe * 0.75 + (nm.g - 0.5) * 4.0))) * (fase > 0.32 ? 1.0 - (fase - 0.32) / 0.68 : 0.0);
    rendaMar = (naFrente * (0.7 + 0.3 * smoothstep(0.35, 0.6, renda)) + sobra * smoothstep(0.45, 0.6, renda) * 0.75) * (0.3 + 0.7 * espuma);
    float mBrilho = cintila(w + vec2(4.0, 2.0) * t, t) * smoothstep(0.42, 0.7, m1) * (0.3 + 0.7 * aoFundo);
    luz += mLuz * mar; risco += mRisco * mar * (0.4 + 0.6 * espuma); brilho += mBrilho * mar;
  }
  // A água turva do esgoto quase não reflete o céu nem o sol.
  float ceu = smoothstep(0.55, 0.82, R((w + vec2(t * 4.0, t * 1.5)) / 260.0).b) * 0.07 * (1.0 - 0.5 * esgoto);
  agua = agua * (1.0 + luz) + ceu;
  agua = mix(agua, corDaEspuma, clamp(risco, 0.0, 1.0) * 0.55);
  // O fio de espuma da beira natural; o canal de pedra não tem.
  float labio = (1.0 - smoothstep(0.0, 1.8, de)) * smoothstep(-0.5, 0.5, de) * (1.0 - mar) * (1.0 - pedra) * (0.12 + 0.28 * espuma);
  agua = mix(agua, corDaEspuma, labio);
  // Sol de cima à esquerda; de noite, a lua: menos pontos e mais frios.
  vec3 corDoBrilho = noite > 0.5 ? vec3(0.85, 0.9, 1.0) : vec3(1.0, 0.98, 0.9);
  float forcaDoBrilho = (noite > 0.5 ? 0.45 : 0.65) * (1.0 - 0.65 * esgoto);
  float limiar = noite > 0.5 ? 0.5 : 0.0;
  agua = mix(agua, corDoBrilho, smoothstep(limiar, 1.0, brilho) * forcaDoBrilho * smoothstep(1.0, 6.0, de));
  // O LAGO PARADO (aprovado pelo dono em 08/12): só a cor funda, escurecendo na beira; sem ondinha, sem brilho,
  // sem céu, sem a beira que lambe e sem o fio de espuma. Não basta parar o tempo.
  if (parada > 0.01) {
    vec3 funda = mix(base, fundo, 0.45) * (1.0 + (R(w / 90.0 + 6.0).r - 0.5) * 0.05);
    agua = mix(agua, mix(funda * 0.58, funda, smoothstep(0.0, 24.0, d)), parada);
  }
  // A SUJEIRA DO ESGOTO: a película e os pontinhos à deriva (no rio com a correnteza; no lago, devagar; parada, parados).
  if (esgoto > 0.01 && lava < 0.99) {
    vec3 suj = vec3(0.0);
    if (rio > 0.01) suj += rio * sujeiraBoiando(vec2(sRio - mix(6.0, 80.0, vel) * 0.55 * t, f1.z), volta, uPx);
    if (rio < 0.99) suj += (1.0 - rio) * sujeiraBoiando(w + vec2(1.6, 0.7) * t, 0.0, uPx);
    agua = mix(agua, vec3(0.40, 0.40, 0.30), suj.x * 0.16 * esgoto);
    agua = mix(agua, vec3(0.13, 0.12, 0.09), suj.y * 0.7 * esgoto);
    agua = mix(agua, vec3(0.62, 0.60, 0.50), suj.z * 0.55 * esgoto);
  }
  agua = clamp(agua + graoDoPapel(w), 0.0, 1.0);
  // O CANAL: a linha escura onde a água encosta na pedra e a sombra da beira do lado da luz.
  if (pedra > 0.01) {
    float sombraK = max(0.0, dot(rumo, LUZ));
    vec3 aguaP = mix(agua * 0.62, agua, smoothstep(0.0, 2.2, dAgua));
    float largura = (paredeDoCanal + 4.0) * 0.95 * sombraK;
    aguaP *= 1.0 - desce(largura * 0.45, largura + 0.01, dAgua) * 0.32 * step(0.01, sombraK);
    agua = mix(agua, aguaP, pedra);
  }
  // LAVA: no lugar da água (sem espuma, sem céu, sem sol nem lua refletidos). O rio de lava anda em bloco, viscoso:
  // a mesma rapidez de margem a margem (as placas não esticam) e bem mais devagar que a água; no lago e no mar a
  // crosta só deriva. As placas do rio são compridas no rumo da correnteza.
  if (lava > 0.01) {
    // O calor: manchas quentes que somem perto da margem. No lago e no mar ficam paradas no mundo (a crosta deriva
    // por elas); no rio descem com a lava (parada, a mancha virava um risco claro fixo na correnteza).
    // O miolo (longe da margem) é sempre um pouco quente: o canal do meio do rio, o centro do lago.
    float perto = smoothstep(0.0, 0.55, prof);
    float miolo = smoothstep(0.5, 1.0, prof);
    vec3 corL = vec3(0.0);
    if (rio > 0.01) {
      float rapidezDaLava = mix(3.0, 24.0, vel);
      vec2 qr = vec2(f1.y - rapidezDaLava * t, f1.z);
      float calorR = clamp(smoothstep(0.38, 0.75, R(qr / 170.0 + 2.0).a * 0.65 + R(qr / 61.0 + 5.0).b * 0.35) + miolo * 0.6, 0.0, 1.0) * perto;
      // O tamanho das placas sai da meia largura DO RIO (o azul do uF4, igual nele inteiro). Da medida no pixel
      // (meiaLargura) não: ela encolhe na ponta redonda e treme no eixo, a grade das placas mudava de escala ali e a
      // crosta virava um leque de riscos na ponta e um risco ao longo do meio (a grade é dividida pelo tamanho da
      // placa, e a coordenada dela cresce com o tempo de correnteza: o desvio crescia junto).
      float meiaDoRio = f4.b * ${(255 * PASSO_DA_MEIA_U).toFixed(1)};
      corL += rio * corDaLava(qr, 1.35, clamp(meiaDoRio * 0.85, 14.0, 34.0), base, calorR, t, ondas, noite, uPx);
    }
    if (rio < 0.99) {
      vec2 qa = w + mix(vec2(2.2, 1.1), vec2(-1.3, 1.9), mar) * t;
      float calorA = clamp(smoothstep(0.38, 0.75, R(w / 170.0 + 2.0).a * 0.65 + R(w / 61.0 + 5.0).b * 0.35) + miolo * 0.4, 0.0, 1.0) * perto;
      corL += (1.0 - rio) * corDaLava(qa, 1.0, mix(32.0, 40.0, mar), base, calorA, t, ondas, noite, uPx);
    }
    // Junto da margem a lava esfria: a crosta fecha.
    corL = mix(corL, vec3(0.1, 0.07, 0.06), (1.0 - smoothstep(0.0, 4.5, de)) * 0.55);
    agua = mix(agua, clamp(corL + graoDoPapel(w), 0.0, 1.0), lava);
  }
  // A beira rasa deixa ver o chão molhado por baixo; a lava cobre inteira.
  float aa = max(fwidth(de), 0.5);
  // A beira rasa deixa ver o chão; a parada, menos (é funda); o canal e a lava cobrem inteiros.
  float cobre = smoothstep(-aa, aa, de) * mix(mix(mix(0.62, 0.85, parada), 1.0, smoothstep(0.0, 7.0, de)), 1.0, max(lava, pedra));
  // O chão das salas e do Chão Liso por cima: a cobertura lida como distância (meio = a borda), fina em qualquer zoom.
  float cob = f4.r;
  float aaDoChao = max(fwidth(cob), 0.001) * 0.7;
  float semChao = 1.0 - smoothstep(0.5 - aaDoChao, 0.5 + aaDoChao, cob);
  // A COBERTURA DAS PONTES (o mesmo programa, num container por cima dos objetos): só a laje coberta, molhada e a espuma.
  if (uModo.x > 0.5) {
    float alto = smoothstep(0.35, 0.95, nivel);
    float dentro = smoothstep(-0.5, 1.5, mix(d, dAgua, pedra)) * (1.0 - lava);
    vec4 sobreAPonte = cobrirPontes(w, agua, corDaEspuma, alto, molhada, dentro, rumoDaCorrenteza(uv, rio, volta), t) * semChao;
    if (sobreAPonte.a <= 0.002) discard;
    finalColor = sobreAPonte;
    return;
  }
  acc = sobre(acc, agua, cobre);
  acc = sobre(acc, corDaEspuma, clamp(rendaMar, 0.0, 1.0) * 0.9 * (1.0 - lava));
  // O CANAL por cima da água: a parede da beira de cima, o meio-fio dos dois lados e o chão úmido junto dele.
  if (pedra > 0.01 && lava < 0.99) {
    vec4 canal = pedraDoCanal(w, d, sRio, f1.z, banda, molhada, esgoto, volta);
    acc = sobre(acc, canal.rgb, canal.a * pedra);
  }
  acc *= semChao;
  if (acc.a <= 0.002) discard;
  finalColor = acc;
}
`

let programa: GlProgram | null = null
function programaDaAgua(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'agua-do-mapa' })
  return programa
}

/**
 * O shader da água compila nesta placa? Uma vez por renderer, EM SEGUNDO PLANO
 * (`aquecerPrograma.ts`): a conferência na hora travava a primeira água
 * (517 ms no Goa). Não compilou = sem água animada (com aviso).
 */
function aquecerAgua(renderer: Renderer): Promise<boolean> {
  return aquecerPrograma(renderer, programaDaAgua(), '[agua] o shader não compilou nesta placa; a água não aparece')
}

/** O float com filtro linear existe? Sem ele o campo vai sem filtro (a beira fica um pouco mais dura). */
function floatLinear(renderer: Renderer): boolean {
  return 'gl' in renderer && renderer.gl.getExtension('OES_texture_float_linear') !== null
}

// ---------- o ruído (o mesmo do protótipo: 4 canais de fbm de valor, 256 x 256, que se repete) ----------

const LADO_DO_RUIDO = 256
let ruidoPronto: Uint8Array | null = null

/** Os 4 canais do ruído do protótipo (`canalDoRuido`), feitos uma vez por página. Exportado para o teste. */
export function pixelsDoRuidoDaAgua(): Uint8Array {
  if (ruidoPronto !== null) return ruidoPronto
  const L = LADO_DO_RUIDO
  const px = new Uint8Array(L * L * 4)
  let semente = 0x51f15e
  const aleatorio = (): number => {
    semente = (semente + 0x6d2b79f5) >>> 0
    let x = semente
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  for (let c = 0; c < 4; c += 1) {
    const oitavas = [8, 16, 32, 64].map((n) => ({ n, v: Float32Array.from({ length: n * n }, aleatorio) }))
    for (let y = 0; y < L; y += 1) {
      for (let x = 0; x < L; x += 1) {
        let t = 0
        let soma = 0
        let a = 0.5
        for (const o of oitavas) {
          const fx = (x / L) * o.n
          const fy = (y / L) * o.n
          const ix = Math.floor(fx)
          const iy = Math.floor(fy)
          const ux = fx - ix
          const uy = fy - iy
          const sx = ux * ux * (3 - 2 * ux)
          const sy = uy * uy * (3 - 2 * uy)
          const x0 = ix % o.n
          const y0 = iy % o.n
          const x1 = (ix + 1) % o.n
          const y1 = (iy + 1) % o.n
          const va = o.v[y0 * o.n + x0]
          const vb = o.v[y0 * o.n + x1]
          const vc = o.v[y1 * o.n + x0]
          const vd = o.v[y1 * o.n + x1]
          t += a * (va + (vb - va) * sx + (vc - va) * sy + (va - vb - vc + vd) * sx * sy)
          soma += a
          a *= 0.5
        }
        px[(y * L + x) * 4 + c] = Math.min(255, Math.max(0, Math.round((t / soma) * 255)))
      }
    }
  }
  ruidoPronto = px
  return px
}

// ---------- o renderer ----------

export interface EntradaDaAgua {
  /** Id da cena (com o piso): cena nova refaz o campo na hora, sem esperar. */
  cena: string
  aguas: readonly Agua[]
  grid: number
  /** O mapa e o que está em volta (`lib/agua/entorno.ts`): a água não passa do mapa. Ausente = como antes. */
  entorno?: EntornoDaAgua
}

export interface AguaDoMapa {
  /** A água viva (no jogador, só onde ele vê agora). */
  readonly camada: Container
  /** No jogador: a mesma água com o tempo parado, para o que ele só lembra (`null` no editor). */
  readonly camadaParada: Container | null
  /**
   * A ÁGUA POR CIMA DAS PONTES (08/12/2026): na Alta a laje e os degraus para o canal somem debaixo da água turva;
   * na descida a laje sai molhada e seca. Mora logo acima dos objetos (`lib/camadas/ordem.ts`).
   */
  readonly camadaSobreAsPontes: Container
  atualizar: (entrada: EntradaDaAgua | null) => void
  /** Os objetos do piso: as pontes e os degraus para o canal que a água cobre na Alta. Mesma lista = nada muda. */
  setPontes: (props: readonly Prop[] | undefined) => void
  /** O pedaço do mundo à vista: sem água nele, a água não pede quadro. */
  ajustarAVista: (vista: Caixa | null) => void
  setPeriodo: (periodo: Periodo | null) => void
  /** Os efeitos do mapa ligados (com "menos movimento" a água fica parada de qualquer jeito). */
  setAnimar: (animar: boolean) => void
  /** Medidas para o teste e a prova: quantos campos refeitos e o tempo do último. */
  readonly medidas: { campos: number; ultimoCampoMs: number; texels: number }
  destruir: () => void
}

interface Copia {
  mesh: Mesh<Geometry, Shader>
  /** Os valores dos uniforms (o UniformGroup lê estes mesmos arrays). */
  caixa: Float32Array
  agua: Float32Array
  campo: Float32Array
  modo: Float32Array
}

/** Uma ponte em px de mundo: o centro, a meia largura e altura, o giro. */
interface PonteNaAgua {
  x: number
  y: number
  meiaL: number
  meiaA: number
  cos: number
  sin: number
}

/** A ponte cabe na água: as que não tocam a caixa do campo ficam de fora (a lista de 16 é das que importam). */
function pontesDosObjetos(props: readonly Prop[] | undefined): PonteNaAgua[] {
  if (props === undefined) return []
  const saida: PonteNaAgua[] = []
  for (const p of props) {
    if (!ehCaminhoSobreAAgua(p) || p.hidden === true || ![p.x, p.y, p.width, p.height].every(Number.isFinite) || p.width <= 0 || p.height <= 0) continue
    const giro = rotationTrig(p.rotation ?? 0)
    saida.push({ x: p.x, y: p.y, meiaL: p.width / 2, meiaA: p.height / 2, cos: giro.cos, sin: giro.sin })
  }
  return saida
}

/** A caixa da ponte girada (px de mundo). */
function caixaDaPonte(p: PonteNaAgua): Caixa {
  const ex = Math.abs(p.meiaL * p.cos) + Math.abs(p.meiaA * p.sin)
  const ey = Math.abs(p.meiaL * p.sin) + Math.abs(p.meiaA * p.cos)
  return { minX: p.x - ex, minY: p.y - ey, maxX: p.x + ex, maxY: p.y + ey }
}

const tocam = (a: Caixa, b: Caixa): boolean => a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY

export function criarAguaDoMapa(dep: {
  renderer: Renderer
  /** O ticker CRU do app (não o `relogio`, que desenha todo quadro). */
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `desenhoSobPedido.pedir`: desenha no próximo quadro. */
  pedir: () => void
  reducedMotion: () => boolean
  /** Jogador: faz também a cópia parada para o lembrado. */
  comCopiaParada?: boolean
  aoMudar?: (estado: { aguas: number; animando: boolean }) => void
}): AguaDoMapa {
  const camada = new Container()
  camada.label = 'agua'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  const camadaParada = dep.comCopiaParada === true ? new Container() : null
  if (camadaParada !== null) {
    camadaParada.label = 'agua-parada'
    camadaParada.eventMode = 'none'
    camadaParada.interactiveChildren = false
    camadaParada.visible = false
  }
  const camadaSobreAsPontes = new Container()
  camadaSobreAsPontes.label = 'agua-sobre-as-pontes'
  camadaSobreAsPontes.eventMode = 'none'
  camadaSobreAsPontes.interactiveChildren = false
  camadaSobreAsPontes.visible = false
  const medidas = { campos: 0, ultimoCampoMs: 0, texels: 0 }
  let copias: Copia[] = []
  /** A cópia que desenha por cima das pontes (`uModo.x` = 1). */
  let cobertura: Copia | null = null
  /** A cópia do lembrado (jogador), com o tempo parado. */
  let copiaParada: Copia | null = null
  let ruido: TextureSource | null = null
  let fontes: TextureSource[] = []
  let campo: CampoComposto | null = null
  /** A caixa das águas em px de mundo (para saber se há água na tela). */
  let caixaNoMundo: Caixa | null = null
  /** A caixa só das águas que mexem (o lago parado não pede quadro). */
  let caixaQueMexe: Caixa | null = null
  let vista: Caixa | null = null
  let animar = true
  let noite = 0
  let noTicker = false
  let ultimoPedido = 0
  /** O tempo da água (s): só anda quando ela corre; trocar o nível com a água parada não a faz andar. */
  let tempo = 0
  let ultimoTique = performance.now()
  let pendente: ReturnType<typeof setTimeout> | null = null
  let geracao = 0
  let cenaPedida: string | null = null
  /** A lista do último campo pedido: o recorte do jogador chega novo a cada passo, quase sempre igual. */
  let assinaturaPedida = ''
  let destruido = false
  /** O que foi para a placa da última vez (corpos, cores, mapa e buraco): igual, nada a juntar nem a subir. */
  let compostoAplicado = ''
  /** O buraco do último campo: a mesma caixa com as mesmas formas reaproveita a conta. */
  let buracoFeito: { chave: string; buraco: Uint8Array | null } | null = null
  /** Campo de cada água já feito: chave do corpo + texel. */
  const feitos = new Map<string, { chave: string; texel: number; campo: CampoDoCorpo }>()
  /** O NÍVEL de cada água no desenho (a troca de 1,2 s e a laje que seca), por id. */
  const niveis = criarNiveisDasAguas()
  /** Quem mora em cada vaga do campo que está na placa, e a volta do anel dela (u). */
  let vagasNaPlaca: { id: string; volta: number }[] = []
  /** Por vaga: nível, laje molhada, volta do anel, livre (o `uVagas` do shader, o mesmo nas três cópias). */
  const vagas = new Float32Array(4 * VAGAS_DO_CAMPO)
  /** Por ponte, dois vec4 (o `uPontes`). */
  const pontesNoShader = new Float32Array(8 * PONTES_NA_AGUA)
  let pontesLidas: readonly Prop[] | undefined
  let pontes: PonteNaAgua[] = []

  function montarCopia(alvo: Container, cobre: boolean): Copia | null {
    // Só depois do `aquecerAgua` (o `refazer` espera por ele): compilado ou não, já se sabe.
    if (programaPronto(dep.renderer, programaDaAgua()) !== true) return null
    ruido ??= new BufferImageSource({
      resource: pixelsDoRuidoDaAgua(),
      width: LADO_DO_RUIDO,
      height: LADO_DO_RUIDO,
      format: 'rgba8unorm',
      scaleMode: 'linear',
      addressMode: 'repeat',
      autoGenerateMipmaps: true,
      alphaMode: 'no-premultiply-alpha',
    })
    const caixa = new Float32Array(4)
    const agua = new Float32Array([1, 0, noite, 4])
    const campoU = new Float32Array([0, 0, 1, 1])
    const modo = new Float32Array([cobre ? 1 : 0, 0, 0, 0])
    const ajustes = new UniformGroup({
      uCaixa: { value: caixa, type: 'vec4<f32>' },
      uAgua: { value: agua, type: 'vec4<f32>' },
      uCampo: { value: campoU, type: 'vec4<f32>' },
      uModo: { value: modo, type: 'vec4<f32>' },
      uVagas: { value: vagas, type: 'vec4<f32>', size: VAGAS_DO_CAMPO },
      uPontes: { value: pontesNoShader, type: 'vec4<f32>', size: 2 * PONTES_NA_AGUA },
    })
    const vazio = fontes[0] ?? ruido
    const shader = new Shader({
      glProgram: programaDaAgua(),
      resources: { uRuido: ruido, uF1: fontes[0] ?? vazio, uF2: fontes[1] ?? vazio, uF3: fontes[2] ?? vazio, uF4: fontes[3] ?? vazio, uF5: fontes[4] ?? vazio, agua: ajustes },
    })
    const geometria = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]),
    })
    const mesh = new Mesh<Geometry, Shader>({ geometry: geometria, shader })
    mesh.eventMode = 'none'
    alvo.addChild(mesh)
    return { mesh, caixa, agua, campo: campoU, modo }
  }

  function garantirCopias(): boolean {
    if (copias.length > 0) return true
    const viva = montarCopia(camada, false)
    if (viva === null) return false
    copias = [viva]
    if (camadaParada !== null) {
      copiaParada = montarCopia(camadaParada, false)
      if (copiaParada !== null) copias.push(copiaParada)
    }
    cobertura = montarCopia(camadaSobreAsPontes, true)
    if (cobertura !== null) copias.push(cobertura)
    return true
  }

  function haAguaQueMexeNaVista(): boolean {
    if (caixaQueMexe === null) return false
    return vista === null || tocam(caixaQueMexe, vista)
  }

  /** A água corre (o tempo anda): há água que mexe na tela, com os efeitos ligados e sem "menos movimento". */
  const corre = (): boolean => campo !== null && animar && !dep.reducedMotion() && haAguaQueMexeNaVista()
  /** Precisa de quadro: a água corre, ou um nível troca, ou uma laje seca (só a cor; vale com menos movimento). */
  const precisa = (): boolean => campo !== null && (corre() || niveis.ativo())

  function avisar(): void {
    dep.aoMudar?.({ aguas: feitos.size, animando: noTicker })
  }

  /** Os níveis e as lajes de agora no `uVagas`; a cobertura das pontes só aparece com alguma água subindo ou molhada. */
  function escreverVagas(): void {
    let algumaAlta = false
    vagas.fill(0)
    vagasNaPlaca.forEach(({ id, volta }, i) => {
      const { nivel, molhada } = niveis.estado(id)
      vagas[4 * i] = nivel
      vagas[4 * i + 1] = molhada
      vagas[4 * i + 2] = volta
      if (nivel > 0.001 || molhada > 0.001) algumaAlta = true
    })
    camadaSobreAsPontes.visible = campo !== null && cobertura !== null && cobertura.modo[1] > 0 && algumaAlta
  }

  function tique(): void {
    const agora = performance.now()
    const dt = Math.min(250, agora - ultimoTique)
    ultimoTique = agora
    const trocando = niveis.andar(agora)
    escreverVagas()
    if (!corre() && !trocando) {
      sairDoTicker()
      return
    }
    // O tempo vai em todo tique: se outro já desenha a 60, a água anda a 60 junto.
    if (corre()) tempo += dt / 1000
    // A cópia do lembrado (jogador) fica com o tempo parado.
    for (const copia of copias) if (copia !== copiaParada) copia.agua[1] = tempo
    if (agora - ultimoPedido >= MS_POR_QUADRO - 4) {
      ultimoPedido = agora
      dep.pedir()
    }
  }

  function entrarNoTicker(): void {
    if (noTicker || !precisa()) return
    noTicker = true
    ultimoTique = performance.now()
    dep.ticker.add(tique)
    avisar()
  }

  function sairDoTicker(): void {
    if (!noTicker) return
    noTicker = false
    dep.ticker.remove(tique)
    dep.pedir()
    avisar()
  }

  function trocarFontes(c: CampoComposto): void {
    const velhas = fontes
    const linear = floatLinear(dep.renderer)
    const bytes = (dados: Uint8Array, filtro: 'linear' | 'nearest'): BufferImageSource =>
      new BufferImageSource({ resource: dados, width: c.w, height: c.h, format: 'rgba8unorm', scaleMode: filtro, addressMode: 'clamp-to-edge', alphaMode: 'no-premultiply-alpha' })
    fontes = [
      new BufferImageSource({ resource: c.f1, width: c.w, height: c.h, format: 'rgba32float', scaleMode: linear ? 'linear' : 'nearest', addressMode: 'clamp-to-edge', alphaMode: 'no-premultiply-alpha' }),
      bytes(c.f2, 'linear'),
      bytes(c.f3, 'linear'),
      bytes(c.f4, 'linear'),
      bytes(c.f5, 'linear'),
    ]
    for (const copia of copias) {
      const recursos = copia.mesh.shader?.resources
      if (recursos === undefined) continue
      recursos.uF1 = fontes[0]
      recursos.uF2 = fontes[1]
      recursos.uF3 = fontes[2]
      recursos.uF4 = fontes[3]
      recursos.uF5 = fontes[4]
    }
    for (const f of velhas) f.destroy()
  }

  /** As pontes que tocam a água no `uPontes` e o retângulo da cobertura (só em volta delas). */
  function aplicarPontes(): void {
    if (cobertura === null) return
    const naAgua = caixaNoMundo === null ? [] : pontes.filter((p) => caixaNoMundo !== null && tocam(caixaDaPonte(p), caixaNoMundo)).slice(0, PONTES_NA_AGUA)
    pontesNoShader.fill(0)
    let caixa: Caixa | null = null
    naAgua.forEach((p, i) => {
      pontesNoShader.set([p.x, p.y, p.meiaL, p.meiaA, p.cos, p.sin, 0, 0], 8 * i)
      const c = caixaDaPonte(p)
      caixa = caixa === null ? c : { minX: Math.min(caixa.minX, c.minX), minY: Math.min(caixa.minY, c.minY), maxX: Math.max(caixa.maxX, c.maxX), maxY: Math.max(caixa.maxY, c.maxY) }
    })
    cobertura.modo[1] = naAgua.length
    const c = caixa as Caixa | null
    if (c !== null && caixaNoMundo !== null) {
      // A espuma da frente e a esteira saem um pouco da laje (16 u): meia casa de folga (a casa em px de mundo).
      const folga = 0.5 * (CASA_U / uPorPxDoCampo())
      const x0 = Math.max(c.minX - folga, caixaNoMundo.minX)
      const y0 = Math.max(c.minY - folga, caixaNoMundo.minY)
      const x1 = Math.min(c.maxX + folga, caixaNoMundo.maxX)
      const y1 = Math.min(c.maxY + folga, caixaNoMundo.maxY)
      cobertura.caixa.set([x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)])
    }
    escreverVagas()
    dep.pedir()
  }

  /** u por px de mundo do campo na placa (a grade de quando ele foi feito). */
  function uPorPxDoCampo(): number {
    return copias[0]?.agua[0] ?? 1
  }

  /** O campo pronto: sobe as texturas, acerta o retângulo e liga o tempo. */
  function aplicar(c: CampoComposto | null, grid: number, mapa: EntornoDaAgua['mapa'] = null, novasVagas: { id: string; volta: number }[] = [], mexe: Caixa | null = null): void {
    campo = c
    const k = uPorPx(grid)
    // O retângulo do campo em px de mundo, cortado ao mapa: o que passa da borda não é desenhado.
    const x = c === null ? 0 : Math.max((c.x0 * c.texel) / k, mapa === null ? -Infinity : 0)
    const y = c === null ? 0 : Math.max((c.y0 * c.texel) / k, mapa === null ? -Infinity : 0)
    const x1 = c === null ? 0 : Math.min(((c.x0 + c.w) * c.texel) / k, mapa === null ? Infinity : mapa.largura)
    const y1 = c === null ? 0 : Math.min(((c.y0 + c.h) * c.texel) / k, mapa === null ? Infinity : mapa.altura)
    if (c === null || c.w <= 0 || c.h <= 0 || x1 <= x || y1 <= y) {
      campo = null
      caixaNoMundo = null
      caixaQueMexe = null
      vagasNaPlaca = []
      camada.visible = false
      camadaSobreAsPontes.visible = false
      if (camadaParada !== null) camadaParada.visible = false
      sairDoTicker()
      dep.pedir()
      return
    }
    if (!garantirCopias()) return
    trocarFontes(c)
    const largura = x1 - x
    const altura = y1 - y
    caixaNoMundo = { minX: x, minY: y, maxX: x + largura, maxY: y + altura }
    caixaQueMexe = mexe
    vagasNaPlaca = novasVagas
    medidas.texels = c.w * c.h
    for (const copia of copias) {
      copia.caixa.set([x, y, largura, altura])
      copia.agua[0] = k
      copia.agua[2] = noite
      copia.agua[3] = c.texel
      copia.campo.set([c.x0, c.y0, 1 / c.w, 1 / c.h])
    }
    camada.visible = true
    if (camadaParada !== null) camadaParada.visible = true
    aplicarPontes()
    dep.pedir()
    entrarNoTicker()
    avisar()
  }

  /**
   * Refaz o campo sem travar a tela: um corpo por tarefa, o ruído (a primeira
   * vez) noutra, a junção noutra e a subida para a placa noutra, essa só com o
   * shader já compilado (ele compila em segundo plano enquanto os corpos se fazem).
   */
  function refazer(entrada: EntradaDaAgua): void {
    geracao += 1
    const minha = geracao
    const corpos = entrada.aguas
      .map((a, i) => {
        const corpo = corpoDaAgua(a, entrada.grid, entrada.entorno)
        return { agua: a, corpo: corpo === null ? null : comVaga(corpo, i) }
      })
      .filter((x): x is { agua: Agua; corpo: CorpoDoCampo } => x.corpo !== null)
      .map((x) => ({ ...x, chave: chaveDoCorpo(x.agua, x.corpo) }))
    const mapa = entrada.entorno?.mapa ?? null
    if (corpos.length === 0) {
      feitos.clear()
      compostoAplicado = ''
      aplicar(null, entrada.grid)
      return
    }
    const compilou = aquecerAgua(dep.renderer)
    const texel = texelDasAguas(corpos.map((x) => x.corpo))
    const vivos = new Set(corpos.map((x) => x.agua.id))
    for (const id of [...feitos.keys()]) if (!vivos.has(id)) feitos.delete(id)
    const fila = corpos.filter(({ agua, chave }) => {
      const feito = feitos.get(agua.id)
      return feito === undefined || feito.chave !== chave || feito.texel !== texel
    })
    const t0 = performance.now()
    const vale = (): boolean => minha === geracao && !destruido
    // Quem mora em cada vaga (a posição na lista) e a volta do anel, para o `uVagas`.
    const novasVagas: { id: string; volta: number }[] = []
    for (const { agua, corpo } of corpos) if (corpo.vaga !== undefined) novasVagas[corpo.vaga] = { id: agua.id, volta: corpo.anel ?? 0 }
    for (let i = 0; i < novasVagas.length; i += 1) novasVagas[i] ??= { id: '', volta: 0 }
    const k = uPorPx(entrada.grid)
    const subir = (composto: CampoComposto | null, chaveDoComposto: string): void => {
      void compilou.then(() => {
        if (!vale()) return
        compostoAplicado = chaveDoComposto
        // A caixa das águas que mexem (px de mundo): o lago parado sozinho na tela não pede quadro.
        let mexe: Caixa | null = null
        for (const { agua, corpo } of corpos) {
          const feito = feitos.get(agua.id)
          if (feito === undefined || corpo.parada === 1) continue
          const c = { minX: (feito.campo.x0 * texel) / k, minY: (feito.campo.y0 * texel) / k, maxX: ((feito.campo.x0 + feito.campo.w) * texel) / k, maxY: ((feito.campo.y0 + feito.campo.h) * texel) / k }
          mexe = mexe === null ? c : { minX: Math.min(mexe.minX, c.minX), minY: Math.min(mexe.minY, c.minY), maxX: Math.max(mexe.maxX, c.maxX), maxY: Math.max(mexe.maxY, c.maxY) }
        }
        aplicar(composto, entrada.grid, mapa, novasVagas, mexe)
        medidas.campos += 1
        medidas.ultimoCampoMs = performance.now() - t0
      })
    }
    const juntar = (): void => {
      if (!vale()) return
      let caixa: CaixaEmTexels | null = null
      const lista: { agua: Agua; corpo: CorpoDoCampo; campo: CampoDoCorpo }[] = []
      for (const { agua, corpo } of corpos) {
        const feito = feitos.get(agua.id)
        if (feito === undefined) continue
        lista.push({ agua, corpo, campo: feito.campo })
        caixa = unirCaixas(caixa, feito.campo)
      }
      // O chão por cima (salas e o Chão Liso de cada água) que toca a caixa: o buraco só é refeito quando ele muda.
      const formas = caixa === null ? [] : formasDoBuraco({ ...caixa, texel }, entrada.entorno, entrada.grid, lista)
      // A peça de Chão Liso que só fica por cima de uma das águas que toca depende de quem manda em cada texel (as formas das águas).
      const comDono = formas.some((f) => f.soNas !== undefined)
      const chaveDoBuraco = caixa === null ? '' : `${caixa.x0},${caixa.y0},${caixa.w},${caixa.h},${texel}|${JSON.stringify(formas)}${comDono ? `|${corpos.map((c) => c.chave).join(';')}` : ''}`
      // O líquido, a parada, o canal, o esgoto e a vaga entram: trocar só eles não refaz o campo do corpo, mas refaz a junção.
      // O NÍVEL não entra: ele anda no uniform, sem refazer nada.
      const chaveDoComposto = JSON.stringify([texel, mapa, corpos.map(({ chave, corpo }) => [chave, chaveDoDesenho(corpo), corpo.anel ?? 0]), chaveDoBuraco])
      // Nada mudou no que está na placa (uma sala mexida longe da água, o mesmo recorte de novo, só o nível).
      if (campo !== null && chaveDoComposto === compostoAplicado) return
      const composto = caixa === null ? null : comporCampo(lista, caixa, texel, comDono)
      setTimeout(() => furar(composto, formas, chaveDoBuraco, chaveDoComposto), 0)
    }
    const furar = (composto: CampoComposto | null, formas: FormaDoBuraco[], chaveDoBuraco: string, chaveDoComposto: string): void => {
      if (!vale()) return
      if (composto !== null && formas.length > 0) {
        if (buracoFeito === null || buracoFeito.chave !== chaveDoBuraco) buracoFeito = { chave: chaveDoBuraco, buraco: buracoDoCampo(composto, texel, formas, composto.dono) }
        porOBuraco(composto.f4, buracoFeito.buraco)
      }
      setTimeout(() => subir(composto, chaveDoComposto), 0)
    }
    let ruidoFeito = ruido !== null
    const proximo = (): void => {
      if (!vale()) return
      const item = fila.shift()
      if (item === undefined) {
        // O ruído da primeira água (feito uma vez por página) numa tarefa só dele.
        if (!ruidoFeito) {
          ruidoFeito = true
          pixelsDoRuidoDaAgua()
          setTimeout(proximo, 0)
          return
        }
        juntar()
        return
      }
      feitos.set(item.agua.id, { chave: item.chave, texel, campo: campoDoCorpo(item.corpo, texel) })
      setTimeout(proximo, 0)
    }
    proximo()
  }

  /** O nível pedido de cada água: a troca começa NA HORA (o campo, se mudar, vem depois). */
  function mirarNiveis(aguas: readonly Agua[], cenaNova: boolean): void {
    if (cenaNova) niveis.limpar()
    const agora = performance.now()
    const reduzido = dep.reducedMotion() || !animar
    niveis.manter(new Set(aguas.map((a) => a.id)))
    for (const a of aguas) niveis.mirar(a.id, a.nivel === 'alta' && a.liquido !== 'lava' ? 1 : 0, agora, reduzido)
    escreverVagas()
    if (niveis.ativo()) entrarNoTicker()
    dep.pedir()
  }

  return {
    camada,
    camadaParada,
    camadaSobreAsPontes,
    medidas,
    atualizar(entrada) {
      if (destruido) return
      const cenaNova = (entrada?.cena ?? null) !== cenaPedida
      cenaPedida = entrada?.cena ?? null
      if (entrada === null || entrada.aguas.length === 0) {
        niveis.limpar()
        // Já sem água e sem nada na espera: o jogador sem água no recorte não pede quadro a cada passo.
        if (campo === null && pendente === null && assinaturaPedida === '') return
        assinaturaPedida = ''
        if (pendente !== null) clearTimeout(pendente)
        pendente = null
        geracao += 1
        feitos.clear()
        aplicar(null, entrada?.grid ?? 1)
        return
      }
      // O entorno entra pelo conteúdo (`chave`): o recorte do jogador chega novo a cada passo, quase sempre igual.
      const assinatura = `${entrada.grid}|${JSON.stringify(entrada.entorno?.mapa ?? null)}|${entrada.entorno?.chave ?? ''}|${JSON.stringify(entrada.aguas)}`
      // A mesma lista do pedido de antes (o feito ou o que está na espera): nada muda.
      if (!cenaNova && assinatura === assinaturaPedida) return
      assinaturaPedida = assinatura
      mirarNiveis(entrada.aguas, cenaNova)
      if (pendente !== null) clearTimeout(pendente)
      pendente = null
      if (cenaNova) {
        feitos.clear()
        refazer(entrada)
      } else {
        pendente = setTimeout(() => {
          pendente = null
          refazer(entrada)
        }, ESPERA_DO_CAMPO_MS)
      }
    },
    setPontes(props) {
      if (props === pontesLidas) return
      pontesLidas = props
      pontes = pontesDosObjetos(props)
      aplicarPontes()
    },
    ajustarAVista(nova) {
      vista = nova
      if (precisa()) entrarNoTicker()
    },
    setPeriodo(periodo) {
      const nova = periodo === 'noite' ? 1 : 0
      if (nova === noite) return
      noite = nova
      for (const copia of copias) copia.agua[2] = noite
      dep.pedir()
    },
    setAnimar(novo) {
      if (novo === animar) return
      animar = novo
      if (precisa()) entrarNoTicker()
      else sairDoTicker()
    },
    destruir() {
      destruido = true
      if (pendente !== null) clearTimeout(pendente)
      sairDoTicker()
      camada.destroy({ children: true })
      camadaParada?.destroy({ children: true })
      camadaSobreAsPontes.destroy({ children: true })
      for (const f of fontes) f.destroy()
      fontes = []
      ruido?.destroy()
      ruido = null
      copias = []
      copiaParada = null
      cobertura = null
    },
  }
}

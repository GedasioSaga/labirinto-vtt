import { BufferImageSource, Container, Geometry, GlProgram, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import type { Abismo, Agua, RecorteDaAgua } from '../types/map'
import type { Caixa } from '../lib/texturas'
import { abismosDoPiso } from '../lib/abismo'
import { ouvirMovimento } from '../lib/movimento'
import { CASA_U } from '../lib/agua/campo'
import { cachoeirasDoAbismo, aguaNoPontoDe, type Cortina } from '../lib/agua/cachoeira'
import { noMapaDaCortina } from '../lib/agua/cachoeiraNoRelevo'
import { sNoRio } from '../lib/agua/comporta'
import { LAVA_NO_SHADER } from './agua/lavaNoShader'
import { QUEDA_VIVA_NO_SHADER } from './agua/quedaVivaNoShader'
import { MS_POR_QUADRO, pixelsDoRuidoDaAgua } from './aguaDoMapa'
import { aquecerPrograma, programaPronto } from './aquecerPrograma'

/**
 * CACHOEIRA no palco (pedido de 08/12/2026, protótipo aprovado
 * `docs/design/agua-niveis/prototipo.html`, parte 3): onde a água encosta na
 * boca do abismo (`lib/agua/cachoeira.ts`), a cortina cai pela parede de cima
 * com o rolo de espuma no alto, os fios que aceleram descendo, a pedra molhada
 * dos lados e a névoa sumindo no escuro; na beira de baixo, só a espuma. Água
 * de esgoto: espuma encardida. Uma Mesh só, logo acima do abismo (no editor no
 * `relevoContainer`; no jogador no contêiner do barranco, sob a máscara do
 * conhecido).
 *
 * RITMO: como a água, 30 quadros por segundo pelo ticker cru, só com cachoeira
 * na tela; com "menos movimento", efeitos do mapa desligados ou fora da tela,
 * fica parada e não pede quadro.
 *
 * NO RELEVO (30/12/2026): a mesma cortina cai pela garganta do rio, no rumo da corrente (`lib/agua/cachoeiraNoRelevo.ts`). É outra
 * instância, acima da pedra do relevo (`criarCachoeiras`); em vez de sumir no escuro, bate na água de baixo, com espuma e névoa.
 *
 * DE LAVA (30/12/2026): o mesmo lugar e a mesma malha, com a lava do rio (`agua/lavaNoShader.ts`): grossa, uns oito avos da pressa da
 * água, placas de crosta que racham e esticam, brasa no pé. Sem espuma e sem névoa.
 *
 * CUSTO: as cortinas são achadas um abismo por tarefa (com espera entre elas), e
 * a malha numa tarefa à parte; a maior tarefa fica em `medidas`.
 */

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
in vec2 aQueda;
in vec3 aCor;
in vec4 aDados;
in float aSeca;
in vec3 aCorrente;
in vec2 aViva;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vMundo;
out vec2 vQueda;
out vec3 vCor;
out vec4 vDados;
out float vSeca;
out vec3 vCorrente;
out vec2 vViva;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vMundo = aPosition;
  vQueda = aQueda;
  vCor = aCor;
  vDados = aDados;
  vSeca = aSeca;
  vCorrente = aCorrente;
  vViva = aViva;
}
`

const PIXEL = `#version 300 es
precision highp float;
in vec2 vMundo;
// x: a queda desde a beira (px; negativa acima dela, na água); y: de través, do meio da cortina (px).
in vec2 vQueda;
in vec3 vCor;
// x: a altura da parede (px); y: a meia largura da água na beira (px); z: esgoto (0 ou 1), 2 = lava; w: 1 = só a espuma da beira de baixo.
in vec4 vDados;
// 1 = o rio secou aqui (comporta fechada): a cachoeira some.
in float vSeca;
// x: a correnteza e y: a espuma da água dela (1 = o padrão); z: 1 = no relevo, bate na água de baixo.
in vec3 vCorrente;
// A ÁGUA VIVA (agua/quedaVivaNoShader.ts): x = a beira quebrada, y = a névoa (na lava, a brasa que respinga).
in vec2 vViva;
uniform sampler2D uRuido;
// x: u por px de mundo; y: o tempo (s).
uniform vec4 uCachoeira;
out vec4 finalColor;
const vec3 ESCURO = vec3(23.0, 18.0, 15.0) / 255.0;

vec4 R(vec2 c) { return texture(uRuido, c / 8.0); }
float contraste(float v, float k) { return clamp((v - 0.5) * k + 0.5, 0.0, 1.0); }
float desce(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
vec3 corRaso(vec3 b) { return clamp(b * 1.17 + vec3(0.03, 0.04, 0.035), 0.0, 1.0); }
vec4 sobre(vec4 baixo, vec3 c, float a) { return vec4(c * a, a) + baixo * (1.0 - a); }

const float PI2 = 6.2831853;
${LAVA_NO_SHADER}
${QUEDA_VIVA_NO_SHADER}// As brasas do pé: pontos quentes que sobem da batida, abrem para os lados e apagam. x = o brilho.
float brasas(vec2 p, float W, float t, float semente) {
  float luz = 0.0;
  for (int k = 0; k < 9; k++) {
    float n = float(k) + semente;
    vec2 h = sorteio(vec2(n * 3.7 + 1.0, n + 5.0));
    float vida = fract(t * mix(0.16, 0.3, h.x) + h.y);
    vec2 m = sorteio(vec2(n + 9.0, floor(t * mix(0.16, 0.3, h.x) + h.y)));
    vec2 onde = vec2((m.x - 0.5) * W * 1.7 * (0.75 + 0.5 * vida), 6.0 - (14.0 + 16.0 * m.y) * vida * (2.0 - vida));
    float raio = mix(2.6, 1.2, vida);
    luz = max(luz, (1.0 - smoothstep(raio * 0.45, raio, length(p - onde))) * (1.0 - vida * vida));
  }
  return luz;
}

// A LAVA CAINDO: a crosta chega inteira na quina, quebra ao dobrar, e as placas esticam e se abrem na descida, com o claro por baixo.
// noEscuro: 1 = a parede do abismo, sem chão embaixo; 0 = o relevo, onde ela bate e se espalha.
vec4 quedaDeLava(float f, float uu, float H, float W, float t, vec3 base, float uPx, float noEscuro, vec2 viva) {
  vec4 acc = vec4(0.0);
  vec2 torta = beiraQuebrada(uu, viva.x * (1.0 - noEscuro));
  f -= torta.x;
  H = max(1.0, H + torta.y - torta.x);
  float vivo = 1.0 - lavaFria(base);
  float fr = clamp(f / H, 0.0, 1.0);
  float u = abs(uu) / W;
  float anda = t * 20.0;
  float torto = (R(vec2((f - anda * 0.6) / 46.0, sign(uu) * 3.0 + 0.5)).b - 0.5) * 0.22;
  // No relevo a malha acaba na beira do rio: a cortina se desfaz antes dela, senão sai um corte reto.
  float beira = torto - 0.12 * (1.0 - noEscuro) + ladoRasgado(f, uu, anda * 0.6, viva.x * (1.0 - noEscuro)) * 0.7;
  float dentro = desce(0.9 + beira, 0.99 + beira, u);
  vec3 quente = mix(base, vec3(1.0, 0.72, 0.28), 0.6);
  // O calor que ela joga na pedra dos lados: no relevo quem está ao lado é o próprio rio.
  acc = sobre(acc, base * 0.9, desce(0.95, 1.6, u) * desce(0.95, 1.35, f / H) * smoothstep(-2.0, 14.0, f) * 0.34 * vivo * noEscuro);
  vec2 q = vec2(f * (1.0 - 0.24 * fr) - anda, uu);
  float miolo = 1.0 - u * u;
  float calor = clamp(mix(0.12, 0.86, smoothstep(-4.0, H * 0.8, f)) * (0.5 + 0.55 * miolo), 0.0, 1.0);
  vec3 cor = corDaLava(q, 1.75, clamp(W * 0.55, 12.0, 26.0), base, calor, t, 0.0, 0.0, uPx);
  // As pregas: a lava desce em cordas grossas, com a luz de cima à esquerda numa beira e a sombra na outra.
  float prega = R(vec2(uu / 21.0 + 2.7, q.x / 150.0)).r - R(vec2((uu + 4.5) / 21.0 + 2.7, q.x / 150.0)).r;
  cor *= 1.0 + clamp(prega * 2.6, -0.34, 0.3);
  cor *= clamp(0.58 + 0.52 * sqrt(max(0.0, miolo)) - 0.12 * uu / W, 0.0, 1.12);
  // As beiras esfriam primeiro: uma casca escura e grossa.
  cor = mix(cor, vec3(0.1, 0.07, 0.06), smoothstep(0.74 + beira, 0.93 + beira, u) * 0.8);
  // A quina: a crosta dobra e quebra, e o claro aparece atravessado.
  float quebra = desce(0.0, 5.0, abs(f - 2.5 - (R(vec2(uu / 38.0 + 5.1, t * 0.03)).r - 0.5) * 16.0)) * contraste(R(vec2(uu / 24.0 + 1.7, t * 0.04)).g, 1.8);
  cor = mix(cor, quente, quebra * 0.62 * vivo * desce(0.6, 0.9, u));
  cor *= 1.0 - 0.3 * smoothstep(6.0, 11.0, f) * desce(11.0, 28.0, f);
  if (noEscuro > 0.5) {
    cor = mix(cor, ESCURO, smoothstep(0.45, 1.36, f / H) * 0.86);
    acc = sobre(acc, cor, dentro * desce(4.0, 18.0, -f) * desce(1.0, 1.42, f / H));
    return sobre(acc, quente, brasas(vec2(uu, f - H * 0.95), W, t, 0.0) * 0.8 * vivo);
  }
  acc = sobre(acc, cor, dentro * desce(4.0, 18.0, -f) * desce(H - 2.0, H + 5.0, f));
  // O PÉ: a lava nova entra quase toda fundida, com ilhas de pele miúdas que o rio leva e que crescem até a crosta dele. Em rolos redondos
  // ela lia a boca de um cano, e sem pele nenhuma, uma faixa lisa.
  vec2 leva = vec2(f - t * 7.0, uu);
  float longe = length(vec2(uu / (W * 1.02), (f - H) / (f < H ? 9.0 : 50.0))) + (R(leva / 34.0 + 3.0).r - 0.5) * 0.6;
  vec3 poca = corDaLava(leva * 1.7, 1.25, clamp(W * 0.55, 12.0, 26.0), base, clamp(1.0 - longe * 0.42, 0.0, 1.0), t, 0.0, 0.0, uPx * 1.7);
  poca = mix(poca, quente, desce(0.0, 0.55, longe) * 0.45 * vivo);
  acc = sobre(acc, poca, desce(0.5, 1.0, longe) * 0.95 * desce(0.76 + beira, 1.02 + beira, u));
  vec3 brasa = mix(quente, vec3(1.0, 0.86, 0.52), 0.5);
  // O respingo: o bafo quente em volta do pé e mais brasas, que saltam para os lados.
  acc = sobre(acc, base * 1.05, nevoaDoPe(f - H, uu, W, vec2(uu, f), t * 0.6) * 0.42 * viva.y * vivo);
  acc = sobre(acc, brasa, brasas(vec2(uu, f - H), W, t, 0.0) * vivo);
  return sobre(acc, brasa, max(brasas(vec2(uu, f - H - 5.0), W * 1.25, t * 1.15, 11.0), brasas(vec2(uu, f - H - 9.0), W * 1.1, t * 0.9, 23.0)) * vivo * smoothstep(0.0, 0.5, viva.y));
}

// NO RELEVO: a queda se vê de cima, da quina ao pé, e embaixo há água. Os riscos seguem o rumo dela, e não o da tela.
vec4 noRelevo(float f, float uu, float H, float W, vec2 w, float t, vec3 base, vec3 esp, float espuma, vec2 viva) {
  vec4 acc = vec4(0.0);
  vec2 torta = beiraQuebrada(uu, viva.x);
  f -= torta.x;
  H = max(1.0, H + torta.y - torta.x);
  float u = abs(uu) / W;
  float rasgo = (R(vec2((f - t * 60.0) / 34.0, sign(uu) * 3.0 + 0.5)).b - 0.5) * 0.16 + ladoRasgado(f, uu, t * 60.0, viva.x);
  float dentro = desce(0.88 + rasgo, 1.0 + rasgo, u);
  if (f < 0.0) {
    // A lâmina: a água alisa, puxa para a beira e clareia na quina.
    float ate = -f;
    acc = sobre(acc, corRaso(base) * 1.05, desce(2.0, 26.0, ate) * 0.4 * dentro);
    float puxa = desce(3.0, 28.0, ate) * contraste(R(vec2(uu / 5.0, (f - t * 75.0) / 16.0) + 4.0).b, 2.3);
    acc = sobre(acc, esp, clamp(puxa * 0.5 * espuma, 0.0, 1.0) * dentro);
    return sobre(acc, min(corRaso(base) * 1.3 + 0.06, vec3(1.0)), desce(0.5, 4.0, ate) * 0.6 * dentro);
  }
  float fr = clamp(f / H, 0.0, 1.0);
  float mv = sqrt(f + 12.0) * 11.0 - t * 175.0;
  float corpo = R(vec2(uu / 14.0, mv / 60.0) + 1.3).r;
  float fino = R(vec2(uu / 5.5, mv / 26.0) + 3.1).g;
  float aerado = smoothstep(0.0, 0.55, fr);
  vec3 cortina = mix(corRaso(base), base * 0.72, contraste(corpo, 1.6) * 0.62);
  cortina = mix(cortina, esp, clamp((contraste(fino, 2.2) * (0.34 + 0.4 * aerado) + 0.14 * aerado) * espuma, 0.0, 1.0));
  float fio = smoothstep(0.64, 0.72, R(vec2(uu / 2.2, mv / 45.0) + 5.5).b) * (0.5 + 0.5 * aerado);
  cortina = mix(cortina, esp, clamp(fio * 0.6 * espuma, 0.0, 1.0));
  // A quina pega luz, e logo abaixo dela a parede faz sombra na água que cai.
  cortina *= 1.0 - 0.26 * smoothstep(0.5, 5.0, f) * desce(6.0, 26.0, f);
  cortina = mix(cortina, min(corRaso(base) * 1.3 + 0.05, vec3(1.0)), desce(0.0, 4.0, f) * 0.6);
  // A queda quebrada: os fios do protótipo, e a pedra da encosta aparecendo no meio deles.
  vec2 pedra = pedraNaQueda(f, uu, H, viva.x);
  if (viva.x > 0.004) {
    vec3 fios = mix(fiosDaQueda(f, uu, H, t, base), esp, pedra.y * 0.7 * espuma);
    fios *= 1.0 - 0.3 * smoothstep(1.0, 6.0, f) * desce(8.0, 22.0, f);
    cortina = mix(cortina, fios, smoothstep(0.0, 0.25, viva.x) * min(1.0, 0.45 + 0.55 * espuma));
    cortina = mix(cortina, vec3(0.27, 0.32, 0.33) * (0.72 + 0.6 * R(vec2(uu / 6.0, f / 6.0) + 3.0).g), pedra.x);
  }
  acc = sobre(acc, cortina, dentro * desce(H - 3.0, H + 5.0, f));
  // O PÉ: a espuma ferve em meia-lua em volta de onde a água bate, e se desmancha rio abaixo.
  vec2 pe = vec2(uu / (W * 1.02), (f - H) / (f < H ? 13.0 : 40.0));
  float longe = length(pe);
  float ferve = contraste(R((vec2(uu, f) - vec2(0.0, t * 17.0)) / 13.0 + 6.0).b * 0.55 + R(vec2(uu, f - t * 34.0) / 6.0 + 2.0).g * 0.45, 2.6);
  acc = sobre(acc, esp, clamp(desce(0.25, 1.0, longe + (ferve - 0.5) * 0.35) * (0.42 + 0.58 * ferve) * espuma, 0.0, 1.0) * 0.92);
  // A névoa que sobe do pé, devagar.
  float dentroDaBeira = mix(1.0, desce(0.8, 1.05, u), step(0.004, viva.x + viva.y));
  float nevoa = desce(0.1, 1.0, length(vec2(uu / (W * 1.05), (f - H) / 34.0))) * contraste(R((w + vec2(t * 3.0, -t * 5.0)) / 34.0 + 2.0).g, 1.6);
  acc = sobre(acc, esp, clamp(nevoa * 0.3 * espuma, 0.0, 1.0) * dentroDaBeira);
  return sobre(acc, mix(esp, vec3(0.93, 0.96, 0.96), 0.5), nevoaDoPe(f - H, uu, W, w, t) * 0.78 * viva.y);
}

void main() {
  float k = uCachoeira.x;
  float t = uCachoeira.y * vCorrente.x;
  // Tudo em u (a casa vale 40 u em qualquer grade): as medidas do protótipo valem iguais.
  float f = vQueda.x * k;
  float uu = vQueda.y * k;
  float H = max(vDados.x * k, 1.0);
  float W = max(vDados.y * k, 1.0);
  vec3 base = vCor;
  float suja = vDados.z;
  vec2 w = vMundo * k;
  vec3 esp = mix(mix(vec3(0.94, 0.95, 0.92), base, 0.08), mix(vec3(0.80, 0.82, 0.72), base, 0.3), suja);
  vec4 acc = vec4(0.0);
  float naAgua = desce(0.86, 1.0, abs(uu) / W);
  if (suja > 1.5) {
    // Na beira de baixo do abismo a lava some atrás da parede sem espirrar: não há o que desenhar.
    if (vDados.w < 0.5) acc = quedaDeLava(f, uu, H, W, t, base, max(length(dFdx(w)), length(dFdy(w))), 1.0 - vCorrente.z, vViva);
  } else if (vCorrente.z > 0.5) {
    acc = noRelevo(f, uu, H, W, w, t, base, esp, vCorrente.y, vViva);
  } else if (vDados.w > 0.5) {
    // A BEIRA DE BAIXO: a água vai embora por trás da parede que não aparece; só a espuma batendo na quina.
    float espuma = desce(1.0, 10.0, f) * contraste(R(vec2(uu / 5.0, (f + t * 40.0) / 4.0) + 4.0).b, 2.2);
    acc = sobre(acc, esp, espuma * 0.7 * naAgua);
  } else if (f < 0.0) {
    // ANTES DA BEIRA, na água: ela alisa, junta espuma e faz o brilho da lâmina na quina.
    float ate = -f;
    acc = sobre(acc, corRaso(base) * 1.04, desce(2.0, 18.0, ate) * 0.3 * naAgua);
    float pre = desce(6.0, 30.0, ate) * contraste(R(vec2(uu / 5.0, (w.y - t * 75.0) / 6.0) + 4.0).b, 2.3);
    acc = sobre(acc, esp, pre * 0.5 * naAgua);
    acc = sobre(acc, min(corRaso(base) * 1.3 + 0.05, vec3(1.0)), desce(0.5, 3.0, ate) * 0.55 * (1.0 - abs(uu) / W) * naAgua);
  } else {
    float fr = f / H;
    float abre = 1.0 + 0.12 * fr;
    float ua = uu / abre;
    float u = ua / W;
    // A pedra molhada dos lados da cortina (no esgoto, puxada para o limo).
    float molhada = desce(1.0, 1.5, abs(u)) * desce(0.9, 1.3, fr);
    acc = sobre(acc, vec3(0.0), 0.25 * molhada);
    acc = sobre(acc, vec3(62.0, 72.0, 44.0) / 255.0 * (1.0 - fr * 0.7), molhada * 0.3 * suja);
    // A CORTINA: os riscos descem cada vez mais rápido (a queda acelera) e ficam mais brancos embaixo.
    float mv = sqrt(f + 12.0) * 11.0 - t * 175.0;
    float corpo = R(vec2(ua / 14.0, mv / 60.0) + 1.3).r;
    float fino = R(vec2(ua / 5.5, mv / 26.0) + 3.1).g;
    float rasgo = (R(vec2(mv / 40.0, sign(u) * 3.0 + 0.5)).b - 0.5) * 0.25;
    float aerado = smoothstep(0.0, 0.5, fr);
    vec3 cortina = mix(corRaso(base) * 0.95, base * 0.78, contraste(corpo, 1.6) * 0.6);
    cortina = mix(cortina, esp, clamp(contraste(fino, 2.2) * (0.35 + 0.45 * aerado) + 0.12 * aerado, 0.0, 1.0));
    // Os fios: riscos finos e nítidos, o corte da água caindo.
    float fio = smoothstep(0.64, 0.72, R(vec2(ua / 2.2, mv / 45.0) + 5.5).b) * (0.5 + 0.5 * aerado);
    cortina = mix(cortina, esp, fio * 0.55);
    cortina = mix(cortina, min(corRaso(base) * 1.25 + 0.04, vec3(1.0)), desce(0.0, 3.0, f) * 0.55);
    // O rolo da beira: espuma batendo logo abaixo da quina.
    float rolo = desce(6.0, 18.0, f) * smoothstep(1.0, 3.0, f) * contraste(R(vec2(ua / 6.0, (f - t * 45.0) / 5.0) + 8.0).b, 2.0);
    cortina = mix(cortina, esp, rolo * 0.85);
    cortina = mix(cortina, ESCURO, smoothstep(0.1, 1.15, fr) * 0.88);
    float alfa = desce(0.82 + rasgo, 1.0 + rasgo, abs(u)) * desce(0.7, 1.3, fr) * (0.72 + 0.28 * contraste(corpo, 1.5));
    acc = sobre(acc, cortina, alfa);
    // A NÉVOA lá embaixo, subindo devagar e sumindo no escuro.
    float en = length(vec2(uu, f - 0.95 * H) / vec2(W * 2.2, H * 0.45));
    float dens = desce(0.2, 1.0, en) * (0.45 + 0.55 * contraste(R((w + vec2(t * 3.0, t * 10.0)) / 30.0 + 2.0).g, 1.7));
    acc = sobre(acc, mix(esp, base, 0.4) * 0.55, dens * 0.48);
  }
  acc *= 1.0 - vSeca;
  if (acc.a <= 0.002) discard;
  finalColor = acc;
}
`

let programa: GlProgram | null = null
function programaDaCachoeira(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'cachoeira-do-mapa' })
  return programa
}

export interface EntradaDaCachoeira {
  /** Id da cena (com o piso): cena nova refaz na hora. */
  cena: string
  aguas: readonly Agua[]
  /** Os abismos do mapa (`abismosDoMapa`, todos os pisos: a lista guardada pela referência) e o piso que vale. */
  abismos: readonly Abismo[] | undefined
  /** As quedas do relevo do andar (`quedasDoAndar`, a lista guardada pela referência). Só a instância do relevo as lê. */
  quedas?: readonly Cortina[]
  piso: number
  grid: number
}

/** As duas cachoeiras da cena juntas (`criarCachoeiras`): a do abismo (`camada`) e a do relevo, que fica acima da pedra dele. */
export interface CachoeirasDaCena extends Omit<CachoeiraDoMapa, 'medidas'> {
  readonly camadaDoRelevo: Container
}

/** O que o palco escreve no elemento, para a prova. `doRelevo` = quantas das cortinas descem o relevo. */
export interface EstadoDasCachoeiras {
  readonly cortinas: number
  readonly doRelevo: number
  readonly animando: boolean
  readonly maiorTarefaMs: number
}

export interface CachoeiraDoMapa {
  readonly camada: Container
  atualizar: (entrada: EntradaDaCachoeira | null) => void
  ajustarAVista: (vista: Caixa | null) => void
  setAnimar: (animar: boolean) => void
  /** Depois de trocar a comporta: a cortina do rio seco some (ou volta) no tempo do rio. */
  acordar: () => void
  /** Para o teste e a prova: quantas cortinas, a maior tarefa da conta (ms) e quantas vezes ela foi feita. */
  readonly medidas: { cortinas: number; maiorTarefaMs: number; contas: number }
  destruir: () => void
}

/** A cortina do rio que secou some (ou volta) em 0,35 s, quando a água passa por ela. */
const SUMIR_S = 0.35

/** O recorte da água sem o seco da comporta: a assinatura da cortina não muda quando o rio seca ou enche. */
function recorteSemSeco(recorte: Agua['recorte']): Omit<RecorteDaAgua, 'seco'> | undefined {
  if (recorte === undefined) return undefined
  const { seco: _seco, ...resto } = recorte
  return resto
}

/** Quanto acima da beira a malha começa (casas): a espuma e o brilho antes da quina. */
const ACIMA_DA_BEIRA_CASAS = 0.75

/** A malha de todas as cortinas: uma tira de quadros por cortina, coluna a coluna. */
function malhaDasCortinas(cortinas: readonly Cortina[], grid: number): { pos: Float32Array; queda: Float32Array; cor: Float32Array; dados: Float32Array; corrente: Float32Array; viva: Float32Array; indices: Uint32Array; caixa: Caixa | null } {
  let vertices = 0
  let quadros = 0
  for (const c of cortinas) {
    vertices += c.colunas.length * 2
    quadros += Math.max(0, c.colunas.length - 1)
  }
  const pos = new Float32Array(vertices * 2)
  const queda = new Float32Array(vertices * 2)
  const cor = new Float32Array(vertices * 3)
  const dados = new Float32Array(vertices * 4)
  const corrente = new Float32Array(vertices * 3)
  const viva = new Float32Array(vertices * 2)
  const indices = new Uint32Array(quadros * 6)
  let v = 0
  let ix = 0
  let caixa: Caixa | null = null
  const passo = grid * 0.25
  for (const c of cortinas) {
    const acima = c.tipo === 'cortina' ? grid * ACIMA_DA_BEIRA_CASAS : 0
    c.colunas.forEach((col, j) => {
      const de = col.topo - acima
      const ate = col.topo + col.queda
      for (const [daColuna, f] of [[de, -acima], [ate, col.queda]] as const) {
        const [x, y] = noMapaDaCortina(c, col.x, daColuna)
        pos.set([x, y], v * 2)
        queda.set([f, col.x - c.centro], v * 2)
        cor.set(c.cor, v * 3)
        dados.set([c.descida, c.meia, c.liquido === 'lava' ? 2 : c.esgoto ? 1 : 0, c.tipo === 'espuma' ? 1 : 0], v * 4)
        corrente.set([...(c.corrente ?? [1, 1]), c.rumo === undefined ? 0 : 1], v * 3)
        if (c.viva !== undefined) viva.set(c.viva, v * 2)
        v += 1
        caixa = caixa === null ? { minX: x, minY: y, maxX: x, maxY: y } : { minX: Math.min(caixa.minX, x), minY: Math.min(caixa.minY, y), maxX: Math.max(caixa.maxX, x), maxY: Math.max(caixa.maxY, y) }
      }
      const anterior = c.colunas[j - 1]
      // Só junta colunas vizinhas (a boca pode cortar a tira).
      if (anterior !== undefined && Math.abs(col.x - anterior.x - passo) < passo * 0.01) {
        const a = v - 4
        indices.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], ix)
        ix += 6
      }
    })
  }
  return { pos, queda, cor, dados, corrente, viva, indices: indices.subarray(0, ix), caixa }
}

export interface DependeDaCachoeira {
  renderer: Renderer
  /** O ticker CRU do app. */
  ticker: Pick<Ticker, 'add' | 'remove'>
  pedir: () => void
  reducedMotion: () => boolean
  /** Jogador: a cachoeira só da água do recorte (`pontoNoLeitoDoRecorte`, com o trecho seco junto). */
  jogador: boolean
  aoMudar?: (estado: { cortinas: number; animando: boolean; maiorTarefaMs: number }) => void
  /** O rio seco pela comporta (`aguaDoMapa.secoNoRio`): a cortina dele some junto, e volta ao abrir. */
  secoNoRio?: (id: string, s: number) => number
  /** Alguma água saindo ou voltando: o tique roda mesmo com a cachoeira parada. */
  secando?: () => boolean
  /** Cai do relevo (`EntradaDaCachoeira.quedas`), e não do abismo. */
  doRelevo?: true
}

/** A do abismo e a do relevo, com a mesma água e o mesmo relógio. Cada uma vai na faixa dela. */
export function criarCachoeiras({ aoMudar, ...dep }: Omit<DependeDaCachoeira, 'doRelevo' | 'aoMudar'> & { aoMudar?: (estado: EstadoDasCachoeiras) => void }): CachoeirasDaCena {
  let abismo = { cortinas: 0, animando: false, maiorTarefaMs: 0 }
  let relevo = abismo
  const avisar = (): void => aoMudar?.({ cortinas: abismo.cortinas + relevo.cortinas, doRelevo: relevo.cortinas, animando: abismo.animando || relevo.animando, maiorTarefaMs: Math.max(abismo.maiorTarefaMs, relevo.maiorTarefaMs) })
  const noAbismo = criarCachoeiraDoMapa({ ...dep, aoMudar: (estado) => { abismo = estado; avisar() } })
  const noRelevo = criarCachoeiraDoMapa({ ...dep, doRelevo: true, aoMudar: (estado) => { relevo = estado; avisar() } })
  const duas = [noAbismo, noRelevo]
  return {
    camada: noAbismo.camada,
    camadaDoRelevo: noRelevo.camada,
    atualizar: (entrada) => duas.forEach((c) => c.atualizar(entrada)),
    ajustarAVista: (vista) => duas.forEach((c) => c.ajustarAVista(vista)),
    setAnimar: (animar) => duas.forEach((c) => c.setAnimar(animar)),
    acordar: () => duas.forEach((c) => c.acordar()),
    destruir: () => duas.forEach((c) => c.destruir()),
  }
}

export function criarCachoeiraDoMapa(dep: DependeDaCachoeira): CachoeiraDoMapa {
  const camada = new Container()
  camada.label = 'cachoeira'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  const medidas = { cortinas: 0, maiorTarefaMs: 0, contas: 0 }
  const ajustes = new Float32Array([1, 0, 0, 0])
  let mesh: Mesh<Geometry, Shader> | null = null
  let ruido: TextureSource | null = null
  let caixa: Caixa | null = null
  let vista: Caixa | null = null
  let animar = true
  let noTicker = false
  let tempo = 0
  let ultimoTique = performance.now()
  let ultimoPedido = 0
  let assinatura = ''
  let geracao = 0
  let destruido = false
  let lidas: EntradaDaCachoeira | null = null

  const naVista = (): boolean => caixa !== null && (vista === null || (caixa.maxX >= vista.minX && caixa.minX <= vista.maxX && caixa.maxY >= vista.minY && caixa.minY <= vista.maxY))
  /** Cada cortina montada: o rio, a medida dela nele, os vértices e quanto já sumiu. */
  let secas: { aguaId: string; s: number | null; de: number; n: number; atual: number }[] = []
  let secaDosVertices = new Float32Array(0)
  let desbotando = false
  let aguasDaConta: readonly Agua[] = []
  let gradeDaConta = 1
  const cai = (): boolean => animar && !dep.reducedMotion()
  const mudaASeca = (): boolean => dep.secoNoRio !== undefined && (desbotando || dep.secando?.() === true)
  const anda = (): boolean => mesh !== null && camada.visible && naVista() && (cai() || mudaASeca())

  /** A seca de cada cortina anda até a do rio (0,35 s; com movimento reduzido, na hora). Devolve se mudou. */
  function andarAsSecas(passo: number): boolean {
    if (dep.secoNoRio === undefined || mesh === null) return false
    let mudou = false
    desbotando = false
    for (const c of secas) {
      const alvo = c.s === null ? 0 : dep.secoNoRio(c.aguaId, c.s)
      const novo = dep.reducedMotion() ? alvo : alvo > c.atual ? Math.min(alvo, c.atual + passo / SUMIR_S) : Math.max(alvo, c.atual - passo / SUMIR_S)
      if (novo !== alvo) desbotando = true
      if (novo === c.atual) continue
      c.atual = novo
      secaDosVertices.fill(novo, c.de, c.de + c.n)
      mudou = true
    }
    if (mudou) mesh.geometry.getBuffer('aSeca').update()
    return mudou
  }

  /** Depois de trocar a comporta: o tique acorda para a cortina sumir ou voltar. */
  function acordar(): void {
    if (anda()) entrar()
  }

  function avisar(): void {
    dep.aoMudar?.({ cortinas: medidas.cortinas, animando: noTicker, maiorTarefaMs: medidas.maiorTarefaMs })
  }

  function tique(): void {
    if (!anda()) {
      sair()
      return
    }
    const agora = performance.now()
    const passo = Math.min(250, agora - ultimoTique) / 1000
    ultimoTique = agora
    if (cai()) {
      tempo += passo
      ajustes[1] = tempo
    }
    const secou = andarAsSecas(passo)
    if (secou || (cai() && agora - ultimoPedido >= MS_POR_QUADRO - 4)) {
      ultimoPedido = agora
      dep.pedir()
    }
  }

  function entrar(): void {
    if (noTicker || !anda()) return
    noTicker = true
    ultimoTique = performance.now()
    dep.ticker.add(tique)
    avisar()
  }

  function sair(): void {
    if (!noTicker) return
    noTicker = false
    dep.ticker.remove(tique)
    dep.pedir()
    avisar()
  }

  function montar(cortinas: Cortina[], grid: number): void {
    const t0 = performance.now()
    medidas.cortinas = cortinas.length
    if (mesh !== null) {
      camada.removeChild(mesh)
      mesh.geometry.destroy()
      mesh.destroy()
      mesh = null
    }
    const malha = malhaDasCortinas(cortinas, grid)
    caixa = malha.caixa
    if (malha.indices.length === 0 || programaPronto(dep.renderer, programaDaCachoeira()) !== true) {
      camada.visible = false
      sair()
      dep.pedir()
      avisar()
      return
    }
    ruido ??= new BufferImageSource({ resource: pixelsDoRuidoDaAgua(), width: 256, height: 256, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'repeat', autoGenerateMipmaps: true, alphaMode: 'no-premultiply-alpha' })
    ajustes[0] = CASA_U / Math.max(1, grid)
    // A seca de cada cortina, vértice a vértice (a malha põe as colunas de cada cortina em ordem, 2 vértices cada).
    secaDosVertices = new Float32Array(malha.pos.length / 2)
    let v0 = 0
    secas = cortinas.map((c) => {
      const meio = c.colunas[Math.floor(c.colunas.length / 2)]
      const agua = aguasDaConta.find((a) => a.id === c.aguaId)
      const s = meio === undefined || agua === undefined ? null : sNoRio(agua, gradeDaConta, ...noMapaDaCortina(c, meio.x, meio.topo))
      const atual = s === null || dep.secoNoRio === undefined ? 0 : dep.secoNoRio(c.aguaId, s)
      const n = c.colunas.length * 2
      secaDosVertices.fill(atual, v0, v0 + n)
      const item = { aguaId: c.aguaId, s, de: v0, n, atual }
      v0 += n
      return item
    })
    const geometria = new Geometry({
      attributes: {
        aSeca: { buffer: secaDosVertices, format: 'float32' },
        aPosition: { buffer: malha.pos, format: 'float32x2' },
        aQueda: { buffer: malha.queda, format: 'float32x2' },
        aCor: { buffer: malha.cor, format: 'float32x3' },
        aDados: { buffer: malha.dados, format: 'float32x4' },
        aCorrente: { buffer: malha.corrente, format: 'float32x3' },
        aViva: { buffer: malha.viva, format: 'float32x2' },
      },
      indexBuffer: malha.indices,
    })
    const shader = new Shader({ glProgram: programaDaCachoeira(), resources: { uRuido: ruido, cachoeira: new UniformGroup({ uCachoeira: { value: ajustes, type: 'vec4<f32>' } }) } })
    mesh = new Mesh<Geometry, Shader>({ geometry: geometria, shader })
    mesh.eventMode = 'none'
    camada.addChild(mesh)
    camada.visible = true
    medidas.maiorTarefaMs = Math.max(medidas.maiorTarefaMs, performance.now() - t0)
    dep.pedir()
    entrar()
    avisar()
  }

  /** Um abismo por tarefa; a malha noutra, só com o programa compilado (em segundo plano). As do relevo já vêm achadas. */
  function refazer(entrada: EntradaDaCachoeira, abismos: readonly Abismo[], prontas: readonly Cortina[]): void {
    geracao += 1
    const minha = geracao
    const vale = (): boolean => minha === geracao && !destruido
    const compilou = aquecerPrograma(dep.renderer, programaDaCachoeira(), '[cachoeira] o shader não compilou nesta placa; a cachoeira não aparece')
    const aguaPara = aguaNoPontoDe(entrada.aguas, entrada.grid, dep.jogador)
    aguasDaConta = entrada.aguas
    gradeDaConta = entrada.grid
    const fila = [...abismos]
    const cortinas: Cortina[] = [...prontas]
    medidas.maiorTarefaMs = 0
    medidas.contas += 1
    const proximo = (): void => {
      if (!vale()) return
      const abismo = fila.shift()
      if (abismo === undefined) {
        void compilou.then(() => {
          if (vale()) montar(cortinas, entrada.grid)
        })
        return
      }
      const t0 = performance.now()
      cortinas.push(...cachoeirasDoAbismo(abismo, entrada.grid, aguaPara))
      medidas.maiorTarefaMs = Math.max(medidas.maiorTarefaMs, performance.now() - t0)
      setTimeout(proximo, 0)
    }
    proximo()
  }

  // "Menos movimento" desligado (no sistema ou na escolha da pessoa) com a cachoeira parada: ela volta a cair sem esperar a câmera mexer.
  const aoMudarAPreferencia = (): void => {
    if (anda()) entrar()
    else sair()
  }
  const pararDeOuvirOMovimento = ouvirMovimento(aoMudarAPreferencia)

  return {
    camada,
    medidas,
    atualizar(entrada) {
      if (destruido) return
      const abismos = entrada === null || dep.doRelevo === true ? [] : abismosDoPiso(entrada.abismos, entrada.piso)
      const quedas = dep.doRelevo === true ? (entrada?.quedas ?? []) : []
      if (entrada === null || entrada.aguas.length === 0 || abismos.length + quedas.length === 0) {
        lidas = null
        if (assinatura === '' && mesh === null) return
        assinatura = ''
        geracao += 1
        montar([], entrada?.grid ?? 1)
        return
      }
      if (lidas !== null && lidas.aguas === entrada.aguas && lidas.abismos === entrada.abismos && lidas.quedas === entrada.quedas && lidas.piso === entrada.piso && lidas.grid === entrada.grid && lidas.cena === entrada.cena) return
      lidas = { aguas: entrada.aguas, abismos: entrada.abismos, quedas: entrada.quedas, piso: entrada.piso, grid: entrada.grid, cena: entrada.cena }
      // O recorte do jogador chega novo a cada passo, quase sempre igual: o conteúdo decide (a cor e o nível não mudam a
      // cortina de lugar). O seco da comporta também não: ele só a apaga, no tempo da água (`secoNoRio`), como no mestre.
      const nova = dep.doRelevo === true ? `${entrada.cena}|${entrada.grid}|${JSON.stringify(quedas)}` : `${entrada.cena}|${entrada.grid}|${JSON.stringify(abismos)}|${JSON.stringify(entrada.aguas.map((a) => [a.id, a.tipo, a.pontos, a.largura, a.reto, a.liquido, a.liquido === 'lava' ? a.velocidade : 0, a.cor, a.corPronta, recorteSemSeco(a.recorte)]))}`
      if (nova === assinatura) return
      assinatura = nova
      refazer(entrada, abismos, quedas)
    },
    ajustarAVista(nova) {
      vista = nova
      if (anda()) entrar()
    },
    acordar,
    setAnimar(novo) {
      if (novo === animar) return
      animar = novo
      if (anda()) entrar()
      else sair()
    },
    destruir() {
      destruido = true
      pararDeOuvirOMovimento()
      sair()
      camada.destroy({ children: true })
      ruido?.destroy()
      ruido = null
      mesh = null
    },
  }
}

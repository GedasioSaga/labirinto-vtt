import { BufferImageSource, Container, earcut, Geometry, GlProgram, Graphics, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import { fracoesDaCor, lerCorDoAmbiente } from '../lib/corDoAmbiente'
import { pointInRing } from '../lib/floorContour'
import { obscuresVision, type PlayerHazard } from '../lib/hazards'
import { drawHazardAreas } from './drawHazards'
import { texturaDoRuido } from './drawNeblina'
import { erroNoContexto } from './malhaDoTraco'
import { AJUSTE_DA_PENUMBRA } from './mapaDePenumbra'
import { casasDoPiso, retangulosDoGas, type RetanguloDoGas } from '../regras/gas'
import { casaPintadaNaMascara, mascaraDoGas, type MascaraDoGas } from '../regras/mascaraDoGas'
import type { PontoDoMundo } from '../regras/ralo'
import type { GasDaCena } from '../types/mapa/gas'
import { criarPuxaoDoGas, type ParteDoPuxao, type SentidoDoPuxao } from './puxaoDoGas'

/**
 * AS SALAS TOMADAS PELO PERIGO, no mestre e no jogador. O fogo, a água e todo
 * perigo sem cor continuam a cor chapada de sempre (`drawHazards.ts`). A
 * FUMAÇA e o VAPOR COM COR (0.6.41) viram GÁS: manchas largas que andam
 * devagar, mais densas aqui e mais ralas ali, cobrindo a sala inteira sem
 * buraco, para o mestre ver até onde o perigo chegou.
 *
 * Na tela do jogador há dois lugares:
 * - a sala vista de fora (pela porta) fica em `recortada`, com a máscara da visão;
 * - a sala em que a ficha DELE está enche de gás também além das duas casas que
 *   ele enxerga, mais escuro e fechado. Fica em `daSala`, que o jogador monta
 *   ACIMA da penumbra: embaixo dela a borda redonda do alcance recortava o gás
 *   numa bola em volta da ficha (o conselho negou duas vezes, 14/12). Nada novo
 *   aparece: o nunca visto continua por cima, e a beirada do conhecido é a da
 *   penumbra, lida dos campos dela.
 *
 * O desenho é um shader sobre o polígono da sala, com o ruído da neblina
 * (`drawNeblina.ts`); por quadro só mudam números dele. Não compilou (placa
 * antiga) ou modo leve: a cor chapada.
 *
 * O GÁS PINTADO (19/12/2026) é FUMAÇA: um retângulo só por gás (a caixa das
 * casas mais 3 de folga) com a máscara de 1 texel por casa
 * (`regras/mascaraDoGas.ts`) e o `PIXEL_DA_FUMACA`, a "Névoa tóxica densa" do
 * protótipo `docs/design/mecanicas/gas-fumaca/` (aprovada pelo dono): o ruído
 * desloca, rasga e rola a borda, que vaza até 0,6 casa para fora da casa
 * pintada. O gás da sala segue no desenho de antes (o protótipo não o cobriu:
 * a sala é um polígono, e o vazamento passaria pela parede).
 */

/** Os números que se ajustam no desenho do gás. */
export const AJUSTE_DO_GAS = {
  /** Lado do ladrilho de ruído, em casas: o tamanho das manchas. */
  ladrilhoEmCasas: 9,
  /** Opacidade onde o gás é mais ralo e onde é mais denso (nunca zero: a sala tomada se lê inteira). */
  alfaRalo: 0.46,
  alfaDenso: 0.84,
  /** Até onde a ficha enxerga (a regra das 2 casas): por mais denso que esteja, o baú e a escada se reconhecem através dele. */
  alfaPertoRalo: 0.44,
  alfaPertoDenso: 0.64,
  /** Além disso: o gás fecha (o escuro do alcance some embaixo dele) e escurece. */
  alfaLongeRalo: 0.85,
  alfaLongeDenso: 0.95,
  claroLonge: 0.68,
  /** Quanto a cor sai mais viva que a da lista: sobre o chão cinza, o rosa puro virava malva. */
  viveza: 1.55,
  /** Deriva das manchas largas e das médias, em ladrilhos por segundo. */
  derivaLarga: [0.009, 0.0035],
  derivaMedia: [-0.021, 0.013],
  /**
   * O GÁS PINTADO como fumaça: os números da "Névoa tóxica densa" do protótipo
   * (`docs/design/mecanicas/gas-fumaca/index.html`, `EFEITOS.densa`), sem
   * mudança. O shader os recebe escritos no texto (`PIXEL_DA_FUMACA`).
   */
  fumaca: {
    /** Quanto o ruído largo e o rolar (curl) deslocam a borda, em casas. */
    warpLargo: 0.5,
    warpCurl: 0.55,
    /** Quanto o ruído fino rasga a borda, e o limiar do campo borrado onde ela fica. */
    rasgo: 0.5,
    limiar: 0.38,
    /** Opacidade na borda e no miolo, quanto o miolo escurece e quanto a beira acende. */
    alfaBorda: 0.56,
    alfaNucleo: 0.94,
    escuro: 0.5,
    aro: 0.8,
    /** Deriva (casas por segundo) e giro do rolar. */
    vel: 0.12,
    velCurl: 0.35,
    /** Os fiapos logo fora da borda, e o estirado (1 = redondo). */
    fiapos: 0.55,
    anis: 1,
    /** Até onde a fumaça vaza além da casa pintada, em casas (aceito pelo dono como no protótipo). */
    vazamento: 0.6,
    /** O bafo ralo em volta, e o volume pela luz de cima à esquerda. */
    halo: 0.12,
    relevo: 0.3,
    /** Para onde a deriva anda (normalizado no uso), e para onde o rolar gira. */
    vento: [0.8, 0.6],
    giro: [0.31, -0.17],
    /** A densidade do controle do protótipo (1 = a aprovada). */
    densidade: 1,
    /** Teto da opacidade do corpo. */
    alfaMaximo: 0.95,
    /** O olho (regra das 2 casas): o alcance dele, e quanto o gás longe dele fecha (fração do alfa do miolo). */
    olhoEmCasas: 2,
    longeFecha: 0.9,
  },
} as const

/** Quantos olhos abrem o gás em volta de si (as fichas do jogador na sala). */
export const OLHOS_NO_GAS = 4
const fracao = (v: number): number => v - Math.floor(v)
/** De quanto em quanto tempo o gás anda: 30 vezes por segundo, como a água. */
const PASSO_MS = 33
/** Em quanto tempo o claro em volta da ficha alcança a ficha que andou. */
const ALCANCAR_MS = 140
/** Em quanto tempo a nuvem do frasco (`GasPintado.nuvem`) chega à força dela, ao estourar e ao se desfazer. */
const ESTOURAR_MS = 380

export interface OlhoNoGas {
  x: number
  y: number
  /** Até onde ele enxerga, em px de mundo. */
  raio: number
}

/**
 * O GÁS PINTADO (Perigo › Gás, `types/mapa/gas.ts`): um gás de um andar. `chave` muda quando o desenho muda (a
 * malha, a máscara e a textura são refeitas só então).
 */
export interface MalhaDoGas {
  chave: string
  cor: string
  /** O lado da casa da grade do gás, em px de mundo. */
  casa: number
  /** As casas em faixas: só a cor chapada (placa sem o shader, modo leve) as desenha. */
  retangulos: readonly RetanguloDoGas[]
  /** A máscara de 1 texel por casa (`regras/mascaraDoGas.ts`), feita na primeira pergunta: a chave igual não a refaz. */
  mascara: () => MascaraDoGas | null
  /** A nuvem do frasco: a força de 0 a 1. Com ela o gás nasce e some aos poucos; ausente = o gás pintado, inteiro. */
  nuvem?: number
  /** O gás pintado mais fraco (`GasPintado.forca`): multiplica o desenho. Ausente = inteiro. */
  forca?: number
}

/** As malhas do gás do piso: uma por gás, com a chave do desenho (o texto dos bits muda quando as casas mudam). */
export function malhasDoGas(gas: GasDaCena | undefined, piso: number): MalhaDoGas[] {
  if (gas === undefined) return []
  return gas.gases.flatMap((g) => {
    const doPiso = casasDoPiso(g, piso)
    if (doPiso === undefined) return []
    let feita: MascaraDoGas | null | undefined
    const mascara = (): MascaraDoGas | null => (feita === undefined ? (feita = mascaraDoGas(gas, g, piso)) : feita)
    const comForca = g.forca === undefined ? {} : { forca: g.forca }
    return [{ ...comForca, chave: `${g.cor}|${gas.casa}|${gas.colunas}|${doPiso.bits}${g.forca === undefined ? '' : `|f${g.forca}`}`, cor: g.cor, casa: gas.casa, retangulos: retangulosDoGas(gas, g, piso), mascara, ...(g.nuvem === undefined ? {} : { nuvem: g.nuvem }) }]
  })
}

/**
 * Os olhos que estão numa casa DESTE gás pintado, no máximo `OLHOS_NO_GAS`, com
 * o alcance do olho do protótipo (2 casas): ali o gás fica ralo e, longe dele, fecha.
 */
export function olhosNoGasPintado(mascara: MascaraDoGas, casa: number, olhos: readonly OlhoNoGas[]): OlhoNoGas[] {
  const raio = AJUSTE_DO_GAS.fumaca.olhoEmCasas * casa
  return olhos
    .filter((o) => casaPintadaNaMascara(mascara, Math.floor(o.x / casa), Math.floor(o.y / casa)))
    .slice(0, OLHOS_NO_GAS)
    .map((o) => ({ x: o.x, y: o.y, raio }))
}

/** Os múltiplos da deriva que o `PIXEL_DA_FUMACA` usa (os do protótipo), na ordem em que vão no `uDerivaDaFumaca`. */
const MULTIPLOS_DA_DERIVA = [1, 1.6, 2.3, 2, 0.5, 1.2, 1.4, 0.8] as const
/** Os 8 pares da deriva e o par do giro, em vec4. */
export const TAMANHO_DA_DERIVA_DA_FUMACA = 20

/**
 * As derivas da fumaça no instante (s, relógio de parede), já em fração do
 * ladrilho de ruído (ele se repete a cada 1): o relógio de parede não cabe
 * num float do shader. Uma por múltiplo, porque a fração de um múltiplo não é o
 * múltiplo da fração. A mesma conta no mestre e na jogadora.
 */
export function derivasDaFumaca(segundos: number, saida: Float32Array): void {
  const { vento, giro, vel, velCurl } = AJUSTE_DO_GAS.fumaca
  const norma = Math.hypot(vento[0], vento[1]) || 1
  const andou = (segundos * vel) / AJUSTE_DO_GAS.ladrilhoEmCasas
  MULTIPLOS_DA_DERIVA.forEach((m, i) => {
    saida[i * 2] = fracao((vento[0] / norma) * andou * m)
    saida[i * 2 + 1] = fracao((vento[1] / norma) * andou * m)
  })
  const girou = (segundos * velCurl) / AJUSTE_DO_GAS.ladrilhoEmCasas
  saida[MULTIPLOS_DA_DERIVA.length * 2] = fracao(giro[0] * girou)
  saida[MULTIPLOS_DA_DERIVA.length * 2 + 1] = fracao(giro[1] * girou)
}

export interface EntradaDosPerigos {
  areas: readonly PlayerHazard[]
  /** O gás pintado (fumaça), fora de qualquer sala, sempre em `recortada` (o recorte e a máscara da visão cortam). */
  malhas?: readonly MalhaDoGas[]
  grid: number
  /**
   * Os olhos do jogador; ausente = mestre (o gás inteiro igual). Na sala, só com a penumbra ligada; no gás
   * pintado, a ficha numa casa dele abre 2 casas em volta (`olhosNoGasPintado`).
   */
  olhos?: readonly OlhoNoGas[]
  /** `false` = gás parado ("Efeitos do mapa" desligado). */
  animar: boolean
  /** Modo leve: tudo na cor chapada. */
  leve?: boolean
  /**
   * O PUXÃO DO RALO (`puxaoDoGas.ts`): as casas que saíram (ou voltaram) neste desenho, em malhas à parte que andam
   * para o ponto de cada ralo. Ausente = o puxão que anda segue andando. Sem o shader (modo leve), nada anda.
   */
  puxao?: PedidoDoPuxao
}

/** Um puxão pedido ao desenho do gás: as partes (uma por ralo e sentido) e quem avisar quando acabar sozinho. */
export interface PedidoDoPuxao {
  partes: readonly { sentido: SentidoDoPuxao; ponto: PontoDoMundo; malhas: readonly MalhaDoGas[] }[]
  aoAcabar?: () => void
}

export interface DependenciasDoGas {
  renderer: Renderer
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `desenhoSobPedido.pedir`: o quadro em que o gás andou. */
  pedir: () => void
  reducedMotion: () => boolean
  /** Relógio de PAREDE em ms (padrão `Date.now()`): a mancha passa no mesmo lugar no mestre e no jogador. */
  agora?: () => number
}

/** Os campos da penumbra (`mapaDePenumbra.ts`): a textura, e o grupo com o `uCampo` (onde ela cai no mundo). */
export interface CamposParaOGas {
  textura: TextureSource
  grupo: UniformGroup
}

export interface PerigosDasSalas {
  readonly camada: Container
  /** O gás da sala em que a ficha está: o jogador o monta ACIMA da penumbra. Vazio no mestre. */
  readonly daSala: Container
  /** O que o jogador só vê onde enxerga: quem monta a cena dele põe a máscara aqui. */
  readonly recortada: Container
  desenhar(entrada: EntradaDosPerigos): void
  /** Liga a penumbra do jogador. Sem ela, a sala da ficha fica recortada pela visão, como as outras. */
  usarPenumbra(campos: CamposParaOGas): void
  /** Quantas salas estão com o gás desenhado (para a conferência). */
  gases(): number
  /** O puxão do ralo está andando? (`desenhar` com `puxao` sem shader não começa nada.) */
  puxando(): boolean
  /** Solta o puxão de agora, sem o `aoAcabar` dele (a pincelada do mestre, outra cena, outro andar). */
  pararOPuxao(): void
  destruir(): void
}

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vPos;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPos = aPosition;
}
`

const PIXEL = `#version 300 es
precision highp float;
in vec2 vPos;
uniform vec4 uColor;
uniform sampler2D uRuido;
// deriva das manchas largas (xy) e das médias (zw), em frações do ladrilho.
uniform vec4 uDeriva;
// 1 / lado do ladrilho (px), alfa ralo, alfa denso.
uniform vec3 uGas;
// até onde a ficha enxerga: alfa ralo, alfa denso.
uniform vec2 uPerto;
// longe da ficha: alfa ralo, alfa denso, o claro que sobra.
uniform vec3 uLonge;
uniform vec3 uCor;
// os campos da penumbra (o G é o conhecido) e onde caem no mundo.
uniform sampler2D uCampos;
uniform vec4 uCampo;
// x, y, raio (px de mundo); w = 1 quando a ficha existe.
uniform vec4 uFichas[${OLHOS_NO_GAS}];
out vec4 finalColor;
const mat2 GIRO = mat2(0.8, -0.6, 0.6, 0.8);
void main() {
  vec2 p = vPos * uGas.x;
  float largo = texture(uRuido, GIRO * p * 0.47 + uDeriva.xy).g;
  vec2 torcao = vec2(largo - 0.5, texture(uRuido, p * 0.33 - uDeriva.yx).r - 0.5);
  vec2 lugar = p + uDeriva.zw + torcao * 0.13;
  float medio = texture(uRuido, lugar).r;
  float fino = texture(uRuido, GIRO * p * 2.3 - uDeriva.zw * 1.7 + torcao * 0.3).g;
  float n = largo * 0.4 + medio * 0.43 + fino * 0.17;
  float denso = smoothstep(0.28, 0.7, n);
  // O volume: a beira da mancha virada para a luz (cima, à esquerda) clareia, a outra escurece.
  float relevo = clamp((medio - texture(uRuido, lugar - vec2(0.03)).r) * 3.0, -1.0, 1.0);
  // O ruído cru, sem teto nem chão: onde ele para num valor só, a beirada do claro vira arco de compasso.
  float lobos = texture(uRuido, GIRO * p * 1.55 + uDeriva.xy * 1.4 + torcao * 0.2).r - 0.5;
  float dentro = 0.0;
  float escuro = 1.0;
  float fechado = 1.0;
  for (int i = 0; i < ${OLHOS_NO_GAS}; i += 1) {
    if (uFichas[i].w < 0.5) continue;
    dentro = 1.0;
    float d = distance(vPos, uFichas[i].xy) / max(uFichas[i].z, 1.0);
    // A cor escurece devagar e aos pedaços, a partir de perto da borda do alcance e passando muito dela: nenhum contorno para o olho fechar.
    escuro = min(escuro, smoothstep(0.55, 1.9, d + lobos * 1.5 + (fino - 0.5) * 0.6));
    // Aberto em todo o alcance; daí para fora fecha aos pedaços, uns logo e outros bem depois. O ruído só atrasa.
    fechado = min(fechado, smoothstep(0.98, 1.4, d - clamp(lobos * 1.6 + 0.3, 0.0, 0.5)));
  }
  // Só escurece onde o gás já fechou: escuro e ainda aberto, o pedaço parecia um furo cor de chão.
  escuro *= fechado;
  float a = mix(uGas.y, uGas.z, denso);
  vec3 cor = uCor * (0.72 + 0.3 * denso + 0.12 * relevo);
  if (dentro > 0.5) {
    a = mix(mix(uPerto.x, uPerto.y, denso), mix(uLonge.x, uLonge.y, denso), fechado);
    cor *= mix(1.0, uLonge.z, escuro);
    // A beirada macia do conhecido, a mesma da penumbra.
    a *= smoothstep(${AJUSTE_DA_PENUMBRA.rampa[0].toFixed(3)}, ${AJUSTE_DA_PENUMBRA.rampa[1].toFixed(3)}, texture(uCampos, (vPos - uCampo.xy) * uCampo.zw).g);
  }
  finalColor = vec4(clamp(cor, 0.0, 1.0) * a, a) * uColor.a;
}
`

const F = AJUSTE_DO_GAS.fumaca
const num = (v: number): string => v.toFixed(4)

/**
 * O GÁS PINTADO como fumaça: o `proposta()` do protótipo da "Névoa tóxica
 * densa", copiado com os números de `AJUSTE_DO_GAS.fumaca` escritos no texto.
 * Fora do protótipo: a casa vem do px de mundo (`uCasa`), a deriva chega já em
 * frações por múltiplo (`uDerivaDaFumaca`, o relógio de parede) e o olho são
 * até 4 fichas (o mais perto manda), como no gás da sala. Sem os lençóis do
 * "Vapor rente ao chão" (na densa eles valem 0 e não mudam nada).
 */
const PIXEL_DA_FUMACA = `#version 300 es
precision highp float;
in vec2 vPos;
uniform vec4 uColor;
uniform sampler2D uRuido;
uniform sampler2D uMasc;
// 1 / lado da casa (px de mundo); a coluna e a linha onde a máscara começa.
uniform vec3 uCasa;
// 1 / largura e 1 / altura da máscara, em casas.
uniform vec2 uMascTam;
uniform vec3 uCor;
// x, y, raio (px de mundo); w = 1 quando a ficha existe.
uniform vec4 uFichas[${OLHOS_NO_GAS}];
// a deriva vezes 1; 1,6 | 2,3; 2 | 0,5; 1,2 | 1,4; 0,8 | o giro do rolar: frações do ladrilho.
uniform vec4 uDerivaDaFumaca[5];
out vec4 finalColor;
const mat2 GIRO = mat2(0.8, -0.6, 0.6, 0.8);
const float LADRILHO = ${num(AJUSTE_DO_GAS.ladrilhoEmCasas)};
const float LIMIAR = ${num(F.limiar)};
const float VAZAMENTO = ${num(F.vazamento)};
const float DENSIDADE = ${num(F.densidade)};

float rR(vec2 q) { return texture(uRuido, q).r; }
float rG(vec2 q) { return texture(uRuido, q).g; }
vec4 masc(vec2 c) { return texture(uMasc, (c - uCasa.yz) * uMascTam); }

// O rolar: o rotacional de um ruído largo (desloca sem amontoar).
vec2 curl(vec2 q) {
  const float e = 1.0 / 128.0;
  return vec2(rG(q + vec2(0.0, e)) - rG(q - vec2(0.0, e)), rG(q - vec2(e, 0.0)) - rG(q + vec2(e, 0.0))) * 14.0;
}

void main() {
  vec2 d10 = uDerivaDaFumaca[0].xy;
  vec2 d16 = uDerivaDaFumaca[0].zw;
  vec2 d23 = uDerivaDaFumaca[1].xy;
  vec2 d20 = uDerivaDaFumaca[1].zw;
  vec2 d05 = uDerivaDaFumaca[2].xy;
  vec2 d12 = uDerivaDaFumaca[2].zw;
  vec2 d14 = uDerivaDaFumaca[3].xy;
  vec2 d08 = uDerivaDaFumaca[3].zw;
  vec2 giro = uDerivaDaFumaca[4].xy;
  vec2 c0 = vPos * uCasa.x;
  vec2 an = vec2(1.0, ${num(F.anis)});
  vec2 q = c0 / LADRILHO;
  // 1. o deslocamento: duas escalas de ruído mais o rolar
  vec2 w = vec2(rR(q * 0.7 * an - d10 + 0.11), rG(q * 0.7 * an - d10 + 0.53)) - 0.5;
  vec2 cu = curl(q * 0.9 + giro);
  vec2 pw = c0 + w * ${num(F.warpLargo)} * 2.0 * vec2(1.0, 1.0 / sqrt(an.y)) + cu * ${num(F.warpCurl)};
  vec4 m0 = masc(c0);
  vec4 mw = masc(pw);
  // 2. o campo: o deslocamento empurra a borda para FORA; para dentro só o rasgo fino (a casa pintada fica coberta)
  float campo = max(mw.g, m0.g - 0.12);
  vec2 qf = (pw / LADRILHO) * an;
  float f1 = rR(qf * 2.4 - d16);
  float f2 = rG(qf * 5.1 + vec2(0.37, 0.11) - d23);
  float e = campo + (f1 * 0.62 + f2 * 0.38 - 0.5) * ${num(F.rasgo)};
  float forma = smoothstep(LIMIAR - 0.06, LIMIAR + 0.10, e);
  // 3. os fiapos: cristas finas do ruído logo fora da borda
  float crista = 1.0 - abs(2.0 * rG((pw / LADRILHO) * vec2(3.3, 5.3) * vec2(1.0, sqrt(an.y)) - d20 + 0.27) - 1.0);
  float fio = pow(crista, 4.0) * smoothstep(LIMIAR - 0.32, LIMIAR - 0.02, e) * (1.0 - forma);
  // 4. o teto do vazamento: nunca mais que VAZAMENTO casas além da casa pintada
  float fora = max(m0.a * 3.0 - 0.5, 0.0);
  forma *= 1.0 - smoothstep(VAZAMENTO * 0.6, VAZAMENTO, fora);
  float tetoFio = 1.0 - smoothstep(VAZAMENTO, VAZAMENTO + 0.45, fora);
  fio *= tetoFio * ${num(F.fiapos)};
  // 5. a densidade: o miolo das áreas grandes mais os novelos
  float largo = rG(q * 0.5 * an - d05);
  float medio = rR(pw / LADRILHO * 1.3 - d12);
  float dens = clamp(mw.b * 0.8 + (largo * 0.5 + medio * 0.5 - 0.5) * 1.3 + 0.32, 0.0, 1.0);
  dens = clamp(dens * DENSIDADE, 0.0, 1.0);
  float a = mix(${num(F.alfaBorda)}, ${num(F.alfaNucleo)}, dens) * forma * clamp(0.75 + 0.25 * DENSIDADE, 0.0, 1.15);
  a = min(a, ${num(F.alfaMaximo)});
  // 6. o olho (regra das 2 casas): perto da ficha o gás fica entre ${AJUSTE_DO_GAS.alfaPertoRalo} e ${AJUSTE_DO_GAS.alfaPertoDenso} e só fecha além dele
  float fechado = 1.0;
  float comOlho = 0.0;
  float lobos = rR(GIRO * q * 1.55 - d14) - 0.5;
  for (int i = 0; i < ${OLHOS_NO_GAS}; i += 1) {
    if (uFichas[i].w < 0.5) continue;
    comOlho = 1.0;
    float d = distance(vPos, uFichas[i].xy) / max(uFichas[i].z, 1.0);
    fechado = min(fechado, smoothstep(0.98, 1.4, d - clamp(lobos * 1.6 + 0.3, 0.0, 0.5)));
  }
  if (comOlho > 0.5) {
    float longe = max(a, ${num(F.alfaNucleo)} * ${num(F.longeFecha)} * forma);
    a = mix(min(a, mix(${num(AJUSTE_DO_GAS.alfaPertoRalo)}, ${num(AJUSTE_DO_GAS.alfaPertoDenso)}, dens) * forma), longe, fechado);
    fio *= mix(0.5, 1.0, fechado);
  }
  // 7. a cor: viva na borda, escura e fechada no miolo, com volume pela luz de cima à esquerda
  float lum = dot(uCor, vec3(0.3, 0.59, 0.11));
  vec3 viva = clamp(vec3(lum) + (uCor - lum) * 1.25, 0.0, 1.0);
  vec3 cor = mix(viva, viva * (1.0 - ${num(F.escuro)}), smoothstep(0.2, 0.9, dens) * mix(0.55, 1.0, fechado));
  // os veios: cristas finas que andam com o rolar e clareiam o corpo
  float veio = pow(1.0 - abs(2.0 * rR(qf * 1.9 + vec2(0.61, 0.23) + cu * 0.03 - d08) - 1.0), 6.0);
  vec3 acesa = clamp(mix(viva, vec3(1.0), 0.34) * 1.08, 0.0, 1.0);
  cor = mix(cor, acesa, veio * 0.22 * fechado);
  float aro = smoothstep(LIMIAR - 0.04, LIMIAR + 0.08, e) * (1.0 - smoothstep(LIMIAR + 0.14, LIMIAR + 0.42, e));
  cor = mix(cor, acesa, aro * ${num(F.aro)});
  float relevo = clamp((medio - rR(pw / LADRILHO * 1.3 - d12 - vec2(0.025))) * 6.0, -1.0, 1.0);
  cor *= 1.0 + relevo * ${num(F.relevo)};
  float aFio = fio * 0.5;
  float bafo = smoothstep(LIMIAR - 0.30, LIMIAR - 0.02, e) * (1.0 - forma) * ${num(F.halo)} * tetoFio;
  vec4 corpo = vec4(clamp(cor, 0.0, 1.0) * a, a);
  vec4 r = corpo + vec4(acesa * aFio, aFio) * (1.0 - corpo.a);
  finalColor = (r + vec4(viva * bafo, bafo) * (1.0 - r.a)) * uColor.a;
}
`

let programa: GlProgram | null = null
function programaDoGas(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'gas-do-perigo' })
  return programa
}

let programaDeFumaca: GlProgram | null = null
function programaDaFumaca(): GlProgram {
  programaDeFumaca ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL_DA_FUMACA, name: 'gas-fumaca' })
  return programaDeFumaca
}

const compilou = new WeakMap<object, Map<GlProgram, boolean>>()

/** O shader compila neste renderer? Uma vez por renderer e programa; não compilou = cor chapada (com aviso). */
function compila(renderer: Renderer, glProgram: GlProgram, nome: string): boolean {
  let doRenderer = compilou.get(renderer)
  if (doRenderer === undefined) {
    doRenderer = new Map()
    compilou.set(renderer, doRenderer)
  }
  const sabido = doRenderer.get(glProgram)
  if (sabido !== undefined) return sabido
  let erro: string | null = 'o renderer não é WebGL'
  if ('gl' in renderer) {
    const gl = renderer.gl
    erro = gl.isContextLost() ? 'contexto perdido' : erroNoContexto(gl, glProgram)
  }
  const ok = erro === null
  doRenderer.set(glProgram, ok)
  if (!ok) console.warn(`[${nome}] o shader não compilou nesta placa; fica a cor chapada (${erro})`)
  return ok
}

/** A cor escolhida, mais viva (longe do cinza dela mesma), de 0 a 1. */
export function corVivaDoGas(cor: string): [number, number, number] {
  const [r, g, b] = fracoesDaCor(cor)
  const cinza = r * 0.3 + g * 0.59 + b * 0.11
  const viva = (v: number): number => Math.min(1, Math.max(0, cinza + (v - cinza) * AJUSTE_DO_GAS.viveza))
  return [viva(r), viva(g), viva(b)]
}

/** Este perigo se desenha como gás? Só a fumaça e o vapor, e só com cor: sem cor, tudo como sempre foi. */
export function ehGas(area: PlayerHazard): boolean {
  return obscuresVision(area.kind) && lerCorDoAmbiente(area.cor) !== undefined
}

/** Os olhos que estão DENTRO da sala, no máximo `OLHOS_NO_GAS`. */
export function olhosNaSala(area: Pick<PlayerHazard, 'points'>, olhos: readonly OlhoNoGas[]): OlhoNoGas[] {
  return olhos.filter((o) => pointInRing(o, area.points)).slice(0, OLHOS_NO_GAS)
}

interface GasDeUmaSala {
  chave: string
  mesh: Mesh<Geometry, Shader>
  cor: UniformGroup
  /** Onde os olhos estão de verdade; o shader os alcança aos poucos. */
  alvos: OlhoNoGas[]
  /** Só no gás pintado: a máscara (para achar os olhos), a textura dela e o lado da casa. */
  fumaca?: { mascara: MascaraDoGas; textura: TextureSource; casa: number }
  /** A nuvem do frasco: a força a que o desenho chega aos poucos. */
  nuvem?: number
}

function chaveDoGas(area: PlayerHazard, grid: number): string {
  return `${area.cor ?? ''}|${grid}|${area.points.map((p) => `${p.x},${p.y}`).join(' ')}`
}

export function criarPerigosDasSalas(dep: DependenciasDoGas): PerigosDasSalas {
  const agora = dep.agora ?? Date.now
  const camada = new Container()
  camada.label = 'perigosDasSalas'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  const recortada = new Container()
  const chapado = new Graphics()
  const gasDeFora = new Container()
  const gasDaSala = new Container()
  gasDaSala.label = 'gasDaSala'
  gasDaSala.eventMode = 'none'
  gasDaSala.interactiveChildren = false
  // O puxão do ralo fica acima do gás e sob a mesma máscara da visão (`recortada`).
  const puxao = criarPuxaoDoGas({ ticker: dep.ticker, pedir: dep.pedir, reducedMotion: dep.reducedMotion, agora })
  recortada.addChild(chapado, gasDeFora, puxao.camada)
  camada.addChild(recortada)

  let salas: GasDeUmaSala[] = []
  let penumbra: CamposParaOGas | null = null
  let ruido: TextureSource | null = null
  let tempo: UniformGroup | null = null
  /** O relógio da fumaça (gás pintado): o grupo e o vetor dele, que `derivar` escreve no lugar. */
  let tempoDaFumaca: UniformGroup | null = null
  let derivaDaFumaca: Float32Array | null = null
  let noRelogio = false
  let andar = false
  let ultimoPasso = 0
  /** Onde o gás parado fica: 0 = aberto já parado; senão, o instante em que parou. */
  let instanteParado = 0

  function derivar(ms: number): void {
    const s = ms / 1000
    if (derivaDaFumaca !== null) derivasDaFumaca(s, derivaDaFumaca)
    if (tempo === null) return
    const { derivaLarga, derivaMedia } = AJUSTE_DO_GAS
    const d = tempo.uniforms.uDeriva as Float32Array // o valor que `criarSala` pôs no grupo
    d[0] = fracao(s * derivaLarga[0])
    d[1] = fracao(s * derivaLarga[1])
    d[2] = fracao(s * derivaMedia[0])
    d[3] = fracao(s * derivaMedia[1])
  }

  /** Leva o claro de cada olho até a ficha, e a nuvem à força dela; `parte` = 1 chega já. */
  function alcancar(sala: GasDeUmaSala, parte: number, daNuvem = parte): void {
    if (sala.nuvem !== undefined) sala.mesh.alpha += (sala.nuvem - sala.mesh.alpha) * daNuvem
    const v = sala.cor.uniforms.uFichas as Float32Array // o valor que `criarSala` pôs no grupo
    for (let i = 0; i < OLHOS_NO_GAS; i += 1) {
      const alvo = sala.alvos[i]
      const k = i * 4
      if (alvo === undefined) {
        v[k + 3] = 0
        continue
      }
      // O olho que acabou de entrar (ou pulou longe) não escorrega pela sala: já nasce no lugar.
      const novo = v[k + 3] === 0 || Math.hypot(alvo.x - v[k], alvo.y - v[k + 1]) > alvo.raio * 2
      const t = novo ? 1 : parte
      v[k] += (alvo.x - v[k]) * t
      v[k + 1] += (alvo.y - v[k + 1]) * t
      v[k + 2] += (alvo.raio - v[k + 2]) * t
      v[k + 3] = 1
    }
  }

  function criarSala(area: PlayerHazard, chave: string, grid: number): GasDeUmaSala | null {
    const cor = lerCorDoAmbiente(area.cor)
    if (cor === undefined || area.points.length < 3) return null
    const pontos = new Float32Array(area.points.length * 2)
    area.points.forEach((p, i) => {
      pontos[i * 2] = p.x
      pontos[i * 2 + 1] = p.y
    })
    const indices = earcut(pontos)
    if (indices.length === 0) return null
    return montarSala(pontos, new Uint32Array(indices), cor, chave, grid)
  }

  /** O gás pintado: UM retângulo (a caixa da máscara) e a textura da máscara, com o shader da fumaça. */
  function criarMalha(malha: MalhaDoGas, chave: string): GasDeUmaSala | null {
    const cor = lerCorDoAmbiente(malha.cor)
    const mascara = malha.mascara()
    if (cor === undefined || mascara === null) return null
    const { casa } = malha
    const x0 = mascara.coluna * casa
    const y0 = mascara.linha * casa
    const x1 = x0 + mascara.largura * casa
    const y1 = y0 + mascara.altura * casa
    // Os 4 canais são dado, não cor: sem pré-multiplicar, filtro linear e a beira repetida (a folga é vazia).
    const textura = new BufferImageSource({
      resource: mascara.bytes,
      width: mascara.largura,
      height: mascara.altura,
      format: 'rgba8unorm',
      scaleMode: 'linear',
      addressMode: 'clamp-to-edge',
      autoGenerateMipmaps: false,
      alphaMode: 'no-premultiply-alpha',
    })
    ruido ??= texturaDoRuido()
    if (tempoDaFumaca === null || derivaDaFumaca === null) {
      derivaDaFumaca = new Float32Array(TAMANHO_DA_DERIVA_DA_FUMACA)
      tempoDaFumaca = new UniformGroup({ uDerivaDaFumaca: { value: derivaDaFumaca, type: 'vec4<f32>', size: TAMANHO_DA_DERIVA_DA_FUMACA / 4 } })
    }
    const grupo = new UniformGroup({
      uCasa: { value: new Float32Array([1 / Math.max(1, casa), mascara.coluna, mascara.linha]), type: 'vec3<f32>' },
      uMascTam: { value: new Float32Array([1 / mascara.largura, 1 / mascara.altura]), type: 'vec2<f32>' },
      uCor: { value: new Float32Array(corVivaDoGas(cor)), type: 'vec3<f32>' },
      uFichas: { value: new Float32Array(OLHOS_NO_GAS * 4), type: 'vec4<f32>', size: OLHOS_NO_GAS },
    })
    const mesh = new Mesh<Geometry, Shader>({
      geometry: new Geometry({
        attributes: { aPosition: { buffer: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]), format: 'float32x2' } },
        indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({ glProgram: programaDaFumaca(), resources: { uRuido: ruido, uMasc: textura, tempoDaFumaca, gas: grupo } }),
    })
    mesh.eventMode = 'none'
    return { chave, mesh, cor: grupo, alvos: [], fumaca: { mascara, textura, casa } }
  }

  function montarSala(pontos: Float32Array, indices: Uint32Array, cor: string, chave: string, grid: number): GasDeUmaSala {
    ruido ??= texturaDoRuido()
    tempo ??= new UniformGroup({ uDeriva: { value: new Float32Array(4), type: 'vec4<f32>' } })
    const { alfaRalo, alfaDenso, alfaPertoRalo, alfaPertoDenso, alfaLongeRalo, alfaLongeDenso, claroLonge, ladrilhoEmCasas } = AJUSTE_DO_GAS
    const grupo = new UniformGroup({
      uGas: { value: new Float32Array([1 / (ladrilhoEmCasas * Math.max(1, grid)), alfaRalo, alfaDenso]), type: 'vec3<f32>' },
      uPerto: { value: new Float32Array([alfaPertoRalo, alfaPertoDenso]), type: 'vec2<f32>' },
      uLonge: { value: new Float32Array([alfaLongeRalo, alfaLongeDenso, claroLonge]), type: 'vec3<f32>' },
      uCor: { value: new Float32Array(corVivaDoGas(cor)), type: 'vec3<f32>' },
      uFichas: { value: new Float32Array(OLHOS_NO_GAS * 4), type: 'vec4<f32>', size: OLHOS_NO_GAS },
    })
    const mesh = new Mesh<Geometry, Shader>({
      geometry: new Geometry({ attributes: { aPosition: { buffer: pontos, format: 'float32x2' } }, indexBuffer: indices }),
      shader: new Shader({
        glProgram: programaDoGas(),
        // Sem penumbra ninguém está "dentro" no shader: a textura dos campos só precisa existir.
        resources: { uRuido: ruido, uCampos: penumbra?.textura ?? ruido, tempo, gas: grupo, ...(penumbra === null ? {} : { penumbra: penumbra.grupo }) },
      }),
    })
    mesh.eventMode = 'none'
    return { chave, mesh, cor: grupo, alvos: [] }
  }

  function soltar(sala: GasDeUmaSala): void {
    const { geometry, shader } = sala.mesh
    sala.mesh.destroy()
    geometry.destroy()
    shader?.destroy()
    sala.fumaca?.textura.destroy()
  }

  /**
   * Começa o puxão do ralo: uma malha de fumaça por gás de cada parte (a máscara feita uma vez, aqui), com os olhos da
   * jogadora já no lugar. Sem o shader (placa antiga, modo leve) não começa nada: `puxando()` diz.
   */
  function puxar(pedido: PedidoDoPuxao, olhos: readonly OlhoNoGas[], leve: boolean): void {
    if (leve || !compila(dep.renderer, programaDaFumaca(), 'fumaça do gás pintado')) {
      puxao.parar()
      return
    }
    const partes: ParteDoPuxao[] = pedido.partes.flatMap((parte) => {
      const pecas = parte.malhas.flatMap((malha) => {
        const sala = criarMalha(malha, `puxao|${malha.chave}`)
        if (sala === null) return []
        sala.alvos = sala.fumaca === undefined ? [] : olhosNoGasPintado(sala.fumaca.mascara, sala.fumaca.casa, olhos)
        alcancar(sala, 1)
        return [{ mesh: sala.mesh, soltar: () => soltar(sala) }]
      })
      // A chave das malhas: as mesmas casas no sentido contrário continuam da presença de agora (`puxaoDoGas.ts`).
      return pecas.length === 0 ? [] : [{ sentido: parte.sentido, ponto: parte.ponto, pecas, chave: parte.malhas.map((m) => m.chave).join(';') }]
    })
    puxao.comecar(partes, pedido.aoAcabar)
  }

  function passo(): void {
    const t = agora()
    const desde = Math.abs(t - ultimoPasso)
    if (desde < PASSO_MS) return
    ultimoPasso = t
    if (dep.reducedMotion()) {
      instanteParado = t
      andar = false
      for (const sala of salas) alcancar(sala, 1)
      sairDoRelogio()
    } else {
      derivar(t)
      for (const sala of salas) alcancar(sala, 1 - Math.exp(-desde / ALCANCAR_MS), 1 - Math.exp(-desde / ESTOURAR_MS))
    }
    dep.pedir()
  }

  function sairDoRelogio(): void {
    if (!noRelogio) return
    noRelogio = false
    dep.ticker.remove(passo)
  }

  return {
    camada,
    recortada,
    daSala: gasDaSala,
    usarPenumbra(campos) {
      penumbra = campos
      for (const sala of salas) soltar(sala)
      salas = []
    },
    gases: () => salas.length,
    puxando: () => puxao.andando(),
    pararOPuxao: () => puxao.parar(),
    desenhar({ areas, malhas = [], grid, olhos, animar, leve, puxao: pedido }) {
      const comGas = leve !== true && areas.some(ehGas) && compila(dep.renderer, programaDoGas(), 'gás do perigo')
      const comFumaca = leve !== true && malhas.length > 0 && compila(dep.renderer, programaDaFumaca(), 'fumaça do gás pintado')
      drawHazardAreas(chapado, comGas ? areas.filter((a) => !ehGas(a)) : areas)
      // Sem o shader (placa antiga, modo leve): o gás pintado em cor chapada, como o perigo sem cor.
      if (!comFumaca) for (const malha of malhas) for (const r of malha.retangulos) chapado.rect(r.x, r.y, r.w, r.h).fill({ color: malha.cor, alpha: AJUSTE_DO_GAS.alfaRalo * (malha.nuvem ?? malha.forca ?? 1) })
      const livres = new Map(salas.map((s) => [s.chave, s]))
      const proximas: GasDeUmaSala[] = []
      for (const area of comGas ? areas : []) {
        if (!ehGas(area)) continue
        const chave = chaveDoGas(area, grid)
        const sala = livres.get(chave) ?? criarSala(area, chave, grid)
        if (sala === null) continue
        livres.delete(chave)
        sala.alvos = penumbra === null ? [] : olhosNaSala(area, olhos ?? [])
        const pai = sala.alvos.length > 0 ? gasDaSala : gasDeFora
        if (sala.mesh.parent !== pai) pai.addChild(sala.mesh)
        proximas.push(sala)
      }
      for (const malha of comFumaca ? malhas : []) {
        const chave = `malha|${malha.chave}`
        const jaTinha = livres.get(chave)
        const sala = jaTinha ?? criarMalha(malha, chave)
        if (sala === null) continue
        livres.delete(chave)
        sala.nuvem = malha.nuvem
        if (malha.nuvem !== undefined && jaTinha === undefined) sala.mesh.alpha = 0
        if (malha.nuvem === undefined) sala.mesh.alpha = malha.forca ?? 1
        // O olho de 2 casas: a ficha numa casa deste gás (no mestre não há olhos: ele vê o gás inteiro).
        sala.alvos = sala.fumaca === undefined ? [] : olhosNoGasPintado(sala.fumaca.mascara, sala.fumaca.casa, olhos ?? [])
        if (sala.mesh.parent !== gasDeFora) gasDeFora.addChild(sala.mesh)
        proximas.push(sala)
      }
      for (const sobra of livres.values()) soltar(sobra)
      salas = proximas

      const vaiAndar = salas.length > 0 && animar && !dep.reducedMotion()
      if (!vaiAndar && andar) instanteParado = agora()
      andar = vaiAndar
      if (andar) {
        if (!noRelogio) {
          noRelogio = true
          ultimoPasso = agora()
          dep.ticker.add(passo)
        }
        derivar(agora())
        for (const sala of salas) alcancar(sala, 0)
      } else {
        sairDoRelogio()
        derivar(instanteParado)
        for (const sala of salas) alcancar(sala, 1)
      }
      if (salas.length > 0) dep.pedir()
      if (pedido !== undefined) puxar(pedido, olhos ?? [], leve === true)
    },
    destruir() {
      puxao.destruir()
      sairDoRelogio()
      for (const sala of salas) soltar(sala)
      salas = []
      ruido?.destroy()
      ruido = null
      tempo = null
      tempoDaFumaca = null
      derivaDaFumaca = null
      gasDaSala.destroy({ children: true })
      camada.destroy({ children: true })
    },
  }
}

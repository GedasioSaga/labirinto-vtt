import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { easeInOutSine, easeInQuad, easeOutCubic, span } from '../../transicoes/curvas'

/**
 * Katana em chamas: a segunda logo do RPG (pedido de 04/11/2026; ajustes do
 * mesmo dia: katana inclinada, logo preta, rasgos de tela inteira e uma flecha
 * de fogo cruzando a espada; v3: as duas surgem e acendem juntas, o emblema
 * inteiro vibra, a flecha é a coisa mais quente da tela e a rajada acelera sem
 * pausa até o rasgo final). Protótipo em docs/design/katana-em-chamas/; a logo
 * parada (SVG e PNG) sai deste mesmo desenho por
 * docs/design/logo-katana/desenhar.cjs.
 *
 * Linha do tempo (sem loop; os números estão em ROTEIRO_DA_KATANA):
 * a katana e a flecha, pretas e cruzadas em X (45 e 135 graus), surgem juntas
 * do escuro, cada uma com um fio frio de luz no contorno (0 a 0,4 s); o
 * emblema inteiro (lâmina, tsuba, cabo e flecha) treme como um objeto só,
 * cada vez mais, com a câmera tremendo junto (0,4 a 1,0 s); as duas pegam fogo
 * no mesmo estouro, a flecha com o fogo mais quente de tudo em volta do corpo
 * preto (o interior dela fica preto, só a borda e a chama brilham), rastro
 * longo saindo das penas, clarão e onda de choque próprios (1,0 a 1,3 s); rasgos atravessam a tela de borda a borda, um em
 * 1,5 s, outro em 1,8 s e uma rajada de 30 que acelera sem parar (o intervalo
 * cai de 0,10 a 0,02 s); o rasgo final entra colado no último (0,03 s depois)
 * e abre em luz laranja que cobre a tela inteira até o fim (4,3 s). O vídeo
 * termina na tela laranja, não no preto.
 *
 * O fogo é chapado em faixas: miolo amarelo-claro, corpo laranja, pontas
 * vermelho-escuras e fumaça que some por cima. Tudo em `ShaderMaterial` sem
 * conversão de cor na saída, como as outras cenas do pacote; a logo é pintada
 * em canvas por `Path2D` na hora, nunca imagem.
 */

/** Os tempos fixos do roteiro, em segundos (a rajada sai deles: ver ROTEIRO_DA_KATANA). */
const TEMPOS = {
  cortinaFim: 0.25,
  /** Katana e flecha saem juntas do escuro. */
  surgeFim: 0.4,
  /** O brilho frio sobe pelo fio da lâmina e pela flecha, do pé à ponta. */
  fioInicio: 0.06,
  fioFim: 0.42,
  vibraInicio: 0.4,
  vibraFim: 1.0,
  /** O estouro: as duas pegam fogo juntas entre a ignição e ignicaoFim. */
  ignicao: 1.0,
  ignicaoFim: 1.3,
  corte1: 1.5,
  corte2: 1.8,
  /** O rasgo final risca a diagonal colado no último corte da rajada; a fenda abre e a luz cobre a tela até coberturaFim. */
  rasgoFinal: 3.5,
  coberturaFim: 4.05,
  fim: 4.3,
} as const

/** Quantos rasgos na rajada, depois dos dois primeiros. */
export const CORTES_NA_RAJADA = 30
/** O intervalo entre dois cortes da rajada cai do primeiro ao último em progressão geométrica (aceleração constante ao ouvido e ao olho). */
const INTERVALO_INICIAL_S = 0.1
const INTERVALO_FINAL_S = 0.02
/** Do último corte rápido ao rasgo final: colado, sem respiro. */
export const FOLGA_ANTES_DO_FINAL_S = 0.03

/** Intervalo depois do corte k da rajada (k = 0 é o primeiro). */
const intervaloDaRajada = (k: number) => INTERVALO_INICIAL_S * Math.pow(INTERVALO_FINAL_S / INTERVALO_INICIAL_S, k / (CORTES_NA_RAJADA - 2))
const DURACAO_DA_RAJADA = Array.from({ length: CORTES_NA_RAJADA - 1 }, (_, k) => intervaloDaRajada(k)).reduce((a, b) => a + b, 0)

/**
 * Roteiro em segundos. `fim` é o duracaoNaturalS do .json (o teste confere).
 * A rajada termina FOLGA_ANTES_DO_FINAL_S antes do rasgo final e começa o
 * quanto os intervalos dela somam antes disso.
 */
export const ROTEIRO_DA_KATANA = {
  ...TEMPOS,
  /** Início do primeiro e do último corte da rajada. */
  rajadaInicio: TEMPOS.rasgoFinal - FOLGA_ANTES_DO_FINAL_S - DURACAO_DA_RAJADA,
  rajadaFim: TEMPOS.rasgoFinal - FOLGA_ANTES_DO_FINAL_S,
} as const

/** Tremor máximo do emblema vibrando (unidades do mundo; a tela tem ~4 de altura: ~14 px em 1080p). */
const VIBRA_MAX = 0.055
/** Quanto do tremor do emblema passa para a câmera enquanto ele vibra. */
const CAMERA_NA_VIBRACAO = 0.45
/** Quanto o risco quente de cada rasgo leva para esfriar até virar marca. */
const BRILHO_DO_CORTE_S = 0.34
/** Quanto o rasgo final leva para riscar a diagonal (a fenda só abre depois). */
const RISCO_FINAL_S = 0.09
/** Deslize de cada metade da imagem ao longo do rasgo (meias-alturas da tela; ~15 px em 1080p). */
const DESLIZE = 0.028
const DESLIZE_FINAL = 0.05
/** Altura do quadro de cada rasgo (unidades da tela a 1 de distância). */
const ALTURA_DO_RASGO = 0.066
/** Quanto cada rasgo passa da borda da tela, em meias-alturas. */
const SOBRA_DO_RASGO = 0.25
const GRAU = Math.PI / 180

/**
 * Um rasgo que atravessa a tela. Centro em fração da tela (x em
 * meias-larguras, y em meias-alturas, de -1 a 1) e ângulo visual em radianos;
 * o comprimento sai da tela de agora (`ajustarTela`), de borda a borda.
 */
export interface Corte {
  inicio: number
  x: number
  y: number
  angulo: number
  /** 1 risca do começo para o fim do traço; -1, ao contrário. */
  sentido: 1 | -1
  /** Quanto leva para riscar de uma borda à outra. */
  risco: number
  /** Espessura relativa (os dois primeiros são mais grossos). */
  grossura: number
  /** Semente das bordas irregulares. */
  semente: number
}

/** Os rasgos, por semente: o mesmo roteiro em toda execução. */
function roteiroDosCortes(): Corte[] {
  const R = ROTEIRO_DA_KATANA
  const rnd = semente(2311)
  const cortes: Corte[] = [
    { inicio: R.corte1, x: 0.06, y: 0.12, angulo: 28 * GRAU, sentido: 1, risco: 0.07, grossura: 1.5, semente: 3.1 },
    { inicio: R.corte2, x: -0.08, y: -0.1, angulo: -34 * GRAU, sentido: -1, risco: 0.07, grossura: 1.5, semente: 7.7 },
  ]
  // A rajada acelera sem pausa: cada intervalo é menor que o anterior, e o último corte cai em rajadaFim.
  let inicio: number = R.rajadaInicio
  for (let k = 0; k < CORTES_NA_RAJADA; k++) {
    if (k > 0) inicio += intervaloDaRajada(k - 1)
    /** 0 no primeiro corte da rajada, 1 no último: os mais rápidos riscam mais depressa. */
    const ritmo = k / (CORTES_NA_RAJADA - 1)
    // Ângulos espalhados: metade de cada lado da horizontal, alguns quase em pé, nunca dois parecidos seguidos.
    const angulo = ((k % 2 === 0 ? 1 : -1) * (10 + rnd() * 70) + (rnd() < 0.2 ? 90 : 0)) * GRAU
    cortes.push({
      inicio: k === CORTES_NA_RAJADA - 1 ? R.rajadaFim : inicio,
      x: (rnd() * 2 - 1) * 0.7,
      y: (rnd() * 2 - 1) * 0.72,
      angulo,
      sentido: rnd() < 0.5 ? 1 : -1,
      risco: 0.05 - 0.02 * ritmo,
      grossura: 0.62 + rnd() * 0.3,
      semente: 11 + k * 5.3,
    })
  }
  return cortes
}

export const CORTES: readonly Corte[] = roteiroDosCortes()

/** Com movimento reduzido só os dois primeiros aparecem, como riscos parados. */
const cortesDaCena = (reduzir: boolean): readonly Corte[] => (reduzir ? CORTES.slice(0, 2) : CORTES)

/** Quantos cortes já começaram em `t` (laço simples: roda a cada quadro, sem criar array). */
function quantosCortesAte(cortes: readonly Corte[], t: number): number {
  let n = 0
  for (const c of cortes) if (c.inicio <= t) n++
  return n
}

/** Sobe em `ataque` segundos e cai exponencial (1/e⁴ em `queda`). */
function pulso(dt: number, ataque: number, queda: number): number {
  if (dt < 0) return 0
  if (dt < ataque) return dt / ataque
  return Math.exp((-(dt - ataque) * 4) / queda)
}

export interface EstadoDaKatana {
  /** Cortina preta: 1 no começo e 0 do fim da cortina em diante (o fim é a luz da própria cena). */
  fade: number
  /** A katana saindo do escuro (0 = invisível, 1 = inteira). */
  aceso: number
  /** A flecha saindo do escuro: igual à katana em todo instante (as duas surgem juntas). */
  acesoDaFlecha: number
  /** Onde o brilho frio está no fio e na flecha: 0 = pé, 1 = ponta. */
  fio: number
  fioForca: number
  /** Amplitude do tremor do emblema inteiro (unidades do mundo). */
  vibracao: number
  /** Cintilação fria do contorno enquanto vibra. */
  cintila: number
  /** Contorno em brasa (a lâmina e a flecha esquentam antes do estouro). */
  quente: number
  /** Fogo da katana: 0 apagado, 1 cheio (passa de 1 no estouro). */
  fogo: number
  calor: number
  /** Onda de calor da katana: 0 = não há, 0..1 = raio crescendo. */
  onda: number
  /** Fogo da flecha: acende no mesmo estouro da katana, sempre mais forte que ela (pico 1,75, assenta em 1,2). */
  flecha: number
  /** Brilho de contraluz da flecha (o halo quente atrás dela). */
  brilhoDaFlecha: number
  /** Clarão branco-quente da flecha no instante da ignição. */
  estouroDaFlecha: number
  /** Onda de choque própria da flecha (elipse ao longo dela): 0 = não há, 0..1 = raio crescendo. */
  ondaDaFlecha: number
  /** Quanto do rastro de chama já saiu das penas: 0 a 1. */
  rastro: number
  /** Clarão de tela. */
  clarao: number
  /** Tremor de câmera. */
  tremor: number
  /** Quantos rasgos já apareceram (sem contar o final). */
  cortes: number
  /** Quanto a luz do rasgo final já abriu: 0 fechada, 1 = a tela inteira coberta. */
  cobertura: number
  /** Calor no fundo (poço laranja atrás da espada). */
  fundo: number
}

/** O estado da cena em `t` (puro: o mesmo `t` dá sempre o mesmo estado). */
export function estadoDaKatana(t: number, reduzir: boolean): EstadoDaKatana {
  const R = ROTEIRO_DA_KATANA
  const tt = Math.max(0, t)
  const desdeIgnicao = tt - R.ignicao
  const desdeFinal = tt - R.rasgoFinal
  const cortes = cortesDaCena(reduzir)

  // O emblema inteiro treme, cada vez mais, até o estouro; depois o tremor some depressa (a câmera é quem treme).
  const vibracao = reduzir ? 0 : tt <= R.vibraFim ? VIBRA_MAX * easeInQuad(span(tt, R.vibraInicio, R.vibraFim)) : VIBRA_MAX * Math.exp(-desdeIgnicao / 0.08)
  // O estouro da katana: sobe a 1,3 em 0,1 s e assenta em 1 até o fim da ignição.
  // No reduzido as duas acendem pela mesma curva lenta (Math.max tira o -0 que o easeInOutSine(0) devolve).
  const acendeNoLugar = Math.max(0, easeInOutSine(span(tt, R.ignicao, R.ignicao + 0.6)))
  const fogo = reduzir
    ? 0.75 * acendeNoLugar
    : desdeIgnicao < 0
      ? 0
      : 1.3 * easeOutCubic(span(tt, R.ignicao, R.ignicao + 0.1)) - 0.3 * easeInOutSine(span(tt, R.ignicao + 0.1, R.ignicaoFim + 0.05))
  // A flecha acende no MESMO instante, mais depressa e mais forte: pico de 1,75 em 0,07 s, assenta em 1,2
  // (acima da katana o tempo todo). No reduzido, acende no lugar, sem estouro, um pouco acima da katana.
  const flecha = reduzir
    ? 0.8 * acendeNoLugar
    : desdeIgnicao < 0
      ? 0
      : 1.75 * easeOutCubic(span(tt, R.ignicao, R.ignicao + 0.07)) - 0.55 * easeInOutSine(span(tt, R.ignicao + 0.07, R.ignicaoFim + 0.05))

  let clarao = 0
  let tremor = 0
  if (!reduzir) {
    clarao = 0.85 * pulso(desdeIgnicao, 0.015, 0.4) + 0.6 * pulso(desdeFinal, 0.02, 0.4)
    tremor = CAMERA_NA_VIBRACAO * vibracao + 0.065 * pulso(desdeIgnicao, 0.004, 0.34) + 0.085 * pulso(desdeFinal, 0.004, 0.5)
    for (const c of cortes) {
      const forte = c.grossura >= 1
      clarao += (forte ? 0.2 : 0.06) * pulso(tt - c.inicio, 0.012, 0.16)
      tremor += (forte ? 0.05 : 0.02) * pulso(tt - c.inicio, 0.004, 0.18)
    }
  }
  // A fenda só abre depois de o rasgo final riscar a diagonal inteira; abre devagar, alaga e assenta nos cantos.
  const abre = R.rasgoFinal + RISCO_FINAL_S
  const cobertura = tt <= abre ? 0 : Math.min(1, 0.05 * easeOutCubic(span(tt, abre, abre + 0.12)) + 0.95 * easeInOutSine(span(tt, abre + 0.06, R.coberturaFim)))
  // Katana e flecha saem do escuro pela mesma curva: nunca uma sem a outra.
  const aceso = easeOutCubic(span(tt, 0.02, R.surgeFim))
  return {
    fade: 1 - easeOutCubic(span(tt, 0, R.cortinaFim)),
    aceso,
    acesoDaFlecha: aceso,
    fio: span(tt, R.fioInicio, R.fioFim),
    fioForca: reduzir ? 0 : Math.sin(Math.PI * span(tt, R.fioInicio, R.fioFim)),
    vibracao,
    cintila: vibracao / VIBRA_MAX,
    quente: reduzir ? easeInOutSine(span(tt, R.ignicao, R.ignicao + 0.6)) : Math.max(0.6 * easeInQuad(span(tt, R.vibraInicio + 0.3, R.vibraFim)), span(tt, R.ignicao, R.ignicao + 0.05)),
    fogo,
    calor: Math.min(1, fogo),
    onda: reduzir || desdeIgnicao < 0 || desdeIgnicao > 0.55 ? 0 : desdeIgnicao / 0.55,
    flecha,
    brilhoDaFlecha: reduzir ? 0 : 0.9 * pulso(desdeIgnicao, 0.015, 0.5) + 0.32 * easeOutCubic(span(tt, R.ignicao, R.ignicao + 0.3)),
    estouroDaFlecha: reduzir ? 0 : pulso(desdeIgnicao, 0.012, 0.3),
    ondaDaFlecha: reduzir || desdeIgnicao < 0 || desdeIgnicao > 0.42 ? 0 : desdeIgnicao / 0.42,
    rastro: reduzir ? acendeNoLugar : easeOutCubic(span(tt, R.ignicao, R.ignicao + 0.2)),
    clarao: Math.min(1, clarao),
    tremor,
    cortes: quantosCortesAte(cortes, tt),
    cobertura,
    fundo: 0.12 * easeOutCubic(span(tt, 0.02, R.surgeFim)) + 0.88 * Math.min(1, fogo),
  }
}

// ── Desenho da logo ──────────────────────────────────────────────────────────
//
// Katana e flecha cruzadas em X, em unidades de 0 a 1024 (y para baixo, como
// no SVG). Cada peça é desenhada "reta" e em pé (x = desvio do eixo, y =
// altura, ponta em cima) e depois girada: a katana a 45 graus (ponta acima à
// direita), a flecha na diagonal oposta (ponta acima à esquerda), as duas
// cruzando no meio da lâmina. A katana tem sori (`centroEm`: um arco só, com a
// barriga para o lado do fio). Ponto `[x, y]` é liso; `[x, y, 1]` é quina. O
// contorno vira cúbicas por Catmull-Rom; os buracos (bo-hi, sulco da tsuba,
// losangos da trama) são subcaminhos lidos com a regra par-ímpar.

type Ponto = number[]
type Par = [number, number]

const EIXO = 512
/** A cor da marca: preto (a silhueta lê pela luz em volta). */
export const COR_DA_KATANA = '#0b0b0d'
/** Ângulos dos eixos (do pé para a ponta), em graus, no sentido matemático (0 = direita, 90 = para cima). */
export const ANGULO_DA_KATANA_GRAUS = 45
export const ANGULO_DA_FLECHA_GRAUS = 135
/** Folga vazada em volta da flecha onde ela passa na frente da katana (unidades do desenho). */
export const FOLGA_DO_CRUZAMENTO = 9
/** Ponta da lâmina e pé do kashira, em unidades do desenho. */
const Y_PONTA = 24
const Y_PE = 1002
/** Onde a lâmina encontra a habaki (a lâmina vai daqui até a ponta). */
const Y_HABAKI = 646
/** O meio da lâmina: onde a flecha cruza. */
const Y_MEIO_DA_LAMINA = (Y_PONTA + Y_HABAKI) / 2
/** Quanto o arco da espada se afasta da reta (unidades do desenho). */
const SORI = 26
/** A tsuba: um disco inteiro (oval) em volta da base da lâmina. */
const TSUBA = { y: 716, rx: 76, ry: 27 } as const
/** Meia-largura da haste da flecha. */
const HASTE = 8.5

/** Centro da espada na altura `y`: arco com a barriga para a esquerda (o lado do fio). */
function centroEm(y: number): number {
  const s = (Y_PE - y) / (Y_PE - Y_PONTA)
  return EIXO + SORI * ((2 * s - 1) * (2 * s - 1) - 1 / 3)
}

type Peca = [x: number, y: number, quina?: 1][]
/** Peça desenhada do lado direito (x > 0); o espelho troca o lado. */
const espelhoDe = (lado: Peca): Peca => lado.map(([x, y, q]) => (q ? [-x, y, 1] : [-x, y]))
const naEspada = (peca: Peca): Ponto[] => peca.map(([x, y, q]) => (q ? [centroEm(y) + x, y, 1] : [centroEm(y) + x, y]))
const noEixoDaFlecha = (peca: Peca): Ponto[] => peca.map(([x, y, q]) => (q ? [EIXO + x, y, 1] : [EIXO + x, y]))

/** Arco do lado direito da tsuba, de onde encosta na habaki (x = xIni, em cima) até o fuchi (x = xFim, embaixo). */
function arcoDaTsuba(xIni: number, xFim: number): Peca {
  const f0 = Math.asin(xIni / TSUBA.rx)
  const f1 = Math.PI - Math.asin(xFim / TSUBA.rx)
  const N = 8
  return Array.from({ length: N + 1 }, (_, k): [number, number, 1?] => {
    const f = f0 + ((f1 - f0) * k) / N
    const x = TSUBA.rx * Math.sin(f)
    const y = TSUBA.y - TSUBA.ry * Math.cos(f)
    return k === 0 || k === N ? [x, y, 1] : [x, y]
  })
}

/** Elipse inteira centrada no eixo da tsuba (para o sulco), no sentido pedido. */
function elipseDaTsuba(rx: number, ry: number, horario: boolean): Peca {
  const N = 20
  return Array.from({ length: N }, (_, k): [number, number] => {
    const f = ((horario ? k : -k) / N) * 2 * Math.PI
    return [rx * Math.sin(f), TSUBA.y - ry * Math.cos(f)]
  })
}

/** Do pé da lâmina para baixo, lado direito: habaki, tsuba (disco), fuchi, tsuka e kashira arredondado. */
const MONTAGEM_DIREITA: Peca = [
  [31, 652, 1],
  ...arcoDaTsuba(32, 31),
  // Fuchi.
  [31, 760, 1],
  // Tsuka.
  [28, 764, 1],
  [26.5, 820],
  [26, 870],
  [27, 920],
  [28.5, 952, 1],
  // Kashira.
  [32, 956, 1],
  [32, 977],
  [26, 994],
  [12, 1001],
]

/** Contorno inteiro da katana em pé, no sentido horário a partir da ponta. */
function contornoDaKatanaEmPe(): Ponto[] {
  // Costas (mune, direita): quase reta até a ponta.
  const costas: Peca = [
    [8, Y_PONTA, 1],
    [13, 50],
    [17, 86],
    [19, 140],
    [21, 300],
    [23, 450],
    [24.5, 600],
    [25, Y_HABAKI, 1],
  ]
  // Fio (ha, esquerda), de baixo para cima, e a fukura curvando até a ponta.
  const fio: Peca = [
    [-25, Y_HABAKI, 1],
    [-24.5, 600],
    [-23, 450],
    [-21, 300],
    [-19.5, 160],
    [-18, 110],
    [-15, 78],
    [-10, 54],
    [-3, 35],
  ]
  return naEspada([...costas, ...MONTAGEM_DIREITA, [0, Y_PE], ...espelhoDe(MONTAGEM_DIREITA).reverse(), ...fio])
}

/** Bo-hi: o sulco ao longo das costas da lâmina, que afina e acaba em ponta antes da kissaki. */
const BO_HI: Peca = [
  [9, 176, 1],
  [11.5, 250],
  [12.5, 420],
  [13, 590],
  [9.5, 616],
  [6, 590],
  [6.5, 420],
  [7.5, 250],
]

/** Losangos vazados da trama da tsuka (tsuka-ito), centrados no eixo. */
const LOSANGOS: Peca[] = Array.from({ length: 6 }, (_, i) => {
  const c = 785 + i * 30.5
  return [
    [0, c - 10.5, 1],
    [16, c, 1],
    [0, c + 10.5, 1],
    [-16, c, 1],
  ]
})

/**
 * Flecha em pé, lado direito, da farpa até o rastro: ponta triangular afiada
 * (yajiri) com farpas curtas, haste fina, três penas em línguas de chama cada
 * vez mais abertas, o encaixe da corda (hazu) e um rastro curto de chama.
 */
const FLECHA_DIREITA: Peca = [
  [33, 134, 1],
  [14, 128, 1],
  [HASTE, 148, 1],
  // Haste.
  [HASTE, 748, 1],
  // Penas: três línguas de chama em gancho, cada uma abre para fora e a ponta volta para trás,
  // cada vez mais longas (como chama puxada pelo voo).
  [17, 772],
  [28, 794],
  [37, 818],
  [38, 852, 1],
  [29, 834],
  [21, 832],
  [28, 852],
  [40, 874],
  [49, 898],
  [48, 936, 1],
  [37, 914],
  [27, 912],
  [35, 932],
  [48, 952],
  [57, 976],
  [52, 1000, 1],
  [41, 982],
  [27, 970],
  [13, 962, 1],
  // Rastro de chama: a língua do meio, que sai do encaixe da corda.
  [15, 976],
  [11, 990],
]

function contornoDaFlechaEmPe(): Ponto[] {
  return noEixoDaFlecha([[0, Y_PONTA, 1], ...FLECHA_DIREITA, [0, Y_PE, 1], ...espelhoDe(FLECHA_DIREITA).reverse()])
}

/** Gira `p` em torno de `pivo` (graus no sentido horário da tela, y para baixo) e leva o pivô a `destino`. */
function girar(p: Ponto, pivo: Par, graus: number, destino: Par): Ponto {
  const c = Math.cos(graus * GRAU)
  const s = Math.sin(graus * GRAU)
  const dx = p[0] - pivo[0]
  const dy = p[1] - pivo[1]
  const x = destino[0] + dx * c - dy * s
  const y = destino[1] + dx * s + dy * c
  return p[2] === 1 ? [x, y, 1] : [x, y]
}

/** Quanto girar a peça em pé (ponta para cima = 90 graus) até o ângulo pedido. */
const GIRO_DA_KATANA = 90 - ANGULO_DA_KATANA_GRAUS
const GIRO_DA_FLECHA = 90 - ANGULO_DA_FLECHA_GRAUS
const PIVO_DA_KATANA: Par = [centroEm(Y_MEIO_DA_LAMINA), Y_MEIO_DA_LAMINA]
const PIVO_DA_FLECHA: Par = [EIXO, Y_MEIO_DA_LAMINA]

function caixaDe(pontos: Ponto[]) {
  const xs = pontos.map((p) => p[0])
  const ys = pontos.map((p) => p[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

/** O cruzamento no desenho final: o X inteiro fica centrado no quadrado de 1024. */
const CRUZ: Par = (() => {
  const origem: Par = [0, 0]
  const k = caixaDe([...contornoDaKatanaEmPe().map((p) => girar(p, PIVO_DA_KATANA, GIRO_DA_KATANA, origem)), ...contornoDaFlechaEmPe().map((p) => girar(p, PIVO_DA_FLECHA, GIRO_DA_FLECHA, origem))])
  return [EIXO - (k.x0 + k.x1) / 2, EIXO - (k.y0 + k.y1) / 2]
})()
const naKatana = (p: Ponto): Ponto => girar(p, PIVO_DA_KATANA, GIRO_DA_KATANA, CRUZ)
const naFlecha = (p: Ponto): Ponto => girar(p, PIVO_DA_FLECHA, GIRO_DA_FLECHA, CRUZ)
const par = (p: Ponto): Par => [p[0], p[1]]

/** Caixa do X inteiro no desenho final. */
const CAIXA = caixaDe([...contornoDaKatanaEmPe().map(naKatana), ...contornoDaFlechaEmPe().map(naFlecha)])
/** Margem do SVG em volta do X (as cúbicas passam um pouco dos pontos). */
const MARGEM_DO_SVG = 44
/** viewBox do SVG: quadrado centrado no X, com folga. */
export const VIEWBOX_DA_KATANA = (() => {
  const lado = Math.ceil(Math.max(CAIXA.x1 - CAIXA.x0, CAIXA.y1 - CAIXA.y0) + 2 * MARGEM_DO_SVG)
  const canto = Math.round(EIXO - lado / 2)
  return `${canto} ${canto} ${lado} ${lado}`
})()

/**
 * Os eixos das duas peças no desenho final (y para baixo): pé e ponta da
 * katana, cauda e ponta da flecha e o meio da lâmina, onde as duas cruzam.
 */
export const EIXOS_DO_EMBLEMA = {
  katana: { pe: par(naKatana([centroEm(Y_PE), Y_PE])), ponta: par(naKatana([centroEm(Y_PONTA), Y_PONTA])) },
  flecha: { cauda: par(naFlecha([EIXO, Y_PE])), ponta: par(naFlecha([EIXO, Y_PONTA])) },
  meioDaLamina: par(naKatana([centroEm(Y_MEIO_DA_LAMINA), Y_MEIO_DA_LAMINA])),
} as const

const um = (v: number) => String(Math.round(v * 10) / 10)

/** Laço fechado -> subcaminho SVG (Catmull-Rom entre quinas; reta entre duas quinas). */
function laco(pontos: Ponto[]): string {
  const n = pontos.length
  const inicio = Math.max(0, pontos.findIndex((p) => p[2] === 1))
  const P = Array.from({ length: n }, (_, i) => pontos[(inicio + i) % n])
  const temQuina = P.some((p) => p[2] === 1)
  const de = (i: number) => P[((i % n) + n) % n]
  let d = `M${um(P[0][0])} ${um(P[0][1])}`
  for (let i = 0; i < n; i++) {
    const a = de(i)
    const b = de(i + 1)
    if (a[2] === 1 && b[2] === 1) {
      d += `L${um(b[0])} ${um(b[1])}`
      continue
    }
    const antes = a[2] === 1 && temQuina ? [2 * a[0] - b[0], 2 * a[1] - b[1]] : de(i - 1)
    const depois = b[2] === 1 && temQuina ? [2 * b[0] - a[0], 2 * b[1] - a[1]] : de(i + 2)
    const c1 = [a[0] + (b[0] - antes[0]) / 6, a[1] + (b[1] - antes[1]) / 6]
    const c2 = [b[0] - (depois[0] - a[0]) / 6, b[1] - (depois[1] - a[1]) / 6]
    d += `C${um(c1[0])} ${um(c1[1])} ${um(c2[0])} ${um(c2[1])} ${um(b[0])} ${um(b[1])}`
  }
  return d + 'Z'
}

/** A katana inclinada num `d` de SVG (uma cor, regra par-ímpar), sem a folga do cruzamento. */
export function caminhoDaKatana(): string {
  // Sulco da tsuba: um anel fino, inteiro, que deixa ler o disco (e não duas argolas de lado).
  const sulco = [elipseDaTsuba(64, 20, true), elipseDaTsuba(58, 15, false)]
  const buracos: Peca[] = [BO_HI, ...sulco, ...LOSANGOS]
  return laco(contornoDaKatanaEmPe().map(naKatana)) + buracos.map((b) => laco(naEspada(b).map(naKatana))).join('')
}

/** A flecha inclinada num `d` de SVG (uma cor, sem buracos). */
export function caminhoDaFlecha(): string {
  return laco(contornoDaFlechaEmPe().map(naFlecha))
}

/** Só a lâmina, cheia (da habaki à ponta): de onde o fogo sai. */
function caminhoDaLamina(): string {
  return laco(contornoDaKatanaEmPe().filter((p) => p[1] <= Y_HABAKI + 0.5).map(naKatana))
}

/** Ponto dentro do polígono (par-ímpar), em coordenadas da peça em pé. */
function dentroDoPoligono(x: number, y: number, poligono: Ponto[]): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i]
    const [xj, yj] = poligono[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

// ── Medidas ──────────────────────────────────────────────────────────────────

const FOV = 34
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Lado do quadro da logo (unidades do mundo): o canvas da máscara inteiro. */
const QUADRO = 4.4
/** Altura que precisa caber na tela (fogo acima das pontas incluído) e largura mínima (o X inteiro). */
const VISTA_ALTURA = 4.2
const VISTA_LARGURA = 3.8
/** Centro da vista: o X um pouco abaixo do meio, o fogo sobe no espaço de cima. */
const CENTRO_DA_VISTA_Y = 0.05

const MASCARA_PX = 1024
const CAMPO_PX = 256
/** Escala e deslocamento do desenho dentro do canvas da máscara: o topo do X a ~1/3 do quadro (o fogo sobe ali). */
const DESENHO_ESCALA = 0.79
const DESENHO_X = EIXO - EIXO * DESENHO_ESCALA
const DESENHO_Y = 330 - DESENHO_ESCALA * CAIXA.y0
/** uv do quadro (v sobe para cima) de um ponto do desenho. */
const uvDoDesenho = (x: number, y: number): Par => [(DESENHO_X + DESENHO_ESCALA * x) / MASCARA_PX, 1 - (DESENHO_Y + DESENHO_ESCALA * y) / MASCARA_PX]
/** Pé e ponta da lâmina no uv do quadro. */
const LAMINA_PE = uvDoDesenho(...par(naKatana([centroEm(Y_HABAKI), Y_HABAKI])))
const LAMINA_PONTA = uvDoDesenho(...EIXOS_DO_EMBLEMA.katana.ponta)
/** Um ponto do desenho no mundo (plano da logo em z = 0, centrado no quadro). */
function noMundo(x: number, y: number): Par {
  const [u, v] = uvDoDesenho(x, y)
  return [(u - 0.5) * QUADRO, (v - 0.5) * QUADRO]
}

/** Cauda e ponta da flecha no uv do quadro (a ponta incandescente e o brilho que corre por ela). */
const FLECHA_CAUDA_UV = uvDoDesenho(...EIXOS_DO_EMBLEMA.flecha.cauda)
const FLECHA_PONTA_UV = uvDoDesenho(...EIXOS_DO_EMBLEMA.flecha.ponta)
const pontoDaKatana = (y: number): Par => noMundo(...par(naKatana([centroEm(y), y])))
const pontoDaFlecha = (y: number): Par => noMundo(...par(naFlecha([EIXO, y])))

/**
 * Pontos do emblema no mundo, em repouso (plano da logo em z = 0): a lâmina,
 * a tsuba, o cabo e a flecha. O teste aplica a eles a transformação da logo e
 * confere que a vibração leva todos juntos, como um objeto só.
 */
export const PONTOS_DO_EMBLEMA = {
  pontaDaLamina: pontoDaKatana(Y_PONTA + 12),
  meioDaLamina: pontoDaKatana(Y_MEIO_DA_LAMINA),
  tsuba: pontoDaKatana(TSUBA.y),
  cabo: pontoDaKatana(Y_PE - 30),
  pontaDaFlecha: pontoDaFlecha(Y_PONTA + 12),
  penas: pontoDaFlecha(900),
} as const

/** A flecha no mundo: meio, direção (da cauda para a ponta) e comprimento (brilho e onda de choque dela). */
const FLECHA_NO_MUNDO = (() => {
  const cauda = pontoDaFlecha(Y_PE)
  const ponta = pontoDaFlecha(Y_PONTA)
  const dx = ponta[0] - cauda[0]
  const dy = ponta[1] - cauda[1]
  return { meio: [(cauda[0] + ponta[0]) / 2, (cauda[1] + ponta[1]) / 2] as Par, angulo: Math.atan2(dy, dx), comprimento: Math.hypot(dx, dy) }
})()
/** De onde o rastro de chama sai: entre as penas, perto do encaixe da corda. */
const SAIDA_DO_RASTRO = pontoDaFlecha(955)
/**
 * O rastro no mundo, medido da saída (x para a direita, y para cima): sai das
 * penas na direção da flecha (para baixo e para a direita) e sobe em curva,
 * porque é fogo: y = -x + CURVA·x², até x = ALCANCE.
 */
const RASTRO = { alcance: 1.6, curva: 0.75, largura: 0.24, x0: -0.14, x1: 1.75, y0: -0.66, y1: 1.05 } as const

/** Até onde o fogo sobe acima da lâmina e da flecha, em uv do quadro (com fogo 1). */
const ALTURA_DO_FOGO_UV = 0.24
const ALTURA_DO_FOGO_DA_FLECHA_UV = 0.21

const AMARELO: readonly [number, number, number] = [1.0, 0.9, 0.55]
const LARANJA: readonly [number, number, number] = [1.0, 0.44, 0.06]
const VERMELHO: readonly [number, number, number] = [0.55, 0.08, 0.02]
/** O núcleo da flecha e a ponta incandescente: branco-quente, quase branco. */
const BRANCO: readonly [number, number, number] = [1.0, 0.97, 0.86]
const FRIO: readonly [number, number, number] = [0.72, 0.86, 1.0]

/** Ruído de valor em 1D, de -1 a 1, liso (tremor da espada e da câmera). */
function ruido1(x: number): number {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  return (h(i) * (1 - u) + h(i + 1) * u) * 2 - 1
}

/**
 * Onde a reta (px, py) + t·(cos a, sin a) entra e sai da tela de aspecto
 * `aspecto` (x de -aspecto a aspecto, y de -1 a 1, em meias-alturas).
 */
function cordaNaTela(px: number, py: number, angulo: number, aspecto: number): Par {
  const d = [Math.cos(angulo), Math.sin(angulo)]
  const p = [px, py]
  const lim = [aspecto, 1]
  let t0 = Number.NEGATIVE_INFINITY
  let t1 = Number.POSITIVE_INFINITY
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-9) continue
    const a = (-lim[k] - p[k]) / d[k]
    const b = (lim[k] - p[k]) / d[k]
    t0 = Math.max(t0, Math.min(a, b))
    t1 = Math.min(t1, Math.max(a, b))
  }
  return [t0, t1]
}

// ── Shaders ──────────────────────────────────────────────────────────────────

const VERTICE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/** Como o VERTICE, mais a posição na tela (para os rasgos deslizarem as metades da imagem). */
const VERTICE_LOGO = /* glsl */ `
varying vec2 vUv;
varying vec4 vClip;
void main() {
  vUv = uv;
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`

const VERTICE_FUNDO = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const VERTICE_FAGULHA = /* glsl */ `
attribute vec3 cor;
varying vec2 vUv;
varying vec3 vCor;
void main() {
  vUv = uv;
  vCor = cor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const RUIDO = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * ruido(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}`

/** Fundo: quase preto, com um poço de calor laranja atrás do X e fumaça subindo devagar. */
const FRAG_FUNDO = /* glsl */ `
uniform float uTempo;
uniform float uAceso;
uniform float uCalor;
uniform vec3 uBorda;
uniform vec3 uQuente;
varying vec2 vPos;
${RUIDO}
void main() {
  vec2 p = vPos * vec2(0.45, 0.32) - vec2(0.0, uTempo * 0.14);
  float n = fbm(p + 0.8 * vec2(fbm(p * 1.7), fbm(p * 1.7 + 4.1)));
  float fumaca = smoothstep(0.3, 0.85, n);
  float r = length((vPos - vec2(0.0, -0.1)) / vec2(3.0, 2.6));
  float poco = exp(-r * r * 1.4);
  vec3 cor = uBorda + uQuente * poco * uCalor * (0.65 + 0.6 * fumaca);
  cor *= 0.3 + 0.7 * uAceso;
  cor += (hash(floor(vPos * 90.0)) - 0.5) * 0.008;
  gl_FragColor = vec4(cor, 1.0);
}`

/**
 * A logo e o fogo, num quadro só, em alfa pré-multiplicado. De trás para a
 * frente: contraluz, fogo (da lâmina e da flecha), o corpo preto da katana, as
 * línguas que passam na frente da lâmina, as luzes do contorno e, por cima de
 * tudo, a flecha (preta com fio frio, depois corpo de chama branco-quente). O
 * fogo é o campo da peça alargado e puxado para cima (vertical do mundo),
 * cortado por ruído que sobe e pintado em faixas chapadas: fumaça, ponta
 * vermelha, corpo, miolo (e, no fogo da flecha, um núcleo branco). Os rasgos
 * ativos (uRasgos: normal, distância e deslize, na tela) deslizam as duas
 * metades da imagem ao longo da linha.
 */
const FRAG_LOGO = /* glsl */ `
uniform sampler2D uMascara;
uniform sampler2D uCampo;
uniform sampler2D uFogoCampo;
uniform float uTempo;
uniform float uAceso;
uniform float uAcesoFlecha;
uniform float uFio;
uniform float uFioForca;
uniform float uCintila;
uniform float uQuente;
uniform float uFogo;
uniform float uCalor;
uniform float uFlecha;
uniform vec2 uLaminaPe;
uniform vec2 uLaminaPonta;
uniform vec2 uFlechaCauda;
uniform vec2 uFlechaPonta;
uniform vec3 uPreto;
uniform vec3 uAmarelo;
uniform vec3 uLaranja;
uniform vec3 uVermelho;
uniform vec3 uBranco;
uniform vec3 uFumaca;
uniform vec3 uFrio;
uniform vec4 uRasgos[4];
uniform float uAspecto;
uniform float uUvPorTela;
varying vec2 vUv;
varying vec4 vClip;
${RUIDO}
float acesoDoFogo(float campo, float forca) {
  // Até 1 o fogo sobe da peça; acima de 1 (estouro) só cresce onde já queima: onde o campo é 0, fica 0.
  float f = max(forca, 0.0001);
  float base = f < 1.0 ? 1.0 - (1.0 - campo) / f : campo;
  return clamp(base * (1.0 + 0.7 * max(f - 1.0, 0.0)), 0.0, 1.0);
}
void main() {
  // Rasgos: cada metade da imagem desliza para um lado da linha (e se afasta um pouco dela).
  vec2 tela = vClip.xy / vClip.w * vec2(uAspecto, 1.0);
  vec2 desloca = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 r = uRasgos[i];
    float lado = sign(dot(tela, r.xy) - r.z);
    desloca += lado * r.w * (vec2(-r.y, r.x) + 0.3 * r.xy);
  }
  vec2 uv = vUv - desloca * uUvPorTela;

  float forcaMax = max(uFogo, uFlecha);
  vec4 fc = texture2D(uFogoCampo, uv);
  float fogoAqui = max(fc.r * step(0.001, uFogo), fc.g * step(0.001, uFlecha));
  // Longe da espada e do fogo não há o que tremer nem queimar.
  float vizinhanca = max(texture2D(uCampo, uv).g, max(max(fc.r, fc.g), max(texture2D(uFogoCampo, uv + vec2(0.035, 0.0)).r, texture2D(uFogoCampo, uv - vec2(0.035, 0.0)).r)));
  vec2 tremor = vec2(0.0);
  if (uCalor > 0.001 && vizinhanca > 0.001) {
    float hx = fbm(vec2(uv.x * 18.0, uv.y * 12.0 - uTempo * 3.0)) - 0.5;
    float hy = fbm(vec2(uv.x * 18.0 + 31.7, uv.y * 12.0 - uTempo * 3.0)) - 0.5;
    tremor = vec2(hx, hy) * 0.006 * uCalor * smoothstep(0.0, 0.3, vizinhanca);
  }
  vec2 uvD = uv + tremor;
  vec4 m = texture2D(uMascara, uvD);
  // A flecha existe desde o começo: a folga do cruzamento recorta a katana o tempo todo.
  float mk = m.r * (1.0 - m.b);
  float ma = m.g;
  vec4 campo = texture2D(uCampo, uvD);
  float suave = campo.r;
  float lamina = campo.b;
  float flechaSuave = texture2D(uFogoCampo, uvD).b;
  // 0 no pé da lâmina, 1 na ponta (a lâmina está inclinada: mede ao longo dela). O mesmo para a flecha.
  vec2 eixo = uLaminaPonta - uLaminaPe;
  float h = dot(uvD - uLaminaPe, eixo) / dot(eixo, eixo);
  vec2 eixoF = uFlechaPonta - uFlechaCauda;
  float hf = dot(uvD - uFlechaCauda, eixoF) / dot(eixoF, eixoF);

  // Fogo (da lâmina e da flecha, no mesmo desenho).
  float alfaFogo = 0.0;
  vec3 corFogo = vec3(0.0);
  float alfaFrente = 0.0;
  vec3 corChama = vec3(0.0);
  if (forcaMax > 0.001 && vizinhanca > 0.001) {
    float forca = min(forcaMax, 1.0);
    float alto = 1.0 - fogoAqui;
    // A onda sobe pela chama (frequência alta na vertical): cada altura balança para um lado, mais no alto.
    float balanco = fbm(vec2(uv.x * 3.0 + 11.0, uv.y * 13.0 - uTempo * 4.0)) - 0.47;
    float treme = fbm(vec2(uv.x * 12.0 + 3.0, uv.y * 20.0 - uTempo * 6.0)) - 0.47;
    vec2 uvC = uvD + vec2((balanco * (0.016 + 0.03 * alto) + treme * 0.01) * forca, 0.0);
    vec4 fcC = texture2D(uFogoCampo, uvC);
    float accK = uFogo > 0.001 ? acesoDoFogo(fcC.r, uFogo) : 0.0;
    float accF = uFlecha > 0.001 ? acesoDoFogo(fcC.g, uFlecha) : 0.0;
    float acc = max(accK, accF);
    if (acc > 0.002) {
      // O fogo da flecha queima mais quente que o da lâmina: o corpo e o miolo começam mais cedo e há um núcleo branco.
      float daFlecha = smoothstep(-0.04, 0.04, accF - accK);
      // Ruído fino na horizontal, esticado na vertical e subindo, com contraste: línguas, não bolhas.
      float n = clamp((fbm(vec2(uvC.x * 30.0, uvC.y * 6.0 - uTempo * 4.5)) - 0.47) * 2.1 + 0.47, 0.0, 1.0);
      float d = acc - (0.04 + 0.6 * n);
      float lingua = smoothstep(0.0, 0.012, d);
      float corpo = smoothstep(0.16 - 0.07 * daFlecha, 0.172 - 0.07 * daFlecha, d);
      float miolo = smoothstep(0.42 - 0.17 * daFlecha, 0.432 - 0.17 * daFlecha, d);
      float nucleo = smoothstep(0.46, 0.472, d) * daFlecha;
      corChama = mix(mix(mix(uVermelho, uLaranja, corpo), uAmarelo, miolo), uBranco, nucleo);
      float fumaca = smoothstep(-0.22, -0.02, d) * (1.0 - lingua) * smoothstep(0.3, 0.8, alto);
      alfaFogo = lingua + fumaca * 0.55 * (1.0 - lingua);
      corFogo = corChama * lingua + uFumaca * fumaca * 0.55 * (1.0 - lingua);
      // Na frente da lâmina passam só algumas línguas, meio transparentes: a silhueta preta continua lendo.
      float ralo = smoothstep(0.55, 0.62, fbm(vec2(uvC.x * 9.0 + 40.0, uvC.y * 3.5 - uTempo * 3.6)));
      alfaFrente = corpo * ralo * 0.45 * smoothstep(0.25, 0.7, lamina);
    }
  }

  // Corpo: preto. Quem desenha a espada é a luz em volta dela.
  float queima = smoothstep(0.0, 1.0, min(uFogo, 1.0));
  vec3 corpo = uPreto * (0.25 + 0.75 * uAceso);

  // Contorno: fio de luz por dentro da silhueta e um brilho curto por fora; frio antes do fogo, laranja depois.
  float borda = mk * (1.0 - smoothstep(0.45, 0.93, suave));
  float bordaFora = (1.0 - mk) * (1.0 - ma) * smoothstep(0.06, 0.5, suave);
  vec3 corBorda = mix(uFrio * 0.42, uLaranja * 0.8, queima);
  vec3 luzBorda = corBorda * (borda * 0.9 + bordaFora * 0.45) * uAceso;

  // Brilho frio que corre pelo fio, da habaki à ponta.
  float faixa = exp(-((h - uFio) / 0.06) * ((h - uFio) / 0.06)) * lamina * mk;
  vec3 luzFio = uFrio * faixa * uFioForca * 1.5;

  // Vibrando: o contorno inteiro (lâmina, tsuba e cabo) cintila frio, cada vez mais.
  float pisca = 0.55 + 0.45 * sin(uTempo * 95.0 + h * 60.0);
  vec3 luzCintila = uFrio * (borda + bordaFora * 0.7) * uCintila * pisca * 1.3;

  // Fio em brasa: a borda da lâmina acende laranja (antes do estouro já esquenta).
  float vivo = borda * lamina > 0.001 ? 0.7 + 0.6 * fbm(vec2(uv.x * 30.0, uv.y * 14.0 - uTempo * 3.0)) : 0.0;
  vec3 luzQuente = mix(uVermelho, uLaranja, 0.6) * (borda + bordaFora * 0.5) * lamina * uQuente * vivo * 0.9;

  // Contraluz: fria (a espada borrada) antes do fogo; quente (o próprio campo do fogo) depois.
  vec3 luzHalo = uFrio * 0.1 * campo.g * uAceso * (1.0 - queima) + uLaranja * 0.4 * fogoAqui * min(forcaMax, 1.3);

  float alfaCorpo = mk * uAceso;
  vec3 cor = corpo * alfaCorpo + corFogo * (1.0 - alfaCorpo);
  float alfa = alfaCorpo + alfaFogo * (1.0 - alfaCorpo);
  float frente = alfaFrente * mk;
  cor = corChama * frente + cor * (1.0 - frente);
  alfa = frente + alfa * (1.0 - frente);
  cor += luzHalo * (1.0 - alfa);
  cor += luzBorda + luzFio + luzCintila + luzQuente;

  // A folga do cruzamento vira um contorno escuro em volta da flecha: ela recorta o fogo de trás e
  // lê como flecha mesmo dentro da chama. Por fora da folga, um fio frio desenha a flecha no escuro.
  float contorno = m.b * (1.0 - ma) * uAcesoFlecha * 0.9;
  cor *= 1.0 - contorno;
  alfa = contorno + alfa * (1.0 - contorno);
  float bordaForaF = (1.0 - m.b) * (1.0 - mk) * smoothstep(0.03, 0.3, flechaSuave);
  cor += corBorda * bordaForaF * 0.5 * uAcesoFlecha * (1.0 + 1.2 * uCintila * pisca) * (1.0 - alfa);

  // A flecha, na frente de tudo. Apagada: preta, com o fio frio no contorno (como a katana), o brilho
  // que corre por ela e a cintilação do tremor. Acesa: o interior CONTINUA PRETO (pedido do usuário em
  // 04/11/2026: "o interior da flecha tem que ser preto, ele não pode ficar branca do nada"); o calor
  // fica só na borda, laranja-amarela, e no fogo em volta dela.
  if (ma > 0.001) {
    // O corpo fica todo aceso já com fogo 0,7 (no reduzido o fogo dela para em 0,8: nada de flecha meio cinza).
    float acende = smoothstep(0.0, 0.7, uFlecha);
    float estouro = max(uFlecha - 1.0, 0.0);
    float bordaF = 1.0 - smoothstep(0.3, 0.62, flechaSuave);
    float faixaF = exp(-((hf - uFio) / 0.06) * ((hf - uFio) / 0.06));
    float piscaF = 0.55 + 0.45 * sin(uTempo * 95.0 + hf * 60.0);
    vec3 apagada = uPreto * (0.25 + 0.75 * uAcesoFlecha)
      + uFrio * bordaF * (0.38 + 1.2 * uCintila * piscaF) * uAcesoFlecha
      + uFrio * faixaF * uFioForca * 1.2
      + mix(uVermelho, uLaranja, 0.6) * bordaF * uQuente * 0.9;
    vec3 corCorpo = uPreto + mix(uLaranja, uAmarelo, 0.4) * bordaF * (1.1 + 0.6 * estouro);
    float alfaFlecha = ma * max(uAcesoFlecha, acende);
    vec3 corFlecha = mix(apagada, corCorpo, acende);
    cor = corFlecha * alfaFlecha + cor * (1.0 - alfaFlecha);
    alfa = alfaFlecha + alfa * (1.0 - alfaFlecha);
  }
  gl_FragColor = vec4(cor, alfa);
}`

/**
 * O rastro de chama que sai das penas: uma faixa de fogo que segue a flecha
 * para trás e se curva para cima (y = -x + uCurva·x², no mundo, a partir da
 * saída), afinando até a ponta. É fogo como o resto: acima da linha a chama
 * vai bem mais longe que abaixo (sobe), o ruído corre na vertical do mundo e
 * as faixas chapadas são as do fogo da flecha (com o núcleo branco). Alfa
 * pré-multiplicado: cobre o fundo como o resto do fogo.
 */
const FRAG_RASTRO = /* glsl */ `
uniform float uTempo;
uniform float uForca;
uniform float uAlcance;
uniform float uCurva;
uniform float uComprimento;
uniform float uLargura;
uniform vec4 uCaixa;
uniform vec3 uVermelho;
uniform vec3 uLaranja;
uniform vec3 uAmarelo;
uniform vec3 uBranco;
uniform vec3 uFumaca;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 p = mix(uCaixa.xy, uCaixa.zw, vUv);
  float s = clamp(p.x / uComprimento, 0.0, 1.0);
  // A chama balança de lado, mais longe da flecha (como as línguas da logo).
  float balanco = (fbm(vec2(p.x * 0.7 + 11.0, p.y * 3.0 - uTempo * 4.0)) - 0.47) * (0.05 + 0.12 * s);
  vec2 q = vec2(p.x + balanco, p.y);
  float centro = -q.x + uCurva * q.x * q.x;
  float inclinacao = -1.0 + 2.0 * uCurva * q.x;
  float largura = uLargura * pow(1.0 - s, 0.7) + 0.02;
  float acima = (q.y - centro) / sqrt(1.0 + inclinacao * inclinacao);
  float dist = acima > 0.0 ? acima / (largura * 2.4) : -acima / largura;
  // Só até onde o rastro já saiu; a ponta afina e some antes do fim.
  float alcance = max(uAlcance, 0.0001);
  float vivo = step(0.001, uForca) * (1.0 - smoothstep(0.65, 1.0, s / alcance)) * smoothstep(-0.12, 0.0, p.x);
  float acc = clamp((1.0 - dist) * (0.85 + 0.25 * min(uForca, 1.5)), 0.0, 1.0) * vivo;
  float n = clamp((fbm(vec2(q.x * 6.8 + 40.0, q.y * 1.4 - uTempo * 4.5)) - 0.47) * 2.1 + 0.47, 0.0, 1.0);
  float d = acc - (0.04 + 0.6 * n);
  float lingua = smoothstep(0.0, 0.012, d);
  float corpo = smoothstep(0.09, 0.102, d);
  float miolo = smoothstep(0.25, 0.262, d);
  float nucleo = smoothstep(0.46, 0.472, d);
  vec3 cor = mix(mix(mix(uVermelho, uLaranja, corpo), uAmarelo, miolo), uBranco, nucleo);
  cor *= 1.0 + 0.4 * max(uForca - 1.0, 0.0);
  float fumaca = smoothstep(-0.22, -0.02, d) * (1.0 - lingua) * step(0.0, acima) * smoothstep(0.0, 0.4, s) * 0.5 * vivo;
  float alfa = lingua + fumaca * (1.0 - lingua);
  gl_FragColor = vec4(cor * lingua + uFumaca * fumaca * (1.0 - lingua), alfa);
}`

/** Brilho de luz (elipse com queda gaussiana, somando luz): a contraluz e o clarão da flecha. */
const FRAG_BRILHO = /* glsl */ `
uniform vec3 uCor;
uniform float uForca;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r2 = dot(p, p);
  float g = exp(-r2 * 3.2) * (1.0 - smoothstep(0.75, 1.0, sqrt(r2)));
  gl_FragColor = vec4(uCor * g * uForca, 1.0);
}`

/** Fagulha alongada: cauda que some, cabeça quente. */
const FRAG_FAGULHA = /* glsl */ `
varying vec2 vUv;
varying vec3 vCor;
void main() {
  float a = (vUv.y - 0.5) / 0.25;
  float atraves = exp(-a * a);
  float aoLongo = smoothstep(0.0, 1.0, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x) * 0.5);
  gl_FragColor = vec4(vCor * atraves * aoLongo, 1.0);
}`

/** Onda de calor da ignição: anel laranja que abre e some. */
const FRAG_ONDA = /* glsl */ `
uniform float uRaio;
uniform float uForca;
uniform vec3 uCor;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float a = (r - uRaio) / (0.025 + 0.05 * uRaio);
  gl_FragColor = vec4(uCor * exp(-a * a) * uForca, 1.0);
}`

const FRAG_COR_LISA = /* glsl */ `
uniform vec3 uCor;
uniform float uForca;
void main() {
  gl_FragColor = vec4(uCor * uForca, 1.0);
}`

/**
 * Rasgo: uma fenda que atravessa a tela, riscada de uma borda à outra, com
 * cara de tecido rasgado: a borda é dentada (ondulação larga + dentes finos,
 * cada lado com o seu ruído, medido em unidades da tela), tem um lábio escuro
 * por fora e brilha por dentro. Enquanto risca, a fenda abre branco-quente com
 * véu laranja e a cabeça mais quente; depois fica a marca: um talho escuro com
 * brasa por dentro (uMarca), até a luz do final cobrir tudo. Alfa
 * pré-multiplicado: a fenda e o lábio cobrem a imagem; o véu só soma luz.
 */
const FRAG_RASGO = /* glsl */ `
uniform float uForca;
uniform float uMarca;
uniform float uDesenho;
uniform float uSentido;
uniform float uAbertura;
uniform float uComprimento;
uniform float uSemente;
varying vec2 vUv;
${RUIDO}
void main() {
  float x = uSentido > 0.0 ? vUv.x : 1.0 - vUv.x;
  float desenhado = step(x, uDesenho);
  float s = vUv.x * uComprimento;
  float lado = vUv.y > 0.5 ? 1.0 : 0.0;
  float irregular = 0.55 + 0.6 * ruido(vec2(s * 6.0, uSemente + lado * 17.0)) + 0.5 * (ruido(vec2(s * 41.0, uSemente + 5.0 + lado * 11.0)) - 0.5);
  float largura = max(irregular, 0.08) * (0.16 + 0.84 * uAbertura);
  float a = abs(vUv.y - 0.5) * 2.0 / largura;
  // Some antes da borda do quadro (nada de aresta reta no brilho largo).
  float janela = 1.0 - smoothstep(0.55, 1.0, abs(vUv.y - 0.5) * 2.0);
  float fenda = 1.0 - smoothstep(0.36, 0.42, a);
  float labio = smoothstep(0.36, 0.42, a) * (1.0 - smoothstep(0.5, 0.78, a));
  float veu = exp(-a * a * 0.9) * (1.0 - fenda);
  float cabeca = exp(-((uDesenho - x) / 0.035) * ((uDesenho - x) / 0.035)) * (1.0 - step(0.999, uDesenho));
  float fundo = clamp(a / 0.42, 0.0, 1.0);
  vec3 quente = mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.55, 0.12), fundo * fundo) * (1.0 + 1.2 * cabeca);
  vec3 brasa = mix(vec3(1.0, 0.42, 0.07), vec3(0.42, 0.05, 0.02), fundo);
  float vivo = max(uForca, uMarca);
  vec3 corFenda = mix(brasa, quente, uForca);
  vec3 luz = corFenda * fenda * vivo + vec3(1.0, 0.42, 0.07) * veu * (0.55 * uForca + 0.08 * uMarca);
  float alfa = (fenda + labio * 0.85 * (1.0 - fenda)) * vivo;
  gl_FragColor = vec4(luz * desenhado * janela, alfa * desenhado * janela);
}`

/** Quanto a frente da luz recua no máximo (as bordas irregulares) e a largura da borda dela, em meias-alturas. */
export const RECUO_DA_LUZ = 0.2
export const BORDA_DA_LUZ = 0.07

/**
 * A luz do rasgo final: a fenda na diagonal abre e a luz laranja incandescente
 * de dentro se espalha até cobrir a tela inteira. A frente é irregular, mas só
 * recua (0 a RECUO_DA_LUZ): com uRaio cheio, nenhum ponto da tela fica de fora.
 * Opaca (alfa pré-multiplicado): cobre a cena, não soma. No movimento reduzido
 * (uSuave = 1) cobre por igual, esmaecendo.
 */
const FRAG_LUZ = /* glsl */ `
uniform vec2 uEscala;
uniform vec2 uNormal;
uniform float uRaio;
uniform float uCobertura;
uniform float uSuave;
uniform float uTempo;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * uEscala;
  float lado = dot(p, uNormal);
  float d = abs(lado);
  float s = dot(p, vec2(-uNormal.y, uNormal.x));
  // A frente recua de 0 a RECUO_DA_LUZ: ondulação larga mais dentes (borda rasgada).
  float semente = lado > 0.0 ? 7.3 : 0.0;
  float recuo = ${RECUO_DA_LUZ.toFixed(3)} * (0.6 * ruido(vec2(s * 2.4 + semente, uTempo * 1.6)) + 0.4 * ruido(vec2(s * 14.0 + semente, uTempo * 2.2)));
  float frente = uRaio - recuo;
  float alfa = uSuave > 0.5 ? uCobertura : 1.0 - smoothstep(frente - ${BORDA_DA_LUZ.toFixed(3)}, frente, d);
  // Lábio escuro logo fora da frente: a imagem parece rasgada, não iluminada.
  float labio = (1.0 - uSuave) * (1.0 - alfa) * (1.0 - smoothstep(frente, frente + 0.1, d)) * 0.75 * (1.0 - uCobertura);
  // Branco-quente na fenda, laranja incandescente em volta; a frente brilha mais.
  float perto = exp(-d * d / (0.015 + 0.7 * uCobertura));
  vec3 laranja = vec3(1.0, 0.46, 0.1);
  vec3 cor = mix(laranja, vec3(1.0, 0.92, 0.72), perto * (1.0 - 0.45 * uCobertura));
  cor *= 0.93 + 0.07 * ruido(p * 3.0 + vec2(0.0, -uTempo * 2.0));
  float aro = (1.0 - uSuave) * exp(-((d - frente) / 0.09) * ((d - frente) / 0.09)) * (1.0 - uCobertura);
  // Pré-multiplicado: dentro cobre; o lábio escurece; o aro na frente só soma luz.
  gl_FragColor = vec4(cor * alfa + vec3(1.0, 0.62, 0.25) * aro * 0.3, alfa + labio);
}`

// ── Pintura (canvas) ─────────────────────────────────────────────────────────

interface Descartavel {
  dispose: () => void
}

function tela(lado: number, vaiLer = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = lado
  const ctx = canvas.getContext('2d', { willReadFrequently: vaiLer })
  if (!ctx) throw new Error('canvas 2D indisponível')
  return [canvas, ctx]
}

/** Prepara o canvas (preto) e o enquadramento do quadro da logo. */
function enquadrar(ctx: CanvasRenderingContext2D, lado: number) {
  const k = lado / MASCARA_PX
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, lado, lado)
  ctx.setTransform(DESENHO_ESCALA * k, 0, 0, DESENHO_ESCALA * k, DESENHO_X * k, DESENHO_Y * k)
}

/** Pinta `d` em branco sobre preto, no enquadramento do quadro da logo. */
function pintarDesenho(ctx: CanvasRenderingContext2D, lado: number, d: string) {
  enquadrar(ctx, lado)
  ctx.fillStyle = '#fff'
  ctx.fill(new Path2D(d), 'evenodd')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/**
 * A máscara nítida em canais somados: R = katana inteira, G = flecha, B =
 * flecha alargada pela folga (o shader recorta a katana ali quando a flecha
 * existe).
 */
function pintarMascara(ctx: CanvasRenderingContext2D, lado: number, katana: string, flecha: string) {
  enquadrar(ctx, lado)
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = '#f00'
  ctx.fill(new Path2D(katana), 'evenodd')
  const caminho = new Path2D(flecha)
  ctx.fillStyle = '#00f'
  ctx.strokeStyle = '#00f'
  ctx.lineWidth = 2 * FOLGA_DO_CRUZAMENTO
  ctx.lineJoin = 'round'
  ctx.fill(caminho)
  ctx.stroke(caminho)
  ctx.fillStyle = '#0f0'
  ctx.fill(caminho)
  ctx.globalCompositeOperation = 'source-over'
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/** Canal vermelho de um canvas pintado, 0..1. */
function lerCanal(ctx: CanvasRenderingContext2D, lado: number): Float32Array {
  const dados = ctx.getImageData(0, 0, lado, lado).data
  const out = new Float32Array(lado * lado)
  for (let i = 0; i < out.length; i++) out[i] = (dados[i * 4] ?? 0) / 255
  return out
}

/** Borrão de caixa separável, `passes` vezes (≈ gaussiano). */
function borrar(entrada: Float32Array, lado: number, raio: number, passes: number): Float32Array {
  let a = Float32Array.from(entrada)
  let b = new Float32Array(a.length)
  const janela = 2 * raio + 1
  for (let p = 0; p < passes; p++) {
    for (const horizontal of [true, false]) {
      for (let linha = 0; linha < lado; linha++) {
        let soma = 0
        const de = (i: number) => {
          const j = Math.min(lado - 1, Math.max(0, i))
          return horizontal ? a[linha * lado + j] : a[j * lado + linha]
        }
        for (let i = -raio; i <= raio; i++) soma += de(i)
        for (let i = 0; i < lado; i++) {
          const destino = horizontal ? linha * lado + i : i * lado + linha
          b[destino] = soma / janela
          soma += de(i + raio + 1) - de(i - raio)
        }
      }
      ;[a, b] = [b, a]
    }
  }
  return a
}

/** Textura RGBA a partir de canais 0..1 do canvas (de cima para baixo); o DataTexture começa por baixo. */
function texturaDeCanais(THREE: ThreeModule, L: number, canais: [Float32Array, Float32Array, Float32Array]): Three.DataTexture {
  const dados = new Uint8Array(L * L * 4)
  for (let y = 0; y < L; y++) {
    const destino = (L - 1 - y) * L
    for (let x = 0; x < L; x++) {
      const i = y * L + x
      const o = (destino + x) * 4
      for (let c = 0; c < 3; c++) dados[o + c] = Math.round(Math.min(1, Math.max(0, canais[c][i])) * 255)
      dados[o + 3] = 255
    }
  }
  const textura = new THREE.DataTexture(dados, L, L, THREE.RGBAFormat)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

/**
 * Campo do fogo: a peça alargada (o fogo abraça os dois lados) e puxada para
 * cima: cada pixel pega o maior valor logo abaixo dele, até `altura` (uv do
 * quadro), que cai com a distância. Para cima no canvas é para cima no mundo:
 * as chamas sobem na vertical mesmo com a peça inclinada.
 */
function campoDoFogo(fonte: Float32Array, L: number, altura: number, raio: number, ganho = 2.4): Float32Array {
  const largo = borrar(fonte, L, raio, 2)
  for (let i = 0; i < largo.length; i++) largo[i] = Math.min(1, largo[i] * ganho)
  const K = Math.round(altura * L)
  const perto = new Float32Array(L * L)
  for (let x = 0; x < L; x++) {
    for (let y = 0; y < L; y++) {
      let melhor = 0
      for (let k = 0; k <= K && y + k < L; k++) {
        const peso = Math.pow(1 - k / K, 1.3)
        if (peso <= melhor) break
        melhor = Math.max(melhor, largo[(y + k) * L + x] * peso)
      }
      perto[y * L + x] = melhor
    }
  }
  return borrar(perto, L, 2, 1)
}

/**
 * Campos da logo em 256 px: R = katana suave (contorno), G = katana bem
 * borrada (contraluz), B = lâmina suave (fio, brilho frio, brasa). E os
 * campos do fogo: R = fogo da lâmina, G = fogo da flecha, B = flecha suave (as
 * faixas do corpo de chama dela).
 */
function calcularCampos(THREE: ThreeModule, katana: string, flecha: string): { campo: Three.DataTexture; fogo: Three.DataTexture } {
  const L = CAMPO_PX
  const [, g] = tela(L, true)
  pintarDesenho(g, L, katana)
  const mascara = lerCanal(g, L)
  pintarDesenho(g, L, flecha)
  const mascaraDaFlecha = lerCanal(g, L)
  pintarDesenho(g, L, caminhoDaLamina())
  const lamina = lerCanal(g, L)
  const suave = borrar(mascara, L, 2, 2)
  // Contraluz só da katana: a da flecha vem do fogo dela (antes de ela existir, nada de fantasma).
  const halo = borrar(mascara, L, 14, 3)
  for (let i = 0; i < halo.length; i++) halo[i] *= 2.2
  const campo = texturaDeCanais(THREE, L, [suave, halo, borrar(lamina, L, 1, 2)])
  // Borrão mais largo que a haste: na haste fina o valor não passa de ~0,6 (fica laranja); só o miolo das partes largas chega a 1 (amarelo).
  const flechaSuave = borrar(mascaraDaFlecha, L, 2, 2)
  // O fogo da flecha abraça a haste com folga (raio 7) e, com mais ganho (a haste é fina), chega tão
  // cheio e tão alto quanto o da lâmina: chama grande ao longo dela toda, não uma franja.
  const fogo = texturaDeCanais(THREE, L, [campoDoFogo(lamina, L, ALTURA_DO_FOGO_UV, 7), campoDoFogo(mascaraDaFlecha, L, ALTURA_DO_FOGO_DA_FLECHA_UV, 7, 3.6), flechaSuave])
  return { campo, fogo }
}

// ── Fagulhas ─────────────────────────────────────────────────────────────────

interface Particulas {
  malha: Three.Mesh
  definir: (i: number, x: number, y: number, dx: number, dy: number, comprimento: number, largura: number, r: number, g: number, b: number) => void
  enviar: () => void
}

function criarParticulas(THREE: ThreeModule, n: number, z: number, guardar: <T extends Descartavel>(x: T) => T): Particulas {
  const pos = new Float32Array(n * 12)
  const cor = new Float32Array(n * 12)
  const uv = new Float32Array(n * 8)
  const indices: number[] = []
  for (let i = 0; i < n; i++) {
    uv.set([0, 0, 0, 1, 1, 1, 1, 0], i * 8)
    const v = i * 4
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3)
  }
  const geo = guardar(new THREE.BufferGeometry())
  const atributoPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)
  const atributoCor = new THREE.BufferAttribute(cor, 3).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', atributoPos)
  geo.setAttribute('cor', atributoCor)
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(indices)
  const mat = guardar(
    new THREE.ShaderMaterial({
      vertexShader: VERTICE_FAGULHA,
      fragmentShader: FRAG_FAGULHA,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  )
  const malha = new THREE.Mesh(geo, mat)
  malha.frustumCulled = false
  malha.renderOrder = 4
  return {
    malha,
    definir(i, x, y, dx, dy, comprimento, largura, r, g, b) {
      const tamanho = Math.hypot(dx, dy) || 1
      const ux = dx / tamanho
      const uy = dy / tamanho
      const nx = (-uy * largura) / 2
      const ny = (ux * largura) / 2
      const tx = x - ux * comprimento
      const ty = y - uy * comprimento
      pos.set([tx + nx, ty + ny, z, tx - nx, ty - ny, z, x - nx, y - ny, z, x + nx, y + ny, z], i * 12)
      for (let c = 0; c < 4; c++) cor.set([r, g, b], i * 12 + c * 3)
    },
    enviar() {
      atributoPos.needsUpdate = true
      atributoCor.needsUpdate = true
    },
  }
}

/**
 * Uma fagulha com vida própria: nasce em `nasce`, voa com arrasto e
 * gravidade (negativa = sobe, como a brasa) e apaga em `vida` segundos. As de
 * rasgo nascem na linha do rasgo `corte` (x = posição ao longo da parte
 * visível, de -1 a 1) e são levadas ao mundo na hora.
 */
interface Fagulha {
  nasce: number
  vida: number
  x: number
  y: number
  vx: number
  vy: number
  gravidade: number
  arrasto: number
  largura: number
  cor: readonly [number, number, number]
  /** Balanço de lado (brasas). */
  balanco: number
  corte: number
}

/** Um ponto ao acaso na lâmina, já no mundo. */
function pontoNaLamina(rnd: () => number): Par {
  const y = Y_PONTA + 40 + rnd() * (Y_HABAKI - Y_PONTA - 50)
  return noMundo(...par(naKatana([centroEm(y) + (rnd() * 2 - 1) * 18, y])))
}

/** Um ponto ao acaso dentro da flecha, entre as alturas yMin e yMax da flecha em pé, já no mundo. */
function pontoNaFlecha(rnd: () => number, yMin: number, yMax: number): Par {
  const poligono = contornoDaFlechaEmPe()
  for (let tentativa = 0; tentativa < 400; tentativa++) {
    const x = EIXO + (rnd() * 2 - 1) * 64
    const y = yMin + rnd() * (yMax - yMin)
    if (dentroDoPoligono(x, y, poligono)) return noMundo(...par(naFlecha([x, y])))
  }
  return noMundo(...par(naFlecha([EIXO, (yMin + yMax) / 2])))
}

function roteiroDasFagulhas(cortes: readonly Corte[]): Fagulha[] {
  const R = ROTEIRO_DA_KATANA
  const rnd = semente(1931)
  const lista: Fagulha[] = []
  const BRANCA = [2.2, 2.0, 1.7] as const
  const DOURADA = [2.4, 1.4, 0.45] as const
  const BRASA = [1.6, 0.5, 0.08] as const
  // Soltas do emblema vibrando (da lâmina e da flecha): saem de lado, rápidas e curtas.
  for (let i = 0; i < 30; i++) {
    const [x, y] = i % 3 === 2 ? pontoNaFlecha(rnd, Y_PONTA + 8, Y_PE) : pontoNaLamina(rnd)
    const lado = rnd() < 0.5 ? -1 : 1
    const v = 1.2 + rnd() * 1.8
    lista.push({ nasce: R.vibraInicio + 0.08 + easeOutCubic(rnd()) * (R.vibraFim - R.vibraInicio - 0.1), vida: 0.18 + rnd() * 0.22, x, y, vx: lado * v, vy: (rnd() * 1.2 - 0.2) * v * 0.5, gravidade: 3, arrasto: 3, largura: 0.012, cor: BRANCA, balanco: 0, corte: -1 })
  }
  // O estouro: espirram da lâmina inteira para fora e para cima.
  for (let i = 0; i < 40; i++) {
    const [x, y] = pontoNaLamina(rnd)
    const angulo = (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 1.6 + (rnd() < 0.3 ? Math.PI / 2 : 0)
    const v = 2 + rnd() * 3.5
    lista.push({ nasce: R.ignicao + rnd() * 0.07, vida: 0.35 + rnd() * 0.45, x, y, vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v + 0.8, gravidade: 2.5, arrasto: 2.6, largura: 0.016, cor: DOURADA, balanco: 0, corte: -1 })
  }
  // A flecha estoura mais forte: fagulhas brancas e douradas, mais rápidas, espirrando para os dois lados dela e para cima.
  for (let i = 0; i < 60; i++) {
    const [x, y] = pontoNaFlecha(rnd, Y_PONTA + 8, Y_PE)
    const lado = rnd() < 0.5 ? -1 : 1
    const angulo = FLECHA_NO_MUNDO.angulo + lado * (Math.PI / 2) + (rnd() - 0.5) * 1.3
    const v = 3 + rnd() * 4.5
    lista.push({ nasce: R.ignicao + rnd() * 0.05, vida: 0.3 + rnd() * 0.45, x, y, vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v + 1.1, gravidade: 2.5, arrasto: 2.8, largura: 0.018, cor: rnd() < 0.45 ? BRANCA : DOURADA, balanco: 0, corte: -1 })
  }
  // Rasgos: um estilhaço ao longo da linha (mais nos dois primeiros e no final), para os dois lados.
  const estilhaco = (k: number, quantas: number, inicio: number, risco: number, angulo: number, sentido: number) => {
    for (let i = 0; i < quantas; i++) {
      const ao = rnd() * 2 - 1
      const lado = rnd() < 0.5 ? -1 : 1
      const v = 1.6 + rnd() * 2.8
      const nx = -Math.sin(angulo) * lado
      const ny = Math.cos(angulo) * lado
      const passagem = sentido > 0 ? (ao + 1) / 2 : (1 - ao) / 2
      lista.push({ nasce: inicio + risco * (0.15 + 0.75 * passagem), vida: 0.22 + rnd() * 0.32, x: ao, y: 0, vx: (nx + Math.cos(angulo) * sentido * 0.8) * v, vy: (ny + Math.sin(angulo) * sentido * 0.8) * v, gravidade: 3, arrasto: 3.2, largura: 0.014, cor: rnd() < 0.5 ? BRANCA : DOURADA, balanco: 0, corte: k })
    }
  }
  cortes.forEach((c, k) => estilhaco(k, k < 2 ? 14 : 5, c.inicio, c.risco, c.angulo, c.sentido))
  // O rasgo final (índice depois dos cortes; o ângulo é o da diagonal de 16:9, só para a direção das faíscas).
  estilhaco(cortes.length, 26, R.rasgoFinal, RISCO_FINAL_S, Math.atan2(1, 16 / 9), 1)
  // Brasas subindo do fogo, da lâmina e da flecha (mais da flecha: ela queima mais), depois do estouro.
  for (let i = 0; i < 30; i++) {
    const [x, y] = pontoNaLamina(rnd)
    lista.push({ nasce: R.ignicao + 0.3 + rnd() * (R.fim - R.ignicao - 0.6), vida: 0.9 + rnd() * 0.8, x, y, vx: (rnd() - 0.5) * 0.25, vy: 0.25 + rnd() * 0.35, gravidade: -0.25, arrasto: 0.6, largura: 0.02, cor: BRASA, balanco: 0.03 + rnd() * 0.05, corte: -1 })
  }
  for (let i = 0; i < 26; i++) {
    const [x, y] = pontoNaFlecha(rnd, Y_PONTA + 8, Y_PE)
    lista.push({ nasce: R.ignicao + 0.15 + rnd() * (R.fim - R.ignicao - 0.5), vida: 0.8 + rnd() * 0.7, x, y, vx: (rnd() - 0.5) * 0.25, vy: 0.3 + rnd() * 0.35, gravidade: -0.25, arrasto: 0.6, largura: 0.02, cor: DOURADA, balanco: 0.03 + rnd() * 0.05, corte: -1 })
  }
  return lista
}

// ── Cena ─────────────────────────────────────────────────────────────────────

/** Uma linha de rasgo na tela de agora: centro, direção e onde ela entra e sai da tela (meias-alturas). */
interface Linha {
  px: number
  py: number
  angulo: number
  t0: number
  t1: number
}

export function criarCenaKatanaEmChamas(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const R = ROTEIRO_DA_KATANA
  const reduzir = opcoes.reduzirMovimento
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const vec3 = (c: readonly [number, number, number]) => new THREE.Vector3(c[0], c[1], c[2])
  const quadrado = guardar(new THREE.PlaneGeometry(1, 1))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 80)
  scene.add(camera)
  let distancia = VISTA_ALTURA / 2 / TAN_MEIO_FOV
  let aspecto = 16 / 9
  /**
   * Quanto a logo encolhe na tela de agora (1 em 16:9; ~0,5 em celular em pé, onde a câmera
   * recua para caber a largura): a espessura e o deslize dos rasgos acompanham, para o rasgo
   * não engolir o X na tela estreita. Com piso, para continuar um rasgo forte.
   */
  let escalaDaLogo = 1

  // Fundo opaco: vai primeiro, sem profundidade.
  const uFundo = {
    uTempo: { value: 0 },
    uAceso: { value: 0 },
    uCalor: { value: 0 },
    uBorda: { value: new THREE.Vector3(0.016, 0.014, 0.016) },
    uQuente: { value: new THREE.Vector3(0.26, 0.07, 0.012) },
  }
  const fundo = new THREE.Mesh(guardar(new THREE.PlaneGeometry(80, 45)), guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE_FUNDO, fragmentShader: FRAG_FUNDO, uniforms: uFundo, depthWrite: false, depthTest: false })))
  fundo.position.z = -3
  fundo.renderOrder = 0
  fundo.frustumCulled = false
  scene.add(fundo)

  // A logo: máscara nítida (1024) e campos (256), pintados agora a partir do desenho.
  const katana = caminhoDaKatana()
  const flecha = caminhoDaFlecha()
  const [canvasDaMascara, g] = tela(MASCARA_PX)
  pintarMascara(g, MASCARA_PX, katana, flecha)
  const mascara = guardar(new THREE.CanvasTexture(canvasDaMascara))
  const campos = calcularCampos(THREE, katana, flecha)
  guardar(campos.campo)
  guardar(campos.fogo)

  const uLogo = {
    uMascara: { value: mascara },
    uCampo: { value: campos.campo },
    uFogoCampo: { value: campos.fogo },
    uTempo: { value: 0 },
    uAceso: { value: 0 },
    uAcesoFlecha: { value: 0 },
    uFio: { value: 0 },
    uFioForca: { value: 0 },
    uCintila: { value: 0 },
    uQuente: { value: 0 },
    uFogo: { value: 0 },
    uCalor: { value: 0 },
    uFlecha: { value: 0 },
    uLaminaPe: { value: new THREE.Vector2(LAMINA_PE[0], LAMINA_PE[1]) },
    uLaminaPonta: { value: new THREE.Vector2(LAMINA_PONTA[0], LAMINA_PONTA[1]) },
    uFlechaCauda: { value: new THREE.Vector2(FLECHA_CAUDA_UV[0], FLECHA_CAUDA_UV[1]) },
    uFlechaPonta: { value: new THREE.Vector2(FLECHA_PONTA_UV[0], FLECHA_PONTA_UV[1]) },
    uPreto: { value: new THREE.Vector3(0.006, 0.006, 0.008) },
    uAmarelo: { value: vec3(AMARELO) },
    uLaranja: { value: vec3(LARANJA) },
    uVermelho: { value: vec3(VERMELHO) },
    uBranco: { value: vec3(BRANCO) },
    uFumaca: { value: new THREE.Vector3(0.05, 0.035, 0.03) },
    uFrio: { value: vec3(FRIO) },
    uRasgos: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 0)) },
    uAspecto: { value: aspecto },
    uUvPorTela: { value: 0 },
  }
  const emblema = new THREE.Group()
  scene.add(emblema)
  const logo = new THREE.Mesh(
    guardar(new THREE.PlaneGeometry(QUADRO, QUADRO)),
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE_LOGO, fragmentShader: FRAG_LOGO, uniforms: uLogo, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false })),
  )
  logo.name = 'logo'
  logo.renderOrder = 2
  logo.frustumCulled = false
  emblema.add(logo)

  /** Uma malha de efeito presa ao emblema ou à cena (o quadrado compartilhado; nada é criado por quadro). */
  const efeito = (nome: string, material: Three.ShaderMaterial, ordem: number) => {
    const m = new THREE.Mesh(quadrado, material)
    m.name = nome
    m.renderOrder = ordem
    m.frustumCulled = false
    m.visible = false
    return m
  }
  const materialDeLuz = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
  const [flechaX, flechaY] = FLECHA_NO_MUNDO.meio

  // A contraluz quente da flecha (atrás da logo: o corpo preto da katana corta a luz) e o clarão branco
  // dela na ignição (na frente de tudo, por um instante). Os dois tremem com o emblema.
  const uContraluz = { uCor: { value: new THREE.Vector3(1.0, 0.5, 0.14) }, uForca: { value: 0 } }
  const contraluz = efeito('contraluz-da-flecha', materialDeLuz(FRAG_BRILHO, uContraluz), 1)
  contraluz.position.set(flechaX, flechaY, -0.02)
  contraluz.rotation.z = FLECHA_NO_MUNDO.angulo
  contraluz.scale.set(FLECHA_NO_MUNDO.comprimento * 1.35, 1.25, 1)
  emblema.add(contraluz)
  const uEstouro = { uCor: { value: new THREE.Vector3(1.0, 0.86, 0.62) }, uForca: { value: 0 } }
  const estouro = efeito('estouro-da-flecha', materialDeLuz(FRAG_BRILHO, uEstouro), 5)
  estouro.position.set(flechaX, flechaY, 0.06)
  estouro.rotation.z = FLECHA_NO_MUNDO.angulo
  estouro.scale.set(FLECHA_NO_MUNDO.comprimento * 1.2, 0.85, 1)
  emblema.add(estouro)

  // O rastro de chama que sai das penas (atrás da logo: a flecha cobre a saída dele).
  const uRastro = {
    uTempo: { value: 0 },
    uForca: { value: 0 },
    uAlcance: { value: 0 },
    uCurva: { value: RASTRO.curva },
    uComprimento: { value: RASTRO.alcance },
    uLargura: { value: RASTRO.largura },
    uCaixa: { value: new THREE.Vector4(RASTRO.x0, RASTRO.y0, RASTRO.x1, RASTRO.y1) },
    uVermelho: { value: vec3(VERMELHO) },
    uLaranja: { value: vec3(LARANJA) },
    uAmarelo: { value: vec3(AMARELO) },
    uBranco: { value: vec3(BRANCO) },
    uFumaca: { value: new THREE.Vector3(0.05, 0.035, 0.03) },
  }
  const rastro = efeito('rastro-da-flecha', guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_RASTRO, uniforms: uRastro, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false })), 1.5)
  rastro.position.set(SAIDA_DO_RASTRO[0] + (RASTRO.x0 + RASTRO.x1) / 2, SAIDA_DO_RASTRO[1] + (RASTRO.y0 + RASTRO.y1) / 2, -0.01)
  rastro.scale.set(RASTRO.x1 - RASTRO.x0, RASTRO.y1 - RASTRO.y0, 1)
  emblema.add(rastro)

  // Onda de calor da katana, em volta do meio da lâmina (o cruzamento), e a onda de choque própria da
  // flecha: uma elipse ao longo dela, mais branca e mais rápida.
  const [ondaX, ondaY] = noMundo(...EIXOS_DO_EMBLEMA.meioDaLamina)
  const uOnda = { uRaio: { value: 0 }, uForca: { value: 0 }, uCor: { value: new THREE.Vector3(1.0, 0.5, 0.12) } }
  const onda = efeito('onda', materialDeLuz(FRAG_ONDA, uOnda), 3)
  onda.scale.set(6, 6, 1)
  onda.position.set(ondaX, ondaY, 0.05)
  scene.add(onda)
  const uOndaDaFlecha = { uRaio: { value: 0 }, uForca: { value: 0 }, uCor: { value: new THREE.Vector3(1.0, 0.78, 0.45) } }
  const ondaDaFlecha = efeito('onda-da-flecha', materialDeLuz(FRAG_ONDA, uOndaDaFlecha), 3)
  ondaDaFlecha.scale.set(FLECHA_NO_MUNDO.comprimento * 2.3, 3.2, 1)
  ondaDaFlecha.rotation.z = FLECHA_NO_MUNDO.angulo
  ondaDaFlecha.position.set(flechaX, flechaY, 0.05)
  scene.add(ondaDaFlecha)

  // Fagulhas e brasas (fora do emblema: o que voa não treme junto com a espada).
  const cortes = cortesDaCena(reduzir)
  const fagulhas = roteiroDasFagulhas(cortes)
  const particulas = criarParticulas(THREE, fagulhas.length, 0.1, guardar)
  particulas.malha.visible = !reduzir
  scene.add(particulas.malha)

  // Na frente da câmera: os rasgos, a luz do final e o clarão de tela (presos à tela, tremem com ela).
  const frente = new THREE.Group()
  frente.position.z = -1
  camera.add(frente)
  const materialAditivo = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
  /** Alfa pré-multiplicado: o que tem alfa cobre (escurece), o que tem só cor soma luz. */
  const materialQueCobre = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending }))
  const novoRasgo = (nome: string, sentido: number, semente: number) => {
    const uniforms = { uForca: { value: 0 }, uMarca: { value: 0 }, uDesenho: { value: 0 }, uSentido: { value: sentido }, uAbertura: { value: 0 }, uComprimento: { value: 1 }, uSemente: { value: semente } }
    const m = new THREE.Mesh(quadrado, materialQueCobre(FRAG_RASGO, uniforms))
    m.name = nome
    m.renderOrder = 6
    m.frustumCulled = false
    m.visible = false
    frente.add(m)
    return { m, uniforms }
  }
  const riscos = cortes.map((c) => ({ c, ...novoRasgo('corte', c.sentido, c.semente) }))
  const final = novoRasgo('rasgo-final', 1, 41.3)
  /** As linhas de todos os rasgos na tela de agora (a última é a do final). */
  const linhas: Linha[] = [...cortes.map((c) => ({ px: c.x, py: c.y, angulo: c.angulo, t0: -1, t1: 1 })), { px: 0, py: 0, angulo: 0, t0: -1, t1: 1 }]

  const uLuz = {
    uEscala: { value: new THREE.Vector2(1, 1) },
    uNormal: { value: new THREE.Vector2(0, 1) },
    uRaio: { value: 0 },
    uCobertura: { value: 0 },
    uSuave: { value: reduzir ? 1 : 0 },
    uTempo: { value: 0 },
  }
  const luz = new THREE.Mesh(quadrado, materialQueCobre(FRAG_LUZ, uLuz))
  luz.name = 'luz-final'
  luz.renderOrder = 8
  luz.frustumCulled = false
  luz.visible = false
  frente.add(luz)
  /** Raio da luz que cobre a tela inteira (meias-alturas): o canto mais longe da diagonal, mais o recuo e a borda. */
  let raioCheio = 2

  const uTela = { uCor: { value: new THREE.Vector3(1.0, 0.5, 0.16) }, uForca: { value: 0 } }
  const claraoDeTela = new THREE.Mesh(quadrado, materialAditivo(FRAG_COR_LISA, uTela))
  claraoDeTela.scale.set(8, 8, 1)
  claraoDeTela.renderOrder = 7
  claraoDeTela.frustumCulled = false
  claraoDeTela.visible = false
  frente.add(claraoDeTela)

  /** Põe o rasgo na tela de aspecto `a`: centro, ângulo e comprimento de borda a borda (com sobra). */
  function colocarRasgo(m: Three.Mesh, comprimento: { value: number }, linha: Linha, grossura: number) {
    // px está em meias-larguras: na tela (meias-alturas) vale px·aspecto.
    const x = linha.px * aspecto
    const [t0, t1] = cordaNaTela(x, linha.py, linha.angulo, aspecto)
    linha.t0 = t0
    linha.t1 = t1
    const metade = Math.max(Math.abs(t0), Math.abs(t1)) + SOBRA_DO_RASGO
    m.position.set(x * TAN_MEIO_FOV, linha.py * TAN_MEIO_FOV, 0)
    m.rotation.z = linha.angulo
    m.scale.set(2 * metade * TAN_MEIO_FOV, ALTURA_DO_RASGO * grossura * escalaDaLogo, 1)
    comprimento.value = 2 * metade
  }

  function atualizarFagulhas(t: number) {
    const metadeDaTela = TAN_MEIO_FOV * distancia
    fagulhas.forEach((f, i) => {
      const idade = t - f.nasce
      if (idade < 0 || idade > f.vida) {
        particulas.definir(i, 0, 0, 0, 1, 0, 0, 0, 0, 0)
        return
      }
      let x0 = f.x
      let y0 = f.y
      if (f.corte >= 0) {
        // Um ponto da parte visível da linha do rasgo, da tela para o plano da espada.
        const l = linhas[f.corte]
        const ao = l.t0 + ((f.x + 1) / 2) * (l.t1 - l.t0)
        x0 = (l.px * aspecto + Math.cos(l.angulo) * ao) * metadeDaTela
        y0 = CENTRO_DA_VISTA_Y + (l.py + Math.sin(l.angulo) * ao) * metadeDaTela
      }
      const leva = (1 - Math.exp(-f.arrasto * idade)) / f.arrasto
      const freio = Math.exp(-f.arrasto * idade)
      const lado = f.balanco * Math.sin(idade * 5 + i)
      const x = x0 + f.vx * leva + lado
      const y = y0 + f.vy * leva - 0.5 * f.gravidade * idade * idade
      const dx = f.vx * freio + f.balanco * 5 * Math.cos(idade * 5 + i)
      const dy = f.vy * freio - f.gravidade * idade
      const u = idade / f.vida
      const brilho = Math.pow(1 - u, 1.4) * Math.min(1, idade / 0.02)
      const velocidade = Math.hypot(dx, dy)
      particulas.definir(i, x, y, dx, dy, 0.012 + 0.035 * Math.min(velocidade, 3), f.largura, f.cor[0] * brilho, f.cor[1] * brilho, f.cor[2] * brilho)
    })
    particulas.enviar()
  }

  /** Deslize das metades da imagem num rasgo: abre rápido quando a linha passa e volta. */
  const deslizeEm = (dt: number) => (dt < 0 || dt > 0.34 ? 0 : dt < 0.05 ? easeOutCubic(dt / 0.05) : 1 - easeInOutSine(span(dt, 0.05, 0.34)))

  function atualizar(t: number) {
    const e = estadoDaKatana(t, reduzir)
    // O fogo e a fumaça rolam pelo tempo da cena; no reduzido ficam parados (a lâmina só acende).
    const tempo = reduzir ? 0 : Math.max(0, t)
    uFundo.uTempo.value = tempo
    uFundo.uAceso.value = e.aceso
    uFundo.uCalor.value = e.fundo
    uLogo.uTempo.value = tempo
    uLogo.uAceso.value = e.aceso
    uLogo.uAcesoFlecha.value = e.acesoDaFlecha
    uLogo.uFio.value = e.fio
    uLogo.uFioForca.value = e.fioForca
    uLogo.uCintila.value = e.cintila
    uLogo.uQuente.value = e.quente
    uLogo.uFogo.value = e.fogo
    uLogo.uCalor.value = reduzir ? 0 : e.calor
    uLogo.uFlecha.value = e.flecha
    uLogo.uUvPorTela.value = (TAN_MEIO_FOV * distancia) / QUADRO

    // Vibração: o emblema inteiro (katana com tsuba e cabo, flecha, rastro e brilhos) treme junto,
    // como um objeto só: só translação, em ruído liso de alta frequência, nos dois eixos.
    emblema.position.set(e.vibracao * ruido1(t * 46), e.vibracao * 0.7 * ruido1(t * 41 + 17), 0)

    // A flecha: contraluz quente, clarão na ignição e o rastro de chama saindo das penas.
    contraluz.visible = e.brilhoDaFlecha > 0.002
    uContraluz.uForca.value = 0.55 * e.brilhoDaFlecha
    estouro.visible = e.estouroDaFlecha > 0.002
    uEstouro.uForca.value = 1.1 * e.estouroDaFlecha
    rastro.visible = e.flecha > 0.001 && e.rastro > 0.001
    uRastro.uTempo.value = tempo
    uRastro.uForca.value = e.flecha
    uRastro.uAlcance.value = e.rastro

    onda.visible = e.onda > 0
    uOnda.uRaio.value = 0.04 + 0.92 * easeOutCubic(e.onda)
    uOnda.uForca.value = Math.pow(1 - e.onda, 2) * 0.8
    ondaDaFlecha.visible = e.ondaDaFlecha > 0
    uOndaDaFlecha.uRaio.value = 0.04 + 0.92 * easeOutCubic(e.ondaDaFlecha)
    uOndaDaFlecha.uForca.value = Math.pow(1 - e.ondaDaFlecha, 2) * 1.1

    const deslizes: [number, number][] = []
    riscos.forEach(({ c, m, uniforms }, k) => {
      const dt = t - c.inicio
      // O risco quente esfria até zero (sobra a marca em brasa, que fica até a luz do final cobrir tudo).
      const forca = reduzir || dt < 0 ? 0 : Math.pow(1 - span(dt, c.risco + 0.04, c.risco + BRILHO_DO_CORTE_S), 2)
      const marca = reduzir ? easeOutCubic(span(dt, 0, 0.25)) : span(dt, 0, c.risco)
      m.visible = dt >= 0 && (forca > 0.002 || marca > 0.002)
      uniforms.uForca.value = forca
      uniforms.uMarca.value = marca
      uniforms.uDesenho.value = reduzir ? 1 : easeOutCubic(span(dt, 0, c.risco))
      // A fenda abre enquanto risca e fecha pela metade (a marca é mais fina que o rasgo).
      uniforms.uAbertura.value = reduzir ? 0.45 : dt < 0 ? 0 : easeOutCubic(span(dt, 0, c.risco + 0.04)) * (1 - 0.55 * easeInOutSine(span(dt, c.risco + 0.06, c.risco + 0.4)))
      if (!reduzir) deslizes.push([k, DESLIZE * c.grossura * escalaDaLogo * deslizeEm(dt)])
    })
    // O rasgo final: risca a diagonal e fica aberto, quente, enquanto a luz sai dele.
    const dtf = t - R.rasgoFinal
    final.m.visible = !reduzir && dtf >= 0
    final.uniforms.uForca.value = dtf >= 0 ? 1 : 0
    final.uniforms.uMarca.value = 0
    final.uniforms.uDesenho.value = easeOutCubic(span(dtf, 0, RISCO_FINAL_S))
    final.uniforms.uAbertura.value = easeOutCubic(span(dtf, 0, RISCO_FINAL_S + 0.1))
    if (!reduzir) deslizes.push([linhas.length - 1, DESLIZE_FINAL * escalaDaLogo * deslizeEm(dtf)])
    // Os 4 deslizes mais fortes vão para o shader da logo (normal, distância à origem e quanto).
    deslizes.sort((a, b) => b[1] - a[1])
    uLogo.uRasgos.value.forEach((v, i) => {
      const [k, quanto] = deslizes[i] ?? [0, 0]
      const l = linhas[k]
      const nx = -Math.sin(l.angulo)
      const ny = Math.cos(l.angulo)
      v.set(nx, ny, l.px * aspecto * nx + l.py * ny, quanto > 1e-4 ? quanto : 0)
    })

    luz.visible = e.cobertura > 0
    uLuz.uCobertura.value = e.cobertura
    uLuz.uRaio.value = e.cobertura * raioCheio
    uLuz.uTempo.value = tempo

    claraoDeTela.visible = e.clarao > 0.002
    uTela.uForca.value = e.clarao * 0.55

    if (!reduzir) atualizarFagulhas(t)

    const tremor = e.tremor
    camera.position.set(tremor * ruido1(t * 31 + 3), CENTRO_DA_VISTA_Y + tremor * 0.8 * ruido1(t * 29 + 91), distancia)
    camera.rotation.z = tremor * 0.25 * ruido1(t * 23 + 7)
    return { fade: e.fade }
  }

  function ajustarTela(novoAspecto: number) {
    const a = Math.max(0.2, novoAspecto)
    aspecto = a
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * a))
    camera.aspect = a
    camera.updateProjectionMatrix()
    camera.position.z = distancia
    escalaDaLogo = Math.max(0.55, VISTA_ALTURA / 2 / TAN_MEIO_FOV / distancia)
    uLogo.uAspecto.value = a
    // Rasgos de borda a borda nesta tela; o final vai de canto a canto (a diagonal do aspecto).
    riscos.forEach(({ c, m, uniforms }, k) => colocarRasgo(m, uniforms.uComprimento, linhas[k], c.grossura))
    const linhaFinal = linhas[linhas.length - 1]
    linhaFinal.angulo = Math.atan2(1, a)
    colocarRasgo(final.m, final.uniforms.uComprimento, linhaFinal, 1.9)
    // A luz: um quadro que cobre a tela com folga; o raio cheio passa do canto mais longe da diagonal.
    luz.scale.set(2 * TAN_MEIO_FOV * a * 1.15, 2 * TAN_MEIO_FOV * 1.15, 1)
    uLuz.uEscala.value.set(a * 1.15, 1.15)
    const nx = -Math.sin(linhaFinal.angulo)
    const ny = Math.cos(linhaFinal.angulo)
    uLuz.uNormal.value.set(nx, ny)
    raioCheio = a * Math.abs(nx) + Math.abs(ny) + RECUO_DA_LUZ + BORDA_DA_LUZ + 0.05
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => criarSomDaKatana(kit, reduzir), descartar }
}

// ── Som (sintetizado) ────────────────────────────────────────────────────────

function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, frequencia: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = frequencia
  f.Q.value = q
  return f
}

/** Ataque e queda exponenciais a partir de quase zero (o ganho nunca salta). */
function envelope(g: GainNode, a: number, pico: number, ataque: number, queda: number) {
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), a + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, a + ataque + queda)
}

/**
 * Corta o que vem depois de `t` sem apagar a rampa que termina exatamente em
 * `t` (a mesma cautela da cena do dragão: cancelScheduledValues apagava essa
 * rampa e o som caía de uma vez, com clique).
 */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/** Sala pequena de pedra (cauda curta) feita de ruído que cai. */
function respostaDaSala(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 19 : 23)
    const dados = buffer.getChannelData(canal)
    for (let i = 0; i < n; i++) dados[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 4)
  }
  return buffer
}

/**
 * Grãos de estalo sintetizados uma vez, em JS (como os do dragão): ruído com
 * passa-alta de um polo, ataque linear de 3 ms e queda até -60 dB terminando em
 * zero. Tocar um buffer pronto não precisa de automação: sem degrau, sem clique.
 */
function graosDeEstalo(ctx: BaseAudioContext, rnd: () => number, brilhos: readonly number[]): AudioBuffer[] {
  const taxa = ctx.sampleRate
  return brilhos.map((brilho) => {
    const queda = 0.01 + 0.03 * (1 - brilho)
    const n = Math.ceil((0.003 + queda * 1.5) * taxa)
    const buffer = ctx.createBuffer(1, n, taxa)
    const d = buffer.getChannelData(0)
    const k = Math.exp((-2 * Math.PI * (900 + 2600 * brilho)) / taxa)
    let anterior = 0
    let y = 0
    for (let i = 0; i < n; i++) {
      const x = rnd() * 2 - 1
      y = k * (y + x - anterior)
      anterior = x
      const t = i / taxa
      const env = t < 0.003 ? t / 0.003 : Math.exp(-((t - 0.003) / queda) * 6.9)
      d[i] = y * env * Math.min(1, (n - 1 - i) / 64)
    }
    return buffer
  })
}

/**
 * Uma rodada de som: tudo o que toca entre um começo e o próximo `reiniciar`
 * passa pela `saida` dela (seco e sala juntos), que é o que apaga no fim e o
 * que cala no reinício. A rodada seguinte nasce com outra saída, então nunca é
 * preciso devolver um ganho já automatizado a 1.
 */
interface Rodada {
  saida: GainNode
  seco: GainNode
  sala: ConvolverNode
  fontes: AudioScheduledSourceNode[]
  /** Quando cada grão de corte rápido em curso acaba (o limite de vozes da rajada). */
  vozes: number[]
}

interface Som {
  ctx: BaseAudioContext
  r: Rodada
  ruido: (segundos: number) => AudioBuffer
}

function comecar(s: Som, fonte: AudioScheduledSourceNode, a: number, ate: number) {
  fonte.start(a)
  fonte.stop(ate)
  s.r.fontes.push(fonte)
}

function ruidoFiltrado(s: Som, a: number, duracao: number, filtros: BiquadFilterNode[], ganho: GainNode, laco = false) {
  const fonte = s.ctx.createBufferSource()
  fonte.buffer = s.ruido(laco ? 2 : 1)
  fonte.loop = laco
  let elo: AudioNode = fonte
  for (const f of filtros) {
    elo.connect(f)
    elo = f
  }
  elo.connect(ganho)
  comecar(s, fonte, a, a + duracao)
}

function oscilador(s: Som, frequencia: number, tipo: OscillatorType = 'sine'): OscillatorNode {
  const osc = s.ctx.createOscillator()
  osc.type = tipo
  osc.frequency.value = frequencia
  return osc
}

/** Saída com pan, ligada ao seco e à sala. */
function panorama(s: Som, a: number, de: number, para: number, em: number): StereoPannerNode {
  const p = s.ctx.createStereoPanner()
  p.pan.setValueAtTime(de, a)
  p.pan.linearRampToValueAtTime(para, a + em)
  p.connect(s.r.seco)
  p.connect(s.r.sala)
  return p
}

/** Fundo escuro: vento grave e um sub que segura tudo até o fim. */
function ambiente(s: Som, a: number, duracao: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.2 * forca, a + 0.5)
  g.connect(s.r.seco)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'lowpass', 240, 0.6)], g, true)
  const sub = oscilador(s, 49)
  const gs = ctx.createGain()
  gs.gain.value = 0.18
  sub.connect(gs)
  gs.connect(g)
  comecar(s, sub, a, a + duracao)
}

/** O brilho frio correndo pelo fio: parciais agudos que acendem e somem, e um sopro fino. */
function brilhoFrio(s: Som, a: number) {
  const { ctx } = s
  const p = panorama(s, a, -0.25, 0.25, 0.4)
  for (const [frequencia, volume, queda] of [
    [2630, 0.05, 0.7],
    [3950, 0.04, 0.6],
    [5270, 0.03, 0.5],
    [7120, 0.02, 0.4],
  ] as const) {
    const osc = oscilador(s, frequencia)
    const g = ctx.createGain()
    envelope(g, a, volume, 0.06, queda)
    osc.connect(g)
    g.connect(p)
    comecar(s, osc, a, a + 0.06 + queda + 0.05)
  }
  const g = ctx.createGain()
  envelope(g, a, 0.05, 0.08, 0.3)
  g.connect(p)
  const banda = filtro(ctx, 'bandpass', 4000, 2)
  banda.frequency.setValueAtTime(4000, a)
  banda.frequency.exponentialRampToValueAtTime(9000, a + 0.35)
  ruidoFiltrado(s, a, 0.45, [banda], g)
}

/**
 * A lâmina vibrando: os modos de uma barra livre (1 : 2,76 : 5,40 : 8,93) que
 * sobem de tom e de volume com um tremolo cada vez mais rápido; somem num
 * instante quando o fogo estoura (rampa exponencial, sem degrau).
 */
function zumbido(s: Som, a: number, duracao: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.42 * forca, a + duracao)
  g.gain.exponentialRampToValueAtTime(0.0001, a + duracao + 0.09)
  const trem = ctx.createGain()
  trem.gain.value = 0.65
  const lfo = oscilador(s, 14)
  lfo.frequency.setValueAtTime(14, a)
  lfo.frequency.exponentialRampToValueAtTime(34, a + duracao)
  const fundo = ctx.createGain()
  fundo.gain.value = 0.35
  lfo.connect(fundo)
  fundo.connect(trem.gain)
  trem.connect(g)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  const fim = a + duracao + 0.12
  comecar(s, lfo, a, fim)
  for (const [razao, volume] of [
    [1, 0.3],
    [2.756, 0.22],
    [5.404, 0.12],
    [8.933, 0.06],
  ] as const) {
    const osc = oscilador(s, 190 * razao, 'triangle')
    osc.frequency.setValueAtTime(190 * razao, a)
    osc.frequency.exponentialRampToValueAtTime(190 * razao * 1.55, a + duracao)
    const v = ctx.createGain()
    v.gain.value = volume
    osc.connect(v)
    v.connect(trem)
    comecar(s, osc, a, fim)
  }
}

/** O estouro do fogo: whoomp de ruído que abre e fecha, baque grave que despenca e um sub. */
function whoomp(s: Som, a: number, forca: number) {
  const { ctx } = s
  const passa = filtro(ctx, 'lowpass', 180, 0.9)
  passa.frequency.setValueAtTime(180, a)
  passa.frequency.exponentialRampToValueAtTime(2600, a + 0.12)
  passa.frequency.exponentialRampToValueAtTime(500, a + 1.0)
  const g = ctx.createGain()
  envelope(g, a, 0.95 * forca, 0.05, 1.0)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, 1.1, [passa], g)
  const baque = oscilador(s, 95)
  baque.frequency.setValueAtTime(95, a)
  baque.frequency.exponentialRampToValueAtTime(32, a + 0.55)
  const gb = ctx.createGain()
  envelope(gb, a, 0.85 * forca, 0.008, 0.85)
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.9)
}

/** O fogo ardendo: ruído grave em laço que entra junto do estouro e fica até o fim. */
function fogo(s: Som, a: number, duracao: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.45 * forca, a + 0.12)
  g.gain.exponentialRampToValueAtTime(0.18 * forca, a + 0.6)
  g.connect(s.r.seco)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'lowpass', 750, 0.7)], g, true)
  const chiado = ctx.createGain()
  chiado.gain.value = 0.12
  chiado.connect(g)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'bandpass', 2400, 0.9)], chiado, true)
}

/**
 * A flecha pega fogo (camada própria, por cima do whoomp da katana): o rugido
 * do fogo correndo da cauda à ponta (ruído em banda que varre para cima e abre,
 * com o pan indo da direita para a esquerda, como a flecha na tela) e um
 * estalo grave (seno que despenca e um estouro curto de ruído grave).
 */
function fogoDaFlecha(s: Som, a: number, forca: number) {
  const { ctx } = s
  const banda = filtro(ctx, 'bandpass', 320, 0.8)
  banda.frequency.setValueAtTime(320, a)
  banda.frequency.exponentialRampToValueAtTime(2600, a + 0.14)
  banda.frequency.exponentialRampToValueAtTime(650, a + 0.9)
  const g = ctx.createGain()
  envelope(g, a, 0.85 * forca, 0.025, 0.9)
  g.connect(panorama(s, a, 0.45, -0.35, 0.25))
  ruidoFiltrado(s, a, 0.98, [filtro(ctx, 'highpass', 140), banda], g)
  const baque = oscilador(s, 150)
  baque.frequency.setValueAtTime(150, a)
  baque.frequency.exponentialRampToValueAtTime(40, a + 0.25)
  const gb = ctx.createGain()
  envelope(gb, a, 0.75 * forca, 0.004, 0.32)
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.4)
  const estouro = ctx.createGain()
  envelope(estouro, a, 0.6 * forca, 0.004, 0.09)
  estouro.connect(s.r.seco)
  estouro.connect(s.r.sala)
  ruidoFiltrado(s, a, 0.12, [filtro(ctx, 'lowpass', 1100, 0.9)], estouro)
}

/** A rajada: vento cortado que sobe de tom e de volume até o rasgo final e some embaixo dele. */
function ventoDaRajada(s: Som, a: number, ate: number, forca: number) {
  const { ctx } = s
  const duracao = Math.max(0.1, ate - a)
  const banda = filtro(ctx, 'bandpass', 700, 1.2)
  banda.frequency.setValueAtTime(700, a)
  banda.frequency.exponentialRampToValueAtTime(4200, a + duracao)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.28 * forca, a + duracao)
  g.gain.exponentialRampToValueAtTime(0.0001, a + duracao + 0.12)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, duracao + 0.15, [banda], g, true)
}

/**
 * Grãos de corte rápido (a rajada), sintetizados uma vez em JS: o "zip" da
 * lâmina (ruído num passa-banda de estado variável que varre de 1,5 a 7,5 kHz),
 * um tinido curto e um baque grave que despenca. Ataque linear de 3 ms e fim
 * em zero; cada variante é mais curta e mais aguda que a anterior (a rajada
 * acelera e sobe de tom). Tocar o buffer pronto não precisa de automação.
 */
function graosDeCorte(ctx: BaseAudioContext, rnd: () => number, variantes: readonly (readonly [afinacao: number, duracao: number])[]): AudioBuffer[] {
  const taxa = ctx.sampleRate
  return variantes.map(([afinacao, duracao]) => {
    const n = Math.ceil(duracao * taxa)
    const buffer = ctx.createBuffer(1, n, taxa)
    const d = buffer.getChannelData(0)
    let baixo = 0
    let banda = 0
    let fase = 0
    let maior = 0
    for (let i = 0; i < n; i++) {
      const t = i / taxa
      const fc = Math.min(taxa / 6, 1500 * afinacao * Math.pow(5, Math.min(1, t / (duracao * 0.45))))
      const f = 2 * Math.sin((Math.PI * fc) / taxa)
      const alto = rnd() * 2 - 1 - baixo - 0.6 * banda
      banda += f * alto
      baixo += f * banda
      const zip = banda * Math.exp(-t / (duracao * 0.3))
      const tinido = 0.35 * Math.sin(2 * Math.PI * 3300 * afinacao * t) * Math.exp(-t / (duracao * 0.35))
      fase += (2 * Math.PI * (60 + 70 * Math.exp(-t / 0.02))) / taxa
      const baque = 0.8 * Math.sin(fase) * Math.exp(-t / (duracao * 0.3))
      d[i] = (zip + tinido + baque) * Math.min(1, t / 0.003) * Math.min(1, (n - 1 - i) / 64)
      maior = Math.max(maior, Math.abs(d[i]))
    }
    for (let i = 0; i < n; i++) d[i] /= maior || 1
    return buffer
  })
}

/** No máximo tantos grãos de corte soando juntos (no fim, a rajada passa de 40 cortes por segundo). */
const VOZES_DA_RAJADA = 4
/** Atraso fixo dos grãos da rajada: dois cortes no mesmo quadro tocam com o espaço certo entre eles. */
const ATRASO_DO_GRAO_S = 0.017

/** Um corte rápido: toca o grão se houver voz livre; se não, pula (melhor um a menos que somar e estourar). */
function corteRapido(s: Som, a: number, buffer: AudioBuffer, forca: number, pan: number) {
  s.r.vozes = s.r.vozes.filter((fim) => fim > a)
  if (s.r.vozes.length >= VOZES_DA_RAJADA) return
  s.r.vozes.push(a + buffer.duration)
  grao(s, a, buffer, forca, pan)
}

/** Um grão pronto (estalo de fogo ou tique de faísca), de um lado ou do outro. */
function grao(s: Som, a: number, buffer: AudioBuffer, forca: number, pan: number) {
  const { ctx } = s
  const fonte = ctx.createBufferSource()
  fonte.buffer = buffer
  const g = ctx.createGain()
  g.gain.value = forca
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  fonte.connect(g)
  g.connect(p)
  p.connect(s.r.seco)
  p.connect(s.r.sala)
  comecar(s, fonte, a, a + buffer.duration + 0.01)
}

/** Parciais de uma lâmina leve (o "shing" do rasgo). */
const PARCIAIS_DO_CORTE: readonly [frequencia: number, volume: number, queda: number][] = [
  [2150, 0.06, 0.45],
  [3240, 0.05, 0.38],
  [4870, 0.035, 0.3],
  [6600, 0.022, 0.22],
]

/** A lâmina: ruído agudo que varre para cima atravessando de um lado ao outro, e o tinido. */
function shing(s: Som, a: number, forca: number, pan: number, afinacao: number, anel: number) {
  const { ctx } = s
  const p = panorama(s, a, -pan, pan, 0.12)
  const banda = filtro(ctx, 'bandpass', 1800 * afinacao, 1.6)
  banda.frequency.setValueAtTime(1800 * afinacao, a)
  banda.frequency.exponentialRampToValueAtTime(8500 * afinacao, a + 0.09)
  const g = ctx.createGain()
  envelope(g, a, 1.1 * forca, 0.006, 0.17)
  g.connect(p)
  ruidoFiltrado(s, a, 0.22, [filtro(ctx, 'highpass', 1600), banda], g)
  for (const [frequencia, volume, queda] of PARCIAIS_DO_CORTE) {
    const osc = oscilador(s, frequencia * afinacao)
    const gp = ctx.createGain()
    envelope(gp, a + 0.02, volume * 2 * forca, 0.004, queda * anel)
    osc.connect(gp)
    gp.connect(p)
    comecar(s, osc, a + 0.02, a + 0.03 + queda * anel + 0.05)
  }
}

/**
 * O rasgo: a lâmina (shing), o ar e o tecido rasgando (ruído médio picotado
 * por um trêmulo rápido, varrendo de um lado ao outro) e um impacto grave que
 * despenca. `peso` engrossa o rasgo e o impacto (o final é o mais pesado).
 * Todo ganho sai de quase zero em rampa: nenhum degrau, nenhum clique.
 */
function rasgo(s: Som, a: number, forca: number, pan: number, afinacao: number, peso: number) {
  const { ctx } = s
  shing(s, a, 0.7 * forca, pan, afinacao, 0.45 + 0.55 * Math.min(1, peso))
  const p = panorama(s, a, -pan, pan, 0.18)
  const banda = filtro(ctx, 'bandpass', 800 * afinacao, 0.7)
  banda.frequency.setValueAtTime(800 * afinacao, a)
  banda.frequency.exponentialRampToValueAtTime(2600 * afinacao, a + 0.14)
  banda.frequency.exponentialRampToValueAtTime(1100 * afinacao, a + 0.34)
  const picote = ctx.createGain()
  picote.gain.value = 0.55
  const lfo = oscilador(s, 41, 'triangle')
  lfo.frequency.setValueAtTime(41, a)
  lfo.frequency.linearRampToValueAtTime(67, a + 0.34)
  const fundoDoLfo = ctx.createGain()
  fundoDoLfo.gain.value = 0.45
  lfo.connect(fundoDoLfo)
  fundoDoLfo.connect(picote.gain)
  const g = ctx.createGain()
  envelope(g, a, 0.8 * forca * peso, 0.012, 0.34 * Math.max(1, peso))
  picote.connect(g)
  g.connect(p)
  const duracao = 0.4 * Math.max(1, peso)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'highpass', 350), banda], picote)
  comecar(s, lfo, a, a + duracao)
  // Impacto grave: seno que despenca, mais um sopro grave curto.
  const baque = oscilador(s, 84 * afinacao)
  baque.frequency.setValueAtTime(84 * afinacao, a)
  baque.frequency.exponentialRampToValueAtTime(34, a + 0.4)
  const gb = ctx.createGain()
  envelope(gb, a, 0.62 * forca * peso, 0.008, 0.42 * Math.max(1, peso))
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.45 * Math.max(1, peso) + 0.05)
  const grave = ctx.createGain()
  envelope(grave, a, 0.45 * forca * peso, 0.01, 0.2)
  grave.connect(s.r.seco)
  ruidoFiltrado(s, a, 0.26, [filtro(ctx, 'lowpass', 170, 0.8)], grave)
}

/**
 * O rugido da luz do final: ruído grave que abre (passa-baixa subindo) e
 * cresce enquanto a luz alaga a tela, e decai até quase nada em `ate`; um sub
 * incha junto. Rampa exponencial do começo ao fim, sem corte.
 */
function rugidoDeLuz(s: Som, a: number, ate: number, forca: number) {
  const { ctx } = s
  const duracao = Math.max(0.2, ate - a)
  const pico = a + Math.min(0.35, duracao * 0.4)
  const passa = filtro(ctx, 'lowpass', 220, 0.8)
  passa.frequency.setValueAtTime(220, a)
  passa.frequency.exponentialRampToValueAtTime(3600, pico)
  passa.frequency.exponentialRampToValueAtTime(700, a + duracao)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.7 * forca, pico)
  g.gain.exponentialRampToValueAtTime(0.0008, a + duracao)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, duracao + 0.05, [passa], g, true)
  const sub = oscilador(s, 58)
  sub.frequency.setValueAtTime(58, a)
  sub.frequency.exponentialRampToValueAtTime(38, a + duracao)
  const gs = ctx.createGain()
  gs.gain.setValueAtTime(0.0001, a)
  gs.gain.exponentialRampToValueAtTime(0.5 * forca, pico)
  gs.gain.exponentialRampToValueAtTime(0.0005, a + duracao)
  sub.connect(gs)
  gs.connect(s.r.seco)
  comecar(s, sub, a, a + duracao + 0.05)
}

interface Pista {
  nome: string
  quando: number
  /** Passado disso (salto no tempo, som ligado no meio), a pista é dada como tocada, sem tocar. */
  ate: number
  tocar: (agora: number, t: number) => void
}

/** Pista que ficou para trás mais que isso não toca atrasada. */
const JANELA_DA_PISTA_S = 0.25
/** O som some um pouco antes do fim, para nada sobrar no último quadro. */
const FOLGA_DO_FIM_S = 0.05

function criarSomDaKatana(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const R = ROTEIRO_DA_KATANA
  // Limitador na saída: o estouro, os rasgos e o final somam no mesmo instante.
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -9
  limitador.knee.value = 4
  limitador.ratio.value = 12
  limitador.attack.value = 0.002
  limitador.release.value = 0.2
  limitador.connect(kitDoMotor.destino)
  const mestre = ctx.createGain()
  mestre.gain.value = 0.4
  mestre.connect(limitador)
  const sala = respostaDaSala(ctx, 1.1)

  function novaRodada(): Rodada {
    const saida = ctx.createGain()
    saida.connect(mestre)
    const seco = ctx.createGain()
    seco.connect(saida)
    const convolver = ctx.createConvolver()
    convolver.buffer = sala
    const volta = ctx.createGain()
    volta.gain.value = 0.22
    convolver.connect(volta)
    volta.connect(saida)
    return { saida, seco, sala: convolver, fontes: [], vozes: [] }
  }
  const s: Som = { ctx, r: novaRodada(), ruido: kitDoMotor.ruido }
  const restante = (t: number) => Math.max(0.05, R.fim - FOLGA_DO_FIM_S - t)

  const rnd = semente(613)
  const tiques = graosDeEstalo(ctx, semente(977), [0.85, 1])
  const estalos = graosDeEstalo(ctx, semente(983), [0.2, 0.45, 0.7])
  // Do começo ao fim da rajada: cada grão mais curto e mais agudo.
  const cortesRapidos = graosDeCorte(ctx, semente(991), [
    [1.0, 0.09],
    [1.08, 0.075],
    [1.16, 0.062],
    [1.25, 0.05],
  ])
  const forca = reduzir ? 0.5 : 1
  const pistas: Pista[] = [
    { nome: 'ambiente', quando: 0, ate: R.rasgoFinal, tocar: (a, t) => ambiente(s, a, restante(t) + 0.1, 1) },
    { nome: 'zumbido', quando: R.vibraInicio, ate: R.vibraFim - 0.2, tocar: (a, t) => zumbido(s, a, R.vibraFim - t, reduzir ? 0.45 : 1) },
    // A ignição é das duas: o whoomp da katana e, junto, a camada própria da flecha.
    { nome: 'ignicao', quando: R.ignicao, ate: R.ignicao + JANELA_DA_PISTA_S, tocar: (a) => whoomp(s, a, forca) },
    { nome: 'flecha', quando: R.ignicao, ate: R.ignicao + JANELA_DA_PISTA_S, tocar: (a) => fogoDaFlecha(s, a, forca) },
    { nome: 'fogo', quando: R.ignicao, ate: R.rasgoFinal, tocar: (a, t) => fogo(s, a, restante(t) + 0.1, reduzir ? 0.6 : 1) },
    ...cortesDaCena(reduzir)
      .slice(0, 2)
      .map((c, k): Pista => ({
        nome: `corte-${k}`,
        quando: c.inicio,
        ate: c.inicio + JANELA_DA_PISTA_S,
        tocar: (a) => rasgo(s, a, reduzir ? 0.45 : 1, Math.cos(c.angulo) * c.sentido * 0.6, k === 0 ? 1 : 0.92, 1),
      })),
    {
      nome: 'rasgo-final',
      quando: R.rasgoFinal,
      ate: R.rasgoFinal + JANELA_DA_PISTA_S,
      tocar: (a, t) => {
        if (!reduzir) rasgo(s, a, 1.1, 0.5, 0.8, 1.5)
        rugidoDeLuz(s, a + (reduzir ? 0 : 0.06), a + restante(t), reduzir ? 0.5 : 1)
      },
    },
    {
      nome: 'apaga',
      quando: R.coberturaFim - 0.1,
      // Sempre toca, mesmo atrasada: é ela que leva o som a zero antes do último quadro.
      ate: Number.POSITIVE_INFINITY,
      tocar: (a, t) => {
        const g = s.r.saida.gain
        segurarEm(g, a)
        g.setValueAtTime(g.value, a)
        g.linearRampToValueAtTime(0.0001, a + restante(t))
      },
    },
  ]
  if (!reduzir) {
    pistas.push({ nome: 'brilho', quando: R.fioInicio, ate: R.fioInicio + JANELA_DA_PISTA_S, tocar: (a) => brilhoFrio(s, a) })
    // Tiques das faíscas da vibração e estalos do fogo, em tempos de semente.
    for (let i = 0; i < 10; i++) {
      const quando = R.vibraInicio + 0.12 + easeOutCubic((i + rnd()) / 10) * (R.vibraFim - R.vibraInicio - 0.15)
      const b = tiques[i % tiques.length]
      const v = 0.05 + 0.08 * (i / 10)
      const pan = (rnd() * 2 - 1) * 0.6
      pistas.push({ nome: `tique-${i}`, quando, ate: quando + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, b, v, pan) })
    }
    // A flecha crepita forte logo depois de acender (estalos juntos, do lado dela), e o fogo segue estalando.
    for (let i = 0; i < 8; i++) {
      const quando = R.ignicao + 0.03 + easeInQuad((i + rnd()) / 8) * 0.4
      const b = estalos[i % estalos.length]
      const pan = (rnd() * 2 - 1) * 0.5
      pistas.push({ nome: `crepita-${i}`, quando, ate: quando + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, b, 0.16 + 0.08 * rnd(), pan) })
    }
    for (let i = 0; i < 12; i++) {
      const quando = R.ignicao + 0.45 + rnd() * (R.rajadaInicio - R.ignicao - 0.5)
      const b = estalos[Math.floor(rnd() * estalos.length) % estalos.length]
      const v = 0.08 + 0.14 * rnd()
      const pan = (rnd() * 2 - 1) * 0.7
      pistas.push({ nome: `estalo-${i}`, quando, ate: quando + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, b, v, pan) })
    }
    // A rajada: vento subindo por baixo e um grão curto por corte, cada vez mais agudo e mais forte.
    pistas.push({ nome: 'vento-da-rajada', quando: R.rajadaInicio, ate: R.rajadaFim, tocar: (a, t) => ventoDaRajada(s, a, a + (R.rasgoFinal - t), 1) })
    CORTES.slice(2).forEach((c, k) => {
      const ritmo = k / (CORTES_NA_RAJADA - 1)
      const b = cortesRapidos[Math.min(cortesRapidos.length - 1, Math.floor(ritmo * cortesRapidos.length))]
      const volume = 0.34 + 0.22 * ritmo
      const pan = Math.cos(c.angulo) * c.sentido * 0.7
      pistas.push({
        nome: `corte-${k + 2}`,
        quando: c.inicio,
        ate: c.inicio + JANELA_DA_PISTA_S,
        tocar: (a, t) => corteRapido(s, a + Math.max(0, ATRASO_DO_GRAO_S - (t - c.inicio)), b, volume, pan),
      })
    })
  }

  const tocadas = new Set<string>()
  return {
    atualizar(t: number) {
      const agora = ctx.currentTime
      for (const p of pistas) {
        if (p.quando > t || tocadas.has(p.nome)) continue
        tocadas.add(p.nome)
        if (t <= p.ate) p.tocar(agora, t)
      }
    },
    reiniciar() {
      // Cala a rodada que estava tocando em 0,12 s e começa outra, limpa.
      const agora = ctx.currentTime
      const g = s.r.saida.gain
      segurarEm(g, agora)
      g.setValueAtTime(g.value, agora)
      g.linearRampToValueAtTime(0.0001, agora + 0.12)
      for (const fonte of s.r.fontes) {
        try {
          fonte.stop(agora + 0.15)
        } catch {
          // Já parada: nada a fazer.
        }
      }
      s.r = novaRodada()
      tocadas.clear()
    },
  }
}

const criar: CriarCena = criarCenaKatanaEmChamas
export default criar

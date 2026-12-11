import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { easeInOutSine, easeInQuad, easeOutCubic, span } from '../../transicoes/curvas'

/**
 * Forja e bandana: a terceira logo do RPG (pedido de 04/11/2026), em série com
 * o dragão em chamas negras e a katana em chamas. Protótipo em
 * docs/design/forja-bandana/; as logos paradas (SVG e PNG) saem deste mesmo
 * desenho por docs/design/logo-forja/desenhar.cjs e
 * docs/design/logo-bandana/desenhar.cjs.
 *
 * Linha do tempo (sem loop; os números estão em ROTEIRO_DA_FORJA):
 * martelo e bigorna, pretos, surgem do escuro com um fio de luz roxa fria no
 * contorno (0 a 0,3 s); três golpes que aceleram (0,5 / 0,95 / 1,35 s): o
 * martelo sobe com antecipação e desce rápido, e no contato há hit-stop,
 * faíscas laranja do metal, tremor da câmera, anéis de eletromagnetismo e
 * raios roxos ramificados que crescem a cada golpe; o golpe final (1,7 s)
 * estoura um raio roxo gigante que toma a tela, e martelo e bigorna somem no
 * estouro; a bandana preta surge no meio dos raios que se apagam, com arcos
 * roxos correndo pela borda (1,9 a 2,3 s); ignição agressiva em fogo laranja
 * com raios roxos estalando dentro (2,4 a 2,8 s); o fogo cresce e cobre a
 * tela inteira até o fim (4,5 s). O vídeo termina no fogo, não no preto.
 *
 * As silhuetas ficam PRETAS por dentro o tempo todo (pedido do usuário na
 * katana, 04/11/2026): a luz fica só na borda e no fogo em volta. O fogo é
 * chapado em faixas (miolo amarelo-claro, corpo laranja, pontas
 * vermelho-escuras, fumaça). Os raios são tiras numa malha só, reaproveitada:
 * o zigue-zague sai de um hash do tempo e da semente de cada raio, sem nada
 * criado por quadro.
 */

// ── Roteiro ──────────────────────────────────────────────────────────────────

/** Os tempos fixos do roteiro, em segundos. */
const TEMPOS = {
  cortinaFim: 0.25,
  /** Martelo e bigorna saem do escuro. */
  surgeFim: 0.3,
  /** Arcos curtos rastejam pela bigorna antes do 1º golpe: o eletromagnetismo armando. */
  arcosInicio: 0.14,
  /** A bandana surge no meio dos raios que se apagam. */
  bandanaInicio: 1.9,
  bandanaFim: 2.3,
  /** Ignição agressiva: o fogo estoura e assenta entre ignicao e ignicaoFim. */
  ignicao: 2.4,
  ignicaoFim: 2.8,
  /** O fogo sobe e cobre a tela inteira entre coberturaInicio e coberturaFim; fica coberta até o fim. */
  coberturaInicio: 2.8,
  coberturaFim: 4.2,
  fim: 4.5,
} as const

/** Os três golpes, cada intervalo menor que o anterior (acelera). */
export const GOLPES_S = [0.5, 0.95, 1.35] as const
/** O golpe final, que estoura o raio roxo gigante (o intervalo dele é o menor de todos). */
export const ESTOURO_S = 1.7
const TODOS_OS_GOLPES: readonly number[] = [...GOLPES_S, ESTOURO_S]

export const ROTEIRO_DA_FORJA = { ...TEMPOS, golpes: GOLPES_S, estouro: ESTOURO_S } as const

/** Força dos raios em cada golpe (o último é o estouro): cresce golpe a golpe. */
export const FORCA_DOS_RAIOS = [0.5, 0.72, 1.0, 1.7] as const
/** Quanto o martelo sobe antes de cada golpe (graus; 0 = encostado na bigorna): cada vez mais alto. */
const ALTURA_DO_MARTELO_GRAUS = [62, 66, 70, 80] as const
/** O martelo da logo parada: erguido sobre a bigorna. */
export const ANGULO_DA_LOGO_GRAUS = 50
/** A descida do martelo: rápida, acelerando até o contato. */
const QUEDA_S = 0.085
/** No contato o martelo fica parado um instante (hit-stop) antes de subir. */
export const HIT_STOP_S = 0.045
/** Raio máximo dos anéis de eletromagnetismo de cada golpe (mundo; a tela tem ~4,3 de altura). */
const RAIO_DOS_ANEIS = [1.0, 1.4, 1.9, 4.4] as const
const DURACAO_DO_ANEL_S = [0.42, 0.46, 0.5, 0.7] as const
const GRAU = Math.PI / 180

/**
 * Impact frames (pedido de 04/11/2026, anime em preto e branco invertido): no
 * contato de cada golpe a imagem normal dá lugar a um quadro BRANCO (fundo
 * branco-gelo, todas as silhuetas em preto chapado) e depois a um NEGATIVO
 * (fundo preto, as silhuetas pretas por dentro com contorno branco fino e
 * linhas de velocidade brancas convergindo para o ponto do impacto). Escala
 * com a força: curtos nos golpes 1 e 2, longos no 3º golpe, no estouro e na
 * ignição. Os números caem em quadros inteiros: a 60 fps são 2 brancos + 2
 * negativos nos curtos e 3 + 4 nos longos; a 30 fps (o GIF), pelo menos 1 + 1
 * mesmo nos golpes que caem entre dois quadros (0,95 e 1,35 s). O começo é o
 * contato exato e as bordas ficam a 5 ms ou mais de qualquer quadro.
 */
export const IMPACTO_CURTO = { branco: 0.025, negativo: 0.03 } as const
export const IMPACTO_LONGO = { branco: 0.04, negativo: 0.07 } as const
/** Onde as linhas de velocidade convergem: no ponto do golpe ou no meio da bandana. */
export type OndeDoImpacto = 'golpe' | 'bandana'
export const IMPACTOS: readonly { quando: number; branco: number; negativo: number; onde: OndeDoImpacto }[] = [
  { quando: GOLPES_S[0], ...IMPACTO_CURTO, onde: 'golpe' },
  { quando: GOLPES_S[1], ...IMPACTO_CURTO, onde: 'golpe' },
  { quando: GOLPES_S[2], ...IMPACTO_LONGO, onde: 'golpe' },
  { quando: ESTOURO_S, ...IMPACTO_LONGO, onde: 'golpe' },
  { quando: TEMPOS.ignicao, ...IMPACTO_LONGO, onde: 'bandana' },
]
/** O branco-gelo do quadro A (#f4f2ee). */
export const BRANCO_DO_IMPACTO: readonly [number, number, number] = [0xf4 / 255, 0xf2 / 255, 0xee / 255]
/** Espessura do contorno branco do quadro B (mundo; ~2 px em 1080p). */
const CONTORNO_DO_IMPACTO = 0.009
/** Folga (mundo) entre o pano e o fogo dele no impact frame: a bandana lê dentro das chamas pretas. */
const FOLGA_NO_FOGO_DO_IMPACTO = 0.022
/** No impact frame os raios e as faíscas engrossam: a silhueta preta precisa de corpo para ler. */
const RAIOS_NO_IMPACTO = 1.5
const FAGULHAS_NO_IMPACTO = 3
/** As linhas de velocidade trocam de desenho a cada tanto (s), como no anime. */
const TROCA_DAS_LINHAS_S = 0.034

/** Fase do impact frame em `t`: 0 nenhum, 1 branco, 2 negativo; `indice` em IMPACTOS (-1 fora). */
export function impactoEm(t: number, reduzir: boolean): { fase: 0 | 1 | 2; indice: number; desde: number } {
  if (!reduzir) {
    for (let k = 0; k < IMPACTOS.length; k++) {
      const i = IMPACTOS[k]
      const desde = t - i.quando
      if (desde < 0 || desde >= i.branco + i.negativo) continue
      return { fase: desde < i.branco ? 1 : 2, indice: k, desde }
    }
  }
  return { fase: 0, indice: -1, desde: 0 }
}

/** Sobe em `ataque` segundos e cai exponencial (1/e⁴ em `queda`). */
function pulso(dt: number, ataque: number, queda: number): number {
  if (dt < 0) return 0
  if (dt < ataque) return dt / ataque
  return Math.exp((-(dt - ataque) * 4) / queda)
}

/**
 * Ângulo do martelo em graus (0 = encostado na bigorna, positivo = erguido).
 * Antes de cada golpe ele termina de subir devagar (a antecipação: a subida é
 * ease-out e pendura no alto), desce em QUEDA_S acelerando, fica parado
 * HIT_STOP_S no contato e sobe de novo. Depois do estouro fica encostado.
 */
export function anguloDoMartelo(t: number, reduzir: boolean): number {
  if (reduzir) return ANGULO_DA_LOGO_GRAUS
  const G = TODOS_OS_GOLPES
  const primeiraQueda = G[0] - QUEDA_S
  if (t < primeiraQueda) return ANGULO_DA_LOGO_GRAUS + (ALTURA_DO_MARTELO_GRAUS[0] - ANGULO_DA_LOGO_GRAUS) * easeInOutSine(span(t, 0.06, primeiraQueda))
  for (let k = 0; k < G.length; k++) {
    if (t >= G[k]) continue
    const queda = G[k] - QUEDA_S
    if (t >= queda) return ALTURA_DO_MARTELO_GRAUS[k] * (1 - easeInQuad(span(t, queda, G[k])))
    const sobe = G[k - 1] + HIT_STOP_S
    if (t < sobe) return 0
    return ALTURA_DO_MARTELO_GRAUS[k] * easeOutCubic(span(t, sobe, queda))
  }
  return 0
}

/** Cobertura do fogo na tela (0 a 1): sobe depressa do pé da tela e assenta cobrindo tudo em coberturaFim. */
function coberturaEm(t: number, reduzir: boolean): number {
  const R = ROTEIRO_DA_FORJA
  if (t <= R.coberturaInicio) return 0
  if (reduzir) return easeInOutSine(span(t, R.coberturaInicio, R.coberturaFim))
  // Um salto curto (as línguas pulam do chão) e depois a parede acelerando até tomar a tela:
  // a bandana fica à vista queimando mais tempo e o fim emenda rápido, sem trecho morto.
  return Math.min(1, 0.14 * easeOutCubic(span(t, R.coberturaInicio, R.coberturaInicio + 0.22)) + 0.86 * Math.pow(span(t, R.coberturaInicio + 0.08, R.coberturaFim), 1.6))
}

export interface EstadoDaForja {
  /** Cortina preta: 1 no começo e 0 do fim da cortina em diante (o fim é o fogo da própria cena). */
  fade: number
  /** Martelo e bigorna saindo do escuro (0 = invisíveis, 1 = inteiros). */
  aceso: number
  /** Visibilidade de martelo e bigorna: aceso enquanto existem, 0 depois do estouro. */
  forja: number
  /** Quanto o estouro já desfez martelo e bigorna (0 inteiros, 1 sumiram). */
  someForja: number
  /** Fio de luz roxa fria no contorno. */
  fio: number
  /** Ângulo do martelo, em graus (0 = encostado). */
  martelo: number
  /** Último golpe que já bateu: -1 antes do 1º, 0 a 2 os golpes, 3 o estouro. */
  golpe: number
  /** Pulso roxo no contorno a cada golpe. */
  pulso: number
  /** O ponto do golpe incandescendo. */
  brasa: number
  /** Intensidade dos raios agora (cresce golpe a golpe; o estouro é o máximo). */
  raios: number
  /** Clarão de tela e quanto dele é laranja (0 = roxo-branco, 1 = laranja). */
  clarao: number
  claraoQuente: number
  /** Tremor de câmera. */
  tremor: number
  /** Poço roxo do fundo (o eletromagnetismo). */
  roxo: number
  /** A bandana saindo do escuro (0 = invisível, 1 = inteira). */
  bandana: number
  escalaDaBandana: number
  /** Tremor da bandana inteira na ignição (unidades do mundo). */
  vibracaoDaBandana: number
  /** Borda da bandana em brasa. */
  quente: number
  /** Fogo da bandana: 0 apagado, 1 cheio (passa de 1 no estouro e quando toma a tela). */
  fogo: number
  calor: number
  /** Ondas de choque: 0 = não há, 0..1 = raio crescendo. */
  ondaDoEstouro: number
  ondaDaIgnicao: number
  /** Quanto o fogo já cobriu a tela: 0 nada, 1 a tela inteira. */
  cobertura: number
  /** Impact frame: 0 nenhum, 1 branco (silhuetas pretas no branco), 2 negativo (contorno branco no preto). */
  impacto: 0 | 1 | 2
  /** Qual dos IMPACTOS está tocando (-1 nenhum). */
  qualImpacto: number
}

/** O estado da cena em `t` (puro: o mesmo `t` dá sempre o mesmo estado). */
export function estadoDaForja(t: number, reduzir: boolean): EstadoDaForja {
  const R = ROTEIRO_DA_FORJA
  const tt = Math.max(0, t)
  const G = TODOS_OS_GOLPES
  const aceso = easeOutCubic(span(tt, 0.02, R.surgeFim))
  // No estouro martelo e bigorna se desfazem em 0,09 s (escondidos no clarão); no reduzido, esmaecem.
  const someForja = reduzir ? easeInOutSine(span(tt, R.estouro, R.estouro + 0.3)) : easeOutCubic(span(tt, R.estouro + 0.01, R.estouro + 0.1))
  const forja = someForja >= 1 ? 0 : aceso * (1 - someForja)
  let golpe = -1
  let raios = 0
  let pulsoRoxo = 0
  let brasa = 0
  let claraoRoxo = 0
  let tremor = 0
  for (let k = 0; k < G.length; k++) {
    const dt = tt - G[k]
    if (dt >= 0) golpe = k
    raios = Math.max(raios, FORCA_DOS_RAIOS[k] * pulso(dt, 0.008, k === 3 ? 0.6 : 0.42))
    pulsoRoxo = Math.max(pulsoRoxo, (0.5 + 0.2 * k) * pulso(dt, 0.006, 0.32))
    brasa = Math.max(brasa, (0.7 + 0.15 * k) * pulso(dt, 0.004, 0.28))
    claraoRoxo += (k === 3 ? 1 : 0.1 + 0.07 * k) * pulso(dt, k === 3 ? 0.012 : 0.006, k === 3 ? 0.45 : 0.16)
    tremor += (k === 3 ? 0.12 : 0.026 + 0.013 * k) * pulso(dt, 0.004, k === 3 ? 0.5 : 0.22)
  }
  const desdeIgnicao = tt - R.ignicao
  // Raios residuais da bandana e o estalar dentro do fogo.
  raios = Math.max(raios, 0.55 * span(tt, R.bandanaInicio, R.bandanaInicio + 0.05) * (1 - span(tt, R.bandanaFim, R.ignicao)) + (tt >= R.bandanaFim && tt < R.ignicao ? 0.35 : 0))
  raios = Math.max(raios, 1.2 * pulso(desdeIgnicao, 0.01, 0.4), desdeIgnicao > 0 ? 0.6 : 0)
  // Curto: um clarão longo tinge de marrom o corpo da bandana, que tem de ficar preto.
  const claraoQuente = 0.55 * pulso(desdeIgnicao, 0.01, 0.16)
  tremor += 0.06 * pulso(desdeIgnicao, 0.004, 0.4) + 0.012 * span(tt, R.coberturaInicio, R.coberturaInicio + 0.6) * (1 - span(tt, R.coberturaFim - 0.1, R.fim))

  const bandana = tt < R.bandanaInicio ? 0 : reduzir ? easeInOutSine(span(tt, R.bandanaInicio, R.bandanaFim)) : easeOutCubic(span(tt, R.bandanaInicio, R.bandanaFim))
  // A ignição: sobe a 1,45 em 0,06 s, assenta em 1,05 no fim da ignição e cresce até 1,5 quando o fogo toma a tela.
  const fogo = reduzir
    ? 0.8 * Math.max(0, easeInOutSine(span(tt, R.ignicao, R.ignicao + 0.6)))
    : desdeIgnicao < 0
      ? 0
      : 1.45 * easeOutCubic(span(tt, R.ignicao, R.ignicao + 0.06)) - 0.4 * easeInOutSine(span(tt, R.ignicao + 0.06, R.ignicaoFim)) + 0.45 * easeInOutSine(span(tt, R.ignicaoFim, R.ignicaoFim + 0.7))
  const impacto = impactoEm(tt, reduzir)
  return {
    impacto: impacto.fase,
    qualImpacto: impacto.indice,
    fade: 1 - easeOutCubic(span(tt, 0, R.cortinaFim)),
    aceso,
    forja,
    someForja,
    fio: aceso * (1 - someForja),
    martelo: anguloDoMartelo(tt, reduzir),
    golpe,
    pulso: pulsoRoxo,
    brasa: reduzir ? 0 : brasa,
    raios,
    clarao: reduzir ? 0 : Math.min(1, claraoRoxo + claraoQuente),
    claraoQuente: reduzir ? 0 : claraoQuente / Math.max(1e-6, claraoRoxo + claraoQuente),
    tremor: reduzir ? 0 : tremor,
    roxo: Math.min(1.2, 0.42 * Math.max(aceso * (1 - someForja), bandana * (1 - span(tt, R.ignicao, R.ignicao + 0.3))) + 0.32 * Math.min(1.7, raios) * (desdeIgnicao < 0 ? 1 : 0.3)),
    bandana,
    escalaDaBandana: reduzir ? 1 : 0.9 + 0.1 * easeOutCubic(span(tt, R.bandanaInicio, R.bandanaFim)),
    vibracaoDaBandana: reduzir ? 0 : 0.05 * pulso(desdeIgnicao, 0.01, 0.42),
    quente: reduzir ? easeInOutSine(span(tt, R.ignicao, R.ignicao + 0.6)) : span(tt, R.ignicao, R.ignicao + 0.05),
    fogo,
    calor: Math.min(1, fogo),
    ondaDoEstouro: reduzir || tt < R.estouro || tt > R.estouro + 0.55 ? 0 : (tt - R.estouro) / 0.55,
    ondaDaIgnicao: reduzir || desdeIgnicao < 0 || desdeIgnicao > 0.5 ? 0 : desdeIgnicao / 0.5,
    cobertura: coberturaEm(tt, reduzir),
  }
}

// ── Desenho das logos ────────────────────────────────────────────────────────
//
// Em unidades de 0 a 1024, y para baixo (como no SVG). Ponto `[x, y]` é liso;
// `[x, y, 1]` é quina. O contorno vira cúbicas por Catmull-Rom (como a katana).

type Ponto = number[]
type Par = [number, number]

/** A cor da marca: preto (a silhueta lê pela luz em volta). */
export const COR_DA_MARCA = '#0b0b0d'

/** Bigorna clássica de perfil: chifre à esquerda, degrau, face, talão, cintura, base com dois pés. */
const BIGORNA: Ponto[] = [
  [164, 588, 1],
  [222, 577],
  [280, 570],
  [336, 567, 1],
  [388, 567, 1],
  [388, 560, 1],
  [806, 560, 1],
  [812, 592, 1],
  [770, 602],
  [712, 618],
  [676, 648],
  [664, 690],
  [666, 730],
  [690, 764],
  [744, 786],
  [800, 800, 1],
  [806, 842, 1],
  [662, 842, 1],
  [638, 818],
  [582, 807],
  [526, 818],
  [502, 842, 1],
  [322, 842, 1],
  [328, 800, 1],
  [384, 786],
  [436, 764],
  [458, 730],
  [456, 690],
  [440, 652],
  [408, 640],
  [356, 628],
  [288, 613],
  [212, 599],
]

/** Martelo de forja encostado na bigorna (pose do contato): cabeça em pé, cabo de madeira para a direita. */
const CABECA_DO_MARTELO: Ponto[] = [
  [510, 560, 1],
  [620, 560, 1],
  [626, 548, 1],
  [622, 500],
  [616, 446, 1],
  [604, 412, 1],
  [588, 396, 1],
  [542, 396, 1],
  [526, 412, 1],
  [514, 446, 1],
  [508, 500],
  [504, 548, 1],
]
const CABO_DO_MARTELO: Ponto[] = [
  [560, 470, 1],
  [700, 472],
  [810, 475],
  [892, 471],
  [930, 465],
  [952, 472],
  [958, 488],
  [946, 502],
  [900, 503],
  [810, 499],
  [700, 501],
  [560, 502, 1],
]
/** A mão do ferreiro: o martelo gira em volta deste ponto do cabo. */
export const PIVO_DO_MARTELO: Par = [905, 487]
/** Onde a face do martelo bate na face da bigorna. */
export const PONTO_DO_GOLPE: Par = [565, 560]

/** Gira `p` em torno de `pivo` (graus no sentido horário da tela, y para baixo). */
function girar(p: Ponto, pivo: Par, graus: number): Ponto {
  const c = Math.cos(graus * GRAU)
  const s = Math.sin(graus * GRAU)
  const dx = p[0] - pivo[0]
  const dy = p[1] - pivo[1]
  const x = pivo[0] + dx * c - dy * s
  const y = pivo[1] + dx * s + dy * c
  return p[2] === 1 ? [x, y, 1] : [x, y]
}

// Bandana: faixa na horizontal, curvada como em volta de uma testa (o meio mais alto, as pontas
// descendo e afinando para trás da cabeça), nó e duas pontas soltas à direita, e a cruz no meio.
const FAIXA = { x0: 116, x1: 872, meio: 466, curva: 72, altura: 120, alturaNaPonta: 90 } as const
const relDaFaixa = (x: number) => ((x - 512) / 400) ** 2
const yDaFaixa = (x: number) => FAIXA.meio + FAIXA.curva * relDaFaixa(x)
const meiaAlturaDaFaixa = (x: number) => FAIXA.altura - (FAIXA.altura - FAIXA.alturaNaPonta) * relDaFaixa(x)
/** Ponto na faixa: `rel` = -1 na borda de cima, 0 no meio, 1 na de baixo. */
const naFaixa = (x: number, rel: number): Ponto => [x, yDaFaixa(x) + rel * meiaAlturaDaFaixa(x)]
const NO = { x: 898, y: 534, rx: 64, ry: 76 } as const
/** Cruz de braços que alargam para as pontas, com entalhes em meia-lua nos cantos de dentro. */
const CRUZ = { x: 512, y: FAIXA.meio, braco: 92, meioLargura: 29, pontaLargura: 50, entalhe: 12 } as const
/** Contorno vazado entre a cruz e o tecido (unidades do desenho). */
export const FOLGA_DA_CRUZ = 12
/** Largura dos cortes das dobras do tecido. */
export const LARGURA_DA_DOBRA = 8
/**
 * As duas pontas soltas: centro em cúbica (início, controle, controle, fim),
 * larguras e o entalhe do corte em V. Pedido de 04/11/2026: o dobro do
 * comprimento (eram ~248 e ~246 de comprimento, 62 e 58 de largura), mais
 * largas e caindo em curva; a de trás (0) abre para fora, a da frente (1)
 * desce em S.
 */
const PONTAS_SOLTAS: readonly { c: readonly [Par, Par, Par, Par]; de: number; ate: number; entalhe: number }[] = [
  { c: [[906, 546], [1012, 652], [962, 846], [1072, 1010]], de: 88, ate: 70, entalhe: 46 },
  { c: [[880, 560], [850, 704], [958, 828], [890, 1012]], de: 82, ate: 64, entalhe: 42 },
]

function contornoDaFaixa(): Ponto[] {
  const passos = 20
  const topo: Ponto[] = []
  const baixo: Ponto[] = []
  for (let i = 0; i <= passos; i++) {
    const x = FAIXA.x0 + ((FAIXA.x1 - FAIXA.x0) * i) / passos
    const quina = i === 0 || i === passos
    const a = naFaixa(x, -1)
    const b = naFaixa(x, 1)
    topo.push(quina ? [a[0], a[1], 1] : a)
    baixo.push(quina ? [b[0], b[1], 1] : b)
  }
  // A ponta esquerda: a faixa vira para trás da cabeça (borda curva, um pouco para fora).
  const esquerda: Ponto[] = [naFaixa(FAIXA.x0 - 14, 0.55), naFaixa(FAIXA.x0 - 20, 0), naFaixa(FAIXA.x0 - 14, -0.55)]
  return [...topo, ...baixo.reverse(), ...esquerda]
}

function contornoDoNo(): Ponto[] {
  return Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * 2 * Math.PI
    const r = 1 + 0.08 * Math.sin(3 * a + 0.6)
    return [NO.x + NO.rx * r * Math.cos(a), NO.y + NO.ry * r * Math.sin(a)]
  })
}

function bezier(c: readonly [Par, Par, Par, Par], t: number): Par {
  const u = 1 - t
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [k[0] * c[0][0] + k[1] * c[1][0] + k[2] * c[2][0] + k[3] * c[3][0], k[0] * c[0][1] + k[1] * c[1][1] + k[2] * c[2][1] + k[3] * c[3][1]]
}

/** Uma ponta solta: fita que afina ao longo da cúbica e termina num corte em V (rabo de andorinha). */
function contornoDaPonta(p: (typeof PONTAS_SOLTAS)[number]): Ponto[] {
  const N = 20
  const esquerda: Ponto[] = []
  const direita: Ponto[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const [x, y] = bezier(p.c, t)
    const [xa, ya] = bezier(p.c, Math.max(0, t - 0.02))
    const [xb, yb] = bezier(p.c, Math.min(1, t + 0.02))
    const tam = Math.hypot(xb - xa, yb - ya) || 1
    const nx = -(yb - ya) / tam
    const ny = (xb - xa) / tam
    const w = (p.de + (p.ate - p.de) * t) / 2
    const quina = i === 0 || i === N
    esquerda.push(quina ? [x + nx * w, y + ny * w, 1] : [x + nx * w, y + ny * w])
    direita.push(quina ? [x - nx * w, y - ny * w, 1] : [x - nx * w, y - ny * w])
  }
  const [ex, ey] = bezier(p.c, 1)
  const [qx, qy] = bezier(p.c, 0.97)
  const tam = Math.hypot(ex - qx, ey - qy) || 1
  const entalhe: Ponto = [ex - ((ex - qx) / tam) * p.entalhe, ey - ((ey - qy) / tam) * p.entalhe, 1]
  return [...esquerda, entalhe, ...direita.reverse()]
}

function contornoDaCruz(): Ponto[] {
  const { braco: L, meioLargura: w0, pontaLargura: w1, entalhe: r } = CRUZ
  // Um quarto: a ponta do braço de cima, o entalhe do canto de dentro (3/4 de círculo, côncavo) e o braço da direita.
  const quarto: Ponto[] = [[w1, -L, 1]]
  const N = 8
  for (let k = 0; k <= N; k++) {
    const a = (-90 - (270 * k) / N) * GRAU
    const x = w0 + r * Math.cos(a)
    const y = -w0 + r * Math.sin(a)
    quarto.push(k === 0 || k === N ? [x, y, 1] : [x, y])
  }
  quarto.push([L, -w1, 1])
  const pontos: Ponto[] = []
  for (let q = 0; q < 4; q++) {
    for (const p of quarto) {
      let [x, y] = p
      for (let i = 0; i < q; i++) [x, y] = [-y, x]
      pontos.push(p[2] === 1 ? [CRUZ.x + x, CRUZ.y + y, 1] : [CRUZ.x + x, CRUZ.y + y])
    }
  }
  return pontos
}

/** As dobras do tecido: cortes finos (traços abertos), em [x, rel] na faixa. */
const DOBRAS_NA_FAIXA: readonly (readonly [number, number])[][] = [
  [[150, -0.34], [206, -0.44], [262, -0.42]],
  [[176, 0.42], [236, 0.52], [300, 0.5]],
  [[712, -0.56], [784, -0.5], [840, -0.24]],
  [[730, 0.1], [790, 0.06], [842, 0.0]],
  [[700, 0.62], [780, 0.5], [838, 0.24]],
]

/** As dobras da fita e do nó (ficam paradas com a faixa). */
function dobrasDaFaixa(): Ponto[][] {
  const naFita = DOBRAS_NA_FAIXA.map((d) => d.map(([x, rel]) => naFaixa(x, rel)))
  const doNo: Ponto[] = [
    [884, 494],
    [910, 536],
    [896, 584],
  ]
  return [...naFita, doNo]
}

/** A dobra de cada ponta solta: um corte ao longo do meio dela (balança junto com a ponta). */
function dobrasDasPontas(): Ponto[][] {
  return PONTAS_SOLTAS.map((p) => [0.16, 0.36, 0.56, 0.74].map((t) => bezier(p.c, t) as Ponto))
}

function dobras(): Ponto[][] {
  return [...dobrasDaFaixa(), ...dobrasDasPontas()]
}

/** Comprimento (unidades do desenho) e largura no nó de cada ponta solta: o teste confere o pedido. */
export function medidasDasPontas(): { comprimento: number; largura: number }[] {
  return PONTAS_SOLTAS.map((p) => {
    let comprimento = 0
    let antes = bezier(p.c, 0)
    for (let i = 1; i <= 400; i++) {
      const agora = bezier(p.c, i / 400)
      comprimento += Math.hypot(agora[0] - antes[0], agora[1] - antes[1])
      antes = agora
    }
    return { comprimento, largura: p.de }
  })
}

const um = (v: number) => String(Math.round(v * 10) / 10)

/**
 * Laço fechado -> subcaminho SVG (Catmull-Rom entre quinas; reta entre duas
 * quinas). Todo laço sai no mesmo sentido (horário na tela): com a regra
 * nonzero, peças que se sobrepõem (cabo e cabeça, nó e pontas) somam em vez de
 * se anular num buraco.
 */
function laco(entrada: Ponto[]): string {
  let area = 0
  for (let i = 0; i < entrada.length; i++) {
    const a = entrada[i]
    const b = entrada[(i + 1) % entrada.length]
    area += a[0] * b[1] - b[0] * a[1]
  }
  const pontos = area < 0 ? [...entrada].reverse() : entrada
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

/** Traço aberto -> subcaminho SVG (Catmull-Rom com as pontas repetidas). */
function tracado(pontos: Ponto[]): string {
  const n = pontos.length
  const de = (i: number) => pontos[Math.min(n - 1, Math.max(0, i))]
  let d = `M${um(pontos[0][0])} ${um(pontos[0][1])}`
  for (let i = 0; i < n - 1; i++) {
    const a = de(i)
    const b = de(i + 1)
    const antes = de(i - 1)
    const depois = de(i + 2)
    const c1 = [a[0] + (b[0] - antes[0]) / 6, a[1] + (b[1] - antes[1]) / 6]
    const c2 = [b[0] - (depois[0] - a[0]) / 6, b[1] - (depois[1] - a[1]) / 6]
    d += `C${um(c1[0])} ${um(c1[1])} ${um(c2[0])} ${um(c2[1])} ${um(b[0])} ${um(b[1])}`
  }
  return d
}

/** A bigorna num `d` de SVG (uma cor). */
export function caminhoDaBigorna(): string {
  return laco(BIGORNA)
}

/** O martelo encostado na bigorna (pose do contato), num `d` de SVG: cabeça e cabo (regra nonzero). */
export function caminhoDoMartelo(): string {
  return laco(CABECA_DO_MARTELO) + laco(CABO_DO_MARTELO)
}

/** A faixa inteira (fita, nó e pontas soltas), num `d` de SVG (regra nonzero), sem os recortes. */
export function caminhoDaFaixa(): string {
  return caminhoDaFaixaSemPontas() + caminhoDasPontas()
}

/** Só a fita e o nó (na cena, a parte que não balança). */
export function caminhoDaFaixaSemPontas(): string {
  return laco(contornoDaFaixa()) + laco(contornoDoNo())
}

/** Só as duas pontas soltas (na cena, a malha que balança e chicoteia). */
export function caminhoDasPontas(): string {
  return PONTAS_SOLTAS.map((p) => laco(contornoDaPonta(p))).join('')
}

/** A cruz do meio da bandana. */
export function caminhoDaCruz(): string {
  return laco(contornoDaCruz())
}

/** As dobras do tecido (traços abertos, para cortar com LARGURA_DA_DOBRA). */
export function caminhoDasDobras(): string {
  return dobras().map(tracado).join('')
}
const caminhoDasDobrasDaFaixa = () => dobrasDaFaixa().map(tracado).join('')
const caminhoDasDobrasDasPontas = () => dobrasDasPontas().map(tracado).join('')

function caixaDe(pontos: Ponto[]) {
  const xs = pontos.map((p) => p[0])
  const ys = pontos.map((p) => p[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

const MARGEM_DO_SVG = 44
function viewBoxDe(caixa: ReturnType<typeof caixaDe>): string {
  const lado = Math.ceil(Math.max(caixa.x1 - caixa.x0, caixa.y1 - caixa.y0) + 2 * MARGEM_DO_SVG)
  const cx = (caixa.x0 + caixa.x1) / 2
  const cy = (caixa.y0 + caixa.y1) / 2
  return `${Math.round(cx - lado / 2)} ${Math.round(cy - lado / 2)} ${lado} ${lado}`
}

const MARTELO_ERGUIDO = [...CABECA_DO_MARTELO, ...CABO_DO_MARTELO].map((p) => girar(p, PIVO_DO_MARTELO, ANGULO_DA_LOGO_GRAUS))
const CAIXA_DA_FORJA = caixaDe([...BIGORNA, ...MARTELO_ERGUIDO])
const CAIXA_DA_BANDANA = caixaDe([...contornoDaFaixa(), ...contornoDoNo(), ...PONTAS_SOLTAS.flatMap(contornoDaPonta)])
/** viewBox das logos paradas: quadrado centrado no desenho, com folga. */
export const VIEWBOX_DA_FORJA = viewBoxDe(CAIXA_DA_FORJA)
export const VIEWBOX_DA_BANDANA = viewBoxDe(CAIXA_DA_BANDANA)

// ── Medidas ──────────────────────────────────────────────────────────────────

const FOV = 34
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Lado do quadro de cada peça (unidades do mundo): o canvas da máscara inteiro. */
const QUADRO = 4.4
/** Altura que precisa caber na tela e largura mínima (a forja inteira e a bandana com as pontas). */
const VISTA_ALTURA = 4.3
const VISTA_LARGURA = 3.7
const MASCARA_PX = 1024
const CAMPO_PX = 256

/** Enquadramento de um desenho no canvas da máscara: px = x + escala·d. */
interface Enquadramento {
  escala: number
  x: number
  y: number
}
const enquadrar = (caixa: ReturnType<typeof caixaDe>, escala: number, centroY: number): Enquadramento => ({
  escala,
  x: 512 - (escala * (caixa.x0 + caixa.x1)) / 2,
  y: centroY - (escala * (caixa.y0 + caixa.y1)) / 2,
})
const QUADRO_DA_FORJA = enquadrar(CAIXA_DA_FORJA, 0.86, 512)
/** A bandana fica abaixo do meio do quadro: o fogo sobe no espaço de cima. */
const QUADRO_DA_BANDANA = enquadrar(CAIXA_DA_BANDANA, 0.8, 600)
/** Onde fica o centro de cada quadro no mundo. */
const CENTRO_DA_FORJA: Par = [0, -0.02]
const CENTRO_DA_BANDANA: Par = [0, 0.3]

const uvNoQuadro = (q: Enquadramento, x: number, y: number): Par => [(q.x + q.escala * x) / MASCARA_PX, 1 - (q.y + q.escala * y) / MASCARA_PX]
/** Um ponto do desenho no mundo (plano das peças em z = 0). */
function noMundo(q: Enquadramento, centro: Par, x: number, y: number): Par {
  const [u, v] = uvNoQuadro(q, x, y)
  return [centro[0] + (u - 0.5) * QUADRO, centro[1] + (v - 0.5) * QUADRO]
}

/** Pontos da cena no mundo, em repouso (o teste confere o golpe e o pivô por eles). */
export const PONTOS_DA_FORJA = {
  golpe: noMundo(QUADRO_DA_FORJA, CENTRO_DA_FORJA, ...PONTO_DO_GOLPE),
  pivo: noMundo(QUADRO_DA_FORJA, CENTRO_DA_FORJA, ...PIVO_DO_MARTELO),
  chifre: noMundo(QUADRO_DA_FORJA, CENTRO_DA_FORJA, 140, 584),
  cruz: noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, CRUZ.x, CRUZ.y),
} as const

/** A bandana inteira (faixa, nó e pontas) no mundo, em repouso: o teste confere que cabe na vista. */
export const CAIXA_DA_BANDANA_NO_MUNDO = (() => {
  const [x0, y1] = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, CAIXA_DA_BANDANA.x0, CAIXA_DA_BANDANA.y0)
  const [x1, y0] = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, CAIXA_DA_BANDANA.x1, CAIXA_DA_BANDANA.y1)
  return { x0, x1, y0, y1 }
})()
export const VISTA_DA_CENA = { altura: VISTA_ALTURA, largura: VISTA_LARGURA } as const
/** Margem (mundo) entre o ponto mais longe das pontas balançando e a borda da tela estreita. */
const MARGEM_DO_ALCANCE = 0.08

// ── Pontas da bandana: balançam ao vento e chicoteiam no fogo ────────────────
//
// As pontas são uma malha à parte, subdividida, que gira em volta do nó (o
// pivô) no vertex shader: cada vértice gira pelo ângulo da ponta no ponto dela
// de onde ele vem (s = 0 no nó, 1 na ponta). O fogo e o brilho em volta usam o
// mesmo s do pedaço de pano logo abaixo, então acompanham a ponta.

/** Amostras do ângulo ao longo de cada ponta (o shader interpola entre elas). */
export const AMOSTRAS_DA_PONTA = 17
/** Pano ao vento depois de surgir: ângulo na ponta (rad), frequência (Hz) e ondas ao longo da ponta. */
const VENTO_NA_PONTA = { amplitude: 0.075, hz: 1.5, ondas: 0.85 } as const
/** No fogo: tremula forte, mais rápido, e fica erguida pelo ar quente (rad). */
const FOGO_NA_PONTA = { amplitude: 0.16, hz: 3.4, ondas: 1.1, ergue: 0.24 } as const
/** O chicote da ignição: força (rad), frequência (Hz), queda (s) e quanto a onda demora do nó à ponta (s). */
const CHICOTE_DA_PONTA = { forca: 0.78, hz: 3.0, queda: 0.13, atraso: 0.07 } as const

/**
 * Ângulo (rad, positivo = para cima e para trás) da ponta `qual` no ponto `s`
 * em `t`. Zero antes de a bandana surgir; uma onda leve viajando do nó para a
 * ponta enquanto ela surge; na ignição um chicote forte que corre até a ponta,
 * e depois o tremular agressivo, erguida pelo fogo. Sem movimento: zero.
 */
export function anguloDaPonta(t: number, s: number, qual: number, reduzir: boolean): number {
  const R = ROTEIRO_DA_FORJA
  if (reduzir || t <= R.bandanaInicio) return 0
  const fase = qual === 0 ? 0 : 1.9
  const ganho = qual === 0 ? 1 : 0.85
  const curva = Math.pow(Math.max(0, s), 1.3)
  const volta = 2 * Math.PI
  const entra = easeInOutSine(span(t, R.bandanaInicio, R.bandanaFim))
  const noFogo = easeOutCubic(span(t, R.ignicao, R.ignicao + 0.25))
  const V = VENTO_NA_PONTA
  const F = FOGO_NA_PONTA
  const vento = V.amplitude * Math.sin(volta * (V.hz * t - V.ondas * s) + fase)
  const fogo = F.amplitude * (Math.sin(volta * (F.hz * t - F.ondas * s) + fase) + 0.45 * Math.sin(volta * (2.3 * F.hz * t - 1.8 * F.ondas * s) + 2 * fase + 1)) + F.ergue
  let angulo = entra * (1 - noFogo) * vento + noFogo * fogo
  const C = CHICOTE_DA_PONTA
  const tau = t - R.ignicao - C.atraso * s
  if (tau > 0) angulo += C.forca * Math.exp(-tau / C.queda) * Math.sin(volta * C.hz * tau)
  return ganho * curva * angulo
}

/** Uma ponta em repouso: o centro dela amostrado (desenho), com s pelo comprimento. */
function centroDaPonta(p: (typeof PONTAS_SOLTAS)[number], n: number): { x: number; y: number; s: number }[] {
  const pontos = Array.from({ length: n }, (_, i) => bezier(p.c, i / (n - 1)))
  const acumulado = [0]
  for (let i = 1; i < n; i++) acumulado.push(acumulado[i - 1] + Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1]))
  const total = acumulado[n - 1] || 1
  return pontos.map(([x, y], i) => ({ x, y, s: acumulado[i] / total }))
}
const CENTROS_DAS_PONTAS = PONTAS_SOLTAS.map((p) => centroDaPonta(p, 96))
/** Distância do nó (o pivô) a cada ponto do centro de cada ponta, no mundo. */
const MUNDO_POR_UNIDADE = (QUADRO_DA_BANDANA.escala * QUADRO) / MASCARA_PX
const RAIOS_DAS_PONTAS = CENTROS_DAS_PONTAS.map((c) => c.map((p) => Math.hypot(p.x - NO.x, p.y - NO.y) * MUNDO_POR_UNIDADE))

/** O maior deslocamento (mundo) de qualquer ponto das pontas em `t`: 0 parado. */
export function deslocamentoDasPontas(t: number, reduzir: boolean): number {
  let maior = 0
  CENTROS_DAS_PONTAS.forEach((centro, qual) => {
    centro.forEach((p, i) => {
      const angulo = anguloDaPonta(t, p.s, qual, reduzir)
      maior = Math.max(maior, 2 * RAIOS_DAS_PONTAS[qual][i] * Math.abs(Math.sin(angulo / 2)))
    })
  })
  return maior
}

/** Folga em volta do centro de cada ponta (mundo): meia largura do pano mais a borda acesa e o fogo colado nela. */
const FOLGA_DA_PONTA = (Math.max(...PONTAS_SOLTAS.map((p) => p.de)) / 2) * MUNDO_POR_UNIDADE + 0.12
/** Passo (s) da varredura do balanço das pontas: 120 por segundo pega o pico do chicote. */
const PASSO_DO_ALCANCE_S = 1 / 120

/**
 * Até onde as pontas chegam no mundo enquanto balançam, do surgir da bandana
 * até o fogo cobrir a tela (o chicote joga as pontas para a direita): o
 * enquadramento abre espaço para isso e o teste confere que cabe na tela.
 */
export const ALCANCE_DAS_PONTAS_NO_MUNDO = (() => {
  const R = ROTEIRO_DA_FORJA
  const [px, py] = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, NO.x, NO.y)
  const alcance = { x0: Number.POSITIVE_INFINITY, x1: Number.NEGATIVE_INFINITY, y0: Number.POSITIVE_INFINITY, y1: Number.NEGATIVE_INFINITY }
  const pontos = CENTROS_DAS_PONTAS.map((centro) => centro.map((p) => ({ s: p.s, mundo: noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, p.x, p.y) })))
  for (let t = R.bandanaInicio; t <= R.coberturaFim; t += PASSO_DO_ALCANCE_S) {
    pontos.forEach((centro, qual) => {
      for (const { s, mundo } of centro) {
        const angulo = anguloDaPonta(t, s, qual, false)
        const dx = mundo[0] - px
        const dy = mundo[1] - py
        const x = px + Math.cos(angulo) * dx - Math.sin(angulo) * dy
        const y = py + Math.sin(angulo) * dx + Math.cos(angulo) * dy
        alcance.x0 = Math.min(alcance.x0, x - FOLGA_DA_PONTA)
        alcance.x1 = Math.max(alcance.x1, x + FOLGA_DA_PONTA)
        alcance.y0 = Math.min(alcance.y0, y - FOLGA_DA_PONTA)
        alcance.y1 = Math.max(alcance.y1, y + FOLGA_DA_PONTA)
      }
    })
  }
  return alcance
})()
/** Meia largura que precisa caber na tela estreita: a forja, a bandana e as pontas balançando, com margem. */
export const MEIA_LARGURA_DA_VISTA = Math.max(VISTA_LARGURA / 2, Math.max(-ALCANCE_DAS_PONTAS_NO_MUNDO.x0, ALCANCE_DAS_PONTAS_NO_MUNDO.x1) + MARGEM_DO_ALCANCE)

/** Contornos no mundo (onde os arcos rastejam): a parte de cima da bigorna e a faixa da bandana. */
const CONTORNO_DA_BIGORNA: Par[] = BIGORNA.filter((p) => p[1] < 700).map((p) => noMundo(QUADRO_DA_FORJA, CENTRO_DA_FORJA, p[0], p[1]))
const CONTORNO_DA_BANDANA: Par[] = [...contornoDaFaixa(), ...contornoDoNo()].map((p) => noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, p[0], p[1]))
const TOPO_DA_BANDANA = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, 512, FAIXA.meio - FAIXA.altura)[1]
const ESQUERDA_DA_BANDANA = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, FAIXA.x0, FAIXA.meio)[0]
const DIREITA_DA_BANDANA = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, NO.x + NO.rx, FAIXA.meio)[0]

/** Até onde o fogo da bandana sobe acima dela, em uv do quadro (com fogo 1). */
const ALTURA_DO_FOGO_UV = 0.27

/**
 * O fogo que toma a tela (em meias-alturas da tela, y de -1 a 1): a frente é
 * irregular e só recua (0 a RECUO_DO_FOGO); atrás dela vem a faixa vermelha, a
 * laranja e, a partir de MIOLO_DO_FOGO de fundo, o miolo claro. Com cobertura
 * 1 a frente passa do topo por RECUO + MIOLO + folga: nenhum ponto da tela
 * fica fora do miolo.
 */
export const RECUO_DO_FOGO = 0.42
export const MIOLO_DO_FOGO = 0.3
const FRENTE_VAZIA = -1.35
export const FRENTE_CHEIA = 1 + RECUO_DO_FOGO + MIOLO_DO_FOGO + 0.2
const frenteDoFogo = (cobertura: number) => FRENTE_VAZIA + (FRENTE_CHEIA - FRENTE_VAZIA) * cobertura

const AMARELO: readonly [number, number, number] = [1.0, 0.9, 0.55]
const LARANJA: readonly [number, number, number] = [1.0, 0.44, 0.06]
const VERMELHO: readonly [number, number, number] = [0.55, 0.08, 0.02]
const VIOLETA: readonly [number, number, number] = [0.55, 0.22, 1.0]
const MAGENTA: readonly [number, number, number] = [1.0, 0.25, 0.85]
/** O corpo das silhuetas: preto. O teste confere que ele nunca clareia. */
export const PRETO: readonly [number, number, number] = [0.006, 0.006, 0.008]

/** Ruído de valor em 1D, de -1 a 1, liso (tremor da câmera e da bandana). */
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

/** Hash 0..1 de três números (o zigue-zague dos raios: nada guardado, nada criado). */
function acaso(a: number, b: number, c: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
  return s - Math.floor(s)
}

// ── Raios ────────────────────────────────────────────────────────────────────

/**
 * Um raio: sai de (x, y) no ângulo e no comprimento dados (mundo), em
 * zigue-zague de `segmentos`, com `ramos` galhos. Cresce da origem em
 * CRESCE_S, treme (re-sorteia o zigue-zague) a cada TREMULA_S e apaga em `vida`.
 */
export interface Raio {
  inicio: number
  vida: number
  x: number
  y: number
  angulo: number
  comprimento: number
  segmentos: number
  /** Desvio lateral máximo, em fração do comprimento. */
  amplitude: number
  largura: number
  forca: number
  ramos: number
  semente: number
  /** 0 = violeta, 1 = magenta. */
  cor: number
}

const CRESCE_S = 0.03
const TREMULA_S = 0.034
/** Mais segmentos que isso no mesmo quadro não são desenhados (a malha é uma só, fixa). */
const SEGMENTOS_NA_MALHA = 1600

/** O roteiro dos raios, por semente: o mesmo em toda execução. */
function roteiroDosRaios(): Raio[] {
  const R = ROTEIRO_DA_FORJA
  const G = TODOS_OS_GOLPES
  const rnd = semente(4177)
  const [gx, gy] = PONTOS_DA_FORJA.golpe
  const lista: Raio[] = []
  let n = 0
  const novo = (r: Omit<Raio, 'semente' | 'cor'>) => lista.push({ ...r, semente: 3.17 + 7.31 * n++, cor: rnd() })
  const entre = (a: Par, b: Par, inicio: number, vida: number, forca: number, segmentos: number, amplitude: number, largura: number) =>
    novo({ inicio, vida, x: a[0], y: a[1], angulo: Math.atan2(b[1] - a[1], b[0] - a[0]), comprimento: Math.hypot(b[0] - a[0], b[1] - a[1]), segmentos, amplitude, largura, forca, ramos: 0 })
  const naBigorna = () => CONTORNO_DA_BIGORNA[Math.floor(rnd() * CONTORNO_DA_BIGORNA.length) % CONTORNO_DA_BIGORNA.length]
  const arcoNaBigorna = (inicio: number, forca: number) => {
    const a = naBigorna()
    const ang = rnd() * Math.PI
    const len = 0.28 + rnd() * 0.32
    entre(a, [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len], inicio, 0.08 + rnd() * 0.05, forca, 6, 0.24, 0.07)
  }
  // O eletromagnetismo armando antes do 1º golpe: arcos curtos rastejando pela bigorna.
  for (let i = 0; i < 4; i++) arcoNaBigorna(R.arcosInicio + i * 0.075 + rnd() * 0.03, 0.32 + 0.05 * i)
  // Os golpes: um leque de raios saindo do ponto do golpe, maiores e mais fortes a cada golpe.
  const QUANTOS = [4, 6, 9]
  const COMPRIMENTO = [0.95, 1.4, 2.0]
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < QUANTOS[k]; i++) {
      const deLado = rnd() < 0.3
      const angulo = deLado ? (rnd() < 0.5 ? 0.12 : Math.PI - 0.12) + (rnd() - 0.5) * 0.3 : Math.PI / 2 + (rnd() * 2 - 1) * 1.25
      novo({ inicio: G[k] + rnd() * 0.025, vida: 0.2 + 0.05 * k + rnd() * 0.08, x: gx, y: gy, angulo, comprimento: COMPRIMENTO[k] * (0.65 + 0.55 * rnd()), segmentos: 9 + 2 * k, amplitude: 0.17, largura: 0.08 + 0.02 * k, forca: FORCA_DOS_RAIOS[k], ramos: k + 1 })
    }
    // Entre um golpe e outro, arcos rastejam pela bigorna, cada vez mais (o zumbido subindo).
    const quantos = 2 + 2 * k
    for (let i = 0; i < quantos; i++) arcoNaBigorna(G[k] + 0.06 + ((i + rnd()) / quantos) * (G[k + 1] - G[k] - 0.1), 0.38 + 0.14 * k)
  }
  // O estouro: raios gigantes saindo do golpe para todos os lados, até as bordas da tela, e uma segunda onda.
  for (let i = 0; i < 16; i++) {
    novo({ inicio: R.estouro + rnd() * 0.04, vida: 0.22 + rnd() * 0.16, x: gx, y: gy, angulo: (i / 16) * 2 * Math.PI + (rnd() - 0.5) * 0.35, comprimento: 3.4 + rnd() * 2.6, segmentos: 18, amplitude: 0.11, largura: 0.16, forca: FORCA_DOS_RAIOS[3], ramos: 3 })
  }
  for (let i = 0; i < 8; i++) {
    novo({ inicio: R.estouro + 0.08 + rnd() * 0.08, vida: 0.14 + rnd() * 0.1, x: gx + (rnd() - 0.5) * 0.6, y: gy + (rnd() - 0.3) * 0.6, angulo: rnd() * 2 * Math.PI, comprimento: 1.6 + rnd() * 1.6, segmentos: 12, amplitude: 0.14, largura: 0.1, forca: 1.0, ramos: 2 })
  }
  // A bandana surge: arcos residuais correndo pela borda dela (cada um mais adiante no contorno).
  const nB = CONTORNO_DA_BANDANA.length
  for (let i = 0; i < 14; i++) {
    const k = (5 + i * 3) % nB
    const a = CONTORNO_DA_BANDANA[k]
    let b = CONTORNO_DA_BANDANA[(k + 2 + Math.floor(rnd() * 2)) % nB]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.55) b = [a[0] + 0.3, a[1] + 0.12]
    entre(a, b, R.bandanaInicio + 0.02 + i * 0.034 + rnd() * 0.02, 0.07 + rnd() * 0.05, 0.85 - 0.025 * i, 7, 0.3, 0.07)
  }
  // Ignição: raios estourando da borda da bandana para FORA (nunca por cima do corpo, que fica preto).
  const meio = noMundo(QUADRO_DA_BANDANA, CENTRO_DA_BANDANA, (FAIXA.x0 + FAIXA.x1) / 2, FAIXA.meio)
  for (let i = 0; i < 10; i++) {
    const a = CONTORNO_DA_BANDANA[Math.floor(rnd() * nB) % nB]
    const paraFora = Math.atan2(a[1] - meio[1], a[0] - meio[0])
    novo({ inicio: R.ignicao + rnd() * 0.06, vida: 0.12 + rnd() * 0.08, x: a[0], y: a[1], angulo: paraFora + (rnd() * 2 - 1) * 0.45, comprimento: 0.9 + rnd() * 0.8, segmentos: 10, amplitude: 0.16, largura: 0.1, forca: 1.25, ramos: 2 })
  }
  // Estalando dentro do fogo até o fim: em volta da bandana e, quando o fogo toma a tela, em qualquer ponto dele.
  const metade = VISTA_ALTURA / 2
  for (let quando = R.ignicao + 0.07; quando < R.fim - 0.14; quando += 0.03 + rnd() * 0.03) {
    const frente = frenteDoFogo(coberturaEm(quando, false))
    let x: number
    let y: number
    if (frente < -0.2) {
      x = ESQUERDA_DA_BANDANA + rnd() * (DIREITA_DA_BANDANA - ESQUERDA_DA_BANDANA)
      // Nas chamas acima da faixa, não por cima do corpo preto.
      y = TOPO_DA_BANDANA + 0.08 + rnd() * 0.75
    } else {
      x = (rnd() * 2 - 1) * metade * 1.75
      y = -metade + rnd() * Math.max(0.4, (Math.min(1, frente - 0.2) + 1) * metade)
    }
    // Grossos e compridos: sobre o laranja, o halo violeta (pré-multiplicado) é o que faz o raio ler.
    novo({ inicio: quando, vida: 0.09 + rnd() * 0.08, x, y, angulo: Math.PI / 2 + (rnd() * 2 - 1) * 1.1, comprimento: 0.8 + rnd() * 1.1, segmentos: 10, amplitude: 0.2, largura: 0.2, forca: 1.0 + 0.4 * rnd(), ramos: 2 })
  }
  return lista
}

export const RAIOS: readonly Raio[] = roteiroDosRaios()

/** Ponto `i` de `n` de um zigue-zague (escrito em PONTO, sem criar nada). */
const PONTO = new Float64Array(2)
function pontoEmZigue(ox: number, oy: number, angulo: number, comprimento: number, amplitude: number, sem: number, i: number, n: number, quadro: number, pontaSolta: boolean) {
  const s = i / n
  const meio = i > 0 && (pontaSolta || i < n)
  const ds = meio && i < n ? ((acaso(sem, i, quadro + 0.5) - 0.5) * 0.6) / n : 0
  const ao = (s + ds) * comprimento
  const envelope = pontaSolta ? Math.pow(s, 0.7) : Math.pow(Math.sin(Math.PI * s), 0.8)
  const lado = meio ? amplitude * comprimento * envelope * (acaso(sem + 3.7, i, quadro) * 2 - 1) : 0
  const c = Math.cos(angulo)
  const sn = Math.sin(angulo)
  PONTO[0] = ox + c * ao - sn * lado
  PONTO[1] = oy + sn * ao + c * lado
}

// ── Shaders ──────────────────────────────────────────────────────────────────

/** Uma cor do TS como literal GLSL (a mesma fonte para o código e o shader). */
const glsl = (c: readonly [number, number, number]) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`
const BRANCO_GLSL = glsl(BRANCO_DO_IMPACTO)
const PRETO_GLSL = glsl(PRETO)

const VERTICE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const VERTICE_FUNDO = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const VERTICE_TIRA = /* glsl */ `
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

/** Fundo: quase preto, com um poço roxo (o eletromagnetismo) e depois um laranja (o fogo), e fumaça subindo. */
const FRAG_FUNDO = /* glsl */ `
uniform float uTempo;
uniform float uAceso;
uniform float uRoxo;
uniform float uCalor;
uniform vec2 uCentro;
uniform vec3 uBorda;
uniform vec3 uCorRoxa;
uniform vec3 uQuente;
uniform float uImpacto;
varying vec2 vPos;
${RUIDO}
void main() {
  // Impact frame: o quadro A é branco-gelo chapado, o B é preto.
  if (uImpacto > 1.5) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  if (uImpacto > 0.5) {
    gl_FragColor = vec4(${BRANCO_GLSL}, 1.0);
    return;
  }
  vec2 p = vPos * vec2(0.45, 0.32) - vec2(0.0, uTempo * 0.14);
  float n = fbm(p + 0.8 * vec2(fbm(p * 1.7), fbm(p * 1.7 + 4.1)));
  float fumaca = smoothstep(0.3, 0.85, n);
  float r = length((vPos - uCentro) / vec2(3.0, 2.6));
  float poco = exp(-r * r * 1.4);
  vec3 cor = uBorda + (uCorRoxa * uRoxo + uQuente * uCalor) * poco * (0.65 + 0.6 * fumaca);
  cor *= 0.3 + 0.7 * uAceso;
  cor += (hash(floor(vPos * 90.0)) - 0.5) * 0.008;
  gl_FragColor = vec4(cor, 1.0);
}`

/**
 * Uma peça (bigorna, martelo ou bandana) e o fogo dela, num quadro só, em alfa
 * pré-multiplicado. O corpo é uCorpo (preto) o tempo todo: a luz fica no fio
 * do contorno (roxo frio, pulsando nos golpes; laranja quando queima), no
 * ponto do golpe e no fogo em volta, que fica ATRÁS do corpo (nenhuma língua
 * passa na frente). No estouro, o ruído come a silhueta e a borda do que sobra
 * brilha roxo-branco. O fogo é o campo da peça alargado e puxado para cima,
 * cortado por ruído que sobe e pintado em faixas chapadas.
 *
 * A máscara tem dois canais: R é o desenho com todos os recortes (cruz e
 * dobras); G é a silhueta do impact frame (só o recorte da cruz). Com
 * uTemFrente, a peça tem outra NA FRENTE dela (as pontas atrás da faixa e do
 * nó): o fogo e a luz desta somem onde a da frente cobre.
 *
 * Impact frame (uImpacto 1 ou 2): só a silhueta, corpo e línguas de fogo, sem
 * fumaça nem brilho. A camada normal (uCamada 0) pinta a silhueta em uCorpo
 * (preto); a camada de contorno (uCamada 1, só no quadro B, desenhada antes de
 * TODAS as silhuetas) pinta a mesma silhueta alargada em branco: o que sobra
 * dela é o contorno da união, e o interior fica preto.
 */
const FRAG_PECA = /* glsl */ `
uniform sampler2D uMascara;
uniform sampler2D uCampo;
uniform sampler2D uMascaraDaFrente;
uniform float uTemFrente;
uniform float uImpacto;
uniform float uCamada;
uniform float uContornoUv;
uniform float uFolgaUv;
uniform float uTempo;
uniform float uAceso;
uniform vec3 uCorpo;
uniform float uFio;
uniform float uPulso;
uniform float uQuente;
uniform float uSome;
uniform float uFogo;
uniform float uCalor;
uniform vec2 uPontoDoGolpe;
uniform float uBrasa;
uniform vec3 uVioleta;
uniform vec3 uMagenta;
uniform vec3 uAmarelo;
uniform vec3 uLaranja;
uniform vec3 uVermelho;
uniform vec3 uFumaca;
varying vec2 vUv;
${RUIDO}
/** O ruído que corta as línguas (0..1): fino na horizontal, esticado na vertical e subindo. */
float ruidoDoFogo(vec2 uvC) {
  return clamp((fbm(vec2(uvC.x * 30.0, uvC.y * 6.0 - uTempo * 5.4)) - 0.47) * 2.1 + 0.47, 0.0, 1.0);
}
float acesoDoFogo(float campo, float forca) {
  // Até 1 o fogo sobe da peça; acima de 1 só cresce onde já queima: onde o campo é 0, fica 0.
  float f = max(forca, 0.0001);
  float base = f < 1.0 ? 1.0 - (1.0 - campo) / f : campo;
  return clamp(base * (1.0 + 0.7 * max(f - 1.0, 0.0)), 0.0, 1.0);
}
void main() {
  vec2 uv = vUv;
  vec4 c0 = texture2D(uCampo, uv);
  vec2 tremor = vec2(0.0);
  if (uCalor > 0.001 && c0.b > 0.001) {
    float hx = fbm(vec2(uv.x * 18.0, uv.y * 12.0 - uTempo * 3.0)) - 0.5;
    float hy = fbm(vec2(uv.x * 18.0 + 31.7, uv.y * 12.0 - uTempo * 3.0)) - 0.5;
    tremor = vec2(hx, hy) * 0.005 * uCalor * smoothstep(0.0, 0.3, c0.b);
  }
  vec2 uvD = uv + tremor;
  vec4 mascara = texture2D(uMascara, uvD);
  float m = mascara.r;
  vec4 campo = texture2D(uCampo, uvD);
  float suave = campo.r;
  // A peça da frente (a faixa, para as pontas), lida no lugar de repouso: perto do nó a ponta quase não se mexe.
  float frente = uTemFrente > 0.5 ? texture2D(uMascaraDaFrente, uv).g : 0.0;
  float atras = 1.0 - frente;

  float alfaFogo = 0.0;
  vec3 corFogo = vec3(0.0);
  float dFogo = -1.0;
  vec2 uvFogo = uvD;
  if (uFogo > 0.001 && c0.b > 0.001) {
    float forca = min(uFogo, 1.0);
    float alto = 1.0 - c0.b;
    float balanco = fbm(vec2(uv.x * 3.0 + 11.0, uv.y * 13.0 - uTempo * 4.8)) - 0.47;
    float treme = fbm(vec2(uv.x * 12.0 + 3.0, uv.y * 20.0 - uTempo * 7.5)) - 0.47;
    vec2 uvC = uvD + vec2((balanco * (0.018 + 0.036 * alto) + treme * 0.012) * forca, 0.0);
    float acc = acesoDoFogo(texture2D(uCampo, uvC).b, uFogo);
    uvFogo = uvC;
    if (acc > 0.002) {
      // Ruído fino na horizontal, esticado na vertical e subindo depressa, com contraste: línguas, não bolhas.
      float d = acc - (0.04 + 0.6 * ruidoDoFogo(uvC));
      dFogo = d;
      float lingua = smoothstep(0.0, 0.012, d);
      float corpo = smoothstep(0.14, 0.152, d);
      float miolo = smoothstep(0.36, 0.372, d);
      vec3 corChama = mix(mix(uVermelho, uLaranja, corpo), uAmarelo, miolo);
      float fumaca = smoothstep(-0.22, -0.02, d) * (1.0 - lingua) * smoothstep(0.3, 0.8, alto);
      alfaFogo = (lingua + fumaca * 0.55 * (1.0 - lingua)) * atras;
      corFogo = (corChama * lingua + uFumaca * fumaca * 0.55 * (1.0 - lingua)) * atras;
    }
  }

  // O estouro: o ruído come a silhueta; a borda do que sobra brilha roxo-branco.
  float resta = 1.0;
  float bordaDoEstouro = 0.0;
  if (uSome > 0.0) {
    float n = 0.7 * fbm(uv * 11.0) + 0.3 * ruido(uv * 70.0);
    float limiar = uSome * 1.3 - 0.15;
    resta = smoothstep(limiar, limiar + 0.03, n);
    bordaDoEstouro = (1.0 - smoothstep(0.0, 0.06, abs(n - limiar - 0.03))) * m * (1.0 - step(0.999, uSome));
  }

  if (uImpacto > 0.5) {
    // Silhueta chapada: o corpo (sem as dobras) e as línguas de fogo (sem fumaça), atrás da peça da frente.
    float corpoI = mascara.g * uAceso * resta;
    float fogoI = 0.0;
    if (dFogo > -0.99) {
      // A peça lê dentro do próprio fogo: entre o pano e as línguas fica uma folga (a cor do fundo), como
      // o vazado da cruz. O fogo também para antes da peça da frente (as pontas antes da faixa).
      vec2 folga = max(vec2(uFolgaUv), 1.25 * fwidth(uvD));
      float corpoLargo = mascara.g;
      float frenteLarga = frente;
      for (int k = 0; k < 8; k++) {
        vec2 desvio = vec2(cos(float(k) * 0.7853982), sin(float(k) * 0.7853982)) * folga;
        corpoLargo = max(corpoLargo, texture2D(uMascara, uvD + desvio).g);
        if (uTemFrente > 0.5) frenteLarga = max(frenteLarga, texture2D(uMascaraDaFrente, uv + desvio).g);
      }
      fogoI = smoothstep(0.0, 0.012, dFogo) * (1.0 - frenteLarga) * (1.0 - corpoLargo * uAceso);
    }
    if (uCamada < 0.5) {
      float cob = max(corpoI, fogoI);
      gl_FragColor = vec4(uCorpo * cob, cob);
      return;
    }
    // Contorno: a mesma silhueta alargada de uContornoUv (no mínimo ~1 px), em branco.
    vec2 pixel = fwidth(uvD);
    vec2 passo = max(vec2(uContornoUv), 1.25 * pixel);
    float largo = mascara.g;
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.7853982;
      largo = max(largo, texture2D(uMascara, uvD + vec2(cos(a), sin(a)) * passo).g);
    }
    largo *= uAceso * resta;
    // As línguas alargadas: o fogo amostrado no mesmo círculo (o ruído é íngreme demais para alargar pela derivada).
    float fogoLargo = smoothstep(0.0, 0.012, dFogo);
    if (dFogo > -0.99) {
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.7853982;
        vec2 uvT = uvFogo + vec2(cos(a), sin(a)) * passo;
        float dT = acesoDoFogo(texture2D(uCampo, uvT).b, uFogo) - (0.04 + 0.6 * ruidoDoFogo(uvT));
        fogoLargo = max(fogoLargo, smoothstep(0.0, 0.012, dT));
      }
    }
    fogoLargo *= atras;
    float cob = max(largo, fogoLargo);
    gl_FragColor = vec4(vec3(cob), cob);
    return;
  }

  float alfaCorpo = m * uAceso * resta;
  // Contorno: fio de luz por dentro da silhueta e um brilho curto por fora (atrás da peça da frente).
  float borda = m * (1.0 - smoothstep(0.52, 0.8, suave)) * resta * atras;
  float bordaFora = (1.0 - m) * smoothstep(0.08, 0.55, suave) * (1.0 - uSome) * atras;
  vec3 frio = mix(uVioleta, uMagenta, 0.3 + 0.3 * sin(uTempo * 6.0 + (uv.x + uv.y) * 14.0));
  float queima = smoothstep(0.0, 1.0, uQuente);
  vec3 corBorda = mix(frio * (0.5 * uFio + 1.6 * uPulso), mix(uVermelho, uLaranja, 0.7) * 0.95, queima);
  vec3 luzBorda = corBorda * (borda * 0.6 + bordaFora * 0.85) * uAceso;
  // O ponto do golpe: a quina da bigorna e a face do martelo incandescem um instante.
  vec2 dImp = (uv - uPontoDoGolpe) / vec2(0.05, 0.03);
  float perto = exp(-dot(dImp, dImp));
  vec3 luzBrasa = mix(uLaranja, vec3(1.0, 0.95, 0.85), perto) * perto * uBrasa * (borda + bordaFora) * 1.8 * resta;
  // Contraluz: roxa nos golpes, quente (o próprio campo do fogo) depois.
  vec3 luzHalo = (frio * 0.4 * campo.g * uAceso * (0.55 * uFio + 1.2 * uPulso) * (1.0 - queima) + uLaranja * 0.42 * c0.b * min(uFogo, 1.3)) * atras;

  vec3 cor = uCorpo * alfaCorpo + corFogo * (1.0 - alfaCorpo);
  float alfa = alfaCorpo + alfaFogo * (1.0 - alfaCorpo);
  cor += luzHalo * (1.0 - alfa);
  cor += luzBorda + luzBrasa + vec3(0.88, 0.72, 1.0) * bordaDoEstouro * 2.2;
  gl_FragColor = vec4(cor, alfa);
}`

/** Brilho de luz (elipse com queda gaussiana, somando luz). */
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

/**
 * Silhueta de uma tira no impact frame (a = -1..1 de um lado ao outro): no
 * quadro A e no interior do B, preta até `raio`; na camada de contorno do B,
 * branca e ~2 px mais larga. Tira apagada (força ~0) não tem silhueta.
 */
const TIRA_NO_IMPACTO = /* glsl */ `
uniform float uImpacto;
uniform float uCamada;
bool tiraNoImpacto(float a, float raio, float aoLongo, float forca) {
  if (uImpacto < 0.5) return false;
  float aa = max(fwidth(a), 1e-4);
  float r = raio + uCamada * min(2.0 * aa, 0.95 - raio);
  float cob = (1.0 - smoothstep(r - aa, r + aa, abs(a))) * aoLongo * step(0.03, forca);
  gl_FragColor = uCamada > 0.5 ? vec4(vec3(cob), cob) : vec4(${PRETO_GLSL} * cob, cob);
  return true;
}`

/** Fagulha alongada: cauda que some, cabeça quente. Pré-multiplicada com alfa 0: soma luz como a aditiva. */
const FRAG_FAGULHA = /* glsl */ `
varying vec2 vUv;
varying vec3 vCor;
${TIRA_NO_IMPACTO}
void main() {
  float forca = max(max(vCor.r, vCor.g), vCor.b);
  if (tiraNoImpacto((vUv.y - 0.5) * 2.0, 0.45, smoothstep(0.04, 0.3, vUv.x), forca)) return;
  float a = (vUv.y - 0.5) / 0.25;
  float atraves = exp(-a * a);
  float aoLongo = smoothstep(0.0, 1.0, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x) * 0.5);
  gl_FragColor = vec4(vCor * atraves * aoLongo, 0.0);
}`

/** Segmento de raio: núcleo quase branco e halo violeta-magenta (a cor vem por vértice, já com a força). */
const FRAG_RAIO = /* glsl */ `
varying vec2 vUv;
varying vec3 vCor;
${TIRA_NO_IMPACTO}
void main() {
  float a = (vUv.y - 0.5) * 2.0;
  if (uImpacto > 0.5) {
    // Cápsula (pontas redondas): vCor.r é a força e vCor.g o comprimento da tira em meias-larguras.
    float x = vUv.x * vCor.g;
    if (tiraNoImpacto(length(vec2(x - clamp(x, 1.0, vCor.g - 1.0), a)), 0.4, 1.0, vCor.r)) return;
  }
  float nucleo = exp(-a * a / 0.02);
  float halo = exp(-a * a / 0.3) * 0.65;
  float forca = max(max(vCor.r, vCor.g), vCor.b);
  vec3 branco = vec3(1.0, 0.93, 1.0) * forca;
  // Pré-multiplicado: no escuro soma luz como antes; sobre o fogo, o halo cobre o laranja de roxo.
  float alfa = clamp((halo * 1.35 + nucleo) * min(forca, 1.0), 0.0, 1.0);
  gl_FragColor = vec4(branco * nucleo * 1.3 + vCor * halo, alfa);
}`

/** Anéis de eletromagnetismo: três ondas concêntricas, quebradas por ruído (elétricas), de violeta a magenta. */
const FRAG_ANEIS = /* glsl */ `
uniform float uRaio;
uniform float uForca;
uniform float uTempo;
uniform vec3 uCor;
uniform vec3 uCor2;
uniform float uImpacto;
uniform float uCamada;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float soma = 0.0;
  for (int k = 0; k < 3; k++) {
    float rk = uRaio - float(k) * 0.17;
    if (rk <= 0.0) continue;
    float quebra = 0.45 + 0.55 * ruido(vec2(ang * 5.0 + float(k) * 13.0, uTempo * 9.0));
    float a = (r - rk) / (0.012 + 0.022 * rk);
    soma += exp(-a * a) * quebra * (1.0 - 0.28 * float(k));
  }
  float some = 1.0 - smoothstep(0.85, 1.0, r);
  float luz = soma * uForca * some;
  if (uImpacto > 0.5) {
    // Silhueta dos anéis: onde a luz passa do limiar; o contorno (camada 1) baixa o limiar ~2 px.
    float fw = max(fwidth(luz), 1e-4);
    float limiar = 0.3 - uCamada * 2.0 * fw;
    float cob = smoothstep(limiar - 0.5 * fw, limiar + 0.5 * fw, luz);
    gl_FragColor = uCamada > 0.5 ? vec4(vec3(cob), cob) : vec4(${PRETO_GLSL} * cob, cob);
    return;
  }
  // Pré-multiplicado com alfa 0: soma luz como o aditivo.
  gl_FragColor = vec4(mix(uCor, uCor2, clamp(r, 0.0, 1.0)) * luz, 0.0);
}`

/**
 * As pontas da bandana: cada vértice gira em volta do nó (uPivo) pelo ângulo
 * da ponta no ponto de onde ele vem (aLongoA/B: s de 0 no nó a 1 na ponta, de
 * cada uma das duas), misturado pelos pesos (aPeso, 0 no nó e longe delas).
 * Os ângulos chegam amostrados em uAngA/uAngB (o TS calcula; o shader só
 * interpola), então o que está na tela é o que o teste mede.
 */
const VERTICE_PONTA = /* glsl */ `
#define AMOSTRAS ${AMOSTRAS_DA_PONTA}
attribute float aLongoA;
attribute float aLongoB;
attribute vec2 aPeso;
uniform vec2 uPivo;
uniform float uAngA[AMOSTRAS];
uniform float uAngB[AMOSTRAS];
varying vec2 vUv;
void main() {
  vUv = uv;
  float sa = clamp(aLongoA, 0.0, 1.0) * float(AMOSTRAS - 1);
  int ia = int(min(floor(sa), float(AMOSTRAS - 2)));
  float angA = mix(uAngA[ia], uAngA[ia + 1], sa - float(ia));
  float sb = clamp(aLongoB, 0.0, 1.0) * float(AMOSTRAS - 1);
  int ib = int(min(floor(sb), float(AMOSTRAS - 2)));
  float angB = mix(uAngB[ib], uAngB[ib + 1], sb - float(ib));
  float ang = angA * aPeso.x + angB * aPeso.y;
  vec2 d = position.xy - uPivo;
  float c = cos(ang);
  float s = sin(ang);
  vec2 p = uPivo + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, position.z, 1.0);
}`

/**
 * Linhas de velocidade do quadro B: agulhas brancas radiais convergindo para
 * o ponto do impacto (uCentro, em meias-alturas da tela), finas por dentro e
 * largas na borda, deixando o centro livre. Determinísticas: o desenho sai
 * de um hash de uSemente.
 */
const FRAG_LINHAS = /* glsl */ `
uniform vec2 uEscala;
uniform vec2 uCentro;
uniform float uSemente;
uniform float uLivre;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 d = (vUv - 0.5) * 2.0 * uEscala - uCentro;
  float r = length(d);
  float N = 104.0;
  float x = (atan(d.y, d.x) / 6.2831853 + 0.5) * N;
  float i = floor(x);
  float h1 = hash(vec2(i, uSemente));
  float h2 = hash(vec2(i + 17.0, uSemente));
  float h3 = hash(vec2(i + 41.0, uSemente));
  float h4 = hash(vec2(i + 73.0, uSemente));
  // Cada fatia tem no máximo uma agulha, num ângulo sorteado longe das bordas da fatia.
  float dist = abs(x - (i + 0.3 + 0.4 * h1)) * (6.2831853 / N) * r;
  float inicio = uLivre * (0.8 + 0.9 * h2);
  float meia = r * (0.0025 + 0.0075 * h3) * smoothstep(inicio, inicio + 0.7, r);
  float aa = max(fwidth(dist), 1e-5);
  float linha = (1.0 - smoothstep(meia - aa, meia + aa, dist)) * step(0.42, h4) * step(inicio, r);
  gl_FragColor = vec4(vec3(linha), linha);
}`

/** Onda de choque: anel que abre e some. No impact frame vira um anel chapado, mais fino que a luz. */
const FRAG_ONDA = /* glsl */ `
uniform float uRaio;
uniform float uForca;
uniform vec3 uCor;
uniform float uImpacto;
uniform float uCamada;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float a = (r - uRaio) / (0.025 + 0.05 * uRaio);
  if (uImpacto > 0.5) {
    float campo = exp(-a * a * 3.0) * uForca;
    float fw = max(fwidth(campo), 1e-4);
    float limiar = 0.35 - uCamada * 2.0 * fw;
    float cob = smoothstep(limiar - 0.5 * fw, limiar + 0.5 * fw, campo);
    gl_FragColor = uCamada > 0.5 ? vec4(vec3(cob), cob) : vec4(${PRETO_GLSL} * cob, cob);
    return;
  }
  // Pré-multiplicado com alfa 0: soma luz como o aditivo.
  gl_FragColor = vec4(uCor * exp(-a * a) * uForca, 0.0);
}`

const FRAG_COR_LISA = /* glsl */ `
uniform vec3 uCor;
uniform float uForca;
void main() {
  gl_FragColor = vec4(uCor * uForca, 1.0);
}`

/**
 * O fogo que toma a tela: uma parede de chamas que sobe do pé da tela (frente
 * irregular, que só recua de 0 a RECUO_DO_FOGO), em faixas chapadas: fumaça,
 * ponta vermelha, corpo laranja e miolo claro com veios que sobem. Opaco
 * (alfa pré-multiplicado): cobre a cena. Com uFrente = FRENTE_CHEIA nenhum
 * ponto fica fora do miolo. No movimento reduzido (uSuave = 1) cobre por igual.
 */
const FRAG_FOGO_TELA = /* glsl */ `
uniform vec2 uEscala;
uniform float uFrente;
uniform float uCobertura;
uniform float uSuave;
uniform float uTempo;
uniform vec3 uAmarelo;
uniform vec3 uLaranja;
uniform vec3 uVermelho;
uniform vec3 uFumaca;
varying vec2 vUv;
${RUIDO}
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * uEscala;
  // Línguas pontudas: crista de ruído (1 - |2n - 1|) afinada, esticada na vertical e subindo depressa.
  // O x é torcido por outro ruído, para as línguas dançarem de lado em vez de só subir.
  float torce = ruido(vec2(p.y * 1.6 - uTempo * 2.2, p.x * 0.8 + 2.0)) - 0.5;
  // Pouco y nas línguas: com muito y a borda faz ilhas e gotas penduradas em vez de pontas para cima.
  // A torção da FRENTE não depende de y (era a torção com y que, a ~3,9 s, dobrava a borda sobre si
  // e deixava bolsões escuros pendurados): a frente cruza cada coluna da tela uma vez só.
  float torceDaFrente = ruido(vec2(p.x * 0.8 + 2.0, uTempo * 1.4)) - 0.5;
  float n1 = ruido(vec2(p.x * 3.1 + torceDaFrente * 0.9, p.y * 0.22 - uTempo * 2.9));
  float n2 = ruido(vec2(p.x * 6.7 - torceDaFrente * 0.6 + 11.0, p.y * 0.35 - uTempo * 4.1));
  float crista = 0.7 * pow(1.0 - abs(2.0 * n1 - 1.0), 2.2) + 0.3 * pow(1.0 - abs(2.0 * n2 - 1.0), 3.0);
  float e = uFrente - ${RECUO_DO_FOGO.toFixed(3)} * (1.0 - crista) - p.y;
  // Faixas chapadas: vermelho fino na borda, laranja no corpo, miolo em três tons. A divisa do miolo
  // também tem línguas (mais curtas), para o amarelo subir em chamas por dentro do corpo.
  float n3 = ruido(vec2(p.x * 4.4 + torce * 1.2 + 5.0, p.y * 1.0 - uTempo * 3.6));
  float dentro = 0.12 * pow(1.0 - abs(2.0 * n3 - 1.0), 1.6);
  float a = smoothstep(0.0, 0.012, e);
  float corpo = smoothstep(0.04, 0.052, e);
  float miolo = smoothstep(${MIOLO_DO_FOGO.toFixed(3)} - 0.012, ${MIOLO_DO_FOGO.toFixed(3)}, e + dentro);
  // Miolo em línguas verticais: crista de ruído esticado na vertical e subindo, mais quente embaixo.
  float v1 = ruido(vec2(p.x * 3.4 + torce * 1.8 + 7.0, p.y * 0.45 - uTempo * 3.0));
  float v2 = ruido(vec2(p.x * 7.0 - torce + 3.0, p.y * 0.8 - uTempo * 4.4));
  float veio = 0.72 * (1.0 - abs(2.0 * v1 - 1.0)) + 0.28 * v2 - 0.1 * p.y;
  // Divisa nítida em qualquer inclinação do ruído: a largura do degrau sai da derivada (1 a 2 px).
  float w = fwidth(veio) * 0.8 + 0.0005;
  float claro = smoothstep(0.47 - w, 0.47 + w, veio);
  float branco = smoothstep(0.76 - w, 0.76 + w, veio);
  vec3 fundo = mix(mix(uLaranja, mix(uLaranja, uAmarelo, 0.55), claro), uAmarelo, branco);
  vec3 cor = mix(mix(uVermelho, uLaranja, corpo), fundo, miolo);
  // Acima da frente, só um bafo quente e fraco (nada de faixa escura de fumaça).
  float bafo = (1.0 - a) * pow(smoothstep(-0.32, 0.0, e), 2.0) * 0.16;
  if (uSuave > 0.5) {
    // Esmaece passando pelo laranja: o amarelo escurecido sobre o preto lia como verde-oliva.
    vec3 suave = mix(uLaranja, fundo, uCobertura * uCobertura);
    gl_FragColor = vec4(suave * uCobertura, uCobertura);
  } else {
    gl_FragColor = vec4(cor * a + uLaranja * bafo, a + 0.5 * bafo);
  }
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

/** Uma peça a pintar: o enquadramento e quem pinta em branco sobre preto (já enquadrado). */
interface Pintura {
  quadro: Enquadramento
  pintar: (ctx: CanvasRenderingContext2D) => void
}

function pintarPeca(ctx: CanvasRenderingContext2D, lado: number, p: Pintura) {
  const k = lado / MASCARA_PX
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, lado, lado)
  ctx.setTransform(p.quadro.escala * k, 0, 0, p.quadro.escala * k, p.quadro.x * k, p.quadro.y * k)
  p.pintar(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

const pinturaDaBigorna: Pintura = {
  quadro: QUADRO_DA_FORJA,
  pintar: (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fill(new Path2D(caminhoDaBigorna()))
  },
}
const pinturaDoMartelo: Pintura = {
  quadro: QUADRO_DA_FORJA,
  pintar: (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fill(new Path2D(caminhoDoMartelo()))
  },
}
/**
 * As dobras cortam só o canal R (o desenho normal); o G (a silhueta do impact
 * frame) fica sem elas: no quadro B um corte fino viraria um risco branco
 * dentro do preto.
 */
const COR_DA_DOBRA = 'rgb(0, 255, 255)'

/**
 * A bandana parada (fita e nó; as pontas são outra malha): a faixa em branco,
 * o contorno vazado da cruz recortado em preto, as dobras só no canal R, a
 * cruz de novo em branco.
 */
const pinturaDaBandana: Pintura = {
  quadro: QUADRO_DA_BANDANA,
  pintar: (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fill(new Path2D(caminhoDaFaixaSemPontas()))
    const cruz = new Path2D(caminhoDaCruz())
    ctx.fillStyle = '#000'
    ctx.strokeStyle = '#000'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.lineWidth = 2 * FOLGA_DA_CRUZ
    ctx.fill(cruz)
    ctx.stroke(cruz)
    ctx.strokeStyle = COR_DA_DOBRA
    ctx.lineWidth = LARGURA_DA_DOBRA
    ctx.stroke(new Path2D(caminhoDasDobrasDaFaixa()))
    ctx.fillStyle = '#fff'
    ctx.fill(cruz)
  },
}
/** As duas pontas soltas, com a dobra do meio delas só no canal R. */
const pinturaDasPontas: Pintura = {
  quadro: QUADRO_DA_BANDANA,
  pintar: (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fill(new Path2D(caminhoDasPontas()))
    ctx.strokeStyle = COR_DA_DOBRA
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.lineWidth = LARGURA_DA_DOBRA
    ctx.stroke(new Path2D(caminhoDasDobrasDasPontas()))
  },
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
 * quadro), que cai com a distância.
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

/** Máscara nítida (1024) e campos (256: R = suave, G = contraluz, B = campo do fogo, só se a peça queima) de uma peça. */
function texturasDaPeca(THREE: ThreeModule, p: Pintura, queima: boolean): { mascara: Three.CanvasTexture; campo: Three.DataTexture } {
  const [canvas, g] = tela(MASCARA_PX)
  pintarPeca(g, MASCARA_PX, p)
  const mascara = new THREE.CanvasTexture(canvas)
  const L = CAMPO_PX
  const [, pequeno] = tela(L, true)
  pintarPeca(pequeno, L, p)
  const forma = lerCanal(pequeno, L)
  const halo = borrar(forma, L, 14, 3)
  for (let i = 0; i < halo.length; i++) halo[i] *= 2.2
  const fogo = queima ? campoDoFogo(forma, L, ALTURA_DO_FOGO_UV, 8, 2.6) : new Float32Array(L * L)
  return { mascara, campo: texturaDeCanais(THREE, L, [borrar(forma, L, 2, 2), halo, fogo]) }
}

// ── Tiras (fagulhas e raios) ─────────────────────────────────────────────────

interface Tiras {
  malha: Three.Mesh
  /** Uma tira de (ax, ay) a (bx, by), com a largura e a cor dadas. */
  definir: (i: number, ax: number, ay: number, bx: number, by: number, largura: number, r: number, g: number, b: number) => void
  enviar: () => void
}

/**
 * As tiras são pré-multiplicadas: o fragment devolve a cor já multiplicada
 * pelo alfa (cobre o que está atrás) ou alfa 0 (soma luz, como o aditivo).
 * `impacto` é o uniform do impact frame, o mesmo objeto em todos os materiais.
 */
function criarTiras(THREE: ThreeModule, n: number, z: number, fragmentShader: string, ordem: number, guardar: <T extends Descartavel>(x: T) => T, impacto: { value: number }): Tiras {
  const pos = new Float32Array(n * 12)
  const cor = new Float32Array(n * 12)
  const uv = new Float32Array(n * 8)
  const indices: number[] = []
  for (let i = 0; i < n; i++) {
    uv.set([0, 0, 0, 1, 1, 1, 1, 0], i * 8)
    // O z já nasce certo: uma tira zerada é igual a uma que nunca foi usada (o quadro não depende do anterior).
    for (let c = 0; c < 4; c++) pos[i * 12 + c * 3 + 2] = z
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
      vertexShader: VERTICE_TIRA,
      fragmentShader,
      uniforms: { uImpacto: impacto, uCamada: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      premultipliedAlpha: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }),
  )
  const malha = new THREE.Mesh(geo, mat)
  malha.frustumCulled = false
  malha.renderOrder = ordem
  return {
    malha,
    definir(i, ax, ay, bx, by, largura, r, g, b) {
      const dx = bx - ax
      const dy = by - ay
      const tamanho = Math.hypot(dx, dy) || 1
      const nx = (-dy / tamanho) * (largura / 2)
      const ny = (dx / tamanho) * (largura / 2)
      const o = i * 12
      pos[o] = ax + nx
      pos[o + 1] = ay + ny
      pos[o + 2] = z
      pos[o + 3] = ax - nx
      pos[o + 4] = ay - ny
      pos[o + 5] = z
      pos[o + 6] = bx - nx
      pos[o + 7] = by - ny
      pos[o + 8] = z
      pos[o + 9] = bx + nx
      pos[o + 10] = by + ny
      pos[o + 11] = z
      for (let c = 0; c < 4; c++) {
        cor[o + c * 3] = r
        cor[o + c * 3 + 1] = g
        cor[o + c * 3 + 2] = b
      }
    },
    enviar() {
      atributoPos.needsUpdate = true
      atributoCor.needsUpdate = true
    },
  }
}

/**
 * Uma fagulha com vida própria: nasce em `nasce`, voa com arrasto e gravidade
 * (negativa = sobe, como a brasa) e apaga em `vida` segundos.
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
  balanco: number
}

function roteiroDasFagulhas(): Fagulha[] {
  const R = ROTEIRO_DA_FORJA
  const G = TODOS_OS_GOLPES
  const rnd = semente(1931)
  const [gx, gy] = PONTOS_DA_FORJA.golpe
  const lista: Fagulha[] = []
  const BRANCA = [2.2, 2.0, 1.7] as const
  const DOURADA = [2.4, 1.4, 0.45] as const
  const BRASA = [1.6, 0.5, 0.08] as const
  const ROXA = [1.5, 0.9, 2.4] as const
  // Faíscas do metal em cada golpe: espirram da face da bigorna para os lados e para cima, mais a cada golpe.
  for (let k = 0; k < 4; k++) {
    const quantas = k === 3 ? 46 : 18 + 8 * k
    for (let i = 0; i < quantas; i++) {
      const deLado = rnd() < 0.45
      const angulo = deLado ? (rnd() < 0.5 ? 0.25 : Math.PI - 0.25) + (rnd() - 0.5) * 0.5 : Math.PI / 2 + (rnd() * 2 - 1) * 1.2
      const v = (2.4 + rnd() * 3) * (1 + 0.18 * k) * (k === 3 ? 1.3 : 1)
      const cor = k === 3 && rnd() < 0.4 ? ROXA : rnd() < 0.35 ? BRANCA : DOURADA
      lista.push({ nasce: G[k] + rnd() * 0.02, vida: 0.25 + rnd() * 0.35, x: gx + (rnd() - 0.5) * 0.12, y: gy, vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v, gravidade: 6, arrasto: 2.4, largura: 0.016, cor, balanco: 0 })
    }
  }
  // A ignição: fagulhas espirrando da bandana para fora e para cima.
  const nB = CONTORNO_DA_BANDANA.length
  for (let i = 0; i < 40; i++) {
    const [x, y] = CONTORNO_DA_BANDANA[Math.floor(rnd() * nB) % nB]
    const angulo = Math.PI / 2 + (rnd() * 2 - 1) * 1.5
    const v = 2.5 + rnd() * 4
    lista.push({ nasce: R.ignicao + rnd() * 0.06, vida: 0.3 + rnd() * 0.4, x, y, vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v + 0.8, gravidade: 2.5, arrasto: 2.6, largura: 0.018, cor: rnd() < 0.4 ? BRANCA : DOURADA, balanco: 0 })
  }
  // Brasas subindo do fogo até o fim.
  for (let i = 0; i < 44; i++) {
    const x = ESQUERDA_DA_BANDANA + rnd() * (DIREITA_DA_BANDANA - ESQUERDA_DA_BANDANA)
    const y = TOPO_DA_BANDANA - 0.1 + rnd() * 0.5
    lista.push({ nasce: R.ignicao + 0.1 + rnd() * (R.fim - R.ignicao - 0.5), vida: 0.8 + rnd() * 0.7, x, y, vx: (rnd() - 0.5) * 0.4, vy: 0.5 + rnd() * 0.6, gravidade: -0.4, arrasto: 0.6, largura: 0.022, cor: rnd() < 0.5 ? BRASA : DOURADA, balanco: 0.03 + rnd() * 0.05 })
  }
  return lista
}

// ── Malha das pontas ─────────────────────────────────────────────────────────

/** Subdivisões da malha das pontas (a onda e o chicote dobram entre os vértices). */
const MALHA_DAS_PONTAS = { colunas: 44, linhas: 72 } as const
/** Subir acima do pano custa pouco: o fogo que sobe de um pedaço da ponta segue esse pedaço. */
const FOGO_ACIMA_DA_PONTA = 0.2
/** Até onde (desenho) um vértice segue a ponta inteiro, e de onde em diante fica parado. */
const ALCANCE_DA_PONTA = { cheio: 70, nada: 230 } as const
/** Em volta do nó o pano fica preso: parado até `preso`, inteiro a partir de `solto` (desenho). */
const PRESO_NO_NO = { preso: 40, solto: 130 } as const

/**
 * A malha das pontas: o retângulo (no quadro da bandana) onde as pontas, o
 * fogo e o brilho delas vivem, subdividido. Cada vértice guarda o s do ponto
 * de cada ponta de onde ele vem (o mais perto, contando pouco a subida, então
 * o fogo acima de um pedaço de pano segue esse pedaço) e quanto segue cada
 * uma: nada no nó e longe delas, tudo em cima delas, misturado entre as duas.
 */
function geometriaDasPontas(THREE: ThreeModule): Three.BufferGeometry {
  const q = QUADRO_DA_BANDANA
  const caixa = caixaDe(PONTAS_SOLTAS.flatMap(contornoDaPonta))
  const local = (x: number, y: number): Par => noMundo(q, [0, 0], x, y)
  const [xa, ya] = local(caixa.x0 - 150, caixa.y0 - 420)
  const [xb, yb] = local(caixa.x1 + 150, caixa.y1 + 90)
  const geo = new THREE.PlaneGeometry(xb - xa, ya - yb, MALHA_DAS_PONTAS.colunas, MALHA_DAS_PONTAS.linhas)
  geo.translate((xa + xb) / 2, (ya + yb) / 2, 0)
  const posicao = geo.getAttribute('position')
  const n = posicao.count
  const uv = new Float32Array(n * 2)
  const longoA = new Float32Array(n)
  const longoB = new Float32Array(n)
  const peso = new Float32Array(n * 2)
  const suave = (x: number, a: number, b: number) => easeInOutSine(span(x, a, b))
  for (let i = 0; i < n; i++) {
    const u = posicao.getX(i) / QUADRO + 0.5
    const v = posicao.getY(i) / QUADRO + 0.5
    uv[i * 2] = u
    uv[i * 2 + 1] = v
    // De volta ao desenho (y para baixo).
    const x = (u * MASCARA_PX - q.x) / q.escala
    const y = ((1 - v) * MASCARA_PX - q.y) / q.escala
    const custos = [0, 0]
    CENTROS_DAS_PONTAS.forEach((centro, j) => {
      let melhor = Number.POSITIVE_INFINITY
      for (const c of centro) {
        const acima = y - c.y
        const custo = Math.hypot(x - c.x, acima < 0 ? acima * FOGO_ACIMA_DA_PONTA : acima)
        if (custo < melhor) {
          melhor = custo
          ;(j === 0 ? longoA : longoB)[i] = c.s
        }
      }
      custos[j] = melhor
    })
    const segue = 1 - suave(Math.min(custos[0], custos[1]), ALCANCE_DA_PONTA.cheio, ALCANCE_DA_PONTA.nada)
    const preso = suave(Math.hypot(x - NO.x, y - NO.y), PRESO_NO_NO.preso, PRESO_NO_NO.solto)
    // A ponta mais perto leva mais (a soma dos dois pesos é `segue`).
    const daB = (custos[0] * custos[0]) / (custos[0] * custos[0] + custos[1] * custos[1] + 1e-6)
    peso[i * 2] = segue * preso * (1 - daB)
    peso[i * 2 + 1] = segue * preso * daB
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setAttribute('aLongoA', new THREE.BufferAttribute(longoA, 1))
  geo.setAttribute('aLongoB', new THREE.BufferAttribute(longoB, 1))
  geo.setAttribute('aPeso', new THREE.BufferAttribute(peso, 2))
  return geo
}

// ── Cena ─────────────────────────────────────────────────────────────────────

export function criarCenaForjaBandana(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const R = ROTEIRO_DA_FORJA
  const G = TODOS_OS_GOLPES
  const reduzir = opcoes.reduzirMovimento
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const vec3 = (c: readonly [number, number, number]) => new THREE.Vector3(c[0], c[1], c[2])
  const quadrado = guardar(new THREE.PlaneGeometry(1, 1))
  /** O impact frame (0 nenhum, 1 branco, 2 negativo): o MESMO objeto em todos os materiais, uma escrita só por quadro. */
  const impacto = { value: 0 }
  /**
   * As camadas de contorno do quadro B: uma cópia de cada silhueta, com o
   * mesmo shader e os mesmos uniforms (uCamada = 1), presa à malha original
   * (mesma posição, some junto com ela) e desenhada antes de TODAS as
   * silhuetas (ordem - 100): o interior preto de cada uma cobre o branco das
   * outras, e só sobra o contorno da união.
   */
  const contornos: Three.Mesh[] = []
  const comContorno = (original: Three.Mesh) => {
    const material = original.material as Three.ShaderMaterial
    const copia = new THREE.Mesh(
      original.geometry,
      guardar(
        new THREE.ShaderMaterial({
          vertexShader: material.vertexShader,
          fragmentShader: material.fragmentShader,
          uniforms: { ...material.uniforms, uCamada: { value: 1 } },
          transparent: true,
          premultipliedAlpha: true,
          blending: THREE.NormalBlending,
          depthWrite: false,
          depthTest: false,
          side: material.side,
        }),
      ),
    )
    copia.name = `${original.name}-contorno`
    copia.renderOrder = original.renderOrder - 100
    copia.frustumCulled = false
    copia.visible = false
    original.add(copia)
    contornos.push(copia)
  }

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 80)
  scene.add(camera)
  let distancia = VISTA_ALTURA / 2 / TAN_MEIO_FOV

  const uFundo = {
    uImpacto: impacto,
    uTempo: { value: 0 },
    uAceso: { value: 0 },
    uRoxo: { value: 0 },
    uCalor: { value: 0 },
    uCentro: { value: new THREE.Vector2(0, -0.1) },
    uBorda: { value: new THREE.Vector3(0.014, 0.012, 0.018) },
    uCorRoxa: { value: new THREE.Vector3(0.15, 0.045, 0.3) },
    uQuente: { value: new THREE.Vector3(0.26, 0.07, 0.012) },
  }
  const fundo = new THREE.Mesh(guardar(new THREE.PlaneGeometry(80, 45)), guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE_FUNDO, fragmentShader: FRAG_FUNDO, uniforms: uFundo, depthWrite: false, depthTest: false })))
  fundo.position.z = -3
  fundo.renderOrder = 0
  fundo.frustumCulled = false
  scene.add(fundo)

  /** Os uniforms de uma peça (as mesmas cores para todas). */
  const uniformsDaPeca = (mascara: Three.Texture, campo: Three.Texture, pontoDoGolpe: Par) => ({
    uMascara: { value: mascara },
    uCampo: { value: campo },
    /** Sem peça na frente: a própria máscara fica ligada (o sampler precisa de textura), e uTemFrente = 0. */
    uMascaraDaFrente: { value: mascara },
    uTemFrente: { value: 0 },
    uImpacto: impacto,
    uCamada: { value: 0 },
    uContornoUv: { value: CONTORNO_DO_IMPACTO / QUADRO },
    uFolgaUv: { value: FOLGA_NO_FOGO_DO_IMPACTO / QUADRO },
    uTempo: { value: 0 },
    uAceso: { value: 0 },
    uCorpo: { value: vec3(PRETO) },
    uFio: { value: 0 },
    uPulso: { value: 0 },
    uQuente: { value: 0 },
    uSome: { value: 0 },
    uFogo: { value: 0 },
    uCalor: { value: 0 },
    uPontoDoGolpe: { value: new THREE.Vector2(pontoDoGolpe[0], pontoDoGolpe[1]) },
    uBrasa: { value: 0 },
    uVioleta: { value: vec3(VIOLETA) },
    uMagenta: { value: vec3(MAGENTA) },
    uAmarelo: { value: vec3(AMARELO) },
    uLaranja: { value: vec3(LARANJA) },
    uVermelho: { value: vec3(VERMELHO) },
    uFumaca: { value: new THREE.Vector3(0.05, 0.035, 0.03) },
  })
  const novaPeca = (nome: string, p: Pintura, queima: boolean, ordem: number) => {
    const t = texturasDaPeca(THREE, p, queima)
    guardar(t.mascara)
    guardar(t.campo)
    const uniforms = uniformsDaPeca(t.mascara, t.campo, uvNoQuadro(p.quadro, ...PONTO_DO_GOLPE))
    const m = new THREE.Mesh(
      guardar(new THREE.PlaneGeometry(QUADRO, QUADRO)),
      guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_PECA, uniforms, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false })),
    )
    m.name = nome
    m.renderOrder = ordem
    m.frustumCulled = false
    return { m, uniforms, mascara: t.mascara }
  }

  // A forja: a bigorna parada e o martelo num pivô (a mão do ferreiro), que gira para bater.
  const forja = new THREE.Group()
  forja.position.set(CENTRO_DA_FORJA[0], CENTRO_DA_FORJA[1], 0)
  scene.add(forja)
  const bigorna = novaPeca('bigorna', pinturaDaBigorna, false, 2)
  forja.add(bigorna.m)
  const [pivoX, pivoY] = PONTOS_DA_FORJA.pivo
  const pivo = new THREE.Group()
  pivo.name = 'pivo-do-martelo'
  pivo.position.set(pivoX - CENTRO_DA_FORJA[0], pivoY - CENTRO_DA_FORJA[1], 0)
  forja.add(pivo)
  const martelo = novaPeca('martelo', pinturaDoMartelo, false, 2.1)
  martelo.m.position.set(-(pivoX - CENTRO_DA_FORJA[0]), -(pivoY - CENTRO_DA_FORJA[1]), 0)
  pivo.add(martelo.m)

  // A bandana, no grupo que treme inteiro na ignição.
  const grupoDaBandana = new THREE.Group()
  grupoDaBandana.name = 'grupo-da-bandana'
  grupoDaBandana.position.set(CENTRO_DA_BANDANA[0], CENTRO_DA_BANDANA[1], 0)
  scene.add(grupoDaBandana)
  const bandana = novaPeca('bandana', pinturaDaBandana, true, 2)
  grupoDaBandana.add(bandana.m)
  // As pontas soltas: malha à parte, subdividida, que balança e chicoteia em volta do nó. Ficam
  // por cima da faixa (o preto delas cobre o fogo da faixa), mas o fogo e a luz delas ficam atrás da faixa.
  const texturasDasPontas = texturasDaPeca(THREE, pinturaDasPontas, true)
  guardar(texturasDasPontas.mascara)
  guardar(texturasDasPontas.campo)
  const [pivoDasPontasX, pivoDasPontasY] = noMundo(QUADRO_DA_BANDANA, [0, 0], NO.x, NO.y)
  const uPontas = {
    ...uniformsDaPeca(texturasDasPontas.mascara, texturasDasPontas.campo, uvNoQuadro(QUADRO_DA_BANDANA, ...PONTO_DO_GOLPE)),
    uPivo: { value: new THREE.Vector2(pivoDasPontasX, pivoDasPontasY) },
    uAngA: { value: new Array<number>(AMOSTRAS_DA_PONTA).fill(0) },
    uAngB: { value: new Array<number>(AMOSTRAS_DA_PONTA).fill(0) },
  }
  uPontas.uMascaraDaFrente.value = bandana.mascara
  uPontas.uTemFrente.value = 1
  const pontas = new THREE.Mesh(
    guardar(geometriaDasPontas(THREE)),
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE_PONTA, fragmentShader: FRAG_PECA, uniforms: uPontas, transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false })),
  )
  pontas.name = 'pontas-da-bandana'
  pontas.renderOrder = 2.05
  pontas.frustumCulled = false
  grupoDaBandana.add(pontas)

  /** Uma malha de efeito (o quadrado compartilhado; nada é criado por quadro). */
  const efeito = (nome: string, material: Three.ShaderMaterial, ordem: number) => {
    const m = new THREE.Mesh(quadrado, material)
    m.name = nome
    m.renderOrder = ordem
    m.frustumCulled = false
    m.visible = false
    return m
  }
  const materialAditivo = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
  /** Luz que vira silhueta no impact frame: pré-multiplicada (alfa 0 soma luz; no impacto, cobre). */
  const materialDeLuz = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms: { ...uniforms, uImpacto: impacto, uCamada: { value: 0 } }, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending }))
  const [gx, gy] = PONTOS_DA_FORJA.golpe

  // Contraluz quente da bandana em chamas (atrás dela: o corpo preto corta a luz).
  const uContraluz = { uCor: { value: new THREE.Vector3(1.0, 0.45, 0.1) }, uForca: { value: 0 } }
  const contraluz = efeito('contraluz-da-bandana', materialAditivo(FRAG_BRILHO, uContraluz), 1)
  contraluz.scale.set(4.6, 2.6, 1)
  contraluz.position.set(0, -0.1, -0.02)
  grupoDaBandana.add(contraluz)

  // Os anéis de eletromagnetismo (um por golpe, o último é o do estouro), saindo do ponto do golpe.
  const aneis = G.map((_, k) => {
    const uniforms = { uRaio: { value: 0 }, uForca: { value: 0 }, uTempo: { value: 0 }, uCor: { value: vec3(VIOLETA) }, uCor2: { value: vec3(MAGENTA) } }
    const m = efeito('aneis', materialDeLuz(FRAG_ANEIS, uniforms), 3)
    m.scale.set(2 * RAIO_DOS_ANEIS[k], 2 * RAIO_DOS_ANEIS[k], 1)
    m.position.set(gx, gy, 0.05)
    scene.add(m)
    return { m, uniforms }
  })
  // O brilho do golpe (laranja-branco, no contato) e a descarga roxa do estouro.
  const uBrilhoDoGolpe = { uCor: { value: new THREE.Vector3(1.0, 0.62, 0.3) }, uForca: { value: 0 } }
  const brilhoDoGolpe = efeito('brilho-do-golpe', materialAditivo(FRAG_BRILHO, uBrilhoDoGolpe), 3.5)
  brilhoDoGolpe.scale.set(1.5, 0.9, 1)
  brilhoDoGolpe.position.set(gx, gy, 0.06)
  scene.add(brilhoDoGolpe)
  const uDescarga = { uCor: { value: new THREE.Vector3(0.75, 0.5, 1.0) }, uForca: { value: 0 } }
  const descarga = efeito('descarga', materialAditivo(FRAG_BRILHO, uDescarga), 3.5)
  descarga.scale.set(6.5, 5, 1)
  descarga.position.set(gx, gy, 0.06)
  scene.add(descarga)
  // Ondas de choque: a do estouro (roxo-branca) e a da ignição (laranja, em volta da bandana).
  const uOndaDoEstouro = { uRaio: { value: 0 }, uForca: { value: 0 }, uCor: { value: new THREE.Vector3(0.85, 0.7, 1.0) } }
  const ondaDoEstouro = efeito('onda-do-estouro', materialDeLuz(FRAG_ONDA, uOndaDoEstouro), 3)
  ondaDoEstouro.scale.set(10, 10, 1)
  ondaDoEstouro.position.set(gx, gy, 0.05)
  scene.add(ondaDoEstouro)
  const uOndaDaIgnicao = { uRaio: { value: 0 }, uForca: { value: 0 }, uCor: { value: new THREE.Vector3(1.0, 0.5, 0.12) } }
  const ondaDaIgnicao = efeito('onda-da-ignicao', materialDeLuz(FRAG_ONDA, uOndaDaIgnicao), 3)
  ondaDaIgnicao.scale.set(7.5, 6, 1)
  ondaDaIgnicao.position.set(PONTOS_DA_FORJA.cruz[0], PONTOS_DA_FORJA.cruz[1], 0.05)
  scene.add(ondaDaIgnicao)

  // Fagulhas e brasas (fora das peças: o que voa não treme junto).
  const fagulhas = roteiroDasFagulhas()
  const particulas = criarTiras(THREE, fagulhas.length, 0.1, FRAG_FAGULHA, 4, guardar, impacto)
  particulas.malha.name = 'fagulhas'
  particulas.malha.visible = !reduzir
  scene.add(particulas.malha)

  // Os raios: uma malha só, com SEGMENTOS_NA_MALHA tiras; o que não é usado no quadro fica zerado.
  const raios = criarTiras(THREE, SEGMENTOS_NA_MALHA, 0.2, FRAG_RAIO, 9, guardar, impacto)
  raios.malha.name = 'raios'
  scene.add(raios.malha)
  let tirasSujas = 0

  // Na frente da câmera: o fogo que toma a tela e o clarão (presos à tela, tremem com ela).
  const frente = new THREE.Group()
  frente.position.z = -1
  camera.add(frente)
  const uFogoTela = {
    uEscala: { value: new THREE.Vector2(1, 1) },
    uFrente: { value: FRENTE_VAZIA },
    uCobertura: { value: 0 },
    uSuave: { value: reduzir ? 1 : 0 },
    uTempo: { value: 0 },
    uAmarelo: { value: vec3(AMARELO) },
    uLaranja: { value: vec3(LARANJA) },
    uVermelho: { value: vec3(VERMELHO) },
    uFumaca: { value: new THREE.Vector3(0.05, 0.035, 0.03) },
  }
  const fogoTela = new THREE.Mesh(quadrado, guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_FOGO_TELA, uniforms: uFogoTela, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending })))
  fogoTela.name = 'fogo-da-tela'
  fogoTela.renderOrder = 8
  fogoTela.frustumCulled = false
  fogoTela.visible = false
  frente.add(fogoTela)
  const uTela = { uCor: { value: new THREE.Vector3(0.8, 0.62, 1.0) }, uForca: { value: 0 } }
  const claraoDeTela = new THREE.Mesh(quadrado, materialAditivo(FRAG_COR_LISA, uTela))
  claraoDeTela.name = 'clarao'
  claraoDeTela.scale.set(8, 8, 1)
  claraoDeTela.renderOrder = 10
  claraoDeTela.frustumCulled = false
  claraoDeTela.visible = false
  frente.add(claraoDeTela)
  // As linhas de velocidade do quadro B: atrás de todas as silhuetas e dos contornos delas.
  const uLinhas = { uEscala: { value: new THREE.Vector2(1, 1) }, uCentro: { value: new THREE.Vector2(0, 0) }, uSemente: { value: 0 }, uLivre: { value: 0.42 } }
  const linhas = new THREE.Mesh(
    quadrado,
    guardar(new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAG_LINHAS, uniforms: uLinhas, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending })),
  )
  linhas.name = 'linhas-de-velocidade'
  linhas.renderOrder = -150
  linhas.frustumCulled = false
  linhas.visible = false
  frente.add(linhas)
  const pontoDoImpacto = new THREE.Vector3()
  // A cópia de contorno de cada silhueta (só aparece no quadro B).
  for (const original of [bigorna.m, martelo.m, bandana.m, pontas, particulas.malha, raios.malha, ondaDoEstouro, ondaDaIgnicao, ...aneis.map((a) => a.m)]) comContorno(original)
  /** As luzes que não são silhueta: somem no impact frame (só sobra preto e branco). */
  const soLuz = [contraluz, brilhoDoGolpe, descarga, claraoDeTela]

  function atualizarFagulhas(t: number, alarga: number) {
    fagulhas.forEach((f, i) => {
      const idade = t - f.nasce
      if (idade < 0 || idade > f.vida) {
        particulas.definir(i, 0, 0, 0, 0, 0, 0, 0, 0)
        return
      }
      const leva = (1 - Math.exp(-f.arrasto * idade)) / f.arrasto
      const freio = Math.exp(-f.arrasto * idade)
      const lado = f.balanco * Math.sin(idade * 5 + i)
      const x = f.x + f.vx * leva + lado
      const y = f.y + f.vy * leva - 0.5 * f.gravidade * idade * idade
      const dx = f.vx * freio + f.balanco * 5 * Math.cos(idade * 5 + i)
      const dy = f.vy * freio - f.gravidade * idade
      const u = idade / f.vida
      const brilho = Math.pow(1 - u, 1.4) * Math.min(1, idade / 0.02)
      const velocidade = Math.hypot(dx, dy) || 1
      const comprimento = 0.012 + 0.035 * Math.min(velocidade, 3)
      particulas.definir(i, x - (dx / velocidade) * comprimento, y - (dy / velocidade) * comprimento, x, y, f.largura * alarga, f.cor[0] * brilho, f.cor[1] * brilho, f.cor[2] * brilho)
    })
    particulas.enviar()
  }

  /** Escreve as tiras de um zigue-zague a partir de `usadas`; devolve quantas há agora. */
  function zigue(usadas: number, ox: number, oy: number, angulo: number, comprimento: number, amplitude: number, sem: number, n: number, ate: number, quadro: number, pontaSolta: boolean, largura: number, r: number, g: number, b: number): number {
    pontoEmZigue(ox, oy, angulo, comprimento, amplitude, sem, 0, n, quadro, pontaSolta)
    let ax = PONTO[0]
    let ay = PONTO[1]
    for (let i = 1; i <= ate && usadas < SEGMENTOS_NA_MALHA; i++) {
      pontoEmZigue(ox, oy, angulo, comprimento, amplitude, sem, i, n, quadro, pontaSolta)
      const bx = PONTO[0]
      const by = PONTO[1]
      // Cada tira passa um pouco das pontas: as juntas do zigue-zague não abrem.
      const dx = bx - ax
      const dy = by - ay
      const d = Math.hypot(dx, dy) || 1
      const w = largura * (1 - (0.5 * i) / n)
      if (capsulas) {
        // No impact frame cada tira vira cápsula: a silhueta do zigue-zague não abre dente nas juntas.
        const ponta = (0.5 * w) / d
        raios.definir(usadas++, ax - dx * ponta, ay - dy * ponta, bx + dx * ponta, by + dy * ponta, w, Math.max(r, g, b), (d + w) / (0.5 * w), 0)
      } else {
        const sobra = (0.3 * w) / d
        raios.definir(usadas++, ax - dx * sobra, ay - dy * sobra, bx + dx * sobra, by + dy * sobra, w, r, g, b)
      }
      ax = bx
      ay = by
    }
    return usadas
  }

  /** No impact frame as tiras dos raios saem como cápsulas (ver zigue). */
  let capsulas = false
  function atualizarRaios(t: number, alarga: number) {
    capsulas = alarga !== 1
    let usadas = 0
    for (const r of RAIOS) {
      const idade = t - r.inicio
      if (idade < 0 || idade > r.vida) continue
      const u = idade / r.vida
      // No reduzido o raio fica parado (sem tremer nem crescer) e curto; só acende e apaga.
      const quadro = reduzir ? 0 : Math.floor(idade / TREMULA_S)
      const pisca = reduzir ? 1 : acaso(r.semente, quadro, 7) < 0.16 ? 0.3 : 0.75 + 0.25 * acaso(r.semente, quadro, 9)
      const brilho = r.forca * Math.min(1, idade / 0.012) * Math.pow(1 - u, 1.3) * pisca * (reduzir ? 0.7 : 1)
      if (brilho < 0.01) continue
      const comprimento = reduzir ? Math.min(r.comprimento, 0.6) : r.comprimento
      const cresceu = reduzir ? 1 : Math.min(1, idade / CRESCE_S)
      const n = r.segmentos
      const ate = Math.max(1, Math.ceil(cresceu * n))
      const cr = (VIOLETA[0] + (MAGENTA[0] - VIOLETA[0]) * r.cor) * brilho
      const cg = (VIOLETA[1] + (MAGENTA[1] - VIOLETA[1]) * r.cor) * brilho
      const cb = (VIOLETA[2] + (MAGENTA[2] - VIOLETA[2]) * r.cor) * brilho
      usadas = zigue(usadas, r.x, r.y, r.angulo, comprimento, r.amplitude, r.semente, n, ate, quadro, false, r.largura * alarga, cr, cg, cb)
      // Os galhos saem de pontos do meio, para um lado ou outro, com a ponta solta.
      for (let k = 0; k < r.ramos; k++) {
        const j = 1 + Math.floor(acaso(r.semente, k, 3) * (n - 2))
        if (j >= ate) continue
        pontoEmZigue(r.x, r.y, r.angulo, comprimento, r.amplitude, r.semente, j, n, quadro, false)
        const lado = acaso(r.semente, k, 5) < 0.5 ? -1 : 1
        const angulo = r.angulo + lado * (0.45 + 0.5 * acaso(r.semente, k, 11))
        const nRamo = Math.max(3, Math.round(n / 3))
        const ateRamo = Math.max(1, Math.ceil(nRamo * Math.min(1, (cresceu * n - j) / (n - j))))
        usadas = zigue(usadas, PONTO[0], PONTO[1], angulo, comprimento * (0.22 + 0.22 * acaso(r.semente, k, 13)), r.amplitude * 1.2, r.semente + 17 * (k + 1), nRamo, ateRamo, quadro, true, r.largura * 0.6 * alarga, cr * 0.8, cg * 0.8, cb * 0.8)
      }
    }
    // O que sobrou do quadro anterior fica zerado: o desenho de `t` não depende do quadro de antes.
    for (let i = usadas; i < tirasSujas; i++) raios.definir(i, 0, 0, 0, 0, 0, 0, 0, 0)
    tirasSujas = usadas
    raios.malha.geometry.setDrawRange(0, usadas * 6)
    raios.malha.visible = usadas > 0
    raios.enviar()
  }

  function atualizar(t: number) {
    const e = estadoDaForja(t, reduzir)
    // O fogo, a fumaça e o brilho do contorno rolam pelo tempo da cena; no reduzido ficam parados.
    const tempo = reduzir ? 0 : Math.max(0, t)
    uFundo.uTempo.value = tempo
    uFundo.uAceso.value = Math.max(e.aceso, e.bandana)
    uFundo.uRoxo.value = e.roxo
    uFundo.uCalor.value = 0.9 * Math.min(1.2, e.fogo)
    uFundo.uCentro.value.set(0, t < R.bandanaInicio ? -0.1 : PONTOS_DA_FORJA.cruz[1])

    // Martelo e bigorna: surgem, pulsam roxo a cada golpe e se desfazem no estouro.
    for (const p of [bigorna, martelo]) {
      const u = p.uniforms
      u.uTempo.value = tempo
      u.uAceso.value = e.aceso
      u.uFio.value = e.fio
      u.uPulso.value = e.pulso
      u.uSome.value = e.someForja
      u.uBrasa.value = e.brasa
      p.m.visible = e.forja > 0
    }
    pivo.rotation.z = -e.martelo * GRAU

    // A bandana: surge (um pouco maior a cada instante, nunca do zero), treme inteira na ignição e queima.
    const ub = bandana.uniforms
    ub.uTempo.value = tempo
    ub.uAceso.value = e.bandana
    ub.uFio.value = e.bandana
    ub.uPulso.value = t < R.ignicao ? 0.5 * e.raios * e.bandana : 0
    ub.uQuente.value = e.quente
    ub.uFogo.value = e.fogo
    ub.uCalor.value = reduzir ? 0 : e.calor
    bandana.m.visible = e.bandana > 0
    // As pontas: as mesmas luzes da faixa e o ângulo de cada uma ao longo dela (amostrado; o shader interpola).
    uPontas.uTempo.value = tempo
    uPontas.uAceso.value = e.bandana
    uPontas.uFio.value = e.bandana
    uPontas.uPulso.value = ub.uPulso.value
    uPontas.uQuente.value = e.quente
    uPontas.uFogo.value = e.fogo
    uPontas.uCalor.value = ub.uCalor.value
    pontas.visible = bandana.m.visible
    for (let i = 0; i < AMOSTRAS_DA_PONTA; i++) {
      const s = i / (AMOSTRAS_DA_PONTA - 1)
      uPontas.uAngA.value[i] = anguloDaPonta(t, s, 0, reduzir)
      uPontas.uAngB.value[i] = anguloDaPonta(t, s, 1, reduzir)
    }
    grupoDaBandana.scale.setScalar(e.escalaDaBandana)
    grupoDaBandana.position.set(CENTRO_DA_BANDANA[0] + e.vibracaoDaBandana * ruido1(t * 47), CENTRO_DA_BANDANA[1] + e.vibracaoDaBandana * 0.7 * ruido1(t * 43 + 17), 0)
    const forcaDaContraluz = 0.3 * e.bandana * (1 - e.quente) + 0.32 * Math.min(1.3, e.fogo)
    contraluz.visible = forcaDaContraluz > 0.002
    uContraluz.uForca.value = forcaDaContraluz
    uContraluz.uCor.value.set(0.55 + 0.45 * e.quente, 0.22 + 0.23 * e.quente, 1.0 - 0.9 * e.quente)

    // Golpes: anéis, brilho do contato e, no estouro, a descarga e a onda de choque.
    aneis.forEach(({ m, uniforms }, k) => {
      const dt = t - G[k]
      const dur = DURACAO_DO_ANEL_S[k]
      m.visible = !reduzir && dt >= 0 && dt <= dur
      uniforms.uRaio.value = 0.06 + 0.94 * easeOutCubic(span(dt, 0, dur))
      uniforms.uForca.value = Math.pow(1 - span(dt, 0, dur), 1.5) * (k === 3 ? 1.6 : 0.9 + 0.25 * k)
      uniforms.uTempo.value = tempo
    })
    brilhoDoGolpe.visible = e.brasa > 0.002 && e.forja > 0
    uBrilhoDoGolpe.uForca.value = 1.1 * e.brasa
    const dtEstouro = t - R.estouro
    const forcaDaDescarga = reduzir ? 0 : 1.4 * (dtEstouro < 0 ? 0 : dtEstouro < 0.012 ? dtEstouro / 0.012 : Math.exp((-(dtEstouro - 0.012) * 4) / 0.4))
    descarga.visible = forcaDaDescarga > 0.002
    uDescarga.uForca.value = forcaDaDescarga
    ondaDoEstouro.visible = e.ondaDoEstouro > 0
    uOndaDoEstouro.uRaio.value = 0.04 + 0.92 * easeOutCubic(e.ondaDoEstouro)
    uOndaDoEstouro.uForca.value = Math.pow(1 - e.ondaDoEstouro, 2) * 1.2
    ondaDaIgnicao.visible = e.ondaDaIgnicao > 0
    uOndaDaIgnicao.uRaio.value = 0.04 + 0.92 * easeOutCubic(e.ondaDaIgnicao)
    uOndaDaIgnicao.uForca.value = Math.pow(1 - e.ondaDaIgnicao, 2) * 0.9

    // O fogo que toma a tela.
    fogoTela.visible = e.cobertura > 0
    uFogoTela.uCobertura.value = e.cobertura
    uFogoTela.uFrente.value = frenteDoFogo(e.cobertura)
    uFogoTela.uTempo.value = tempo

    claraoDeTela.visible = e.clarao > 0.002
    uTela.uForca.value = e.clarao * 0.6
    uTela.uCor.value.set(0.8 + 0.2 * e.claraoQuente, 0.62 - 0.12 * e.claraoQuente, 1.0 - 0.84 * e.claraoQuente)

    // Impact frame: só silhuetas, em preto e branco; as luzes que não são silhueta somem. No quadro B
    // entram as cópias de contorno e as linhas de velocidade.
    impacto.value = e.impacto
    const emImpacto = e.impacto > 0
    if (emImpacto) for (const luz of soLuz) luz.visible = false
    for (const copia of contornos) copia.visible = e.impacto === 2
    linhas.visible = e.impacto === 2

    atualizarRaios(t, emImpacto ? RAIOS_NO_IMPACTO : 1)
    if (!reduzir) atualizarFagulhas(t, emImpacto ? FAGULHAS_NO_IMPACTO : 1)

    // O tremor da câmera vale também nos impact frames.
    const tremor = e.tremor
    camera.position.set(tremor * ruido1(t * 31 + 3), tremor * 0.8 * ruido1(t * 29 + 91), distancia)
    camera.rotation.z = tremor * 0.25 * ruido1(t * 23 + 7)
    uLinhas.uCentro.value.set(0, 0)
    uLinhas.uSemente.value = 0
    if (linhas.visible) {
      // As linhas convergem para o ponto do impacto como ele está na tela agora (com o tremor).
      const golpe = IMPACTOS[e.qualImpacto]
      const [px, py] = golpe.onde === 'golpe' ? PONTOS_DA_FORJA.golpe : PONTOS_DA_FORJA.cruz
      camera.updateMatrixWorld()
      pontoDoImpacto.set(px, py, 0).applyMatrix4(camera.matrixWorldInverse)
      const meiaAltura = Math.max(1e-3, -pontoDoImpacto.z) * TAN_MEIO_FOV
      uLinhas.uCentro.value.set(pontoDoImpacto.x / meiaAltura, pontoDoImpacto.y / meiaAltura)
      uLinhas.uSemente.value = 7.3 * (e.qualImpacto + 1) + 3.1 * Math.floor((t - golpe.quando - golpe.branco) / TROCA_DAS_LINHAS_S)
    }
    return { fade: e.fade }
  }

  function ajustarTela(novoAspecto: number) {
    const a = Math.max(0.2, novoAspecto)
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, MEIA_LARGURA_DA_VISTA / (TAN_MEIO_FOV * a))
    camera.aspect = a
    camera.updateProjectionMatrix()
    camera.position.z = distancia
    // O fogo da tela: um quadro que cobre a tela com folga; a frente é medida em meias-alturas.
    fogoTela.scale.set(2 * TAN_MEIO_FOV * a * 1.15, 2 * TAN_MEIO_FOV * 1.15, 1)
    uFogoTela.uEscala.value.set(a * 1.15, 1.15)
    claraoDeTela.scale.set(2 * TAN_MEIO_FOV * a * 1.2, 2 * TAN_MEIO_FOV * 1.2, 1)
    linhas.scale.set(2 * TAN_MEIO_FOV * a * 1.2, 2 * TAN_MEIO_FOV * 1.2, 1)
    uLinhas.uEscala.value.set(a * 1.2, 1.2)
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => criarSomDaForja(kit, reduzir), descartar }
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
 * `t` (a mesma cautela das cenas do dragão e da katana: cancelScheduledValues
 * apagava essa rampa e o som caía de uma vez, com clique).
 */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/** Oficina de pedra (cauda curta) feita de ruído que cai. */
function respostaDaSala(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 29 : 31)
    const dados = buffer.getChannelData(canal)
    for (let i = 0; i < n; i++) dados[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 4)
  }
  return buffer
}

/**
 * Grãos de estalo de fogo sintetizados uma vez, em JS (como os do dragão e da
 * katana): ruído com passa-alta de um polo, ataque linear de 3 ms e queda até
 * -60 dB terminando em zero. Tocar um buffer pronto não precisa de automação.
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
 * Grãos de arco elétrico (o "zzt" dos raios), sintetizados uma vez em JS: um
 * dente de serra de banda limitada (5 harmônicos, sem degrau) que despenca de
 * `de` a `para` Hz, mais rajadas de chiado agudo (cada uma com ataque de 1,5 ms,
 * nunca um degrau) que rareiam. Ataque linear de 3 ms e fim em zero.
 */
function graosDeArco(ctx: BaseAudioContext, rnd: () => number, variantes: readonly (readonly [duracao: number, de: number, para: number, rajadas: number])[]): AudioBuffer[] {
  const taxa = ctx.sampleRate
  return variantes.map(([duracao, de, para, rajadas]) => {
    const n = Math.ceil(duracao * taxa)
    const buffer = ctx.createBuffer(1, n, taxa)
    const d = buffer.getChannelData(0)
    const quando = Array.from({ length: rajadas }, () => Math.pow(rnd(), 1.6) * duracao * 0.8)
    const forcas = quando.map(() => 0.5 + 0.5 * rnd())
    const k = Math.exp((-2 * Math.PI * 2200) / taxa)
    let fase = 0
    let anterior = 0
    let alto = 0
    let maior = 0
    for (let i = 0; i < n; i++) {
      const t = i / taxa
      const u = t / duracao
      const f = de * Math.pow(para / de, Math.min(1, u * 1.6))
      fase += (2 * Math.PI * f) / taxa
      let serra = 0
      for (let h = 1; h <= 5; h++) serra += Math.sin(h * fase) / h
      const zzt = serra * Math.exp(-u * 4.5) * 0.5
      const x = rnd() * 2 - 1
      alto = k * (alto + x - anterior)
      anterior = x
      let rajada = 0
      for (let j = 0; j < quando.length; j++) {
        const dt = t - quando[j]
        if (dt > 0 && dt < 0.03) rajada += forcas[j] * (dt < 0.0015 ? dt / 0.0015 : Math.exp(-(dt - 0.0015) / 0.005))
      }
      d[i] = (zzt + alto * (0.25 * Math.exp(-u * 3) + 1.4 * rajada)) * Math.min(1, t / 0.003) * Math.min(1, (n - 1 - i) / 64)
      maior = Math.max(maior, Math.abs(d[i]))
    }
    for (let i = 0; i < n; i++) d[i] /= maior || 1
    return buffer
  })
}

/**
 * Uma rodada de som: tudo o que toca entre um começo e o próximo `reiniciar`
 * passa pela `saida` dela (seco e sala juntos), que é o que apaga no fim e o
 * que cala no reinício.
 */
interface Rodada {
  saida: GainNode
  seco: GainNode
  sala: ConvolverNode
  fontes: AudioScheduledSourceNode[]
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
function panorama(s: Som, pan: number): StereoPannerNode {
  const p = s.ctx.createStereoPanner()
  p.pan.value = pan
  p.connect(s.r.seco)
  p.connect(s.r.sala)
  return p
}

/** Fundo escuro: vento grave e um sub que segura tudo até o fim. */
function ambiente(s: Som, a: number, duracao: number, forca: number) {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.18 * forca, a + 0.5)
  g.connect(s.r.seco)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'lowpass', 220, 0.6)], g, true)
  const sub = oscilador(s, 46)
  const gs = ctx.createGain()
  gs.gain.value = 0.18
  sub.connect(gs)
  gs.connect(g)
  comecar(s, sub, a, a + duracao)
}

/**
 * O zumbido elétrico que sobe entre os golpes: duas serras graves em quinta,
 * picadas por um tremolo de rede (a 50 Hz, o "bzzz" de transformador), que
 * sobem de tom e de volume degrau a degrau a cada golpe (rampas, nunca saltos)
 * e somem embaixo do estouro.
 */
function zumbidoEletrico(s: Som, a: number, t: number, forca: number) {
  const { ctx } = s
  const G = TODOS_OS_GOLPES
  const em = (x: number) => a + Math.max(0.01, x - t)
  const NIVEIS = [0.05, 0.09, 0.14, 0.2]
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  for (let k = 0; k < G.length; k++) if (G[k] > t + 0.01) g.gain.exponentialRampToValueAtTime(NIVEIS[k] * forca, em(G[k]))
  g.gain.exponentialRampToValueAtTime(0.0001, em(G[3] + 0.08))
  const fim = em(G[3] + 0.12)
  const trem = ctx.createGain()
  trem.gain.value = 0.6
  const lfo = oscilador(s, 50)
  const fundoDoLfo = ctx.createGain()
  fundoDoLfo.gain.value = 0.4
  lfo.connect(fundoDoLfo)
  fundoDoLfo.connect(trem.gain)
  trem.connect(filtro(ctx, 'highpass', 90)).connect(filtro(ctx, 'lowpass', 1800, 0.8)).connect(g)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  comecar(s, lfo, a, fim)
  for (const [razao, volume] of [
    [1, 0.5],
    [1.5, 0.3],
    [2.004, 0.18],
  ] as const) {
    const osc = oscilador(s, 98 * razao, 'sawtooth')
    osc.frequency.setValueAtTime(98 * razao, a)
    osc.frequency.exponentialRampToValueAtTime(98 * razao * 1.35, em(G[3]))
    const v = ctx.createGain()
    v.gain.value = volume
    osc.connect(v)
    v.connect(trem)
    comecar(s, osc, a, fim)
  }
}

/** Parciais inarmônicos de uma bigorna pesada (o "clang"); a segunda cópia vem 1,2% acima e as duas batem. */
const PARCIAIS_DA_BIGORNA: readonly [frequencia: number, volume: number, queda: number][] = [
  [510, 0.2, 1.1],
  [748, 0.16, 0.95],
  [1062, 0.15, 1.25],
  [1431, 0.12, 0.85],
  [1987, 0.09, 0.65],
  [2694, 0.06, 0.5],
  [3580, 0.04, 0.35],
]

/** O golpe: estalo do contato, o clang da bigorna e a batida grave do martelo pesado. */
function clang(s: Som, a: number, forca: number, afinacao: number) {
  const { ctx } = s
  const estalo = ctx.createGain()
  envelope(estalo, a, 0.85 * forca, 0.001, 0.035)
  estalo.connect(s.r.seco)
  ruidoFiltrado(s, a, 0.06, [filtro(ctx, 'highpass', 2200)], estalo)
  for (const [desvio, pan] of [
    [1, -0.15],
    [1.012, 0.15],
  ] as const) {
    const p = panorama(s, pan)
    for (const [frequencia, volume, queda] of PARCIAIS_DA_BIGORNA) {
      const osc = oscilador(s, frequencia * desvio * afinacao)
      const g = ctx.createGain()
      envelope(g, a, volume * forca * 0.7, 0.002, queda)
      osc.connect(g)
      g.connect(p)
      comecar(s, osc, a, a + queda + 0.06)
    }
  }
  // A batida: seno que despenca e um baque de ruído abafado.
  const baque = oscilador(s, 150 * afinacao)
  baque.frequency.setValueAtTime(150 * afinacao, a)
  baque.frequency.exponentialRampToValueAtTime(44, a + 0.3)
  const gb = ctx.createGain()
  envelope(gb, a, 0.75 * forca, 0.003, 0.4)
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.46)
  const grave = ctx.createGain()
  envelope(grave, a, 0.5 * forca, 0.002, 0.16)
  grave.connect(s.r.seco)
  ruidoFiltrado(s, a, 0.22, [filtro(ctx, 'lowpass', 240)], grave)
}

/** Um grão pronto (arco elétrico ou estalo de fogo), de um lado ou do outro. */
function grao(s: Som, a: number, buffer: AudioBuffer, forca: number, pan: number) {
  const { ctx } = s
  const fonte = ctx.createBufferSource()
  fonte.buffer = buffer
  const g = ctx.createGain()
  g.gain.value = forca
  fonte.connect(g)
  g.connect(panorama(s, pan))
  comecar(s, fonte, a, a + buffer.duration + 0.01)
}

/**
 * O estouro do raio roxo: o estalo seco do trovão (ruído agudo curto), o
 * estrondo grave que despenca, o rugido da descarga (ruído em banda que varre
 * para baixo) e um chiado elétrico longo que some.
 */
function descargaDoRaio(s: Som, a: number, forca: number) {
  const { ctx } = s
  const estalo = ctx.createGain()
  envelope(estalo, a, 1.0 * forca, 0.002, 0.12)
  estalo.connect(s.r.seco)
  estalo.connect(s.r.sala)
  ruidoFiltrado(s, a, 0.16, [filtro(ctx, 'highpass', 900)], estalo)
  const banda = filtro(ctx, 'bandpass', 3200, 0.9)
  banda.frequency.setValueAtTime(3200, a)
  banda.frequency.exponentialRampToValueAtTime(380, a + 0.7)
  const rugido = ctx.createGain()
  envelope(rugido, a, 0.8 * forca, 0.01, 0.9)
  rugido.connect(s.r.seco)
  rugido.connect(s.r.sala)
  ruidoFiltrado(s, a, 0.95, [banda], rugido)
  const boom = oscilador(s, 72)
  boom.frequency.setValueAtTime(72, a)
  boom.frequency.exponentialRampToValueAtTime(26, a + 0.9)
  const gb = ctx.createGain()
  envelope(gb, a, 1.0 * forca, 0.006, 1.1)
  boom.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, boom, a, a + 1.15)
  const chiado = ctx.createGain()
  envelope(chiado, a + 0.03, 0.22 * forca, 0.02, 0.8)
  chiado.connect(panorama(s, 0))
  ruidoFiltrado(s, a + 0.03, 0.88, [filtro(ctx, 'bandpass', 5400, 1.4)], chiado)
}

/** A bandana surgindo: um sopro que sobe, abrindo, e apaga antes da ignição. */
function surgeDaBandana(s: Som, a: number, forca: number) {
  const { ctx } = s
  const banda = filtro(ctx, 'bandpass', 500, 0.9)
  banda.frequency.setValueAtTime(500, a)
  banda.frequency.exponentialRampToValueAtTime(2200, a + 0.45)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.14 * forca, a + 0.42)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 0.56)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, 0.6, [banda], g)
}

/** A ignição: whoomp de ruído que abre e fecha, baque grave que despenca e um sub. */
function whoomp(s: Som, a: number, forca: number) {
  const { ctx } = s
  const passa = filtro(ctx, 'lowpass', 180, 0.9)
  passa.frequency.setValueAtTime(180, a)
  passa.frequency.exponentialRampToValueAtTime(2800, a + 0.1)
  passa.frequency.exponentialRampToValueAtTime(500, a + 1.0)
  const g = ctx.createGain()
  envelope(g, a, 1.0 * forca, 0.04, 1.0)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, 1.1, [passa], g)
  const baque = oscilador(s, 100)
  baque.frequency.setValueAtTime(100, a)
  baque.frequency.exponentialRampToValueAtTime(32, a + 0.55)
  const gb = ctx.createGain()
  envelope(gb, a, 0.85 * forca, 0.008, 0.85)
  baque.connect(gb)
  gb.connect(s.r.seco)
  comecar(s, baque, a, a + 0.9)
}

/**
 * O rugido do fogo: ruído grave em laço que entra no estouro, cresce enquanto
 * o fogo toma a tela (o passa-baixa abre) e decai em rampa até quase nada em
 * `ate`. Rampas exponenciais do começo ao fim, sem corte.
 */
function rugidoDoFogo(s: Som, a: number, t: number, ate: number, forca: number) {
  const { ctx } = s
  const R = ROTEIRO_DA_FORJA
  const em = (x: number) => a + Math.max(0.02, x - t)
  const pico = Math.min(em(R.coberturaFim - 0.3), ate - 0.2)
  const passa = filtro(ctx, 'lowpass', 600, 0.7)
  passa.frequency.setValueAtTime(600, a)
  passa.frequency.exponentialRampToValueAtTime(2400, pico)
  passa.frequency.exponentialRampToValueAtTime(800, ate)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(0.4 * forca, Math.min(pico - 0.05, a + 0.12))
  g.gain.exponentialRampToValueAtTime(0.26 * forca, Math.min(pico - 0.02, em(R.ignicaoFim)))
  g.gain.exponentialRampToValueAtTime(0.55 * forca, pico)
  g.gain.exponentialRampToValueAtTime(0.0008, ate)
  g.connect(s.r.seco)
  g.connect(s.r.sala)
  ruidoFiltrado(s, a, ate - a + 0.05, [passa], g, true)
  const chiado = ctx.createGain()
  chiado.gain.value = 0.12
  chiado.connect(g)
  ruidoFiltrado(s, a, ate - a + 0.05, [filtro(ctx, 'bandpass', 2600, 0.9)], chiado, true)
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
/** Volume antes do limitador: com 0,4 o pico verdadeiro ficava em -1,2 dBTP e com 0,35 em -1,52 (justo demais); o teto é -1,5. */
const VOLUME_DO_MESTRE = 0.32
/** O som some um pouco antes do fim, para nada sobrar no último quadro. */
const FOLGA_DO_FIM_S = 0.05

function criarSomDaForja(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const R = ROTEIRO_DA_FORJA
  const G = TODOS_OS_GOLPES
  // Limitador na saída: o clang, o estouro e a ignição somam no mesmo instante.
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -9
  limitador.knee.value = 4
  limitador.ratio.value = 12
  limitador.attack.value = 0.002
  limitador.release.value = 0.2
  limitador.connect(kitDoMotor.destino)
  const mestre = ctx.createGain()
  mestre.gain.value = VOLUME_DO_MESTRE
  mestre.connect(limitador)
  const sala = respostaDaSala(ctx, 1.0)

  function novaRodada(): Rodada {
    const saida = ctx.createGain()
    saida.connect(mestre)
    const seco = ctx.createGain()
    seco.connect(saida)
    const convolver = ctx.createConvolver()
    convolver.buffer = sala
    const volta = ctx.createGain()
    volta.gain.value = 0.24
    convolver.connect(volta)
    volta.connect(saida)
    return { saida, seco, sala: convolver, fontes: [] }
  }
  const s: Som = { ctx, r: novaRodada(), ruido: kitDoMotor.ruido }
  const restante = (t: number) => Math.max(0.05, R.fim - FOLGA_DO_FIM_S - t)

  const rnd = semente(719)
  const arcos = graosDeArco(ctx, semente(733), [
    [0.09, 1400, 420, 3],
    [0.13, 1100, 300, 4],
    [0.18, 900, 220, 6],
  ])
  const arcoGrande = graosDeArco(ctx, semente(739), [[0.42, 700, 110, 12]])[0]
  const estalos = graosDeEstalo(ctx, semente(743), [0.2, 0.45, 0.7])
  const forca = reduzir ? 0.5 : 1
  const pistas: Pista[] = [
    { nome: 'ambiente', quando: 0, ate: R.ignicao, tocar: (a, t) => ambiente(s, a, restante(t) + 0.1, 1) },
    { nome: 'zumbido', quando: R.arcosInicio, ate: G[2], tocar: (a, t) => zumbidoEletrico(s, a, t, reduzir ? 0.5 : 1) },
    ...G.slice(0, 3).map(
      (g, k): Pista => ({
        nome: `golpe-${k}`,
        quando: g,
        ate: g + JANELA_DA_PISTA_S,
        tocar: (a) => {
          clang(s, a, (0.75 + 0.12 * k) * forca, 1 - 0.03 * k)
          grao(s, a + 0.004, arcos[k], (0.3 + 0.12 * k) * forca, (k - 1) * 0.3)
        },
      }),
    ),
    {
      nome: 'estouro',
      quando: R.estouro,
      ate: R.estouro + JANELA_DA_PISTA_S,
      tocar: (a) => {
        clang(s, a, 1.0 * forca, 0.92)
        grao(s, a + 0.003, arcoGrande, 0.75 * forca, 0)
        descargaDoRaio(s, a, forca)
      },
    },
    { nome: 'bandana', quando: R.bandanaInicio, ate: R.bandanaInicio + JANELA_DA_PISTA_S, tocar: (a) => surgeDaBandana(s, a, forca) },
    { nome: 'ignicao', quando: R.ignicao, ate: R.ignicao + JANELA_DA_PISTA_S, tocar: (a) => whoomp(s, a, forca) },
    { nome: 'fogo', quando: R.ignicao, ate: R.coberturaFim, tocar: (a, t) => rugidoDoFogo(s, a, t, a + restante(t), reduzir ? 0.6 : 1) },
    {
      nome: 'apaga',
      quando: R.coberturaFim,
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
  // Arcos elétricos: os que rastejam pela bigorna, os residuais da bandana e o crepitar elétrico dentro do fogo.
  const arcosNoRoteiro = RAIOS.filter((r) => r.inicio < R.ignicao + 0.1 && r.comprimento < 1.2 && r.x !== PONTOS_DA_FORJA.golpe[0])
  arcosNoRoteiro.forEach((r, i) => {
    const b = arcos[i % 2]
    pistas.push({ nome: `arco-${i}`, quando: r.inicio, ate: r.inicio + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, b, 0.12 * r.forca * forca, Math.max(-0.8, Math.min(0.8, r.x / 3))) })
  })
  for (let i = 0; i < 8; i++) {
    const quando = R.ignicao + 0.02 + easeInQuad((i + rnd()) / 8) * 0.3
    pistas.push({ nome: `ignicao-arco-${i}`, quando, ate: quando + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, arcos[i % 3], (0.22 + 0.1 * rnd()) * forca, (rnd() * 2 - 1) * 0.6) })
  }
  // O fogo crepita até perto do fim: estalos de fogo e, de vez em quando, um arco roxo.
  for (let i = 0; i < 22; i++) {
    const quando = R.ignicao + 0.3 + (i / 22) * (R.coberturaFim - R.ignicao - 0.35) + rnd() * 0.04
    const eletrico = i % 3 === 1
    const b = eletrico ? arcos[i % 2] : estalos[Math.floor(rnd() * estalos.length) % estalos.length]
    const v = (eletrico ? 0.1 : 0.12 + 0.12 * rnd()) * forca
    const pan = (rnd() * 2 - 1) * 0.7
    pistas.push({ nome: `crepita-${i}`, quando, ate: quando + JANELA_DA_PISTA_S, tocar: (a) => grao(s, a, b, v, pan) })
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

const criar: CriarCena = criarCenaForjaBandana
export default criar

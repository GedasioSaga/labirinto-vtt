import { empacotar, fbm, gradiente, hash, limitar01, luz, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { cerda, criarMapa, lerMapa, rebite, type Mapa, type MarcaDoRebite } from './tintaDeChapa'

/**
 * CHAPA CURVA COR DE VINHO: a pele de um domo de ferro, que serve de piso de salão redondo e de telhado visto de cima.
 * Vinho muito escuro, em GOMOS largos (três casas, e dois de duas e meia: domo velho não tem dois gomos iguais), cada
 * gomo em chapas compridas com a emenda de topo desencontrada da do vizinho.
 *
 * A emenda é de TOPO: uma fresta fina, a chapa de cá com a beira na luz e a de lá com a beira na sombra, e DUAS FIADAS
 * de rebites pequenos, uma de cada lado, da cor da chapa (de perto contam a costura; de longe somem, não viram
 * pontilhado). A chapa é abaulada: clareia antes do meio e cai para a direita. O BRILHO é comprido, macio e
 * atravessado, sempre subindo para a direita (a luz vem de cima à esquerda), e em cada chapa passa noutra altura e um
 * pouco mais ou menos deitado: lê como reflexo de metal curvo e nunca vira faixa que atravessa o mapa. A pincelada
 * corre com ele. Da emenda de cima a água escorreu e deixou uns poucos riscos foscos, mais escuros, para baixo.
 *
 * Diferente da Chapa remendada (placas de todo tamanho, ferrugem) e do Chão de metal (cinza e plano).
 */

const CASAS = 8
const MEIAS = CASAS * 2
const SEMENTE = 16430

/**
 * O ladrilho inteiro anda este tanto (casas): a borda dele cai na sombra ao lado da emenda, e não na fresta. São dois
 * pixels, e a emenda continua em cima da grade.
 */
const ANDA = 0.04

/** Os gomos: onde começam, a largura e em que altura cada chapa emenda na de baixo, em casas. Somam o ladrilho. */
interface Gomo {
  readonly x: number
  readonly w: number
  readonly emendas: readonly number[]
}
const GOMOS: readonly Gomo[] = [
  { x: 0, w: 3, emendas: [1.5, 5] },
  { x: 3, w: 2.5, emendas: [3, 7.5] },
  { x: 5.5, w: 2.5, emendas: [0.5, 5.5] },
]
const GOMO_DA_MEIA_CASA: readonly number[] = Array.from({ length: MEIAS }, (_, i) => GOMOS.findIndex((g) => i / 2 >= g.x && i / 2 < g.x + g.w))

/** Os tons das chapas: do vinho quase preto ao vinho gasto. */
const TONS: readonly Rgb[] = [rgb('#40232d'), rgb('#462731'), rgb('#3a202a'), rgb('#472933'), rgb('#3d222e'), rgb('#43252d')]
/** Para onde a mancha larga puxa a chapa: o roxo fundo da sombra e o vinho quente. */
const FRIA: Rgb = rgb('#3b2638')
const QUENTE: Rgb = rgb('#4e2930')
/** O brilho comprido, a tinta clara esfregada, o escorrido fosco e a fresta. */
const BRILHO: Rgb = rgb('#7d4e5d')
const RASPADA: Rgb = rgb('#83606c')
const ESCORRIDA: Rgb = rgb('#2a171c')
const JUNTA: Rgb = rgb('#1a0f13')

/** A linha da emenda treme um pouco: o quanto, em casas, e quantas vezes por ladrilho. */
const TREMOR = { quanto: 0.014, vezes: 26 } as const
/** A emenda de topo, em casas a partir dela: a fresta, o fio aceso da chapa de cá e o escuro da de lá. */
const EMENDA = { fio: 0.004, fim: 0.017, forca: 0.9, clara: 0.042, acende: 0.55, escura: 0.12, apaga: 0.27 } as const
/** As duas fiadas de rebites: a distância da emenda, quantos por casa, o raio e a borda; a fração que caiu. */
const REBITE = { recuo: 0.105, porCasa: 3.5, raio: 0.034, macio: 0.012, abaulado: 0.95, falta: 0.04 } as const
/** O abaulado da chapa: onde clareia (fração da largura) e quanto. */
const CURVA = { alto: 0.3, claro: 0.07, cai: 0.11 } as const
/** O brilho atravessado, em casas: até onde sobe e até onde desce do meio dele, e o quanto cobre. */
const REFLEXO = { sobe: 0.42, desce: 0.95, forca: 0.56 } as const
/** O escorrido: quantos fios por casa, até onde desce e a força. */
const ESCORRIDO = { porCasa: 8.5, ate: 2.4, forca: 0.36 } as const

interface Chapa {
  readonly tom: Rgb
  /** Por onde o brilho passa (casas abaixo da emenda, no meio da chapa) e quanto ele deita. */
  readonly passa: number
  readonly deita: number
  readonly cosseno: number
  readonly seno: number
  readonly sorte: number
}

function naVolta(t: number): number {
  return t - Math.floor(t)
}
function dentroDoLadrilho(t: number): number {
  return t - Math.floor(t / CASAS) * CASAS
}

/** As chapas, por gomo e emenda de cima: duas por gomo. */
const CHAPAS: readonly Chapa[] = GOMOS.flatMap((g, i) => g.emendas.map((emenda, j) => {
  const k = i * 2 + j
  const altura = dentroDoLadrilho(g.emendas[(j + 1) % g.emendas.length] - emenda)
  const deita = -0.22 - 0.36 * hash(k, 3, SEMENTE)
  // A pincelada corre com o brilho, um pouco torta para ele.
  const torto = deita + (hash(k, 2, SEMENTE) - 0.5) * 0.16
  const n = Math.sqrt(1 + torto * torto)
  return {
    tom: TONS[(k * 5 + 1) % TONS.length],
    passa: altura * (0.28 + 0.44 * hash(k, 1, SEMENTE)),
    deita,
    cosseno: 1 / n,
    seno: torto / n,
    sorte: hash(k, 4, SEMENTE),
  }
}))

let campos: { readonly mancha: Mapa; readonly nodoa: Mapa; readonly tremorX: Mapa; readonly tremorY: Mapa } | null = null
/** Os campos largos do ladrilho, tabelados na primeira vez: a mancha da tinta, a nódoa miúda e o tremor da emenda. */
function osCampos(): NonNullable<typeof campos> {
  campos ??= {
    mancha: criarMapa(64, (u, v) => fbm(u, v, 5, 2, SEMENTE + 20)),
    nodoa: criarMapa(256, (u, v) => fbm(u, v, 30, 2, SEMENTE + 3)),
    tremorX: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 1) * TREMOR.quanto),
    tremorY: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 2) * TREMOR.quanto),
  }
  return campos
}

const marca: MarcaDoRebite = { cabeca: 0, luz: 0 }

/** A cor da chapa de vinho no ponto (u, v) do ladrilho. */
export function texturaChapaVinho(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const { mancha, nodoa, tremorX, tremorY } = osCampos()
  const x = dentroDoLadrilho(uu * CASAS - ANDA + lerMapa(tremorX, uu, vv))
  const y = vv * CASAS + lerMapa(tremorY, uu, vv)
  const larga = lerMapa(mancha, uu, vv)
  const torta = lerMapa(nodoa, uu, vv)

  // Em que gomo e em que chapa o ponto cai.
  const gomo = GOMO_DA_MEIA_CASA[Math.floor(x * 2) & (MEIAS - 1)]
  const g = GOMOS[gomo]
  const lx = x - g.x
  const abaixoDaPrimeira = dentroDoLadrilho(y - g.emendas[0])
  const primeira = dentroDoLadrilho(g.emendas[1] - g.emendas[0])
  const naPrimeira = abaixoDaPrimeira < primeira
  const ly = naPrimeira ? abaixoDaPrimeira : abaixoDaPrimeira - primeira
  const altura = naPrimeira ? primeira : CASAS - primeira
  const chapa = CHAPAS[gomo * 2 + (naPrimeira ? 0 : 1)]

  // A distância até a emenda em pé e até a deitada, com sinal: positiva logo depois dela (à direita, embaixo).
  const daEmPe = lx < g.w / 2 ? lx : lx - g.w
  const daDeitada = ly < altura / 2 ? ly : ly - altura

  // A tinta: a mancha, a pincelada e o abaulado da chapa.
  const grossa = cerda(lx, ly, chapa.cosseno, chapa.seno, 0.7, 3.6, chapa.sorte, SEMENTE + 4)
  const fina = cerda(lx, ly, chapa.cosseno, chapa.seno, 2.4, 13, chapa.sorte, SEMENTE + 5)
  const t = lx / g.w
  let k = larga * 0.16 + grossa * 0.13 + fina * 0.08 + torta * 0.05
  k += CURVA.claro * passoSuave(0.42, 0, Math.abs(t - CURVA.alto)) - CURVA.cai * passoSuave(0.45, 1, t) - 0.07 * (ly / altura - 0.4)
  let c = larga > 0 ? misturar(chapa.tom, FRIA, passoSuave(0, 0.5, larga) * 0.75) : misturar(chapa.tom, QUENTE, passoSuave(0, -0.5, larga) * 0.7)

  // O brilho comprido e atravessado, desfiado pela pincelada; morre para a direita, onde a chapa vira.
  const abaixo = ly - chapa.passa - (lx - g.w / 2) * chapa.deita + grossa * 0.3
  if (abaixo > -REFLEXO.sobe && abaixo < REFLEXO.desce) {
    const naFaixa = abaixo < 0 ? passoSuave(-REFLEXO.sobe, 0, abaixo) : passoSuave(REFLEXO.desce, 0, abaixo)
    c = misturar(c, BRILHO, naFaixa * limitar01(1.12 - t * 0.75) * limitar01(0.72 + larga * 0.7 + fina * 0.7) * REFLEXO.forca)
  }
  const seca = passoSuave(0.3, 1, grossa * 0.5 + fina * 0.7 + torta * 0.5 + 0.08)
  if (seca > 0) c = misturar(c, RASPADA, seca * 0.24)

  if (ly < ESCORRIDO.ate) {
    const fio = gradiente(lx * ESCORRIDO.porCasa + chapa.sorte * 59, ly * 0.3 + chapa.sorte * 31, 64, SEMENTE + 7)
    const comprimento = 0.2 + Math.max(0, fio - 0.1) * 5
    const escorre = passoSuave(0.14, 0.42, fio) * passoSuave(comprimento, 0, ly)
    if (escorre > 0) c = misturar(c, ESCORRIDA, escorre * ESCORRIDO.forca)
  }

  // A emenda mais perto: sujeira em volta, a beira desta chapa acesa ou apagada, e a fresta.
  const longeDaEmPe = Math.abs(daEmPe)
  const longeDaDeitada = Math.abs(daDeitada)
  const borda = Math.min(longeDaEmPe, longeDaDeitada)
  if (borda < 0.34) k -= 0.1 * passoSuave(0.34, 0.02, borda)
  if (daEmPe > 0 && daEmPe < EMENDA.clara) c = misturar(c, RASPADA, passoSuave(EMENDA.clara, EMENDA.clara * 0.45, daEmPe) * limitar01(0.7 + torta * 1.2) * EMENDA.acende * 0.8)
  if (daDeitada > 0 && daDeitada < EMENDA.clara) c = misturar(c, RASPADA, passoSuave(EMENDA.clara, EMENDA.clara * 0.45, daDeitada) * limitar01(0.7 + torta * 1.2) * EMENDA.acende)
  if (daEmPe < 0) k -= EMENDA.apaga * 0.85 * passoSuave(EMENDA.escura, 0, longeDaEmPe)
  if (daDeitada < 0) k -= EMENDA.apaga * passoSuave(EMENDA.escura, 0, longeDaDeitada)

  // As fiadas: a da emenda em pé corre inteira; a da deitada para antes de bater nela.
  if (longeDaEmPe < REBITE.recuo + REBITE.raio * 1.8) k += doRebite(longeDaEmPe - REBITE.recuo, daEmPe < 0, y, gomo * 2 + (daEmPe < 0 ? 1 : 0))
  else if (longeDaDeitada < REBITE.recuo + REBITE.raio * 1.8 && longeDaEmPe > REBITE.recuo * 2.2) k += doRebite(longeDaDeitada - REBITE.recuo, daDeitada < 0, lx, 8 + gomo * 4 + (naPrimeira ? 0 : 2) + (daDeitada < 0 ? 1 : 0))

  c = luz(c, k)
  if (borda < EMENDA.fim) c = misturar(c, JUNTA, passoSuave(EMENDA.fim, EMENDA.fio, borda) * EMENDA.forca)
  return empacotar(c)
}

/**
 * A fiada de rebites ao longo de uma emenda: o quanto a luz muda no ponto. `fora` é a distância até o eixo da fiada,
 * `ao` corre com a emenda; as duas fiadas da mesma emenda andam desencontradas de meio passo.
 */
function doRebite(fora: number, antes: boolean, ao: number, fiada: number): number {
  const andado = ao * REBITE.porCasa + (antes ? 0.5 : 0)
  const qual = Math.floor(andado)
  const porLadrilho = CASAS * REBITE.porCasa
  const sorteio = hash(((qual % porLadrilho) + porLadrilho) % porLadrilho, fiada, SEMENTE + 6)
  const dAo = (andado - qual - 0.5 + (sorteio - 0.5) * 0.14) / REBITE.porCasa
  if (sorteio < REBITE.falta) return -0.55 * passoSuave(REBITE.raio, REBITE.raio * 0.5, Math.sqrt(dAo * dAo + fora * fora))
  // A luz vem da diagonal: na fiada deitada e na em pé o rebite acende do mesmo lado.
  rebite(antes ? -fora : fora, dAo, REBITE.raio, REBITE.macio, REBITE.abaulado, marca)
  return marca.luz * 0.5 + marca.cabeca * 0.05
}

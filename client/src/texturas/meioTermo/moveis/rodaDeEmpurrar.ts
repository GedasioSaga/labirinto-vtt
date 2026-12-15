/**
 * RODA DE EMPURRAR (14/12/2026, as máquinas pesadas da oficina). O cabrestante que gente presa faz girar a pé: o
 * EIXO de ferro em pé, de 1,6 casa de grossura, com o colar das tomadas, o tampo chanfrado, oito parafusos e a porca
 * quadrada no alto; no pé dele a COROA dentada de 24 dentes, sobre a chapa oitavada aparafusada no piso. Do colar saem
 * OITO BARRAS de madeira em raio, de 3,2 casas por 0,35, com a virola de ferro no pé, a cinta do olhal e a ponta polida
 * pelas mãos; de cada olhal pende uma CORRENTE que acaba num par de ALGEMAS abertas no chão. Em volta, a TRILHA de
 * chão batido escuro e opaco, de 1,2 casa de largura, com as pegadas em cova e os riscos claros de calcanhar de quem anda
 * empurrando. A madeira tem escala própria, marrom (sem a tinta rosada da forja, que a deixava com cara de cano), e a
 * coroa sai clara contra a chapa funda.
 *
 * VERSÕES: `parada` (a primeira, aqui): as correntes caídas, cada uma para um lado; `girando`
 * (`versoes/rodaDeEmpurrarVersoes.ts`): as correntes arrastadas para trás, todas no mesmo rumo, e as pegadas frescas;
 * `partida`: duas barras quebradas (uma no meio, outra rente ao colar, com os pedaços caídos no chão), a coroa rachada
 * com dois dentes faltando, uma corrente solta no chão e lascas espalhadas. MATERIAIS: `barras` (a madeira) e `eixo` (o
 * ferro do eixo, da coroa e da chapa do pé); as correntes, as algemas, as virolas e as cintas são sempre de ferro.
 *
 * A QUE GIRA: na `girando`, a tela gira por cima da parte fixa (trilha, chapa e eixo, `montarRodaDeEmpurrarGirandoFixa`)
 * a coroa, as barras e as correntes (`montarRodaDeEmpurrarQueMexe`), em volta do meio da pegada. O eixo fica na parte
 * fixa: redondo, ele não muda girando, e a luz dele fica no lugar.
 *
 * ESCALA: o desenho é feito em 448 x 448 (8 x 8 casas) e acompanha o lado mais apertado, centrado. AS DUAS VISTAS saem
 * da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 as barras sobem 0,8 casa e o eixo, 1,6.
 * Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { hash, mod, passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, FERRUGEM, modulo, naEscala, sujar, tingir, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { cadeia, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, luminanciaLinear, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { aparece, deitada, lugar, novoEixo, noEspaco, NO_TORNO, olharOTronco, porAFace, porOParafuso, porOTorneado, projetada, rumo, silhuetaDoCorpo, sombraDoEixo, tomDoTorno, tonsDoMetal, tronco, type DeAte, type Eixo, type Gomo, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, uniaoDe, type PecaNaVista } from './tubosEmDuasVistas'

type Peca = Parameters<Pintura>[3]
export type EstadoDaRoda = 'parada' | 'girando' | 'partida'
/** A roda inteira, só a parte fixa da que gira ou só a parte que gira. */
type Parte = 'inteira' | 'fixa' | 'gira'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 448
const GRAUS = Math.PI / 180

/** O eixo: o raio do corpo e a altura do pé (em cima da coroa). O perfil conta a partir do pé, para cima. */
const EIXO = { raio: 44, pe: 20 } as const
const GOMOS_DO_EIXO: readonly Gomo[] = [
  { de: 0, ate: 14, r0: 44, r1: 44, costura: 0.9 },
  { de: 13.6, ate: 34.4, r0: 47.5, r1: 47.5, anel: true },
  { de: 34, ate: 53, r0: 44, r1: 43.2, costura: -1.4 },
  { de: 52.6, ate: 56, r0: 45.8, r1: 45.8, anel: true },
  { de: 55.8, ate: 61, r0: 43.6, r1: 33 },
]
/** O toco do meio, em cima do tampo, onde assenta a porca. */
const TOCO: readonly Gomo[] = [{ de: 60.8, ate: 64, r0: 15.5, r1: 14.5, anel: true }]
/** O tampo chanfrado (onde ficam os oito parafusos) e a porca quadrada em cima do toco do meio. */
const TAMPO = EIXO.pe + 61
const PORCA = { de: EIXO.pe + 64, ate: EIXO.pe + 69.5, meia: 8.2, giro: 20 * GRAUS } as const

/** A coroa: a altura, o furo, a raiz e a ponta dos dentes, quantos e onde começa o primeiro. */
const COROA = { de: 8, ate: 20, dentro: 47.5, raiz: 62, ponta: 72, dentes: 24, fase: 3 * GRAUS } as const
const PASSO_DO_DENTE = (2 * Math.PI) / COROA.dentes
/** As fatias com que a 3/4 levanta a coroa: o lado dos dentes aparece de pé. */
const FATIAS_DA_COROA: readonly number[] = [20, 18, 16, 14, 12, 10, 8]

/** A chapa oitavada do pé: o raio do canto, a grossura e o raio dos oito parafusos. */
const BASE = { raio: 88, alto: 5, parafusos: 79 } as const

/** As barras: o ângulo da primeira, onde começam (no colar) e acabam (na beira), a altura do meio e os raios. */
const BARRAS = 8
const ANGULO_DA_PRIMEIRA = 12 * GRAUS
const BARRA = { de: 47, ate: 224, z: 44, r0: 10.4, r1: 9.2 } as const
const COMPRIDA = BARRA.ate - BARRA.de
/** Ao comprido da barra, a contar do colar: a virola do pé, a cinta do olhal e o trecho polido pelas mãos. */
const VIROLA: DeAte = [0, 11]
const CINTA: DeAte = [124, 130]
/** O polido das mãos: os 0,6 casa da ponta. */
const POLIDO: DeAte = [COMPRIDA - 34, COMPRIDA]

/** A trilha no chão: o raio do meio e a meia largura (1,2 casa). */
const TRILHA = { meio: 185, meia: 33.6 } as const
/** A beira da trilha em tabela (pontos na volta) e de que ângulo em diante o pisado se emenda com a outra ponta. */
const BEIRAS = 1024
const EMENDA = 2.75
/** O pisado corre ao comprido da volta em fiapos de umas três casas (mais curto, virava tracejado). */
const PISADO_AO_COMPRIDO = 0.016
/** Os raios por onde as algemas se arrastam na girando. */
const ARRASTOS: readonly number[] = [177, 186.5]

/** O elo da corrente (grossura e passo) e a algema (raio, fio e a boca aberta, em radianos). */
const ELO = { fio: 2.5, passo: 6.6 } as const
const ALGEMA = { raio: 5.2, fio: 1.55, boca: 0.62 } as const

/** A volta inteira, em ms: gente empurrando não passa de uma volta a cada vinte e poucos segundos. */
const VOLTA_MS = 24000

// ---------- as cores ----------

/** A graxa preta da coroa, da chapa e do tampo. */
const GRAXA: Rgb = [0x2f, 0x2a, 0x2d]
/**
 * A trilha: a terra batida escura, o liso do meio por onde os pés mais passam, o fundo da pegada, a parede dela que pega
 * luz e o risco claro que o calcanhar raspa. Tudo acima do piso de luz do motor (0,045), para nada voltar como o escuro
 * da forja.
 */
const TERRA_BATIDA: Rgb = [0x4f, 0x42, 0x3a]
const TERRA_LISA: Rgb = [0x5e, 0x50, 0x46]
const FUNDO_DA_PEGADA: Rgb = [0x49, 0x3c, 0x35]
const BEIRA_DA_PEGADA: Rgb = [0x7a, 0x69, 0x59]
const RISCO_CLARO: Rgb = [0x8a, 0x79, 0x68]
/** De onde vem a luz, na tela (do alto à esquerda): a parede da pegada virada para ela acende. */
const LUZ_NA_TELA: Ponto = [-0.79, -0.61]
/** O encardido das mãos na beira do trecho polido. */
const SUOR: Rgb = [0x4b, 0x3b, 0x37]

/**
 * A madeira das barras, do escuro rente ao piso de luz ao polido das mãos: marrom de cabo velho, `#5a4030` na sombra e
 * `#7a5a40` na luz. Com a tinta da forja por cima, a madeira velha saía cinza-arroxeada e as barras liam como canos.
 */
const PARADAS_DA_MADEIRA: readonly (readonly [number, Rgb])[] = [
  [0, [0x50, 0x3a, 0x2b]],
  [0.3, [0x5a, 0x40, 0x30]],
  [0.62, [0x7a, 0x5a, 0x40]],
  [0.85, [0x93, 0x74, 0x54]],
  [1, [0xac, 0x8f, 0x6c]],
]
/** A madeira crua da quebra: mais clara e mais amarela que a de fora. */
const PARADAS_DA_CRUA: readonly (readonly [number, Rgb])[] = [
  [0, [0x56, 0x42, 0x32]],
  [0.5, [0x8e, 0x73, 0x55]],
  [1, [0xb9, 0x9e, 0x7a]],
]
/** A madeira velha é a de referência: as outras puxam o marrom pela razão delas para ela. */
const MADEIRA_DE_REFERENCIA: Rgb = [0x7b, 0x77, 0x6e]
/** A luz linear mínima de cada tom da madeira: abaixo do piso do motor o pixel voltaria como o escuro da forja. */
const LUZ_MINIMA_DA_MADEIRA = 0.048

/** Uma escala de tons em 256 degraus pelas paradas (t, cor). */
function escalaDe(paradas: readonly (readonly [number, Rgb])[]): EscalaDeTons {
  const tons = new Float32Array(256 * 3)
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255
    let j = 1
    while (j < paradas.length - 1 && t > paradas[j][0]) j += 1
    const [de, corDe] = paradas[j - 1]
    const [ate, corAte] = paradas[j]
    const f = Math.max(0, Math.min(1, (t - de) / (ate - de)))
    for (let c = 0; c < 3; c += 1) tons[i * 3 + c] = corDe[c] + (corAte[c] - corDe[c]) * f
  }
  return tons
}

/**
 * Os tons da madeira na cor do material: cada parada é multiplicada pela raiz cúbica da razão entre a madeira escolhida
 * e a velha (a nogueira esquenta, o pinho clareia para o mel, sem estourar a saturação) e não desce do piso de luz.
 */
function tonsDaMadeira(cor: Rgb, paradas: readonly (readonly [number, Rgb])[]): EscalaDeTons {
  const razao = [0, 1, 2].map((i) => Math.cbrt(Math.max(cor[i], 1) / MADEIRA_DE_REFERENCIA[i]))
  return escalaDe(paradas.map(([t, c]): readonly [number, Rgb] => {
    const tinta: Rgb = [Math.min(255, c[0] * razao[0]), Math.min(255, c[1] * razao[1]), Math.min(255, c[2] * razao[2])]
    const luz = luminanciaLinear(Math.round(tinta[0]), Math.round(tinta[1]), Math.round(tinta[2]))
    if (luz >= LUZ_MINIMA_DA_MADEIRA) return [t, tinta]
    const f = 1.02 * (LUZ_MINIMA_DA_MADEIRA / Math.max(luz, 1e-4)) ** (1 / 2.2)
    return [t, [Math.min(255, tinta[0] * f), Math.min(255, tinta[1] * f), Math.min(255, tinta[2] * f)]]
  }))
}

interface Tintas {
  readonly madeira: EscalaDeTons
  readonly crua: EscalaDeTons
  readonly eixo: EscalaDeTons
  readonly ferro: EscalaDeTons
}

// ---------- a planta ----------

/** O ponto da tela (X, Y) na planta da peça (x, y a contar do eixo). */
function naPlantaDe(q: Planta, X: number, Y: number): Ponto {
  return [X * q.ux + Y * q.uy - q.anda, Y * q.ux - X * q.uy]
}

function angulo(i: number): number {
  return ANGULO_DA_PRIMEIRA + (i * 2 * Math.PI) / BARRAS
}

/** Um ponto ao redor do eixo: a `r` px do meio no rumo `teta`, andando `tg` px no sentido do giro, à altura `z`. */
function emVolta(teta: number, r: number, tg: number, z: number): Vetor {
  const [c, s] = [Math.cos(teta), Math.sin(teta)]
  return [r * c - tg * s, r * s + tg * c, z]
}

// ---------- a trilha ----------

/** As três passadas que se sobrepõem na trilha: o desvio do meio, quantos passos por volta (par) e a fase. */
const PASSADAS: readonly (readonly [desvio: number, passos: number, fase: number])[] = [
  [-7, 46, 0.13],
  [2, 44, 0.61],
  [10, 48, 0.37],
]
/**
 * A sorte de cada passo, tirada uma vez (a trilha é a parte que mais pixel pinta: nada de sortear de novo a cada um):
 * se ficou marca, quanto ela entorta e para que lado do pé ela escorrega.
 */
const SORTE_DOS_PASSOS: readonly Float32Array[] = PASSADAS.map(([, passos], i) => {
  const sorte = new Float32Array(passos * 3)
  for (let nd = 0; nd < passos; nd += 1) {
    sorte[nd * 3] = hash(nd, i, 5101)
    sorte[nd * 3 + 1] = hash(nd, i + 7, 5101)
    sorte[nd * 3 + 2] = hash(nd, i + 3, 5101)
  }
  return sorte
})

/** A meia medida da pegada, ao comprido e de lado (px do desenho). */
const PE = { comprido: 5.4, largo: 2.7 } as const
/** A luz na parede da última pegada medida por `pegada`: positiva acesa, negativa na sombra. */
const NA_PEGADA = new Float64Array(1)

/**
 * Quanto o ponto (ângulo, desvio do meio) cai numa pegada: poucas, borradas e tortas, fora de passo umas das outras,
 * mais fundas no calcanhar. Pegada nítida em fila virava tracejado. A pegada é uma cova: a parede do lado contrário ao
 * da luz olha para ela e acende, a outra fica na sombra; o quanto vai em `NA_PEGADA`. (`lu`, `lv`) = a luz no
 * referencial da trilha (ao comprido da volta, para fora).
 */
function pegada(ang: number, v: number, frescor: number, lu: number, lv: number): number {
  let pe = 0
  let parede = 0
  for (let i = 0; i < PASSADAS.length; i += 1) {
    const [desvio, passos, fase] = PASSADAS[i]
    if (Math.abs(v - desvio) > 15) continue
    const passo = (2 * Math.PI) / passos
    const n = Math.round(ang / passo - fase)
    const nd = mod(n, passos)
    const sorte = SORTE_DOS_PASSOS[i]
    const h = sorte[nd * 3]
    if (h < 0.52) continue
    const h2 = sorte[nd * 3 + 1]
    const du0 = (ang - (n + fase + (h2 - 0.5) * 0.5) * passo) * TRILHA.meio
    if (Math.abs(du0) > 8.5) continue
    const dv0 = v - desvio - ((nd & 1) === 0 ? -4.8 : 4.8) - (sorte[nd * 3 + 2] - 0.5) * 8
    const giro = (h2 - 0.5) * 0.6
    const [cg, sg] = [Math.cos(giro), Math.sin(giro)]
    const du = du0 * cg + dv0 * sg
    const dv = dv0 * cg - du0 * sg
    // Quem empurra anda no sentido do giro: o calcanhar (atrás) afunda mais que a ponta.
    const forma = (du / PE.comprido) ** 2 + (dv / PE.largo) ** 2 + ruido(du * 0.5 + nd, dv * 0.5 + i) * 0.5
    if (forma > 1.6) continue
    const forca = (0.3 + (0.7 * (h - 0.52)) / 0.48) * (0.7 + 0.3 * passoSuave(3, -3, du)) * frescor
    pe = Math.max(pe, passoSuave(1.3, 0.25, forma) * forca)
    const borda = passoSuave(0.3, 0.9, forma) * passoSuave(1.55, 1.05, forma)
    if (borda <= 0) continue
    const [nu, nv] = [du / PE.comprido ** 2, dv / PE.largo ** 2]
    const acende = (-(nu * (lu * cg + lv * sg) + nv * (lv * cg - lu * sg)) / (Math.sqrt(nu * nu + nv * nv) || 1)) * borda * forca
    if (Math.abs(acende) > Math.abs(parede)) parede = acende
  }
  NA_PEGADA[0] = parede
  return pe
}

/** As duas grades dos riscos de calcanhar, com a sorte de cada célula tirada uma vez: se tem risco, onde, de que tamanho e torto quanto. */
const GRADES_DE_RISCO: readonly { readonly celulas: number; readonly sorte: Float32Array }[] = ([[31, 5201], [23, 5202]] as const).map(([celulas, semente]) => {
  const sorte = new Float32Array(celulas * 5)
  for (let nd = 0; nd < celulas; nd += 1) for (let j = 0; j < 5; j += 1) sorte[nd * 5 + j] = hash(nd, j + 1, semente)
  return { celulas, sorte }
})

/** Os riscos de calcanhar: curtos, na direção da volta, um pouco tortos; duas grades de tamanhos diferentes. */
function riscoDeCalcanhar(ang: number, v: number): number {
  let risco = 0
  for (const { celulas, sorte } of GRADES_DE_RISCO) {
    const celula = (2 * Math.PI) / celulas
    const n = Math.round(ang / celula)
    const b = mod(n, celulas) * 5
    if (sorte[b] > 0.58) continue
    const du = (ang - n * celula) * TRILHA.meio + (sorte[b + 1] - 0.5) * 14
    const comprido = 6 + 9 * sorte[b + 2]
    if (Math.abs(du) > comprido) continue
    const dv = v - (sorte[b + 3] - 0.5) * 34 - (sorte[b + 4] - 0.5) * 0.09 * du * du
    risco = Math.max(risco, passoSuave(1.35, 0.35, Math.abs(dv)) * passoSuave(comprido, comprido * 0.55, Math.abs(du)))
  }
  return risco
}

/** Uma função do ângulo tabelada na volta inteira: o ruído anda num círculo, então a trilha fecha sem emenda. */
function tabelaDaVolta(f: (c: number, s: number) => number): Float32Array {
  const t = new Float32Array(BEIRAS + 1)
  for (let i = 0; i <= BEIRAS; i += 1) {
    const a = (i / BEIRAS) * 2 * Math.PI - Math.PI
    t[i] = f(Math.cos(a), Math.sin(a))
  }
  return t
}

function naVolta(t: Float32Array, ang: number): number {
  const f = ((ang + Math.PI) / (2 * Math.PI)) * BEIRAS
  const i = f >= BEIRAS ? BEIRAS - 1 : Math.floor(f)
  return t[i] + (t[i + 1] - t[i]) * (f - i)
}

/** O que da trilha só depende do ângulo: a beira, as manchas, a fase do encardido e as falhas do arrasto. */
interface TabelasDaTrilha {
  readonly beira: Float32Array
  readonly mancha: Float32Array
  readonly fase: Float32Array
  readonly falha: Float32Array
}
let TABELAS_DA_TRILHA: TabelasDaTrilha | null = null

function tabelasDaTrilha(): TabelasDaTrilha {
  if (TABELAS_DA_TRILHA === null) {
    TABELAS_DA_TRILHA = {
      beira: tabelaDaVolta((c, s) => TRILHA.meia + ruido(c * 7 + 31.7, s * 7 + 1.3) * 12 + ruido(c * 29 + 57.1, s * 29 + 4.1) * 4),
      mancha: tabelaDaVolta((c, s) => ruido(c * 9 + 12.9, s * 9 + 2.7) + 0.5 * ruido(c * 23 + 88.2, s * 23 + 40.6)),
      fase: tabelaDaVolta((c, s) => ruido(c * 5 + 3.3, s * 5 + 7.7) * 4 * Math.PI),
      falha: tabelaDaVolta((c, s) => ruido(c * 3.7 + 71.4, s * 3.7 + 6.6)),
    }
  }
  return TABELAS_DA_TRILHA
}

/** Puxa a cor de `s` para `cor`, `q` de 0 a 1 (sem guardar a luz de antes, como faz o `sujar`). */
function puxar(s: Float32Array, cor: Rgb, q: number): void {
  if (q <= 0) return
  const f = Math.min(1, q)
  s[0] += (cor[0] - s[0]) * f
  s[1] += (cor[1] - s[1]) * f
  s[2] += (cor[2] - s[2]) * f
}

/**
 * A trilha gasta: chão batido escuro e opaco, a beira irregular, o liso no meio onde os pés passam, o pisado arrastado
 * em fiapos, as pegadas (covas com a parede acesa do lado contrário ao da luz) e os riscos claros dos calcanhares.
 * Meia-transparente, ela lia como um halo cinza por cima do chão.
 */
function porATrilha(q: Praca, estado: EstadoDaRoda, semente: number): void {
  const { meio, meia } = TRILHA
  const [de, ate] = [meio - meia - 12, meio + meia + 12]
  const frescor = estado === 'girando' ? 1.15 : estado === 'parada' ? 0.85 : 0.7
  const girando = estado === 'girando'
  const volta = 2 * Math.PI * meio
  const tab = tabelasDaTrilha()
  const { ux, uy, anda } = q
  // A luz da tela levada para a planta.
  const [lx, ly] = [LUZ_NA_TELA[0] * ux + LUZ_NA_TELA[1] * uy, LUZ_NA_TELA[1] * ux - LUZ_NA_TELA[0] * uy]
  // O anel redondo: a distância pelo raio sai mais barata que a da elipse, e a trilha é a parte que mais pixel pinta.
  const forma: Forma = { b: [-ate, -ate, ate, ate], d: (X, Y) => {
    const r = Math.sqrt(X * X + Y * Y)
    return Math.max(r - ate, de - r)
  } }
  por(q, forma, (X, Y, s, p) => {
    const x = X * ux + Y * uy - anda
    const y = Y * ux - X * uy
    const r = Math.sqrt(x * x + y * y)
    const v = r - meio
    const ang = Math.atan2(y, x)
    const beira = naVolta(tab.beira, ang)
    const dentro = passoSuave(beira + 3, beira - 8, Math.abs(v))
    if (dentro <= 0.002) {
      s[5] = 0
      return
    }
    const gasto = passoSuave(meia * 0.9, meia * 0.15, Math.abs(v - 1.5))
    const mancha = 0.55 * naVolta(tab.mancha, ang) + 0.12 * Math.sin(v * 0.12 + naVolta(tab.fase, ang))
    // O pisado: a terra arrastada ao comprido da volta, em fiapos que entortam. Perto de meia-volta ele se mistura com o
    // da outra ponta, para a volta fechar sem emenda.
    const u = ang * meio
    const w = (v + mancha * 14) * 0.13 + p.sv
    let pisado = passoSuave(-0.02, 0.26, ruido(u * PISADO_AO_COMPRIDO + p.su, w))
    if (ang > EMENDA || ang < -EMENDA) {
      const outro = passoSuave(-0.02, 0.26, ruido((u - Math.sign(ang) * volta) * PISADO_AO_COMPRIDO + p.su, w))
      pisado += (outro - pisado) * 0.5 * passoSuave(EMENDA, Math.PI, Math.abs(ang))
    }
    const [c, sn] = [x / Math.max(r, 1), y / Math.max(r, 1)]
    const pe = pegada(ang, v, frescor, ly * c - lx * sn, lx * c + ly * sn)
    const parede = NA_PEGADA[0]
    const risco = riscoDeCalcanhar(ang, v)
    // Na girando, o arrasto das algemas: dois fios finos e falhados em volta, onde elas passam.
    let arrasto = 0
    if (girando) {
      const fio = Math.max(passoSuave(1.1, 0.3, Math.abs(r - ARRASTOS[0])), passoSuave(1.1, 0.3, Math.abs(r - ARRASTOS[1])))
      if (fio > 0) arrasto = fio * passoSuave(-0.05, 0.12, naVolta(tab.falha, ang))
    }
    const liso = Math.max(0, Math.min(1, 0.6 * gasto + 0.4 * mancha))
    for (let i = 0; i < 3; i += 1) s[i] = TERRA_BATIDA[i] + (TERRA_LISA[i] - TERRA_BATIDA[i]) * liso
    puxar(s, FUNDO_DA_PEGADA, 0.45 * pisado * frescor)
    puxar(s, FUNDO_DA_PEGADA, pe * 1.1)
    if (parede > 0) puxar(s, BEIRA_DA_PEGADA, parede * 1.2)
    else puxar(s, FUNDO_DA_PEGADA, -parede)
    puxar(s, RISCO_CLARO, 0.8 * risco)
    puxar(s, RISCO_CLARO, 0.65 * arrasto)
    s[5] = dentro * 0.95
  }, { contorno: 0, semente })
}

// ---------- a chapa do pé e a coroa ----------

function cantosDaBase(q: Praca, z: number): Ponto[] {
  return Array.from({ length: 8 }, (_, i): Ponto => {
    const a = (22.5 + i * 45) * GRAUS
    return aparece(q.olhar, lugar(q, BASE.raio * Math.cos(a), BASE.raio * Math.sin(a), z))
  })
}

/** A chapa oitavada aparafusada no piso: o lado (na 3/4), o tampo com ferrugem e graxa e os oito parafusos. */
function porABase(q: Praca, t: Tintas, semente: number): void {
  const topo = poligono(cantosDaBase(q, BASE.alto))
  if (q.olhar === 1) {
    const lado = uniaoDe([poligono(cantosDaBase(q, 0)), topo])
    por(q, lado, (X, Y, s, p) => tingir(s, t.eixo, 0.08 + batida(X * 2, Y * 0.6, p) * 0.4), { contorno: 0.3, semente })
  }
  // A chapa fica funda e graxenta: a coroa clara por cima dela é que tem de ler, e no mesmo ferro as duas se fundiam.
  por(q, topo, deitada(q, BASE.alto, (x, y, _z, s, p) => {
    const r = modulo(x, y)
    tingir(s, t.eixo, 0.12 + batida(x * 1.3, y * 1.3, p) * 0.5 - 0.04 * passoSuave(BASE.raio - 10, BASE.raio, r))
    sujar(s, FERRUGEM, 0.5 * passoSuave(0.06, 0.24, ruido(x * 0.05 + p.su, y * 0.05 + p.sv) + 0.12 * passoSuave(70, BASE.raio, r)))
    sujar(s, GRAXA, 0.55 * passoSuave(COROA.ponta + 9, COROA.ponta - 2, r + ruido(x * 0.2 + p.sv, y * 0.2) * 6))
  }), { bisel: 1.4, contorno: 0.3, semente: semente + 1, projeta: projetada(1, 0.3) })
  for (let i = 0; i < 8; i += 1) {
    const a = (i * 45 + 34.5) * GRAUS
    porOParafuso(q, [BASE.parafusos * Math.cos(a), BASE.parafusos * Math.sin(a), BASE.alto], [0, 0, 1], 3.3, t.eixo, semente + 10 + i)
  }
}

/** A distância até a coroa na planta (x, y a contar do eixo), sem os dentes de `faltam`. */
function distanciaDaCoroa(x: number, y: number, faltam: readonly number[]): number {
  const r = modulo(x, y)
  const aro = Math.max(r - COROA.raiz, COROA.dentro - r)
  if (r < COROA.raiz - 4) return aro
  if (r > COROA.ponta + 3) return r - COROA.ponta
  const fi = Math.atan2(y, x) - COROA.fase
  const n = Math.round(fi / PASSO_DO_DENTE)
  if (faltam.includes(mod(n, COROA.dentes))) return aro
  const a = fi - n * PASSO_DO_DENTE
  const ao = r * Math.cos(a)
  const largura = 5.6 - 2.4 * Math.max(0, Math.min(1, (ao - COROA.raiz) / (COROA.ponta - COROA.raiz)))
  return Math.min(aro, Math.max(ao - COROA.ponta, COROA.raiz - 2 - ao, (Math.abs(r * Math.sin(a)) - largura) * 0.97))
}

/** A rachadura da coroa (na partida): o ângulo na planta e os dentes que saltaram ao lado dela. */
const RACHA_DA_COROA = 124.5 * GRAUS
const DENTES_QUE_FALTAM: readonly number[] = [8, 9]

/** O desvio da racha (px, de lado) no raio `r`: ela entorta, e o mesmo nas fatias da 3/4 e na pintura. */
function tortoDaRacha(x: number, y: number, r: number): number {
  return r * Math.sin(Math.atan2(y, x) - RACHA_DA_COROA) + ruido(r * 0.45 + 13.1, 2.2) * 3.2
}

/** A meia abertura da racha no raio `r`: fina perto do furo, aberta na raiz dos dentes que saltaram. */
function aberturaDaRacha(r: number): number {
  return 1.3 + 2 * passoSuave(COROA.dentro, COROA.ponta, r)
}

/** A coroa partida: a racha atravessa o aro de verdade, e a chapa escura aparece pelo vão. */
function distanciaDaCoroaPartida(x: number, y: number): number {
  const d = distanciaDaCoroa(x, y, DENTES_QUE_FALTAM)
  if (x * Math.cos(RACHA_DA_COROA) + y * Math.sin(RACHA_DA_COROA) <= 0) return d
  const r = modulo(x, y)
  return Math.max(d, aberturaDaRacha(r) - Math.abs(tortoDaRacha(x, y, r)))
}

/**
 * A coroa de 24 dentes. Na 3/4 ela é levantada em fatias: o tampo de cima e, de pé, o lado de cada dente, aceso se olha
 * para a luz. O tampo tem a ponta dos dentes polida, a graxa na raiz e o sulco entre a alma e o aro.
 */
function porACoroa(q: Praca, t: Tintas, partida: boolean, semente: number): void {
  const dist = (X: number, Y: number, z: number): number => {
    const [x, y] = naPlantaDe(q, X, Y + q.olhar * z)
    return partida ? distanciaDaCoroaPartida(x, y) : distanciaDaCoroa(x, y, [])
  }
  const fatias = q.olhar === 0 ? [COROA.ate] : FATIAS_DA_COROA
  const m = COROA.ponta + 1
  const forma: Forma = { b: [-m, -m - q.olhar * COROA.ate, m, m - q.olhar * COROA.de], d: (X, Y) => {
    let d = Infinity
    for (const z of fatias) d = Math.min(d, dist(X, Y, z))
    return d
  } }
  por(q, forma, (X, Y, s, p) => {
    if (q.olhar === 1 && dist(X, Y, COROA.ate) > 0.2) {
      // O lado de pé: a normal na planta, levada para a tela, contra a luz.
      for (const z of FATIAS_DA_COROA) {
        if (dist(X, Y, z) > 0.3) continue
        const [gx, gy] = [dist(X + 0.5, Y, z) - dist(X - 0.5, Y, z), dist(X, Y + 0.5, z) - dist(X, Y - 0.5, z)]
        const n = modulo(gx, gy) || 1
        const luz = -(gx * -0.62 + gy * -0.48) / n
        tingir(s, t.eixo, 0.16 + 0.26 * Math.max(0, -luz) + batida(X, z * 3, p) * 0.4)
        return
      }
    }
    const [x, y] = naPlantaDe(q, X, Y + q.olhar * COROA.ate)
    const r = modulo(x, y)
    // Os dentes claros, gastos na ponta pelo engate, contra a chapa funda: o anel dentado lê de longe.
    let tom = 0.4 + batida(x * 1.2, y * 1.2, p) * 0.5 + 0.26 * passoSuave(COROA.raiz, COROA.ponta, r)
    tom -= 0.16 * passoSuave(1.7, 0.4, Math.abs(r - 55.5)) + 0.08 * passoSuave(55, 50, r)
    if (partida && x * Math.cos(RACHA_DA_COROA) + y * Math.sin(RACHA_DA_COROA) > 0) {
      // A beira da racha: o ferro novo da quebra, claro, e o fundo dela que escurece.
      const fora = Math.abs(tortoDaRacha(x, y, r)) - aberturaDaRacha(r)
      tom += 0.24 * passoSuave(2.6, 0.6, fora) - 0.2 * passoSuave(0.9, 0, fora)
    }
    tingir(s, t.eixo, tom)
    sujar(s, GRAXA, 0.5 * passoSuave(COROA.raiz - 5, COROA.raiz - 1, r) * passoSuave(COROA.raiz + 6, COROA.raiz + 1, r) * (0.6 + ruido(x * 0.3 + p.sv, y * 0.3)))
    sujar(s, FERRUGEM, 0.35 * passoSuave(0.12, 0.3, ruido(x * 0.08 + p.sv, y * 0.08 + p.su)) * passoSuave(58, 50, r))
  // De cima, a sombra curta dos dentes na chapa dá a altura da coroa; na 3/4 o lado de pé já dá, e as sete fatias
  // custariam o dobro para projetar.
  }, { bisel: q.olhar === 0 ? 1.1 : 0.6, contorno: 0.32, semente, projeta: q.olhar === 0 ? projetada(2.4, 0.34, 1) : undefined })
}

// ---------- o eixo ----------

/** O eixo em pé: os gomos, os oito parafusos do tampo e a porca quadrada no toco do meio. */
function porOEixo(q: Praca, t: Tintas, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, 0, 0, EIXO.pe), [0, 0, 1])
  porOTorneado(q, e, GOMOS_DO_EIXO, { tons: t.eixo, brilho: 0.8, ferrugem: 0 }, semente, { altura: 6, forca: 0.32 })
  // O tampo por cima da face lisa do torno: ferro batido escuro, a beira acesa do lado da luz, a ferrugem em manchas e
  // a graxa preta que escorreu da porca.
  const [cx, cy] = aparece(q.olhar, lugar(q, 0, 0, TAMPO))
  por(q, elipse(cx, cy, 33.2, 33.2), deitada(q, TAMPO, (x, y, _z, s, p) => {
    const r = modulo(x, y)
    const [wx, wy] = [x * q.ux - y * q.uy, x * q.uy + y * q.ux]
    const beira = passoSuave(26, 32.5, r) * -(wx * 0.62 + wy * 0.48) / Math.max(r, 1)
    tingir(s, t.eixo, 0.2 + 0.12 * beira + batida(x * 1.6, y * 1.6, p) * 0.8 - 0.06 * passoSuave(20, 16, r))
    sujar(s, FERRUGEM, 0.55 * passoSuave(0.08, 0.26, ruido(x * 0.09 + p.su, y * 0.09 + p.sv)))
    sujar(s, GRAXA, 0.5 * passoSuave(21, 16, r + ruido(Math.atan2(y, x) * 3 + p.sv, 1.1) * 9))
  }), { contorno: 0.2, semente: semente + 40 })
  porOTorneado(q, e, TOCO, { tons: t.eixo, brilho: 0.7, ferrugem: 0 }, semente + 41, { altura: 2, forca: 0.32 })
  for (let i = 0; i < 8; i += 1) {
    const a = (i * 45 + 8) * GRAUS
    porOParafuso(q, [24.5 * Math.cos(a), 24.5 * Math.sin(a), TAMPO], [0, 0, 1], 2.6, t.eixo, semente + 20 + i)
  }
  const cantos = [0, 1, 2, 3].map((i): Ponto => {
    const a = PORCA.giro + (i * Math.PI) / 2 + Math.PI / 4
    return [PORCA.meia * Math.SQRT2 * Math.cos(a), PORCA.meia * Math.SQRT2 * Math.sin(a)]
  })
  const no = (i: number, z: number): Vetor => [cantos[i % 4][0], cantos[i % 4][1], z]
  por(q, silhuetaDoCorpo(q, [0, 1, 2, 3].flatMap((i) => [no(i, PORCA.de), no(i, PORCA.ate)])), (_X, _Y, s) => tingir(s, t.eixo, 0.1), { contorno: 0.3, semente: semente + 30, projeta: projetada(2.2, 0.36, 0.8) })
  const dentro: Vetor = [0, 0, (PORCA.de + PORCA.ate) / 2]
  const face = (ao: number, a: number, z: number, luz: number, s: Float32Array, p: Peca): void => tingir(s, t.eixo, luz + batida(ao * 2 + z, a * 2, p) * 0.5)
  for (let i = 0; i < 4; i += 1) porAFace(q, [no(i, PORCA.de), no(i + 1, PORCA.de), no(i + 1, PORCA.ate), no(i, PORCA.ate)], dentro, face, { contorno: 0.28, semente: semente + 31 + i })
  porAFace(q, [no(0, PORCA.ate), no(1, PORCA.ate), no(2, PORCA.ate), no(3, PORCA.ate)], dentro, face, { bisel: 0.6, contorno: 0.28, semente: semente + 36 })
}

// ---------- a madeira ----------

/** O raio da barra a `s` px do colar: ela afina um nada para a ponta. */
function raioDaBarra(s: number): number {
  return BARRA.r0 + ((BARRA.r1 - BARRA.r0) * s) / COMPRIDA
}

/**
 * A madeira velha: a luz do torneado, o veio comprido que entorta, as rachas finas ao comprido, o topo com os anéis e,
 * no trecho `polido` (em px a contar do colar, já no referencial do pedaço), o liso claro e o encardido das mãos.
 */
function pinturaDaMadeira(e: Eixo, de: number, ate: number, t: Tintas, polido: DeAte | null, origem: number): Pintura {
  const ver = olharOTronco(e, de, ate, raioDaBarra(de + origem), raioDaBarra(ate + origem))
  const tomDe = tomDoTorno(e)
  return (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    const r = modulo(l, u)
    if (face === 1) {
      const aneis = Math.sin(r * 1.7 + ruido(l * 0.3 + p.su, u * 0.3 + p.sv) * 4)
      tingir(s, t.madeira, 0.24 + 0.05 * aneis + batida(l * 2, u * 2, p) * 0.4 - 0.1 * passoSuave(2, 0.4, Math.abs(l * 0.3 - u + 1)))
      return
    }
    const onda = ruido(ao * 0.04 + p.su, 1.9) * 7
    // A madeira é fosca: a raiz abre o brilho estreito do torno (que fazia a barra ler como cano) numa luz larga.
    const luz = Math.sqrt(tomDe(onda))
    const volta = NO_TORNO.volta * r
    // O veio corre ao comprido: o ruído anda devagar ao longo da barra e depressa em volta dela.
    const veio = ruido((ao + origem) * 0.017 + p.su, volta * 0.45 + p.sv)
    const fio = ruido((ao + origem) * 0.05 + p.sv, volta * 2.2 + p.su)
    let tom = 0.06 + 0.5 * luz + veio * 0.22 + fio * 0.1
    const racha = Math.abs(ruido((ao + origem) * 0.012 + p.sv, volta * 0.7 + 5.1))
    tom -= 0.17 * passoSuave(0.03, 0.006, racha) * passoSuave(-0.05, 0.15, ruido((ao + origem) * 0.03 + 7.7, p.su))
    let suor = 0
    if (polido !== null) {
      // O polido das mãos: claro e liso (o veio quase some), com o encardido só na beira de onde as mãos param.
      const mao = passoSuave(polido[0] - 8, polido[0] + 8, ao) * passoSuave(polido[1] + 6, polido[1] - 2, ao)
      tom += mao * (0.2 + 0.12 * luz - veio * 0.14 - fio * 0.08)
      suor = 0.22 * mao * passoSuave(polido[0] + 14, polido[0] + 2, ao)
    }
    tingir(s, t.madeira, tom)
    if (suor > 0) sujar(s, SUOR, suor)
  }
}

/** As lascas da quebra: farpas finas que saem da ponta `em` no rumo `sentido` (+1 para a frente, -1 para trás). */
function lascasNaQuebra(q: Praca, e: Eixo, em: number, raio: number, sentido: 1 | -1, semente: number): Forma {
  const farpas: Forma[] = []
  for (let i = 0; i < 5; i += 1) {
    const volta = hash(i, 1, semente) * 2 * Math.PI
    const fundo = raio * (0.2 + 0.7 * hash(i, 2, semente))
    const comprida = 5 + 10 * hash(i, 3, semente)
    const [l, u] = [Math.sin(volta) * fundo, Math.cos(volta) * fundo]
    const [x0, y0] = aparece(q.olhar, noEspaco(e, em - sentido * 1.5, l, u))
    const [x1, y1] = aparece(q.olhar, noEspaco(e, em + sentido * comprida, l * 0.7, u * 0.7))
    farpas.push(capsula(x0, y0, x1, y1, 0.75 + 0.6 * hash(i, 4, semente)))
  }
  return uniaoDe(farpas)
}

/**
 * Um pedaço de barra de `de` a `ate` (px ao comprido do eixo `e`): a silhueta que faz a sombra, a madeira em trechos
 * entre as cintas de ferro e, se quebrado, as lascas na ponta da quebra. Os trechos vão do longe para o perto de quem
 * vê: a madeira de cá cobre o miolo da face da cinta, que aparece só como um aro. `origem` = onde o pedaço começava na
 * barra inteira (para o polido, o veio e as cintas).
 */
function porOPedaco(q: Praca, e: Eixo, de: number, ate: number, t: Tintas, origem: number, quebra: 'nenhuma' | 'noFim' | 'noComeco', alturaDoAr: number, semente: number): void {
  const cintas: (readonly [number, number, number])[] = []
  for (const [c0, c1, r] of [[VIROLA[0], VIROLA[1], 11.9], [CINTA[0], CINTA[1], 10.8]] as const) {
    if (c0 - origem >= de - 0.5 && c1 - origem <= ate + 0.5) cintas.push([c0 - origem, c1 - origem, r])
  }
  const trechos: (readonly [number, number, number])[] = []
  let desde = de
  for (const [c0, c1, r] of cintas) {
    if (c0 > desde + 0.5) trechos.push([desde, c0, 0])
    trechos.push([c0, c1, r])
    desde = c1
  }
  if (ate > desde + 0.5) trechos.push([desde, ate, 0])
  const corpo = tronco(e, de, ate, raioDaBarra(de + origem), raioDaBarra(ate + origem))
  const lascas = quebra === 'nenhuma' ? null : quebra === 'noFim' ? lascasNaQuebra(q, e, ate, raioDaBarra(ate + origem), 1, semente) : lascasNaQuebra(q, e, de, raioDaBarra(de + origem), -1, semente)
  por(q, lascas === null ? corpo : uniaoDe([corpo, lascas]), (_X, _Y, s) => tingir(s, t.madeira, 0.05), { contorno: 0.3, semente, projeta: projetada(alturaDoAr, 0.34, 1.2 + alturaDoAr * 0.08) })
  const polido: DeAte = [POLIDO[0] - origem, POLIDO[1] - origem]
  const fila = e.D[0] < 0 ? [...trechos].reverse() : trechos
  fila.forEach(([a, b, r], i) => {
    if (r > 0) {
      porOTorneado(q, e, [{ de: a, ate: b, r0: r, r1: r, anel: true }], { tons: t.ferro, brilho: 0.8, ferrugem: 0.4 }, semente + 5 + i * 3, { altura: 1.4, forca: 0.3 })
      return
    }
    por(q, tronco(e, a, b, raioDaBarra(a + origem), raioDaBarra(b + origem)), pinturaDaMadeira(e, a, b, t, polido[1] > a ? polido : null, origem), { bisel: 0.9, contorno: 0.32, semente: semente + 1 })
  })
  if (lascas !== null) por(q, lascas, (X, Y, s, p) => tingir(s, t.crua, 0.34 + batida(X * 3, Y * 3, p) * 0.6), { bisel: 0.4, contorno: 0.34, semente: semente + 2 })
}

function eixoDaBarra(q: Planta, olhar: 0 | 1, teta: number): Eixo {
  const [c, s] = [Math.cos(teta), Math.sin(teta)]
  return novoEixo(olhar, lugar(q, BARRA.de * c, BARRA.de * s, BARRA.z), rumo(q, c, s, 0))
}

/** Uma barra presa no colar, inteira (até a beira) ou quebrada em `ate`. */
function porABarra(q: Praca, t: Tintas, teta: number, ate: number, semente: number): void {
  const e = eixoDaBarra(q, q.olhar, teta)
  porOPedaco(q, e, 0, ate, t, 0, ate < COMPRIDA ? 'noFim' : 'nenhuma', 4, semente)
}

// ---------- as correntes e as algemas ----------

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A curva macia que passa pelos pontos (x, y, z da planta). */
function curva(pontos: readonly Vetor[], passos: number): Vetor[] {
  const ultimo = pontos.length - 1
  const saida: Vetor[] = []
  for (let i = 0; i < ultimo; i += 1) {
    const [p0, p1, p2, p3] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(ultimo, i + 2)]]
    for (let j = 0; j < passos; j += 1) {
      const f = j / passos
      saida.push([catmull(p0[0], p1[0], p2[0], p3[0], f), catmull(p0[1], p1[1], p2[1], p3[1], f), catmull(p0[2], p1[2], p2[2], p3[2], f)])
    }
  }
  saida.push(pontos[ultimo])
  return saida
}

/**
 * A corrente pelo caminho dado (planta, com a altura): elos alternados, um deitado (o aro com o furo) e outro de
 * cutelo (o risco grosso), acesos do lado da luz. O furo é vazado: o chão aparece por ele.
 */
function porACorrente(q: Praca, caminho: readonly Vetor[], t: Tintas, semente: number): void {
  const naVista = curva(caminho, 5).map((v) => aparece(q.olhar, lugar(q, v[0], v[1], v[2])))
  const n = naVista.length
  const X0 = Float64Array.from(naVista, (v) => v[0])
  const Y0 = Float64Array.from(naVista, (v) => v[1])
  const ate = new Float64Array(n)
  for (let i = 1; i < n; i += 1) ate[i] = ate[i - 1] + modulo(X0[i] - X0[i - 1], Y0[i] - Y0[i - 1])
  const fio = ELO.fio
  por(q, cadeia(naVista, fio + 0.5), (X, Y, s, p) => {
    let menor = Infinity
    let aoLongo = 0
    let deTraves = 0
    let rx = 1
    let ry = 0
    for (let i = 1; i < n; i += 1) {
      const dx = X0[i] - X0[i - 1]
      const dy = Y0[i] - Y0[i - 1]
      const l2 = dx * dx + dy * dy
      if (l2 < 1e-6) continue
      const px = X - X0[i - 1]
      const py = Y - Y0[i - 1]
      let h = (px * dx + py * dy) / l2
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const qx = px - dx * h
      const qy = py - dy * h
      const d2 = qx * qx + qy * qy
      if (d2 >= menor) continue
      menor = d2
      aoLongo = ate[i - 1] + h * (ate[i] - ate[i - 1])
      const l = Math.sqrt(l2)
      deTraves = (qy * dx - qx * dy) / l
      rx = dx / l
      ry = dy / l
    }
    // O elo de cutelo (ímpar) passa por cima do deitado (par): os dois se enlaçam na ponta.
    const k = Math.floor(aoLongo / ELO.passo)
    for (const j of k % 2 === 0 ? [k + 1, k - 1, k] : [k, k + 1, k - 1]) {
      const meio = (j + 0.5) * ELO.passo
      const ao = aoLongo - meio
      const luzDaBeira = -((rx * ao + -ry * deTraves) * 0.62 + (ry * ao + rx * deTraves) * 0.48) / (fio + 1)
      if (j % 2 !== 0) {
        if (Math.abs(ao) > ELO.passo * 0.62 || Math.abs(deTraves) > fio * 0.55) continue
        tingir(s, t.ferro, 0.2 + 0.16 * luzDaBeira + 0.12 * passoSuave(fio * 0.55, 0, Math.abs(deTraves + 0.3)) + ruido(aoLongo * 0.5 + p.su, 1.7) * 0.08)
        return
      }
      const oval = modulo(ao / (ELO.passo * 0.68), deTraves / (fio + 0.5))
      if (oval > 1 || oval < 0.42) continue
      tingir(s, t.ferro, 0.18 + 0.2 * Math.max(-0.4, luzDaBeira) * passoSuave(0.42, 0.85, oval) + ruido(aoLongo * 0.4 + p.sv, 2.9) * 0.08)
      sujar(s, FERRUGEM, 0.4 * passoSuave(0.05, 0.25, ruido(aoLongo * 0.15 + p.su, 4.4)))
      return
    }
    s[5] = 0
  }, { contorno: 0.32, semente, projeta: projetada(1.6, 0.36, 0.7) })
}

/** Uma algema aberta deitada no chão: o aro em C, com a boca virada para `boca` (radianos na tela) e a dobradiça. */
function porAAlgema(q: Praca, onde: Vetor, boca: number, t: Tintas, semente: number): void {
  const [cx, cy] = aparece(q.olhar, lugar(q, onde[0], onde[1], onde[2]))
  const { raio, fio } = ALGEMA
  const [bx, by] = [Math.cos(boca), Math.sin(boca)]
  const pontas: readonly Ponto[] = [-1, 1].map((lado): Ponto => {
    const a = boca + lado * ALGEMA.boca
    return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio]
  })
  const forma: Forma = { b: [cx - raio - fio - 1, cy - raio - fio - 1, cx + raio + fio + 1, cy + raio + fio + 1], d: (x, y) => {
    const [dx, dy] = [x - cx, y - cy]
    const r = modulo(dx, dy)
    const naBoca = (dx * bx + dy * by) / (r || 1) > Math.cos(ALGEMA.boca)
    if (!naBoca) return Math.abs(r - raio) - fio
    return Math.min(modulo(x - pontas[0][0], y - pontas[0][1]), modulo(x - pontas[1][0], y - pontas[1][1])) - fio
  } }
  por(q, forma, (x, y, s, p) => {
    const [dx, dy] = [x - cx, y - cy]
    const r = modulo(dx, dy) || 1
    const paraALuz = -(dx * 0.62 + dy * 0.48) / r
    const quina = (r - raio) / fio
    tingir(s, t.ferro, 0.22 + 0.14 * paraALuz * (0.5 - quina * 0.5) + 0.1 * passoSuave(0.2, -0.8, quina) + batida(x * 3, y * 3, p) * 0.3)
  }, { bisel: 0.7, contorno: 0.34, semente, projeta: projetada(1, 0.32, 0.5) })
  // A dobradiça, do lado contrário à boca.
  const [hx, hy] = [cx - bx * raio, cy - by * raio]
  por(q, capsula(hx - by * 1.2, hy + bx * 1.2, hx + by * 1.2, hy - bx * 1.2, 1.35), (x, y, s, p) => tingir(s, t.ferro, 0.3 + batida(x * 4, y * 4, p) * 0.4), { bisel: 0.6, contorno: 0.3, semente: semente + 1 })
}

/** O par de algemas na ponta da corrente, abertas para os dois lados. */
function porOParDeAlgemas(q: Praca, ponta: Vetor, rumoDaPonta: number, t: Tintas, semente: number): void {
  const [c, s] = [Math.cos(rumoDaPonta), Math.sin(rumoDaPonta)]
  const giro = hash(1, 2, semente) * 0.8 - 0.4
  for (const lado of [-1, 1] as const) {
    const [ox, oy] = [c * 5.2 - s * lado * 4.6, s * 5.2 + c * lado * 4.6]
    const onde: Vetor = [ponta[0] + ox, ponta[1] + oy, 1.3]
    // A boca na tela: o rumo da planta girado pelo quarto de volta.
    const naPlanta = Math.atan2(oy, ox) + lado * 0.9 + giro
    porAAlgema(q, onde, Math.atan2(q.uy * Math.cos(naPlanta) + q.ux * Math.sin(naPlanta), q.ux * Math.cos(naPlanta) - q.uy * Math.sin(naPlanta)), t, semente + (lado + 1) * 2)
  }
}

/** O caminho da corrente da barra `teta`: caída para um lado (parada) ou arrastada para trás (girando). */
function caminhoDaCorrente(teta: number, estado: EstadoDaRoda, i: number): Vetor[] {
  const h = hash(i, 7, 5301)
  if (estado === 'girando') {
    return [[174, 0, 34], [173.6, -5, 25], [173, -10.5, 15], [172.6, -16, 5], [172.4, -23, 1.9], [173 + h * 2, -32, 1.9], [174.5 + h * 3.5, -41 - h * 4, 1.9]].map(([r, tg, z]) => emVolta(teta, r, tg, z))
  }
  const lado = h < 0.5 ? -1 : 1
  return [[174, 0, 34], [174.4, 0.3, 24], [174.8, 0.8, 13], [175.4, 1.5, 4], [177 + h * 2, 5 * lado, 1.9], [181 + h * 6, 11 * lado, 1.9], [187 + h * 8, 15.5 * lado - h * 3, 1.9]].map(([r, tg, z]) => emVolta(teta, r, tg, z))
}

/** O rumo (na planta) do último trecho de um caminho. */
function rumoDoFim(caminho: readonly Vetor[]): number {
  const [a, b] = [caminho[caminho.length - 2], caminho[caminho.length - 1]]
  return Math.atan2(b[1] - a[1], b[0] - a[0])
}

function porACorrenteComAlgemas(q: Praca, caminho: readonly Vetor[], t: Tintas, semente: number): void {
  porOParDeAlgemas(q, caminho[caminho.length - 1], rumoDoFim(caminho), t, semente + 10)
  porACorrente(q, caminho, t, semente)
}

// ---------- a partida ----------

/** As barras quebradas da partida: qual, onde quebrou, e o pedaço caído (ponta de cá, rumo na planta, quanto mede). */
interface Quebra {
  readonly barra: number
  readonly em: number
  readonly caido: { readonly de: Ponto; readonly rumo: number }
}
const QUEBRAS: readonly Quebra[] = [
  { barra: 2, em: 68, caido: { de: emVoltaNoChao(angulo(2) + 0.05, 126), rumo: angulo(2) + 26 * GRAUS } },
  { barra: 5, em: 22, caido: { de: emVoltaNoChao(angulo(5) + 0.16, 86), rumo: angulo(5) - 17 * GRAUS } },
]
/** A barra cuja corrente se soltou do olhal e caiu inteira no chão. */
const CORRENTE_SOLTA = { barra: 7, caminho: [[196, 18], [189, 8], [184, -4], [188, -16], [196, -24], [201, -35]] as const }

function emVoltaNoChao(teta: number, r: number): Ponto {
  return [r * Math.cos(teta), r * Math.sin(teta)]
}

/** O pedaço caído de uma barra: deitado no chão, a quebra para o lado do colar, com a cinta e a corrente nele. */
function porOPedacoCaido(q: Praca, t: Tintas, quebra: Quebra, semente: number): void {
  const { de, rumo: r } = quebra.caido
  const comprido = COMPRIDA - quebra.em
  const raio = raioDaBarra(quebra.em)
  const [c, s] = [Math.cos(r), Math.sin(r)]
  const e = novoEixo(q.olhar, lugar(q, de[0], de[1], raio), rumo(q, c, s, 0))
  // A corrente continua presa na cinta: vem do olhal, por baixo, e se arrasta pelo chão para o lado.
  const olhal = CINTA[0] + 3 - quebra.em
  const lado = quebra.barra === 2 ? 1 : -1
  const ponto = (ao: number, a: number): Vetor => [de[0] + c * ao - s * a, de[1] + s * ao + c * a, 1.9]
  const caminho: Vetor[] = [ponto(olhal, lado * 9), ponto(olhal + 4, lado * 17), ponto(olhal - 3, lado * 26), ponto(olhal - 12, lado * 30), ponto(olhal - 18, lado * 37)]
  porACorrenteComAlgemas(q, caminho, t, semente + 40)
  porOPedaco(q, e, 0, comprido, t, quebra.em, 'noComeco', 1.2, semente)
}

/** As lascas soltas no chão perto das quebras e o dente da coroa caído na chapa. */
function porOsCacos(q: Praca, t: Tintas, semente: number): void {
  for (let i = 0; i < 9; i += 1) {
    const quebra = QUEBRAS[i % 2]
    const teta = angulo(quebra.barra) + (hash(i, 1, semente) - 0.5) * 0.5
    const r = BARRA.de + quebra.em + 8 + hash(i, 2, semente) * 40
    const [x, y] = emVoltaNoChao(teta, r)
    const giro = hash(i, 3, semente) * Math.PI
    const comprida = 3 + hash(i, 4, semente) * 6
    const [a0, a1] = [aparece(q.olhar, lugar(q, x - Math.cos(giro) * comprida, y - Math.sin(giro) * comprida, 1)), aparece(q.olhar, lugar(q, x + Math.cos(giro) * comprida, y + Math.sin(giro) * comprida, 1))]
    por(q, capsula(a0[0], a0[1], a1[0], a1[1], 0.9 + hash(i, 5, semente) * 0.7), (X, Y, s, p) => tingir(s, t.crua, 0.3 + batida(X * 4, Y * 4, p) * 0.6), { bisel: 0.5, contorno: 0.34, semente: semente + i, projeta: projetada(0.8, 0.3, 0.4) })
  }
  // O dente que saltou da coroa, deitado na chapa, de lado.
  const a = (DENTES_QUE_FALTAM[0] + 0.5) * PASSO_DO_DENTE + COROA.fase + 0.5
  const [x, y] = emVoltaNoChao(a, BASE.raio - 4)
  const dente = [[-5, -4.4], [5, -2.6], [5, 2.6], [-5, 4.4]].map(([u, v]): Ponto => aparece(q.olhar, lugar(q, x + u * Math.cos(1.1) - v * Math.sin(1.1), y + u * Math.sin(1.1) + v * Math.cos(1.1), BASE.alto + 2)))
  por(q, poligono(dente), (X, Y, s, p) => tingir(s, t.eixo, 0.32 + batida(X * 3, Y * 3, p) * 0.5), { bisel: 0.9, contorno: 0.34, semente: semente + 20, projeta: projetada(1.6, 0.34, 0.6) })
}

// ---------- a peça ----------

/** O que cada barra tem na versão: até onde vai a madeira e a corrente (null = sem corrente pendurada). */
function barrasDa(estado: EstadoDaRoda): { teta: number; ate: number; corrente: Vetor[] | null; i: number }[] {
  return Array.from({ length: BARRAS }, (_, i) => {
    const teta = angulo(i)
    const quebra = estado === 'partida' ? QUEBRAS.find((qb) => qb.barra === i) : undefined
    const solta = estado === 'partida' && i === CORRENTE_SOLTA.barra
    const ate = quebra === undefined ? COMPRIDA : quebra.em
    return { teta, ate, corrente: quebra !== undefined || solta ? null : caminhoDaCorrente(teta, estado, i), i }
  })
}

function porARoda(q: Praca, t: Tintas, estado: EstadoDaRoda, parte: Parte): void {
  const [fixa, gira] = [parte !== 'gira', parte !== 'fixa']
  const barras = barrasDa(estado)
  if (fixa) porATrilha(q, estado, 81000)
  if (estado === 'partida') {
    porOsCacos(q, t, 81100)
    const solta = CORRENTE_SOLTA.caminho.map(([r, tg]) => emVolta(angulo(CORRENTE_SOLTA.barra), r, tg, 1.9))
    porACorrenteComAlgemas(q, solta, t, 81200)
    QUEBRAS.forEach((quebra, i) => porOPedacoCaido(q, t, quebra, 81300 + i * 60))
  }
  if (fixa) porABase(q, t, 81500)
  if (gira) porACoroa(q, t, estado === 'partida', 81600)
  const umaBarra = (b: (typeof barras)[number]): void => {
    if (b.corrente !== null) porACorrenteComAlgemas(q, b.corrente, t, 81700 + b.i * 20)
    porABarra(q, t, b.teta, b.ate, 82000 + b.i * 20)
  }
  if (q.olhar === 0) {
    if (fixa) porOEixo(q, t, 81800)
    if (!gira) return
    for (const b of barras) if (b.corrente !== null) porACorrenteComAlgemas(q, b.corrente, t, 81700 + b.i * 20)
    for (const b of barras) porABarra(q, t, b.teta, b.ate, 82000 + b.i * 20)
    return
  }
  // Na 3/4: as barras de trás antes do eixo, as outras depois, de trás para a frente.
  const fundo = (b: (typeof barras)[number]): number => q.uy * Math.cos(b.teta) + q.ux * Math.sin(b.teta)
  const fila = [...barras].sort((a, b) => fundo(a) - fundo(b))
  if (gira) for (const b of fila) if (fundo(b) < -0.3) umaBarra(b)
  if (fixa) porOEixo(q, t, 81800)
  if (gira) for (const b of fila) if (fundo(b) >= -0.3) umaBarra(b)
}

/** As sombras no chão: a chapa, o eixo alto e, na peça inteira, as barras e os pés das correntes. */
function sombrasDaRoda(p: Planta, k: number, estado: EstadoDaRoda, parte: Parte): Sombra[] {
  const sombras: Sombra[] = []
  if (parte !== 'gira') {
    const base = Array.from({ length: 8 }, (_, i): Ponto => {
      const a = (22.5 + i * 45) * GRAUS
      const [x, y] = lugar(p, BASE.raio * Math.cos(a), BASE.raio * Math.sin(a), 0)
      return [x + 1, y + 1]
    })
    sombras.push(contato(naEscala(poligono(base), k), 0.42))
    const alto = PORCA.ate
    sombras.push({ forma: naEscala(capsula(0, 0, SOMBRA_X * alto, SOMBRA_Y * alto, EIXO.raio), k), z: 0, suave: 6 * k, forca: 0.34 })
  }
  if (parte !== 'inteira') return sombras
  for (const b of barrasDa(estado)) {
    const e = eixoDaBarra(p, 0, b.teta)
    sombras.push({ forma: naEscala(sombraDoEixo(e, [[0, raioDaBarra(0)], [b.ate, raioDaBarra(b.ate)]]), k), z: 0, suave: 3 * k, forca: 0.3 })
  }
  return sombras
}

/** A roda inteira (ou só uma das partes da que gira) no estado pedido. */
function rodaNo(estado: EstadoDaRoda, parte: Parte): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const t: Tintas = {
      madeira: tonsDaMadeira(c.m.barras.rgb, PARADAS_DA_MADEIRA),
      crua: tonsDaMadeira(c.m.barras.rgb, PARADAS_DA_CRUA),
      eixo: tonsDoMetal(c.m.eixo.rgb),
      ferro: tonsDoMetal(materialDaPeca('ferro').rgb),
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: 0 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porARoda({ ...planta, k, pecas, olhar }, t, estado, parte)
          return pecas
        },
        sombras: sombrasDaRoda(planta, k, estado, parte),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

/** A roda inteira em cada versão (a das versões usa esta). */
export function rodaDeEmpurrarNo(estado: EstadoDaRoda): MontarMovel {
  return rodaNo(estado, 'inteira')
}

export const montarRodaDeEmpurrar: MontarMovel = rodaNo('parada', 'inteira')
/** Na `girando`: a parte fixa (a trilha, a chapa e o eixo, com as sombras deles) e a que gira por cima (sem sombra). */
export const montarRodaDeEmpurrarGirandoFixa: MontarMovel = rodaNo('girando', 'fixa')
export const montarRodaDeEmpurrarQueMexe: MontarMovel = rodaNo('girando', 'gira')
/** A coroa, as barras e as correntes dão uma volta a cada 24 s, no sentido do relógio, em volta do meio da pegada. */
export const ANIMACAO_DA_RODA_DE_EMPURRAR: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: VOLTA_MS }

/**
 * BARCO NAUFRAGADO de cima (22/12/2026, item 16 do goal; Porto e navio, variante do bote): o casco partido que a maré
 * deixou na praia, no recife ou no pântano. Cobertura e esconderijo.
 *
 * COMO LÊ A 25%: uma ponta de proa clara e grossa (a amurada), o vão escuro listrado de costelas dentro dela, e o outro
 * lado que não fecha: acaba em tábuas de comprimentos diferentes, com a madeira clara de dentro na ponta de cada uma.
 *
 * O CASCO é uma casca aberta: a meia largura vem de uma tabela (a mesma de proa a popa), e cada ponto dele tem um lugar
 * entre a quilha (0) e a amurada (1). As fiadas de tábua moram em faixas dele, largas no fundo e estreitas no costado, que
 * é o que faz a casca parecer funda vista de cima. O tom de cada fiada sai da inclinação dela contra a luz: o costado de lá
 * escuro, o de cá claro.
 *
 * O CHÃO ENTRA NO CASCO: a água ou a areia do mapa sobe pela quebra e morre na quilha, numa linha torta. Nada é pintado
 * ali, a madeira é que some (serve para areia, água, lama e grama). As costelas saem dessa linha e ficam em pé sozinhas.
 *
 * As versões (`versoes/barcoNaufragadoVersoes.ts`) usam as mesmas partes: a popa é a outra metade deste mesmo barco.
 */
import { hash, passoSuave } from '../../ruido'
import { caixa, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { campo, degrauDoPlano, deitadoNaPegada, emGrade, ESCURO_DO_MAR, FERRUGEM, levarPonto, LIMO, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, pontaLascada, porLasca, porQuebra, porRemo, porSombraDoCorpo, porTabua, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'

/** A altura do casco encalhado, em casas. */
export const ALTURA_DO_BARCO_NAUFRAGADO = 0.6

// ---------- o casco ----------

/** O perfil visto de cima: a popa larga, a boca antes do meio e a proa em ponta, de ombros cheios. */
const LARGURA_DA_POPA = 0.72
export const LUGAR_DA_BOCA = 0.42
const OMBRO_DA_PROA = 2.3

function perfil(t: number): number {
  if (t <= LUGAR_DA_BOCA) return LARGURA_DA_POPA + (1 - LARGURA_DA_POPA) * Math.sin((Math.PI / 2) * Math.max(0, t / LUGAR_DA_BOCA))
  return Math.max(0, 1 - ((t - LUGAR_DA_BOCA) / (1 - LUGAR_DA_BOCA)) ** OMBRO_DA_PROA)
}

/** As linhas do casco: a meia largura, de px em px desde a popa, e quanto a beira anda para fora por px. */
interface Linhas {
  readonly popa: number
  readonly tomba: number
  readonly meia: Float32Array
  readonly abre: Float32Array
}

/** Px de um ponto até a linha do chão que entrou no casco: positivo no seco, negativo onde a madeira está coberta. */
export type Praia = (k: Linhas, x: number, y: number) => number

export interface MedidasDoCasco extends Lugar {
  /** Onde ficariam o painel de popa e a ponta da proa do barco inteiro (px, no referencial do casco). */
  readonly popa: number
  readonly proa: number
  /** A meia largura na boca e a altura da amurada até a quilha (px). */
  readonly boca: number
  readonly alto: number
  /** Quanto a quilha sai do meio, em bocas: o barco tombado mostra mais de um costado que do outro. */
  readonly tomba: number
  readonly praia: Praia
  readonly sem: number
}

export interface Casco extends MedidasDoCasco, Linhas {
  readonly luz: Ponto
  readonly tons: TonsDaMadeira
  /** A beira de cada fiada de tábua, da quilha (0) à amurada (1). */
  readonly beiras: readonly number[]
  readonly seco: (x: number, y: number) => number
  /** O que faz sombra no chão, no referencial do casco: o que está no alto e o pé do que sai do chão. */
  readonly altas: Forma[]
  readonly pes: Forma[]
}

const LARGURA_DA_FIADA = 9.4
const LARGO_NO_FUNDO = 1.5

export function novoCasco(c: ContextoDoMovel, q: MedidasDoCasco): Casco {
  const n = Math.ceil(q.proa - q.popa) + 3
  const meia = Float32Array.from({ length: n }, (_, i) => q.boca * perfil(i / (q.proa - q.popa)))
  const abre = Float32Array.from({ length: n }, (_, i) => (meia[Math.min(n - 1, i + 1)] - meia[Math.max(0, i - 1)]) / 2)
  const linhas: Linhas = { popa: q.popa, tomba: q.tomba, meia, abre }
  const fiadas = limitar(Math.round(q.boca / LARGURA_DA_FIADA), 3, 8)
  // O barco inteiro é maior que o pedaço que se desenha: fora da pegada não há o que medir.
  const naPegada = Math.max(c.hw, c.hh)
  const seco = campo([Math.max(q.popa, -naPegada) - 6, -q.boca - 4, Math.min(q.proa, naPegada) + 6, q.boca + 4], 1.4, (x, y) => q.praia(linhas, x, y) + ruido(x * 0.075 + q.sem, y * 0.075) * 11 + ruido(x * 0.3, y * 0.3 + q.sem) * 3.6)
  return {
    ...q,
    ...linhas,
    luz: luzNaCoisa(c.giro, q.ang),
    tons: madeiraDeMar(c.m.madeira),
    beiras: Array.from({ length: fiadas + 1 }, (_, j) => 1 - (1 - j / fiadas) ** LARGO_NO_FUNDO),
    seco,
    altas: [],
    pes: [],
  }
}

/** As sombras do casco no chão, depois de tudo montado: juntas, para a conta ser feita uma vez por altura. */
export function porSombras(cena: Cena, k: Casco): void {
  const altas = paraSombra(k.altas.map((f) => levada(f, k)))
  const pes = paraSombra(k.pes.map((f) => levada(f, k)))
  cena.sombras.push(contato(pes, 0.3))
  porSombraDoCorpo(cena, altas, k.alto * 0.95)
}

/** O ponto no casco: o lado (-1 em cima, 1 embaixo), o lugar da quilha (0) à amurada (1), a largura desse lado e a beira. */
const AQUI = { lado: 1, w: 0, larga: 1, meia: 1, abre: 0 }

function noCasco(k: Linhas, x: number, y: number): void {
  const n = k.meia.length - 1.001
  const f = x - k.popa < 0 ? 0 : x - k.popa > n ? n : x - k.popa
  const i = Math.floor(f)
  AQUI.meia = Math.max(0.6, k.meia[i] + (k.meia[i + 1] - k.meia[i]) * (f - i))
  AQUI.abre = k.abre[i]
  const quilha = AQUI.meia * k.tomba
  AQUI.lado = y < quilha ? -1 : 1
  AQUI.larga = AQUI.meia - AQUI.lado * quilha
  AQUI.w = Math.abs(y - quilha) / AQUI.larga
}

/** O y de um lugar `w` do costado `lado`, em x. */
export function yNoCasco(k: Linhas, x: number, lado: number, w: number): number {
  noCasco(k, x, 0)
  const quilha = AQUI.meia * k.tomba
  return quilha + lado * w * (AQUI.meia - lado * quilha)
}

/** Como a casca sobe da quilha à amurada: rasa no fundo, a pique no costado. */
const SUBIDA = 2.1

/** Quantos degraus a luz soma no lugar `w` do costado: o de lá, de costas para ela, escurece menos que a conta daria. */
function luzDoCostado(k: Casco, w: number): number {
  const { lado, larga, abre, meia } = AQUI
  const sobe = (k.alto * SUBIDA * w ** (SUBIDA - 1)) / larga
  const t = degrauDoPlano(k.luz, (-sobe * w * abre * larga) / meia, lado * sobe)
  return t < 0 ? t * 0.74 : t * 1.15
}

// ---------- o chão que entra ----------

/** O chão que sobe pela quebra: morre na quilha no x `fundo` e chega ao lugar `sobe` do costado no x `quebra`. */
export function praiaNaQuebra(fundo: number, quebra: number, sobe: number): Praia {
  const comprida = fundo - quebra
  const a2 = (sobe * sobe) / comprida
  return (k, x, y) => {
    noCasco(k, x, y)
    const { w, larga } = AQUI
    return (w * w - a2 * (fundo - x)) / Math.hypot(a2, (2 * w) / larga)
  }
}

const DESMAIA = 11
/** Abaixo disto a madeira está enterrada: nem se mede. É folgado para o chanfro da peça não aparecer no corte. */
const ENTERRADO = -DESMAIA - 3
/** Longe assim da forma o motor nem pinta o ponto. */
const FORA = 5

/** Quanto da madeira aparece: inteira no seco, metade na linha e nada mais longe, debaixo da água ou da areia. */
export function aparece(seco: number): number {
  if (seco >= 2) return 1
  return seco > 0 ? 0.5 + 0.25 * seco : 0.5 * passoSuave(-DESMAIA, 0, seco)
}

// ---------- a casca de tábuas ----------

/** Um pedaço de tábua que falta: o lado, a fiada (0 = junto da quilha) e de onde até onde. */
export interface Rombo {
  readonly lado: number
  readonly fiada: number
  readonly de: number
  readonly ate: number
}

export interface Casca {
  /** Onde cada fiada quebra, por lado (-1 e 1) e por número. */
  readonly quebra: (lado: number, fiada: number) => number
  /** 1 = a parte inteira fica para a direita da quebra; -1 = para a esquerda. */
  readonly rumo: 1 | -1
  /** Onde a fiada acaba do outro lado, se dela só sobrou um pedaço. */
  readonly acaba?: (lado: number, fiada: number) => number
  readonly rombos?: readonly Rombo[]
}

const LASCA_DA_FIADA = 15
/** Quanto uma tábua entra embaixo da vizinha onde estão juntas, e quanto se afasta dela junto da quebra. */
const JUNTA = 1.4
const SOLTA = 2.3
const ATE_ONDE_SOLTA = LASCA_DA_FIADA + 26
/** De quantos em quantos px o tom da fiada é medido. */
const PASSO_DO_TOM = 6

/** As tábuas do casco, vistas por dentro. */
export function porCasca(c: ContextoDoMovel, cena: Cena, k: Casco, q: Casca): void {
  const { rumo, acaba, rombos = [] } = q
  const { beiras, seco } = k
  const N = beiras.length - 1
  const pontas = Array.from({ length: 2 * N }, (_, i) => pontaLascada(k.sem * 3 + i * 17, 3))
  const quebras = Array.from({ length: 2 * N }, (_, i) => q.quebra(i < N ? -1 : 1, i % N))
  const fins = Array.from({ length: 2 * N }, (_, i) => acaba?.(i < N ? -1 : 1, i % N) ?? Infinity * rumo)
  const rombosDe = quebras.map((_, i) => rombos.filter((r) => (r.lado < 0 ? r.fiada : N + r.fiada) === i))
  const fiadaEm = (w: number): number => N * (1 - Math.cbrt((1 - Math.min(0.9999, w)) ** 2))
  const inteira = rumo > 0 ? k.proa + 1 : k.popa - 1
  const longe = rumo > 0 ? Math.min(...quebras) : Math.max(...quebras)
  const b: Caixa = [Math.min(inteira, longe), -k.boca, Math.max(inteira, longe), k.boca]
  /** Px para fora da tábua `j` do costado do ponto (negativo dentro dela). */
  const foraDaTabua = (x: number, j: number): number => {
    const { lado, w, larga } = AQUI
    const i = lado < 0 ? j : N + j
    const meia = ((beiras[j + 1] - beiras[j]) * larga) / 2
    const v = (w - (beiras[j] + beiras[j + 1]) / 2) * larga
    const ao = (x - quebras[i]) * rumo
    let d = Math.abs(v) - meia - JUNTA
    if (ao < ATE_ONDE_SOLTA) d = Math.max(d + SOLTA * passoSuave(ATE_ONDE_SOLTA, LASCA_DA_FIADA, ao), -pontas[i].dentro(ao, v / meia, meia, LASCA_DA_FIADA))
    const doFim = (fins[i] - x) * rumo
    if (doFim < ATE_ONDE_SOLTA) d = Math.max(d, -pontas[(i + 5) % (2 * N)].dentro(doFim, v / meia, meia, LASCA_DA_FIADA))
    for (const r of rombosDe[i]) d = Math.max(d, -Math.max(pontas[i].dentro(r.de + 9 - x, v / meia, meia, 9), pontas[(i + 3) % (2 * N)].dentro(x - r.ate + 11, -v / meia, meia, 11)))
    return d
  }
  const forma = emGrade(b, 0.75, (x, y) => {
    if (seco(x, y) < ENTERRADO) return FORA
    noCasco(k, x, y)
    const { w, larga } = AQUI
    const j = Math.min(N - 1, Math.floor(fiadaEm(w)))
    let d = foraDaTabua(x, j)
    if (d > -2 && j > 0) d = Math.min(d, foraDaTabua(x, j - 1))
    if (d > -2 && j < N - 1) d = Math.min(d, foraDaTabua(x, j + 1))
    return Math.max(d, (w - 1) * larga + 2.4, k.popa - x)
  })
  // Só o costado, em pé, faz sombra: o fundo está enterrado.
  k.altas.push(
    emGrade(b, 2, (x, y) => {
      noCasco(k, x, y)
      return Math.max(forma.d(x, y), (0.5 - AQUI.w) * AQUI.larga, 1 - seco(x, y))
    }),
  )
  // Pelo rombo se vê o chão debaixo do barco, que está na sombra.
  for (const { lado, fiada, de, ate } of rombos) {
    const [ya, yb] = [yNoCasco(k, (de + ate) / 2, lado, beiras[fiada]), yNoCasco(k, (de + ate) / 2, lado, beiras[fiada + 1])]
    cena.sombras.push({ forma: levada(caixa(de - 4, Math.min(ya, yb) - 1, ate + 4, Math.max(ya, yb) + 1, 2), k), z: 0, suave: 2, forca: 0.36 })
  }
  // A fiada é um plano só: a luz é a do meio dela, medida de tanto em tanto ao longo do casco.
  const M = Math.ceil((b[2] - b[0]) / PASSO_DO_TOM) + 2
  const tomDaFiada = Float32Array.from({ length: 2 * N * M }, (_, o) => {
    const i = Math.floor(o / M)
    const meio = (beiras[i % N] + beiras[(i % N) + 1]) / 2
    const x = b[0] + (o % M) * PASSO_DO_TOM
    noCasco(k, x, yNoCasco(k, x, i < N ? -1 : 1, meio))
    return 2.4 + luzDoCostado(k, meio) + 0.6 * (hash(i, k.sem, 2121) - 0.5)
  })
  const { escada } = k.tons
  cena.partes.push(
    c.peca(levada(forma, k), liso(escada[2]), {
      bisel: 0.9,
      contorno: 0.16,
      semente: 1 + k.sem,
      textura: pintarNoLugar(k, (x, y, s) => {
        noCasco(k, x, y)
        const { lado, w, larga } = AQUI
        const j = Math.min(N - 1, Math.floor(fiadaEm(w)))
        const i = lado < 0 ? j : N + j
        const f = Math.max(0, (x - b[0]) / PASSO_DO_TOM)
        const m = Math.floor(f)
        const o = i * M + m
        let t = tomDaFiada[o] + (tomDaFiada[o + 1] - tomDaFiada[o]) * (f - m) + 0.85 * veio(x, w * larga, k.sem + i * 3)
        // A fresta entre duas fiadas e a quina que pega luz ao lado dela. Na proa elas se juntam, e fresta em cima de
        // fresta viraria risco.
        const [doFundo, daBeira] = [(w - beiras[j]) * larga, (beiras[j + 1] - w) * larga]
        const cabe = passoSuave(2, 6, doFundo + daBeira)
        const fresta = Math.min(doFundo, j === N - 1 ? 9 : daBeira)
        if (fresta < 0.9) t -= 1.35 * cabe * (1 - fresta / 0.9)
        const naLuz = lado > 0 ? daBeira : doFundo
        if (naLuz > 0.9 && naLuz < 2.3) t += 0.4 * cabe
        const molhado = seco(x, y)
        if (molhado < 15) t -= 0.75 * passoSuave(15, 0, molhado)
        porTom(s, escada, t)
        if (molhado < 20) {
          tingir(s, LIMO, 0.3 * passoSuave(20, 2, molhado) * passoSuave(-0.1, 0.25, ruido(x * 0.06, y * 0.06 + k.sem)))
          s[5] = aparece(molhado)
        }
        const q01 = (doFundo - daBeira) / (doFundo + daBeira)
        const ao = Math.min((x - quebras[i]) * rumo - LASCA_DA_FIADA * pontas[i].em(q01), (fins[i] - x) * rumo - LASCA_DA_FIADA * pontas[(i + 5) % (2 * N)].em(q01))
        if (ao < 24) porQuebra(s, k.tons, Math.max(0, ao), w * larga, k.sem + i, 13)
      }),
    }),
  )
}

// ---------- as costelas ----------

export interface Costela {
  readonly x: number
  /** Quanto a ponta de cima fica adiantada em relação ao pé (px): a costela sai a prumo da quilha e se curva. */
  readonly inclina: number
  /** Até que altura do costado ela vai em cada lado (cima, baixo). */
  readonly ate: Ponto
}

/** A meia largura no pé e quanto ela afina até a ponta. */
const MEIA_DA_COSTELA = 3
const AFINA_A_COSTELA = 0.6
/** A ponta inteira para isto antes da beira de fora, para sumir debaixo da amurada. */
const DEBAIXO_DA_AMURADA = 2
const LASCA_DA_COSTELA = 7
/** Quanto a ponta da costela tem de estar longe da linha do chão (px) para ela valer a pena. */
const PONTA_NO_SECO = 14
const ENTERRADA = -1
/** Daqui para cima a costela chega à amurada; abaixo, a ponta é quebrada. */
const INTEIRA = 0.95

/**
 * Costelas nos `xs` dados, com a ponta escolhida por quem monta. Elas se abrem em leque (`abre` px na primeira e na
 * última), e nenhuma fica bem no passo nem bem no rumo: iguais e paralelas, liam como escada.
 */
export function costelasEm(k: Casco, xs: readonly number[], abre: number, ate: (i: number) => Ponto): Costela[] {
  const [meio, metade] = [(xs[0] + xs[xs.length - 1]) / 2, (xs[xs.length - 1] - xs[0]) / 2]
  return xs.map((x, i) => ({ x: x + (hash(i, k.sem, 2131) - 0.5) * 3, inclina: (hash(i, k.sem, 2132) - 0.5) * 6 + (abre * (x - meio)) / metade, ate: ate(i) }))
}

export function porCostelas(c: ContextoDoMovel, cena: Cena, k: Casco, todas: readonly Costela[]): void {
  const { seco } = k
  // A costela que só mostraria a pontinha fora da areia não entra: ela virava um borrão solto no chão.
  const noSeco = ({ x, inclina, ate }: Costela, lado: number): number => {
    const w = ate[lado < 0 ? 0 : 1]
    const xDaPonta = x + inclina * w * w
    return seco(xDaPonta, yNoCasco(k, xDaPonta, lado, w)) > PONTA_NO_SECO ? w : ENTERRADA
  }
  const costelas = todas.map((q): Costela => ({ ...q, ate: [noSeco(q, -1), noSeco(q, 1)] }))
  const pontas = costelas.map((_, i) => [pontaLascada(k.sem + i * 7, 2), pontaLascada(k.sem + i * 7 + 3, 2)] as const)
  const xs = costelas.map((q) => q.x)
  const folga = 4 + Math.max(...costelas.map((q) => Math.abs(q.inclina)))
  const b: Caixa = [Math.min(...xs) - folga, -k.boca, Math.max(...xs) + folga, k.boca]
  /** A costela mais perto do ponto: o número, os px até o eixo dela e os px até a altura em que ela acaba. */
  const PERTO = { i: 0, eixo: 0, ate: 0, j: 0, meia: MEIA_DA_COSTELA }
  const maisPerto = (x: number, y: number): void => {
    noCasco(k, x, y)
    const { lado, w, larga } = AQUI
    PERTO.eixo = Infinity
    for (let i = 0; i < costelas.length; i += 1) {
      const eixo = x - costelas[i].x - costelas[i].inclina * w * w
      if (Math.abs(eixo) >= Math.abs(PERTO.eixo)) continue
      PERTO.i = i
      PERTO.eixo = eixo
    }
    PERTO.j = lado < 0 ? 0 : 1
    PERTO.ate = (costelas[PERTO.i].ate[PERTO.j] - w) * larga
    PERTO.meia = MEIA_DA_COSTELA - AFINA_A_COSTELA * w
  }
  const forma = emGrade(b, 0.75, (x, y) => {
    if (seco(x, y) < ENTERRADO) return FORA
    maisPerto(x, y)
    const { i, j, eixo, ate, meia } = PERTO
    // A ponta quebrada é rasgada; a inteira some embaixo da amurada.
    const daPonta = costelas[i].ate[j] < INTEIRA ? pontas[i][j].dentro(ate, eixo / meia, meia, LASCA_DA_COSTELA) : ate - DEBAIXO_DA_AMURADA
    return Math.max(Math.abs(eixo) - meia, -daPonta)
  })
  k.altas.push(
    emGrade(b, 1.6, (x, y) => {
      const d = forma.d(x, y)
      noCasco(k, x, y)
      return Math.max(d, 1 - seco(x, y), (0.45 - AQUI.w) * AQUI.larga)
    }),
  )
  k.pes.push(emGrade(b, 1.6, (x, y) => Math.max(forma.d(x, y), 1 - seco(x, y))))
  const { escada } = k.tons
  cena.partes.push(
    c.peca(levada(forma, k), liso(escada[3]), {
      bisel: 1.4,
      contorno: 0.18,
      semente: 2 + k.sem,
      projeta: { dist: 2.6, forca: 0.36, suave: 0.9 },
      textura: pintarNoLugar(k, (x, y, s) => {
        maisPerto(x, y)
        const { w, larga } = AQUI
        const { i, j, eixo, ate, meia } = PERTO
        const daLuz = luzDoCostado(k, w)
        const molhado = seco(x, y)
        // O barrote é grosso: a cara dele pega mais luz que a tábua em que ele encosta.
        porTom(s, escada, 3.1 + (daLuz < 0 ? 0.62 : 0.85) * daLuz + 0.5 * (hash(i, k.sem, 2133) - 0.5) + 0.8 * veio(w * larga, eixo, k.sem + i * 5) - 0.7 * passoSuave(13, 0, molhado))
        tingir(s, LIMO, 0.24 * passoSuave(16, 2, molhado))
        if (costelas[i].ate[j] < INTEIRA) porQuebra(s, k.tons, Math.max(0, ate - LASCA_DA_COSTELA * pontas[i][j].em(eixo / meia)), eixo, k.sem + i, 9)
        s[5] = aparece(molhado)
      }),
    }),
  )
}

// ---------- a quilha por dentro ----------

export interface Quilha {
  readonly de: number
  readonly ate: number
  /** Quanto cada ponta é comida pela quebra (px): 0 = inteira. */
  readonly quebra: Ponto
  readonly meia?: number
  /** Onde estão as cavilhas, uma por costela. */
  readonly cavilhas?: readonly number[]
}

const RAIO_DA_CAVILHA = 1.15

/** A viga do meio, por cima do pé das costelas. */
export function porQuilha(c: ContextoDoMovel, cena: Cena, k: Casco, { de, ate, quebra, meia = 4, cavilhas = [] }: Quilha): void {
  const [doIni, doFim] = [pontaLascada(k.sem + 91), pontaLascada(k.sem + 92)]
  const naQuilha = (x: number, y: number): number => y - yNoCasco(k, x, 1, 0)
  const pontas = (x: number, q: number): number => Math.min(quebra[0] > 0 ? doIni.dentro(x - de, q, meia, quebra[0]) : x - de, quebra[1] > 0 ? doFim.dentro(ate - x, q, meia, quebra[1]) : ate - x)
  const [ya, yb, yc] = [yNoCasco(k, de, 1, 0), yNoCasco(k, ate, 1, 0), k.boca * k.tomba]
  const b: Caixa = [de, Math.min(ya, yb, yc) - meia, ate, Math.max(ya, yb, yc) + meia]
  const forma: Forma = {
    b,
    d: (x, y) => {
      const v = naQuilha(x, y)
      return Math.max(Math.abs(v) - meia, -pontas(x, v / meia))
    },
  }
  cena.partes.push(
    c.peca(levada(forma, k), liso(k.tons.escada[3]), {
      bisel: 1.3,
      contorno: 0.2,
      semente: 3 + k.sem,
      projeta: { dist: 2.4, forca: 0.36, suave: 0.9 },
      textura: pintarNoLugar(k, (x, y, s) => {
        const v = naQuilha(x, y)
        const molhado = k.seco(x, y)
        porTom(s, k.tons.escada, 3.35 + 0.9 * veio(x, v, k.sem + 41) - 0.6 * passoSuave(14, 0, molhado))
        const quebrada = Math.min(quebra[0] > 0 ? x - de - quebra[0] * doIni.em(v / meia) : Infinity, quebra[1] > 0 ? ate - quebra[1] * doFim.em(v / meia) - x : Infinity)
        if (quebrada < Infinity) porQuebra(s, k.tons, Math.max(0, quebrada), v, k.sem + 5, 10)
        for (const xc of cavilhas) tingir(s, FERRUGEM, 0.8 * passoSuave(RAIO_DA_CAVILHA + 0.4, RAIO_DA_CAVILHA - 0.4, Math.hypot(x - xc, v)))
        s[5] = aparece(molhado)
      }),
    }),
  )
}

// ---------- a amurada ----------

export interface Amurada {
  readonly lado: number
  readonly de: number
  readonly ate: number
  /** Quanto cada ponta é comida pela quebra (px): 0 = inteira. */
  readonly quebra: Ponto
}

const MEIA_DA_AMURADA = 3.5
/** Onde o verdugo (a régua de fora, mais baixa) encontra o tampo, em px da beira. */
const VERDUGO = 2.5
/** De quantos em quantos px uma tábua do tampo emenda na outra, de viés. */
const PASSO_DA_EMENDA = 74

/** A régua grossa por cima do costado: o tampo claro e, por fora, o verdugo, um degrau mais baixo. */
export function porAmurada(c: ContextoDoMovel, cena: Cena, k: Casco, { lado, de, ate, quebra }: Amurada): void {
  const sem = k.sem + (lado < 0 ? 61 : 71) + Math.abs(Math.round(de))
  const [doIni, doFim] = [pontaLascada(sem, 3), pontaLascada(sem + 1, 3)]
  /** Px para dentro da beira de fora. */
  const recuo = (x: number, y: number): number => {
    noCasco(k, x, y)
    return (AQUI.meia - lado * y) / Math.sqrt(1 + AQUI.abre * AQUI.abre)
  }
  const forma = emGrade([de, lado < 0 ? -k.boca - 1 : -1, ate, lado < 0 ? 1 : k.boca + 1], 0.75, (x, y) => {
    const r = recuo(x, y) + 0.8 * ruido(x * 0.13 + sem, 3)
    const v = r / MEIA_DA_AMURADA - 1
    const pontas = Math.min(quebra[0] > 0 ? doIni.dentro(x - de, v, MEIA_DA_AMURADA, quebra[0]) : x - de, quebra[1] > 0 ? doFim.dentro(ate - x, v, MEIA_DA_AMURADA, quebra[1]) : ate - x)
    return Math.max(Math.abs(r - MEIA_DA_AMURADA) - MEIA_DA_AMURADA, -pontas, -lado * y - 0.5)
  })
  k.altas.push(forma)
  cena.partes.push(
    c.peca(levada(forma, k), liso(k.tons.escada[4]), {
      bisel: 1.3,
      contorno: 0.2,
      semente: 4 + k.sem,
      projeta: { dist: 6.5, forca: 0.34, suave: 1.6 },
      textura: pintarNoLugar(k, (x, y, s) => {
        const r = recuo(x, y)
        const v = r / MEIA_DA_AMURADA - 1
        let t = (r < VERDUGO ? 3.45 : 4.2) + 0.85 * veio(x, r, sem)
        const quina = Math.abs(r - VERDUGO)
        if (quina < 0.6) t -= 1.1 * (1 - quina / 0.6)
        const naTabua = (((x + 1.6 * r + sem * 13) % PASSO_DA_EMENDA) + PASSO_DA_EMENDA) % PASSO_DA_EMENDA
        const emenda = Math.abs(naTabua - PASSO_DA_EMENDA / 2)
        if (emenda < 0.6) t -= 1.1 * (1 - emenda / 0.6)
        porTom(s, k.tons.escada, t)
        // Os dois pregos de cada lado da emenda.
        if (r > VERDUGO) for (const lugar of [-4.5, 4.5]) tingir(s, FERRUGEM, 0.7 * passoSuave(1.1, 0.4, Math.hypot(naTabua - PASSO_DA_EMENDA / 2 - lugar, r - 4.6)))
        const ateIni = quebra[0] > 0 ? x - de - quebra[0] * doIni.em(v) : Infinity
        const ateFim = quebra[1] > 0 ? ate - quebra[1] * doFim.em(v) - x : Infinity
        porQuebra(s, k.tons, Math.max(0, Math.min(ateIni, ateFim)), r, sem, 13)
      }),
    }),
  )
}

// ---------- os bancos, o convés e a roda de proa ----------

/** Antes deste lugar do costado, a tábua de través não chegou à amurada: está quebrada. */
const CHEGA_NA_AMURADA = 0.88

/** A tábua de través (o banco), de um lugar do costado de cima a um do de baixo. */
export function porTravessa(c: ContextoDoMovel, cena: Cena, k: Casco, x: number, [cima, baixo]: Ponto, sem: number, meia = 6.2): void {
  // Na proa o casco fecha dentro da largura da tábua: ela vai até onde a beira mais estreita deixa.
  const y0 = Math.max(yNoCasco(k, x - meia, -1, cima), yNoCasco(k, x + meia, -1, cima))
  const y1 = Math.min(yNoCasco(k, x - meia, 1, baixo), yNoCasco(k, x + meia, 1, baixo))
  const [px, py] = levarPonto(k, x, (y0 + y1) / 2)
  const a = (y1 - y0) / 2
  const pregos: Ponto[] = [[-a + 6, -meia * 0.5], [-a + 6, meia * 0.5], [a - 6, -meia * 0.5], [a - 6, meia * 0.5]]
  porTabua(c, cena, k.tons, {
    x: px,
    y: py,
    ang: k.ang + QUARTO,
    a,
    b: meia,
    sem: k.sem + sem,
    tom: 3.95,
    quebra: [cima < CHEGA_NA_AMURADA ? 14 : 0, baixo < CHEGA_NA_AMURADA ? 14 : 0],
    alto: 0,
    projeta: { dist: 6, forca: 0.42, suave: 1.5 },
    pregos: pregos.filter(([ao]) => (ao < 0 ? cima : baixo) >= CHEGA_NA_AMURADA),
  })
}

const TABUA_DO_CONVES = 9
const LASCA_DO_CONVES = 12

/** O tabuado que fecha a proa, de `de` até a ponta: a cova do esconderijo fica embaixo dele. `falta` = tábuas arrancadas. */
export function porConvesDaProa(c: ContextoDoMovel, cena: Cena, k: Casco, de: number, falta: readonly number[]): void {
  const daTabua = (y: number): number => Math.floor(y / TABUA_DO_CONVES + 0.5)
  const ultima = Math.ceil(k.boca / TABUA_DO_CONVES) + 1
  const pontas = Array.from({ length: 2 * ultima + 1 }, (_, i) => pontaLascada(k.sem + 200 + i, 3))
  /** Onde a tábua `j` começa: umas passam da viga, as arrancadas acabam em lasca no meio. */
  const comeco = (j: number): number => de - 3.5 * hash(j + 40, k.sem, 2141) + (falta.includes(j) ? 24 + 9 * hash(j + 40, k.sem, 2142) : 0)
  const foraDaTabua = (x: number, y: number, j: number): number => {
    const v = (y / TABUA_DO_CONVES - j) * 2
    const ponta = falta.includes(j) ? pontas[limitar(j + ultima, 0, 2 * ultima)].dentro(x - comeco(j), v, TABUA_DO_CONVES / 2, LASCA_DO_CONVES) : x - comeco(j)
    return Math.max(((Math.abs(v) - 1) * TABUA_DO_CONVES) / 2 - 1.4, -ponta)
  }
  const forma = emGrade([de - 5, yNoCasco(k, de - 5, -1, 1), k.proa, yNoCasco(k, de - 5, 1, 1)], 0.75, (x, y) => {
    noCasco(k, x, y)
    const j = daTabua(y)
    return Math.max((AQUI.w - 0.93) * AQUI.larga, x - k.proa + 6, Math.min(foraDaTabua(x, y, j), foraDaTabua(x, y, j - 1), foraDaTabua(x, y, j + 1)))
  })
  cena.partes.push(
    c.peca(levada(forma, k), liso(k.tons.escada[3]), {
      bisel: 1,
      contorno: 0.2,
      semente: 5 + k.sem,
      projeta: { dist: 5, forca: 0.4, suave: 1.4 },
      textura: pintarNoLugar(k, (x, y, s) => {
        const j = daTabua(y)
        const v = (y / TABUA_DO_CONVES + 0.5 - j) * TABUA_DO_CONVES
        let t = 3.3 + 0.75 * (hash(j + 40, k.sem, 2143) - 0.5) + 0.9 * veio(x, y, k.sem + j)
        const fresta = Math.min(v, TABUA_DO_CONVES - v)
        if (fresta < 0.8) t -= 1.7 * (1 - fresta / 0.8)
        porTom(s, k.tons.escada, t)
        const inteira = !falta.includes(j)
        if (inteira) tingir(s, FERRUGEM, 0.7 * passoSuave(1.1, 0.4, Math.hypot(x - de - 3, Math.abs(v - TABUA_DO_CONVES / 2) - 2.2)))
        else porQuebra(s, k.tons, Math.max(0, x - comeco(j) - LASCA_DO_CONVES * pontas[limitar(j + ultima, 0, 2 * ultima)].em((v / TABUA_DO_CONVES) * 2 - 1)), y, k.sem + j, 10)
      }),
    }),
  )
}

/** A roda de proa: o barrote em pé que fecha a ponta, entre as duas amuradas, com a cara cortada um pouco à frente. */
export function porRodaDeProa(c: ContextoDoMovel, cena: Cena, k: Casco, comprida: number): void {
  const [de, ate] = [k.proa - comprida, k.proa + 2]
  const forma: Forma = { b: [de, -5, ate, 5], d: (x, y) => Math.max(Math.abs(y) - 2.6 - 1.9 * limitar((x - de) / comprida, 0, 1), de - x, x - ate + 0.12 * y * y) }
  k.altas.push(forma)
  cena.partes.push(
    c.peca(levada(forma, k), liso(k.tons.escada[3]), {
      bisel: 1.5,
      contorno: 0.2,
      semente: 6 + k.sem,
      projeta: { dist: 3, forca: 0.38, suave: 1 },
      textura: pintarNoLugar(k, (x, y, s) => porTom(s, k.tons.escada, (x > ate - 6 ? 4.4 : 3.6) + 0.9 * veio(x, y, k.sem + 77))),
    }),
  )
}

// ---------- a proa (o desenho de partida) ----------

/** Uma lasca: o lugar em frações dos meios lados da pegada, o comprimento, a largura e o giro. */
export type LascaNoChao = readonly [fx: number, fy: number, comprida: number, larga: number, ang: number]

/** As lascas em volta do casco, em ninhos: soltas uma a uma pelo chão viravam confete. */
export function porLascas(c: ContextoDoMovel, cena: Cena, tons: TonsDaMadeira, sem: number, l: ReturnType<typeof deitadoNaPegada>, lascas: readonly LascaNoChao[]): void {
  lascas.forEach(([fx, fy, comprida, larga, ang], i) => {
    const [x, y] = levarPonto(l, fx * (l.hw - 9), fy * (l.hh - 7))
    porLasca(c, cena, tons, { x, y, ang: l.ang + ang }, comprida, larga, sem + 301 + i * 13)
  })
}

/** A folga entre a pegada e o casco: nela ficam as lascas e a sombra. */
export const FOLGA_DO_CASCO = 7

/** Os degraus da quebra, da quilha à amurada, em frações do comprimento: o costado de lá perdeu mais tábua que o de cá. */
const QUEBRA_DE_LA = [0.2, 0.12, 0.2, 0.09, 0.26, 0.16]
const QUEBRA_DE_CA = [0.15, 0.24, 0.05, 0.13, -0.02, 0.07]

export const montarBarcoNaufragado: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  const { hw, hh } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const proa = hw - 4
  const quebra = -hw * 0.7
  const em = (t: number): number => quebra + (proa - quebra) * t
  // A proa é a metade de um barco do dobro do tamanho: a boca dele fica bem na quebra.
  const popa = proa - (proa - quebra) / (1 - LUGAR_DA_BOCA)
  const k = novoCasco(c, { ...l, popa, proa, boca: hh - FOLGA_DO_CASCO, alto: ALTURA_DO_BARCO_NAUFRAGADO * G, tomba: -0.1, praia: praiaNaQuebra(em(0.44), em(-0.06), 0.74), sem: 11 })
  porCasca(c, cena, k, { rumo: 1, quebra: (lado, j) => em((lado < 0 ? QUEBRA_DE_LA : QUEBRA_DE_CA)[Math.min(5, j)]), rombos: [{ lado: 1, fiada: 2, de: em(0.42), ate: em(0.6) }] })
  const n = Math.max(4, Math.round((proa - quebra) / 29))
  const xs = Array.from({ length: n }, (_, i) => em(-0.04 + (0.78 * i) / (n - 1)))
  porCostelas(c, cena, k, costelasEm(k, xs, 5, (i) => (i === 0 ? [0.72, 0.99] : i === 1 ? [0.99, 0.84] : i === 2 ? [0.8, 0.99] : [0.99, 0.99])))
  porQuilha(c, cena, k, { de: em(0.12), ate: em(0.9), quebra: [0, 0], cavilhas: xs })
  porTravessa(c, cena, k, em(0.3), [-0.12, 0.93], 21)
  porTravessa(c, cena, k, em(0.52), [0.93, 0.93], 22)
  porTravessa(c, cena, k, em(0.7) + 2, [0.95, 0.95], 23, 3.6)
  porConvesDaProa(c, cena, k, em(0.7), [-1])
  porAmurada(c, cena, k, { lado: -1, de: em(0.11), ate: proa, quebra: [18, 0] })
  porAmurada(c, cena, k, { lado: 1, de: em(-0.07), ate: proa, quebra: [18, 0] })
  porRodaDeProa(c, cena, k, 26)
  porSombras(cena, k)
  const [rx, ry] = levarPonto(l, em(0.27), hh * 0.12)
  porRemo(c, cena, k.tons, { x: rx, y: ry, ang: l.ang + 2.42 }, Math.min(hw * 0.98, hh * 1.7), 7, 14, { dist: 5, forca: 0.36, suave: 1.3 })
  porLascas(c, cena, k.tons, k.sem, l, [[-0.93, -0.36, 26, 6.4, 0.5], [-0.86, -0.14, 15, 4.4, -0.7], [-0.95, 0.3, 19, 5, 1.2], [-0.78, 0.44, 13, 3.8, 0.1], [-0.84, -0.82, 24, 5.6, -0.25], [-0.68, -0.96, 12, 3.6, 0.5]])
}

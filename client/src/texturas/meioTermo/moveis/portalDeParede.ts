/**
 * PORTAL DE PAREDE (22/12/2026, família "Portais de luz" do item 16 do goal): a passagem encostada na parede, no lugar da
 * porta, vista do alto. Vai em masmorra, torre de mago, templo e laboratório, quase sempre em par: um em cada ponta da
 * viagem, com a mesma cor. O `portalMagico` de antes é desenhado de frente, em pé no meio do chão; este é o de encostar.
 *
 * COMO LÊ DE LONGE (25%): um olho de luz deitado, claro na beira e escuro no meio, abraçado por três blocos de pedra e com
 * uma escadinha clara na frente. A cor diz qual é o par dele.
 *
 * COMO É FEITO, de baixo para cima: a sombra da moldura, os dois degraus, o leque de luz que cai neles e no piso, a moldura
 * com o vão cortado e a BOCA: a elipse de 1,6 casa por 0,5, em espiral. O escuro do meio fica mais perto da parede do que
 * do degrau, como o fundo de um funil visto de cima; exatamente no meio ele lia como alvo. O fecho da moldura passa por
 * cima da beira da luz, e é ele que diz que a luz está dentro da pedra, e não pintada em cima.
 *
 * As outras versões (violeta com cristais, rubro em ferro com chifres, dourado com colunas, e o apagado) estão em
 * `versoes/portalDeParedeVersoes.ts`. Com a luz desligada no painel (`variante` 1), fica a moldura da versão com o vão
 * vazio. Materiais: `pedra` e, na versão rubra, `metal`.
 */
import type { Rgb } from '../../ruido'
import { caixa, elipse, menos, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { liso, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { blocoRustico, passo } from './fossoDeArena'
import { acesa, CIANO, entre, halo, porLuz, tomDaLuz, type TintaDaLuz } from './apoioDosPortaisDeLuz'

/** 2,8 x 1,1 casas, em px do desenho. */
const PEGADA_DO_PORTAL: Ponto = [156.8, 61.6]
/** A altura da moldura, em casas. */
const ALTURA_DO_PORTAL = 1.2
/** O meio e os meios lados da boca: 1,6 casa por 0,5. */
export const BOCA = { y: -1, rx: 44.8, ry: 14 } as const
/** O escuro levantado: o cinza frio da pedra na sombra. */
export const ESCURO_DO_PORTAL: Rgb = [0x42, 0x41, 0x46]

const ELIPSE_DA_BOCA = elipse(0, BOCA.y, BOCA.rx, BOCA.ry)

/** A distância até a beira da boca (px; negativa por dentro). */
export const ateABoca = (x: number, y: number): number => ELIPSE_DA_BOCA.d(x, y)

/** A boca crescida `folga` px: o vão que a moldura deixa. */
export const vao = (folga: number): Forma => elipse(0, BOCA.y, BOCA.rx + folga, BOCA.ry + folga)

// ---------- a pedra que pega a luz ----------

/** Quanto da luz do portal chega ao ponto, de 0 a 1. */
export type Alcance = (x: number, y: number) => number

/** Na moldura: forte na beira do vão, some em um quarto de casa. */
export const naMoldura: Alcance = (x, y) => Math.exp(-Math.max(0, ateABoca(x, y)) / 7.5)

/** Nos degraus: a luz desce da boca, mais no meio do que nos lados. */
export const nosDegraus: Alcance = (x, y) => Math.exp(-Math.max(0, ateABoca(x, y)) / 15) * (1 - 0.6 * passo(24, 62, Math.abs(x)))

/** A que distância da beira corre o sulco lavrado da pedra (px), e a meia largura dele. */
const SULCO = 5.2
const MEIO_SULCO = 0.75

/**
 * O material com a luz do portal por cima. `sulco`: a pedra é lavrada, com um sulco que acompanha a beira do bloco; perto da
 * boca a luz entra nele.
 */
export function comLuz(material: MaterialDaPeca, tinta: TintaDaLuz | null, alcance: Alcance, sulco = false): Textura {
  const base = texturaDaClasse(material.classe)
  // Um tom abaixo do claro: com o chanfro aceso por cima, o claro estourava.
  const naPedra = tinta === null ? null : entre(tinta.viva, tinta.clara, 0.42)
  return (u, v, x, y, p, s, escala) => {
    base?.(u, v, x, y, p, s, escala)
    const k = tinta === null ? 0 : alcance(x, y)
    if (sulco) {
      const daBeira = -p.forma.d(x, y) - SULCO
      const nele = Math.max(0, Math.min(1, (MEIO_SULCO - Math.abs(daBeira)) * escala + 0.5))
      if (nele > 0) {
        s[3] -= 0.3 * nele
        if (tinta !== null && k > 0.02) {
          const aceso = nele * Math.min(1, k * 1.9)
          tingir(s, tinta.clara, aceso)
          s[3] += 0.3 * aceso
          s[4] = aceso
        }
      } else if (daBeira > 0 && daBeira < 2) s[3] += 0.07 * (1 - daBeira / 2)
    }
    if (naPedra === null || k < 0.02) return
    tingir(s, naPedra, 0.55 * k * (1 - s[4]))
    s[4] = Math.max(s[4], 0.62 * k)
  }
}

export interface PedraLavrada {
  readonly cantos: readonly Ponto[]
  readonly sem: number
  readonly tom?: number
  /** Quanto de quina quebrada (px): ausente = quase nada. */
  readonly gasta?: number
}

export interface ComoAssenta {
  readonly material: MaterialDaPeca
  readonly tinta: TintaDaLuz | null
  readonly alcance: Alcance
  readonly bisel: number
  /** A que distância cai a sombra dela no que está embaixo (px). */
  readonly sobe: number
  readonly sulco?: boolean
  /** O que se tira de cada pedra: o vão da boca. */
  readonly corta?: Forma
}

/** Assenta as pedras, uma ao lado da outra, cada uma com o seu tom. */
export function assentar(c: ContextoDoMovel, cena: Cena, pedras: readonly PedraLavrada[], { material, tinta, alcance, bisel, sobe, sulco, corta }: ComoAssenta): void {
  for (const { cantos, sem, tom = 1, gasta = 1.6 } of pedras) {
    const inteira = blocoRustico(cantos, sem, gasta * 0.5, gasta)
    cena.partes.push(c.peca(corta === undefined ? inteira : menos(inteira, corta), material, {
      bisel,
      contorno: 0.2,
      tom,
      semente: sem,
      textura: comLuz(material, tinta, alcance, sulco),
      projeta: { dist: sobe, forca: 0.34, suave: 0.8 + sobe * 0.16 },
    }))
  }
}

// ---------- a luz no piso ----------

/** De onde o leque se abre: atrás da boca, dentro da parede. */
const OLHO_DO_LEQUE = -48
const FIM_DO_LEQUE = 158
/** Meia abertura do leque (rad). */
const ABERTURA = 0.82
/** As três faixas do leque: para onde apontam (rad; 0 = para a frente), a largura e a força. */
const FAIXAS: readonly (readonly [number, number, number])[] = [[-0.46, 0.17, 0.62], [0.04, 0.18, 0.6], [0.5, 0.15, 0.54]]

/**
 * O leque: um clarão só, aberto da boca para o piso, com três faixas moles um pouco mais fortes, a do meio e as duas que
 * abrem. Raios soltos, com o piso limpo entre um e outro, liam como os braços de uma água-viva; um raio só no meio, como um
 * holofote; e a força caindo por igual do meio para fora, como uma mancha nos degraus.
 */
function lequeDeLuz(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  const chao = poligono([[-40, 4], [40, 4], [112, 62], [74, 100], [0, 112], [-74, 100], [-112, 62]])
  porLuz(c, cena, chao, entre(tinta.viva, tinta.clara, 0.5), sem + 1, (_u, _v, x, y, _p, s) => {
    const dy = y - OLHO_DO_LEQUE
    const longe = Math.sqrt(x * x + dy * dy)
    const rumo = Math.atan2(x, dy)
    const deLado = Math.abs(rumo) / ABERTURA
    s[4] = 1
    s[5] = 0
    if (deLado >= 1 || longe >= FIM_DO_LEQUE) return
    let faixa = 0.52
    for (const [para, larga, forca] of FAIXAS) faixa += forca * Math.exp(-(((rumo - para) / larga) ** 2))
    const morre = 1 - passo(70, FIM_DO_LEQUE - 4, longe)
    s[5] = 0.56 * faixa * (1 - deLado ** 3) ** 1.6 * passo(50, 62, longe) * morre ** 1.1 * (1 + 0.25 * ruido(rumo * 9 + sem, longe * 0.02))
  })
}

// ---------- a boca ----------

/** A espiral: quantos braços, quanto torcem, e a fina por cima. */
const BRACOS = 3
const TORCAO = 4.6
const BRACOS_FINOS = 5
const TORCAO_FINA = 8.5
/** Quanto o fundo do funil sobe para a parede e foge para o lado (px). */
const FUNDO: Ponto = [5, -4.6]

/** Quanto a luz passa da beira da boca neste rumo (px): línguas curtas, em lugares desiguais. */
function lingua(x: number, y: number, sem: number): number {
  const u = x / BOCA.rx
  const v = (y - BOCA.y) / BOCA.ry
  const r = Math.hypot(u, v) || 1
  const n = ruido((u / r) * 2.7 + sem, (v / r) * 2.7) + 0.55 * ruido((u / r) * 7.3 + sem, (v / r) * 7.3 + 3)
  return 0.3 + 5 * Math.max(0, n)
}

/** A boca acesa: o clarão na pedra, o redemoinho e a beira quase branca, de grossura desigual. */
function bocaAcesa(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  halo(c, cena, [0, BOCA.y + 1], BOCA.rx + 26, BOCA.ry + 20, 0.62, entre(tinta.viva, tinta.clara, 0.5), sem)
  porLuz(c, cena, vao(2.6), tinta.miolo, sem + 1, acesa(0.8), 1.6)
  const forma: Forma = {
    b: [-BOCA.rx - 6, BOCA.y - BOCA.ry - 6, BOCA.rx + 6, BOCA.y + BOCA.ry + 6],
    d: (x, y) => ateABoca(x, y) - lingua(x, y, sem),
  }
  porLuz(c, cena, forma, tinta.clara, sem + 2, (_u, _v, x, y, _p, s) => {
    // O funil: quanto mais fundo, mais perto da parede. Duas voltas da conta bastam.
    let u = x / BOCA.rx
    let v = (y - BOCA.y) / BOCA.ry
    let r = Math.hypot(u, v)
    for (let i = 0; i < 2; i += 1) {
      const k = Math.max(0, 1 - r)
      u = (x - FUNDO[0] * k) / BOCA.rx
      v = (y - BOCA.y - FUNDO[1] * k) / BOCA.ry
      r = Math.hypot(u, v)
    }
    const rumo = Math.atan2(v, u)
    const raio = Math.log(r + 0.05)
    const braco = Math.sin(BRACOS * rumo + TORCAO * raio + sem)
    const fino = Math.sin(BRACOS_FINOS * rumo + TORCAO_FINA * raio + 1.3)
    const vale = passo(0.14, 0.42, r) * (1 - 0.55 * passo(0.8, 1, r))
    let tom = 0.03 + 0.6 * passo(0.12, 0.98, r) + vale * (0.27 * Math.max(0, braco) ** 1.3 - 0.12 * Math.max(0, -braco) + 0.07 * fino) + 0.07 * ruido(u * 5 + sem, v * 5)
    // A beira de luz: grossa de um lado, um fio do outro.
    const beira = -ateABoca(x, y)
    const grossa = 1.7 + 2.6 * Math.max(0, 0.5 + 1.3 * ruido((u / (r || 1)) * 2.1 + 9, (v / (r || 1)) * 2.1 + sem))
    tom = Math.max(tom, 1.02 * (1 - passo(0, grossa * 2.2, beira)))
    tomDaLuz(s, tinta, tom)
    s[4] = 1
  }, 0.7)
}

/** A boca sem luz: o fundo raso do vão, com a sombra da moldura por cima e a fuligem que sobrou. */
function bocaApagada(c: ContextoDoMovel, cena: Cena, sem: number, fuligem = 0.5): void {
  cena.partes.push(c.peca(vao(2.4), liso(ESCURO_DO_PORTAL), {
    bisel: 0,
    contorno: 0,
    tabua: 0,
    semente: sem,
    textura: (_u, _v, x, y, _p, s) => {
      const fundo = passo(-1, 13, -ateABoca(x, y - 3))
      s[5] = (0.86 - 0.42 * fundo) * (0.8 + fuligem * 0.5 * ruido(x * 0.09 + sem, y * 0.2))
    },
  }))
}

// ---------- o portal inteiro ----------

export interface PortalEscrito {
  /** A cor da luz; `null` = o portal morto. */
  readonly tinta: TintaDaLuz | null
  readonly sem: number
  /** As pedras de pisar, do piso para cima. */
  readonly degraus: (c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz | null) => void
  /** A moldura, que fica por baixo da beira da luz. */
  readonly moldura: (c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz | null) => void
  /** O que passa por cima da luz: o fecho, os cristais, os chifres. */
  readonly porCima: (c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz | null) => void
  /** O pé da moldura: é ele que faz a sombra no chão. */
  readonly pe: Forma
}

export function montarPortal({ tinta, sem, degraus, moldura, porCima, pe }: PortalEscrito): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_DO_PORTAL
    noTamanho(c, cena, PEGADA_DO_PORTAL, (alvo) => {
      const luz = c.variante === 1 ? null : tinta
      alvo.sombras.push(contato(pe, 0.32), { forma: pe, z: ALTURA_DO_PORTAL * c.g, forca: 0.26, suave: 5 })
      degraus(c, alvo, luz)
      if (luz !== null) lequeDeLuz(c, alvo, luz, sem)
      moldura(c, alvo, luz)
      if (luz === null) bocaApagada(c, alvo, sem)
      else bocaAcesa(c, alvo, luz, sem)
      porCima(c, alvo, luz)
    })
  }
}

// ---------- a versão de partida: ciano, em moldura de pedra ----------

/** Os dois blocos dos lados, em L: descem abraçando a boca até a altura do degrau. */
const BLOCOS: readonly PedraLavrada[] = [
  { cantos: [[-77.6, -28.6], [-27.6, -30.4], [-27.6, 8.4], [-76.6, 9.6]], sem: 11, tom: 0.99 },
  { cantos: [[27.4, -30.2], [77.4, -29.2], [76.8, 9.2], [27.4, 9.2]], sem: 17, tom: 1.03 },
]
/** O fecho: mais largo em cima, e entra um nada na luz. */
const FECHO: readonly PedraLavrada[] = [{ cantos: [[-25.6, -30.8], [25.4, -30.8], [20.6, -11.6], [-20.8, -11.8]], sem: 23, tom: 1.07 }]

/**
 * Os degraus retos: o de baixo em quatro pedras, o de cima em três. As duas pontas do de baixo entram por baixo da moldura:
 * começando na frente do de cima, sobrava um pedaço de chão à mostra entre o degrau e o bloco.
 */
export const DEGRAU_DE_BAIXO: readonly PedraLavrada[] = [
  { cantos: [[-61, 2], [-31.4, 2], [-31.6, 30.4], [-60.4, 30.2]], sem: 31, tom: 0.94 },
  { cantos: [[-30.4, 17], [1.4, 17], [1.6, 30.8], [-30.6, 30.6]], sem: 32, tom: 1 },
  { cantos: [[2.4, 17], [29.6, 17], [29.4, 30.6], [2.6, 30.8]], sem: 33, tom: 0.96 },
  { cantos: [[30.6, 2], [60.8, 2], [60.2, 30], [30.4, 30.6]], sem: 34, tom: 0.99 },
]
export const DEGRAU_DE_CIMA: readonly PedraLavrada[] = [
  { cantos: [[-47, 4], [-16.4, 4], [-16.6, 20.6], [-46.4, 20.2]], sem: 41, tom: 1.03 },
  { cantos: [[-15.4, 4], [17.4, 4], [17.2, 20.8], [-15.6, 20.6]], sem: 42, tom: 1.08 },
  { cantos: [[18.4, 4], [47, 4], [46.6, 20.4], [18.2, 20.8]], sem: 43, tom: 1.02 },
]

/** O degrau é uma laje baixa: a sombra dele no chão é curta. */
export function porDegraus(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz | null, material: MaterialDaPeca, fiadas: readonly (readonly PedraLavrada[])[], peDoDegrau: Forma): void {
  cena.sombras.push(contato(peDoDegrau, 0.34), { forma: peDoDegrau, z: 7 })
  for (const fiada of fiadas) assentar(c, cena, fiada, { material, tinta, alcance: nosDegraus, bisel: 1.7, sobe: 2.6 })
}

const PE_DOS_DEGRAUS = poligono([[-61, 4], [61, 4], [60.4, 30.4], [-60.4, 30.4]])
/** O pé da moldura, para a sombra: uma caixa, que a boca e os degraus tapam no meio. O contorno certo custava o dobro. */
const PE_DA_MOLDURA = caixa(-77.4, -29.6, 77.4, 9.2, 1)

/** O losango lavrado no fecho. */
const LOSANGO: readonly Ponto[] = [[0, -27.4], [5.6, -21.4], [0, -15.4], [-5.6, -21.4]]

const degrausRetos: PortalEscrito['degraus'] = (c, cena, tinta) => porDegraus(c, cena, tinta, c.m.pedra, [DEGRAU_DE_BAIXO, DEGRAU_DE_CIMA], PE_DOS_DEGRAUS)

export const montarPortalDeParede = montarPortal({
  tinta: CIANO,
  sem: 5,
  pe: PE_DA_MOLDURA,
  degraus: degrausRetos,
  moldura: (c, cena, tinta) => assentar(c, cena, BLOCOS, { material: c.m.pedra, tinta, alcance: naMoldura, bisel: 2.4, sobe: 4.6, sulco: true, corta: vao(2) }),
  porCima: (c, cena, tinta) => {
    assentar(c, cena, FECHO, { material: c.m.pedra, tinta, alcance: naMoldura, bisel: 2.4, sobe: 3, sulco: true })
    const cor = tinta === null ? ESCURO_DO_PORTAL : tinta.clara
    cena.partes.push(c.peca(poligono(LOSANGO), liso(cor), { bisel: 0, contorno: 0, tabua: 0, semente: 61, textura: acesa(tinta === null ? 0.6 : 0.95) }))
  },
})

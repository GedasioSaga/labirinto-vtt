/**
 * COPA REDONDA NEVADA (22/12/2026): a mesma árvore fechada da `copaRedonda.ts`, do mesmo tamanho e com os mesmos gomos, no
 * inverno. Como lê a 25% de zoom: uma bola de folha verde-escura com um monte de neve no alto de cada gomo.
 *
 * A neve é a da copa grande nevada, um monte por gomo: de cinco a sete na cheia, com o lado da sombra ainda verde, e dois
 * ou três do lado da luz na de pouca neve. Uma calota só na copa inteira, com rasgos em forma de folha, lia como queijo; com
 * folhas soltas pintadas por cima, como um prato delas. A geada não tem monte: cada folha embranquece, do meio da copa para
 * fora.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { NeveDaCopa } from './_copasGrandesNeve'
import { DA_FOLHA, DE_VERAO, folhasDoGomo, gomosDaCopa, meioDaFolha, porFolhasDaCopa, porMassa, porMiolo, SOLTA, type FolhaDaCopa, type Folhagem, type Gomo } from './_copasRedondas'
import { montesDeNeve, type MonteDeNeve } from './_copasRedondasNeve'
import { LUZ_X, LUZ_Y, sorteioDaPeca, texturaDaFolha, tomDaEscada, type Folha } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** O tamanho da verde: a mesma árvore não encolhe no inverno. */
const CASAS = 3.5
const RAIO = 98

/** O verde de inverno, do fundo entre as folhas à que pega sol. */
const FRIO = ['#1d4f47', '#255c51', '#2f7060', '#41826f', '#5a9682', '#78ab98'].map(rgb)
/** O escuro em que a folha é levantada: frio, no lugar do verde de verão, que aqui lia como terra entre as folhas. */
const PISO: Rgb = [0x24, 0x48, 0x44]
/** A mesma escada debaixo da geada. */
const GEADO = ['#3f726c', '#5d8d88', '#83aeab', '#a9c9ca', '#cadde0', '#e2ecef'].map(rgb)

const DE_INVERNO: Folhagem = { ...DE_VERAO, soltas: 4, cheia: 0.28 }

const verdeFrio = (tom: number): Rgb => tomDaEscada(FRIO, Math.round(tom * 2) / 2)

// ---------- a neve ----------

const NEVE = rgb('#e4ecf2')
/** Do lado da luz ao fundo do vinco: os da copa grande nevada. */
const TONS_DA_NEVE: NeveDaCopa['tons'] = [rgb('#eff3f5'), NEVE, rgb('#cedae5'), rgb('#b2c3d3'), rgb('#93aabf')]
/** A sombra do monte nas folhas. */
const DO_MONTE = { dist: 4, forca: 0.34, suave: 2.4 }
/** Quantos degraus sobe a folha do lado da luz: o alto do gomo está branco, e quem mostra a luz é a franja. */
const NO_SOL = 0.7

/** O gomo do meio e os que mais olham para a luz, até completar `quantos` montes, cada um com o seu tamanho. */
function doLadoDaLuz(gomos: readonly Gomo[], quantos: number, sorte: (i: number, k: number) => number): Map<number, number> {
  const doMeio = gomos.length - 1
  const emVolta = Array.from({ length: quantos - 1 }, (_, i) => doMeio - 1 - i)
  return new Map([doMeio, ...emVolta].map((gomo) => [gomo, gomo === doMeio ? 0.86 + 0.1 * sorte(gomo, 1) : 0.92 + 0.2 * sorte(gomo, 1)]))
}

/** Em volta da folha: a parte do comprimento, e a da largura para cada lado. */
const CONTORNO: readonly Ponto[] = [[0, 0], [0.25, 0.42], [0.25, -0.42], [0.5, 0.5], [0.5, -0.5], [0.75, 0.42], [0.75, -0.42], [1, 0]]

/** A folha inteira está debaixo da neve: nem vale a pena pintar. */
function enterrada(neve: Forma, { x, y, rumo, comprimento, largura, curva }: Folha): boolean {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  return CONTORNO.every(([t, v]) => {
    const longe = t * comprimento
    const lado = v * largura + curva * longe * t
    return neve.d(x + co * longe - si * lado, y + si * longe + co * lado) < -0.5
  })
}

/** A chance de sair uma folha por cima da beira de um monte, e a distância dela às outras que já saíram (px): lado a lado elas liam como olhos. */
const CHANCE_DE_SAIR = 0.65
const ENTRE_AS_DE_FORA = 46
/** Num monte de raio menor que isto (px) ela cortava a neve em cacos. */
const CABE_UMA_FOLHA = 21
/** Ela é mais fina e mais clara que as da franja: larga e escura, lia como furo. */
const MAIS_FINA = 0.76
const MAIS_CLARA = 1

/** O pé está na neve, perto da beira, e a ponta já está na franja. */
function atravessaABeira(neve: Forma, { x, y, rumo, comprimento }: Folha): boolean {
  const pe = neve.d(x, y)
  return pe < -3 && pe > -comprimento * 0.6 && neve.d(x + Math.cos(rumo) * comprimento, y + Math.sin(rumo) * comprimento) > 2
}

function porMonte(c: ContextoDoCarimbo, cena: Cena, { forma, textura }: MonteDeNeve, semente: number): void {
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: NEVE }, { bisel: 0, contorno: 0.08, semente, textura, projeta: DO_MONTE }))
}

function montarNevada(quantos: readonly number[]) {
  return (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = PISO
    const sorte = sorteioDaPeca(c.semente, 6500)
    const gomos = gomosDaCopa(c.giro, c.semente, RAIO)
    const montes = montesDeNeve(gomos, doLadoDaLuz(gomos, quantos[c.semente], sorte), c.semente, TONS_DA_NEVE)
    const cor = (f: FolhaDaCopa): Rgb => verdeFrio(f.tom + (f.noSol ? NO_SOL : 0))
    const jaSairam: Ponto[] = []
    porMiolo(c, cena, RAIO * 0.6, FRIO[0])
    gomos.forEach((gomo, numero) => {
      const folhas = folhasDoGomo(c.semente, DE_INVERNO, gomo, numero)
      const monte = montes[numero]
      porMassa(c, cena, gomo, numero, FRIO[0])
      porFolhasDaCopa(c, cena, monte ? folhas.filter((f) => !enterrada(monte.forma, f.folha)) : folhas, cor)
      if (!monte) return
      porMonte(c, cena, monte, 3 + numero)
      if (monte.raio < CABE_UMA_FOLHA || sorte(numero, 3) > CHANCE_DE_SAIR) return
      const longe = (f: Folha): boolean => jaSairam.every(([x, y]) => Math.hypot(meioDaFolha(f)[0] - x, meioDaFolha(f)[1] - y) > ENTRE_AS_DE_FORA)
      const sai = folhas.find((f) => sorte(f.semente, 2) < 0.4 && atravessaABeira(monte.forma, f.folha) && longe(f.folha))
      if (!sai) return
      jaSairam.push(meioDaFolha(sai.folha))
      porFolhasDaCopa(c, cena, [{ ...sai, folha: { ...sai.folha, largura: sai.folha.largura * MAIS_FINA } }], (f) => verdeFrio(Math.max(f.tom + MAIS_CLARA, 2.5)))
    })
  }
}

// ---------- a geada ----------

/** Abaixo disto a folha da beira fica verde, sem geada nenhuma. */
const SEM_GEADA = 0.08
/** Quanto o meio da geada fica puxado para a luz (px). */
const PUXA_A_GEADA = RAIO * 0.108

/** A folha com `cor` só na metade que olha para a luz, da altura do pé em diante; `quanto` de 0 a 1. */
function meiaBranca(f: Folha, cor: Rgb, quanto: number): Textura {
  const base = texturaDaFolha(f, DA_FOLHA.dobra, DA_FOLHA.nervura)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const lado = -si * LUZ_X + co * LUZ_Y > 0 ? 1 : -1
  return (u, v, x, y, p, s, escala) => {
    base(u, v, x, y, p, s, escala)
    const dx = x - f.x
    const dy = y - f.y
    const t = (dx * co + dy * si) / f.comprimento
    const daNervura = (dy * co - dx * si - f.curva * f.comprimento * t * t) * lado
    const k = quanto * passoSuave(0.1, 1.1, daNervura + ruido(x * 0.33 + p.su, y * 0.33 + p.sv) * 2.2) * passoSuave(0.12, 0.38, t)
    for (let i = 0; i < 3; i += 1) s[i] += (cor[i] - s[i]) * k
  }
}

function montarGeada(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO
  const sorte = sorteioDaPeca(c.semente, 6800)
  porMiolo(c, cena, RAIO * 0.6, FRIO[0])
  /** Quanto a folha embranquece: toda no meio da copa, do lado da luz, e nada na beira. */
  const gelo = (f: FolhaDaCopa): number => {
    const [x, y] = meioDaFolha(f.folha)
    const longe = Math.hypot(x - LUZ_X * PUXA_A_GEADA, y - LUZ_Y * PUXA_A_GEADA) / RAIO
    return Math.min(1, Math.max(0, passoSuave(0.92, 0.35, longe) + (sorte(f.semente, 1) - 0.5) * 0.36))
  }
  gomosDaCopa(c.giro, c.semente, RAIO).forEach((gomo, numero) => {
    porMassa(c, cena, gomo, numero, FRIO[0])
    const folhas = folhasDoGomo(c.semente, SOLTA, gomo, numero)
    const cor = (f: FolhaDaCopa): Rgb => misturar(verdeFrio(f.tom), tomDaEscada(GEADO, Math.round(f.tom * 2) / 2 + 0.4), gelo(f))
    porFolhasDaCopa(c, cena, folhas, cor, (f) => {
      const branco = gelo(f)
      return branco < SEM_GEADA ? {} : { textura: meiaBranca(f.folha, NEVE, 0.25 + 0.6 * branco), projeta: { dist: 2.4, forca: 0.24 - 0.08 * branco, suave: 1.6 } }
    })
  })
}

// ---------- as três ----------

function copa(id: string, nome: string, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 2, sombra: 'deitada', montar })
}

/** Quantos gomos levam neve em cada um dos oito desenhos. */
const CHEIA = [6, 7, 6, 6, 5, 7, 6, 6] as const
const POUCA = [3, 2, 3, 3, 2, 3, 2, 3] as const

export const carimbo = copa('copa-redonda-nevada', 'Copa redonda nevada', montarNevada(CHEIA))
export const pouca = copa('copa-redonda-nevada-pouca', 'Copa redonda com pouca neve', montarNevada(POUCA))
/** Sem monte nenhum: as folhas geadas. */
export const geada = copa('copa-redonda-geada', 'Copa redonda geada', montarGeada)

export const paleta: readonly Rgb[] = [...FRIO, ...GEADO, ...TONS_DA_NEVE]

/**
 * PALMEIRA VISTA DE CIMA (22/12/2026): a copa em roseta do coqueiro de praia, sem tronco à vista. As de baixo são mais
 * escuras e compridas; as de cima, curtas e claras. A de folhas largas é a bananeira: folha inteira, rasgada pelo vento
 * até a nervura. A seca é a do deserto e do oásis morto, em ouro velho. Como lê a 25% de zoom: uma estrela verde de
 * pontas curvas, escura no miolo.
 *
 * As frondes saem de sorteio, e não de uma roda: com o mesmo ângulo entre uma e outra ela lia como engrenagem.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, tomDaEscada, VOLTA, LUZ_X, LUZ_Y } from './_folha'
import { eixoAte, folhaRasgada, pena, type Eixo, type LuzDaPena, type Rasgo } from './_penas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 4
/** Em px do motor (56 por casa): a ponta da fronde mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2 - 1

interface CoresDaPalmeira {
  /** Do fundo da roseta à fronde nova que pega sol. */
  readonly escada: readonly Rgb[]
  readonly nervura: Rgb
  readonly miolo: Rgb
  readonly piso: Rgb
}

const VERDE: CoresDaPalmeira = {
  escada: ['#2a5638', '#34683f', '#427b45', '#568f4b', '#6ea056', '#8bb068'].map(rgb),
  nervura: rgb('#a9c27c'),
  miolo: rgb('#24452f'),
  piso: PISO_DA_FOLHA,
}
const PETROLEO: CoresDaPalmeira = {
  escada: ['#1c5140', '#226149', '#2c7150', '#3a8259', '#529568', '#74ab7c'].map(rgb),
  nervura: rgb('#97c096'),
  miolo: rgb('#1c4238'),
  piso: PISO_DA_FOLHA,
}
const BANANEIRA: CoresDaPalmeira = {
  escada: ['#2c5a38', '#386c3e', '#4a8344', '#62984e', '#7ca963', '#96b87c'].map(rgb),
  nervura: rgb('#c0d094'),
  miolo: rgb('#24452f'),
  piso: PISO_DA_FOLHA,
}
const OURO_VELHO: CoresDaPalmeira = {
  escada: ['#6e5034', '#83623c', '#9b7644', '#b08a50', '#c5a061', '#d3b57e'].map(rgb),
  nervura: rgb('#decb9c'),
  miolo: rgb('#4e3626'),
  piso: rgb('#5a3f2a'),
}

/** Uma camada da roseta, de baixo para cima: quantas frondes, a que distância a ponta cai, a largura (frações do raio) e o tom. */
interface Camada {
  readonly frondes: readonly [number, number]
  readonly longe: readonly [number, number]
  readonly largura: readonly [number, number]
  readonly tom: number
  /** Quantos px ela passa acima da de baixo: o tamanho da sombra. */
  readonly alto: number
}

interface Especie {
  readonly cores: CoresDaPalmeira
  readonly camadas: readonly Camada[]
  /** Quantos radianos a fronde vira do pé à ponta. */
  readonly vira: readonly [number, number]
  /** A folha inteira, rasgada pelo vento, no lugar da fronde de folíolos. */
  readonly inteira?: boolean
  readonly desigual: number
  readonly falta: number
  readonly abre: readonly [number, number]
  /** O raio do escuro no meio da roseta, em fração do dela. */
  readonly miolo: number
  /** Soma à semente: a de sombra não repete as rosetas da verde. */
  readonly salto?: number
}

const DE_COQUEIRO: readonly Camada[] = [
  { frondes: [7, 8], longe: [0.84, 0.99], largura: [0.165, 0.2], tom: 1, alto: 0 },
  { frondes: [5, 6], longe: [0.64, 0.84], largura: [0.155, 0.19], tom: 2.1, alto: 6 },
  { frondes: [3, 4], longe: [0.36, 0.56], largura: [0.115, 0.145], tom: 3.4, alto: 5 },
]
const DE_BANANEIRA: readonly Camada[] = [
  { frondes: [4, 5], longe: [0.86, 0.98], largura: [0.19, 0.225], tom: 1, alto: 0 },
  { frondes: [2, 3], longe: [0.7, 0.84], largura: [0.18, 0.21], tom: 2.5, alto: 7 },
  { frondes: [1, 1], longe: [0.4, 0.5], largura: [0.1, 0.12], tom: 3.9, alto: 6 },
]
const DE_SECA: readonly Camada[] = [
  { frondes: [6, 7], longe: [0.74, 0.97], largura: [0.13, 0.17], tom: 0.9, alto: 0 },
  { frondes: [5, 5], longe: [0.56, 0.84], largura: [0.12, 0.16], tom: 2.2, alto: 6 },
  { frondes: [2, 3], longe: [0.32, 0.5], largura: [0.08, 0.11], tom: 3.5, alto: 5 },
]

const COQUEIRO: Especie = { cores: VERDE, camadas: DE_COQUEIRO, vira: [0.2, 0.85], desigual: 0.3, falta: 0.05, abre: [1.05, 0.5], miolo: 0.15 }
const COQUEIRO_ESCURO: Especie = { ...COQUEIRO, cores: PETROLEO, salto: 8 }
const DE_FOLHAS_LARGAS: Especie = { cores: BANANEIRA, camadas: DE_BANANEIRA, vira: [0.1, 0.55], inteira: true, desigual: 0, falta: 0, abre: [1.12, 1.12], miolo: 0.085 }
const SECA: Especie = { cores: OURO_VELHO, camadas: DE_SECA, vira: [0.4, 1.35], desigual: 0.5, falta: 0.16, abre: [0.9, 0.36], miolo: 0.12 }

/** O tamanho do folíolo ao longo da fronde: nada no pé, largo no meio, em bico na ponta. */
function perfilDaFronde(t: number): number {
  if (t < 0.09) return 0
  const s = (t - 0.09) / 0.91
  return Math.pow(Math.sin(Math.PI * Math.pow(s, 0.62)), 0.72)
}

/** A da folha inteira é um remo: abre depressa, segue larga e fecha em bico curto. */
function perfilDaFolha(t: number): number {
  if (t < 0.12) return 0
  const s = (t - 0.12) / 0.88
  return Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.55)
}

const DA_FRONDE: Omit<LuzDaPena, 'nervura'> = { dobra: 0.13, queda: 0.4, ponta: 0, pe: 0.3, atePe: 0.36, variado: 0.12, foliolo: 0.2, vale: 0.2, forcaDaNervura: 0.85 }
const DA_FOLHA_INTEIRA: Omit<LuzDaPena, 'nervura'> = { dobra: 0.16, queda: 0.4, ponta: 0, pe: 0.3, atePe: 0.36, variado: 0.14, foliolo: 0, vale: 0.035, forcaDaNervura: 0.85 }

/** De três a cinco rasgos por folha, um deles até a nervura. */
function rasgosDaFolha(comprimento: number, sorte: (i: number, k: number) => number): readonly Rasgo[] {
  const quantos = 3 + Math.floor(sorte(0, 20) * 3)
  return Array.from({ length: quantos }, (_, i) => ({
    lado: sorte(i, 21) < 0.5 ? 1 : -1,
    em: comprimento * (0.16 + (0.62 * (i + 0.2 + 0.6 * sorte(i, 22))) / quantos),
    de: i === 0 ? 0.12 : 0.25 + 0.4 * sorte(i, 23),
    abre: 1.2 + 2.6 * sorte(i, 24),
  }))
}

function porFronde(c: ContextoDoCarimbo, cena: Cena, e: Especie, eixo: Eixo, largura: number, tom: number, numero: number, alto: number): void {
  const sorte = sorteioDaPeca(c.semente + (e.salto ?? 0), 11400 + numero * 53)
  const nervura = misturar(tomDaEscada(e.cores.escada, tom + 1), e.cores.nervura, 0.6)
  const pintada = e.inteira
    ? folhaRasgada({ ...eixo, largura, perfil: perfilDaFolha, abre: e.abre[0], rasgos: rasgosDaFolha(eixo.comprimento, sorte), haste: [2.2, 0.9], sorte }, { ...DA_FOLHA_INTEIRA, nervura })
    : pena({ ...eixo, largura, perfil: perfilDaFronde, passo: 5.2, abre: e.abre, corte: 0.42, bico: 0.42, haste: [2, 0.6], desigual: e.desigual, falta: e.falta, sorte }, { ...DA_FRONDE, nervura })
  cena.partes.push(
    c.peca(pintada.forma, { classe: 'liso', rgb: tomDaEscada(e.cores.escada, tom) }, {
      bisel: e.inteira ? 1.3 : 0,
      contorno: 0.16,
      semente: 20 + numero,
      textura: pintada.textura,
      projeta: { dist: alto, forca: 0.38, suave: alto * 0.6 },
    }),
  )
}

/** De 0 a 1, para entre os dois números. */
const entre = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k

function montar(c: ContextoDoCarimbo, cena: Cena, e: Especie): void {
  cena.corDoPiso = e.cores.piso
  e.camadas.forEach((camada, k) => {
    const sorte = sorteioDaPeca(c.semente + (e.salto ?? 0), 11000 + k * 37)
    const fase = c.giro + sorte(0, 1) * VOLTA
    const quantas = camada.frondes[(c.semente + k) % 2]
    const ordem = Array.from({ length: quantas }, (_, i) => i).sort((a, b) => sorte(a, 9) - sorte(b, 9))
    for (const i of ordem) {
      const para = fase + ((i + (sorte(i, 2) - 0.5) * 0.56) / quantas) * VOLTA
      const pe = 3 + 3 * sorte(i, 6)
      const longe = RAIO * entre(camada.longe, sorte(i, 3)) - pe
      const vira = (sorte(i, 4) < 0.5 ? -1 : 1) * entre(e.vira, sorte(i, 5))
      const paraALuz = Math.cos(para) * LUZ_X + Math.sin(para) * LUZ_Y
      const tom = camada.tom + (paraALuz > 0 ? 1.1 : 0.6) * paraALuz + (sorte(i, 8) - 0.5) * 0.6
      porFronde(c, cena, e, eixoAte(Math.cos(para) * pe, Math.sin(para) * pe, para, longe, vira), RAIO * entre(camada.largura, sorte(i, 7)), tom, k * 20 + i, camada.alto)
    }
    // O escuro do miolo fica por cima da camada de baixo e por baixo das outras: é o fundo da roseta.
    if (k === 0) cena.partes.push(c.peca(elipse(0, 0, RAIO * e.miolo, RAIO * e.miolo), { classe: 'folha', rgb: e.cores.miolo }, { bisel: 0, contorno: 0, suave: 7, semente: 3 }))
  })
}

function palmeira(id: string, nome: string, especie: Especie): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 3, sombra: 'deitada', montar: (c, cena) => montar(c, cena, especie) })
}

export const carimbo = palmeira('palmeira-de-cima', 'Palmeira vista de cima', COQUEIRO)
export const petroleo = palmeira('palmeira-de-cima-petroleo', 'Palmeira de sombra vista de cima', COQUEIRO_ESCURO)
export const larga = palmeira('palmeira-de-cima-larga', 'Bananeira vista de cima', DE_FOLHAS_LARGAS)
export const seca = palmeira('palmeira-de-cima-seca', 'Palmeira seca vista de cima', SECA)

export const paleta: readonly Rgb[] = [VERDE, PETROLEO, BANANEIRA, OURO_VELHO].flatMap((c) => [...c.escada, c.nervura, c.miolo])

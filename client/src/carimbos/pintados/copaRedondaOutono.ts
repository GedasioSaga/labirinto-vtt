/**
 * COPA REDONDA DE OUTONO (22/12/2026): a mesma árvore fechada da `copaRedonda.ts`, em cor quente, para entrar uma a cada
 * quatro ou cinco verdes. Como lê a 25% de zoom: um monte cor de fogo, dourado em cima à esquerda e vinho embaixo à direita.
 *
 * A cor da folha são duas contas separadas: a LUZ, que sobe a escada de tons, e a IDADE, que escolhe a escada, do vermelho
 * da beira e da sombra ao mostarda do lado do sol. Só com a escada, cada gomo tinha beira vermelha e miolo amarelo, e a copa
 * era um buquê de dálias. Uma folha em cada sete foge da idade das vizinhas: sem elas a copa parecia tingida.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { folhasDoGomo, gomosDaCopa, meioDaFolha, porFolhasDaCopa, porMassa, porMiolo, SOLTA, type FolhaDaCopa, type Gomo } from './_copasRedondas'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3.5
const RAIO = (CASAS * 56) / 2
/** A copa é um nada menor que a verde: as folhas meio soltas da beira usam o que sobra. */
const DA_COPA = RAIO * 0.97

const tons = (cores: readonly string[]): readonly Rgb[] => cores.map(rgb)

/** As escadas de tons, do fundo entre as folhas à que pega sol, na ordem da idade: a primeira é a que virou antes. */
type Idades = readonly [readonly Rgb[], readonly Rgb[], readonly Rgb[]]

const VERMELHA = tons(['#7f3e3a', '#924640', '#a24d41', '#b7604d', '#c67d5e', '#d6a27a'])
const LARANJA = tons(['#85443a', '#98503c', '#b06141', '#c67c50', '#d39a62', '#dfbc8b'])
const MOSTARDA = tons(['#87573b', '#996d42', '#b28446', '#c7a156', '#d5b56c', '#e2ce9b'])
const VINHO = tons(['#7e4042', '#8c4a48', '#99524d', '#ab6258', '#bb7869', '#cc9a86'])
const TIJOLO = tons(['#7f453e', '#915246', '#a15f4d', '#b5735b', '#c38c6f', '#d4ab8e'])
const PALHA = tons(['#845a41', '#966b48', '#aa7f51', '#bc9764', '#c9ac7b', '#dbc69c'])

interface Outono {
  readonly idades: Idades
  /** Em que idade a árvore está, de 0 (a primeira escada) a 2 (a última). */
  readonly idade: number
  /** Quanto metade dos desenhos puxa para a primeira escada, e a outra metade, para a última. */
  readonly divide: number
}

const FERRUGEM_E_LARANJA: Outono = { idades: [VERMELHA, LARANJA, MOSTARDA], idade: 0.95, divide: 0.24 }
const SO_MOSTARDA: Outono = { idades: [VERMELHA, LARANJA, MOSTARDA], idade: 1.7, divide: 0.1 }
const VERMELHO_APAGADO: Outono = { idades: [VINHO, TIJOLO, PALHA], idade: 0.6, divide: 0.15 }

/** O escuro em que a folha é levantada: o vinho, no lugar do marrom da nogueira. */
const PISO: Rgb = [0x60, 0x2e, 0x2c]

/** Quanto a idade muda da beira da sombra até a do sol, da beira até o meio, e de um gomo ou de uma folha para a outra. */
const DO_LADO_DO_SOL = 0.85
const DO_MEIO = 0.25
const DE_GOMO_EM_GOMO = 0.55
const DE_FOLHA_EM_FOLHA = 0.35
/** Que parte das folhas foge da idade das vizinhas, para cada lado, e quanto. */
const FOGEM = 0.07
const FUGA = 0.8

function corDaFolha(o: Outono, tom: number, idade: number): Rgb {
  const k = Math.min(1.999, Math.max(0, idade))
  const i = Math.floor(k)
  const degrau = Math.max(0, Math.round(tom * 2) / 2)
  return misturar(tomDaEscada(o.idades[i], degrau), tomDaEscada(o.idades[i + 1], degrau), k - i)
}

/** Quantas folhas da beira saem do contorno, presas só pelo pé, e o comprimento delas (px). */
const NA_BEIRA = 4
const COMPRIDA = 17

/** As folhas meio soltas: nascem dentro do gomo de fora e viram de lado, então a ponta quebra a roda da beira. */
function folhasDaBeira(c: ContextoDoCarimbo, gomos: readonly Gomo[]): FolhaDaCopa[] {
  const sorte = sorteioDaPeca(c.semente, 6300)
  return Array.from({ length: NA_BEIRA }, (_, i): FolhaDaCopa => {
    const a = c.giro + ((i + 0.6 * sorte(i, 1)) / NA_BEIRA) * VOLTA
    const paraFora = (g: Gomo): number => Math.cos(a) * g.x + Math.sin(a) * g.y
    const gomo = gomos.reduce((mais, g) => (paraFora(g) > paraFora(mais) ? g : mais))
    const rumo = a + (sorte(i, 2) < 0.5 ? -1 : 1) * (0.75 + 0.35 * sorte(i, 3))
    return {
      folha: { x: gomo.x + Math.cos(a) * gomo.raio * 0.76, y: gomo.y + Math.sin(a) * gomo.raio * 0.76, rumo, comprimento: COMPRIDA, largura: COMPRIDA * 0.7, curva: 0.15, bojo: 0.15, cheia: 0.25 },
      tom: 2.2 + gomo.luz,
      noSol: false,
      semente: 900 + i,
    }
  })
}

function copa(id: string, nome: string, o: Outono): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 2,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO
      const fundo = o.idades[1][0]
      const doDesenho = o.idade + (c.semente % 2 === 0 ? -o.divide : o.divide)
      const gomos = gomosDaCopa(c.giro, c.semente, DA_COPA)
      const idadeEm = (f: FolhaDaCopa): number => {
        const [x, y] = meioDaFolha(f.folha)
        return doDesenho + ((x * LUZ_X + y * LUZ_Y) / RAIO) * DO_LADO_DO_SOL + (0.5 - Math.hypot(x, y) / RAIO) * DO_MEIO
      }
      porMiolo(c, cena, DA_COPA * 0.6, fundo)
      porFolhasDaCopa(c, cena, folhasDaBeira(c, gomos), (f) => corDaFolha(o, f.tom, idadeEm(f)))
      gomos.forEach((gomo, numero) => {
        const sorte = sorteioDaPeca(c.semente, 6100 + numero * 17)
        const doGomo = (sorte(0, 1) - 0.5) * DE_GOMO_EM_GOMO
        porMassa(c, cena, gomo, numero, fundo)
        porFolhasDaCopa(c, cena, folhasDoGomo(c.semente, SOLTA, gomo, numero), (f) => {
          const sorteDela = sorte(f.semente, 2)
          const fuga = sorteDela < FOGEM ? FUGA : sorteDela > 1 - FOGEM ? -FUGA : 0
          return corDaFolha(o, f.tom, idadeEm(f) + doGomo + fuga + (sorte(f.semente, 3) - 0.5) * DE_FOLHA_EM_FOLHA)
        })
      })
    },
  })
}

export const carimbo = copa('copa-redonda-outono', 'Copa redonda de outono', FERRUGEM_E_LARANJA)
export const mostarda = copa('copa-redonda-outono-mostarda', 'Copa redonda de outono mostarda', SO_MOSTARDA)
export const vermelha = copa('copa-redonda-outono-vermelha', 'Copa redonda de outono vermelha', VERMELHO_APAGADO)

export const paleta: readonly Rgb[] = [VERMELHA, LARANJA, MOSTARDA, VINHO, TIJOLO, PALHA].flat()

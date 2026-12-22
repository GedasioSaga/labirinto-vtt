/**
 * COPA REDONDA (22/12/2026): a árvore fechada vista do alto, sem galho nem tronco à vista. Como lê a 25% de zoom: um
 * monte verde de beira recortada, claro em cima à esquerda e fundo embaixo à direita.
 *
 * O tom sobe em degraus, um por roda de folhas do gomo, e o recorte das folhas faz a passagem: não há degradê nem mancha
 * de brilho. Só de rodas em volta de um centro (sem gomos) ela lia como alcachofra; só de rodas certinhas em cada gomo,
 * como suculenta: por isso as folhas de dentro viram mais e umas soltas caem por cima. Nenhuma folha deixa ver o chão,
 * porque cada gomo tem a massa escura dele por baixo. Sem sombra de contato: a copa está duas casas acima do chão, e quem
 * faz a sombra dela é o programa. Os gomos e as folhas moram em `_copasRedondas.ts`.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA } from '../../texturas/meioTermo/moveis/motor'
import { DE_VERAO, folhasDoGomo, gomosDaCopa, meioDaFolha, porFolhasDaCopa, porMassa, porMiolo, type FolhaDaCopa, type Folhagem, type Gomo } from './_copasRedondas'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 3.5
/** O raio da copa em px do protótipo: a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

interface CoresDaCopa {
  /** Do fundo entre as folhas ao miolo que pega sol. */
  readonly escada: readonly Rgb[]
  /** O amarelado das folhas de cima, do lado da luz. */
  readonly quente: Rgb
}

const VERDE: CoresDaCopa = {
  escada: ['#2f5f42', '#397149', '#458253', '#53955f', '#69a66d', '#7fb27a'].map(rgb),
  quente: rgb('#a5bd6a'),
}
const OLIVA: CoresDaCopa = {
  escada: ['#37502f', '#425f35', '#4f6f3b', '#607f45', '#758f50', '#8ca262'].map(rgb),
  quente: rgb('#b9b163'),
}

/** A partir deste degrau a folha do lado da luz puxa para o amarelado. */
const DEGRAU_QUENTE = 2.9

function corDaFolha(cores: CoresDaCopa): (f: FolhaDaCopa) => Rgb {
  return (f) => {
    const cor = tomDaEscada(cores.escada, Math.round(f.tom * 2) / 2)
    return f.noSol && f.tom >= DEGRAU_QUENTE ? misturar(cor, cores.quente, 0.34) : cor
  }
}

function copa(id: string, nome: string, cores: CoresDaCopa): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 2,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      porMiolo(c, cena, RAIO * 0.6, cores.escada[0])
      gomosDaCopa(c.giro, c.semente, RAIO).forEach((gomo, numero) => {
        porMassa(c, cena, gomo, numero, cores.escada[0])
        porFolhasDaCopa(c, cena, folhasDoGomo(c.semente, DE_VERAO, gomo, numero), corDaFolha(cores))
      })
    },
  })
}

// ---------- a de meia-luz ----------

/** A metade do sol, a faixa da divisa e a metade da sombra: cada uma é uma escada, e a folha inteira é de uma só. */
const DO_SOL = ['#4d9155', '#5a9b5a', '#6dac64', '#83ba71', '#9ac77c', '#b0d188'].map(rgb)
const DA_DIVISA = ['#3b7549', '#458253', '#4f8f5a', '#5c9c64', '#6da96f', '#7fb27a'].map(rgb)
const DA_SOMBRA = ['#2d5a44', '#316148', '#396e4e', '#427a55', '#4e8760', '#5c946b'].map(rgb)
/** Onde a divisa passa, da sombra para a luz (fração do raio), e a largura da faixa do meio. */
const DIVISA = -0.03
const FAIXA = 0.2

/**
 * Cada gomo tem o lado claro dele: a divisa desce um pouco em cada um, e quem a recorta são as folhas. Se descesse mais,
 * sobravam folhas claras no fundo do vinco, onde o gomo de cima faz sombra.
 */
function corDeMeiaLuz(gomo: Gomo, sorte: (i: number, k: number) => number): (f: FolhaDaCopa) => Rgb {
  return (f) => {
    const [x, y] = meioDaFolha(f.folha)
    const doGomo = ((x - gomo.x) * LUZ_X + (y - gomo.y) * LUZ_Y) / gomo.raio
    const lado = (0.7 * (gomo.x * LUZ_X + gomo.y * LUZ_Y)) / RAIO + 0.44 * doGomo + (sorte(f.semente, 1) - 0.5) * 0.16 - DIVISA
    const tom = Math.round(f.tom * 2) / 2
    if (lado > FAIXA / 2) return tomDaEscada(DO_SOL, tom * 0.85)
    return lado > -FAIXA / 2 ? tomDaEscada(DA_DIVISA, tom * 0.85) : tomDaEscada(DA_SOMBRA, tom - 0.4)
  }
}

export const meiaLuz = carimboPintado({
  id: 'copa-redonda-meia-luz',
  nome: 'Copa redonda de meia-luz',
  casas: CASAS,
  altura: 2,
  sombra: 'deitada',
  montar: (c, cena) => {
    cena.corDoPiso = PISO_DA_FOLHA
    const sorte = sorteioDaPeca(c.semente, 6900)
    porMiolo(c, cena, RAIO * 0.6, DA_SOMBRA[0])
    gomosDaCopa(c.giro, c.semente, RAIO).forEach((gomo, numero) => {
      porMassa(c, cena, gomo, numero, DA_SOMBRA[0])
      porFolhasDaCopa(c, cena, folhasDoGomo(c.semente, DE_VERAO, { ...gomo, luz: 0 }, numero), corDeMeiaLuz(gomo, sorte))
    })
  },
})

// ---------- a de folha miúda, em anéis ----------

/** O cacho miúdo: poucas folhas soltas, e quase o mesmo tom da roda de fora à de dentro, porque quem sobe de tom é o anel. */
const MIUDA: Folhagem = {
  rodas: [
    { ponta: 1, folhas: 11, comprimento: 0.6, largura: 0.53, degrau: 1, vira: 0.9 },
    { ponta: 0.68, folhas: 7, comprimento: 0.57, largura: 0.51, degrau: 1.5, vira: 1.8 },
    { ponta: 0.38, folhas: 3, comprimento: 0.54, largura: 0.5, degrau: 1.9, vira: 3.4 },
  ],
  soltas: 2,
  tomDaSolta: 2.3,
  quedaDaSolta: 1,
  cheia: 0.3,
  daVirada: 0.9,
}

/** Os anéis de cachos, do de fora ao miolo: quantos, a que distância do centro e de que raio, em frações do da copa, e o tom. */
const ANEIS = [
  { cachos: 11, longe: 0.73, raio: 0.26, tom: -0.3 },
  { cachos: 7, longe: 0.46, raio: 0.285, tom: 0.7 },
  { cachos: 3, longe: 0.17, raio: 0.27, tom: 1.6 },
] as const

/** Os cachos da copa miúda, do mais baixo para o mais alto. O miolo escorrega para a luz. */
function cachosEmAneis(giro: number, semente: number): Gomo[] {
  const sorte = sorteioDaPeca(semente, 5700)
  return ANEIS.flatMap((anel, k) => {
    const cachos = anel.cachos + (k < 2 ? (semente >> k) % 2 : 0)
    const escorrega = RAIO * 0.035 * k * k
    return Array.from({ length: cachos }, (_, i): Gomo => {
      const a = giro + ((i + (sorte(i, 1 + k * 9) - 0.5) * 0.5 + k * 0.5) / cachos) * VOLTA
      const raio = RAIO * anel.raio * (0.86 + 0.28 * sorte(i, 2 + k * 9))
      const longe = k === 0 ? RAIO * 0.985 - raio - RAIO * 0.06 * sorte(i, 3) : RAIO * anel.longe * (0.88 + 0.24 * sorte(i, 3 + k * 9))
      const x = Math.cos(a) * longe + LUZ_X * escorrega
      const y = Math.sin(a) * longe + LUZ_Y * escorrega
      return { x, y, raio, luz: ((x * LUZ_X + y * LUZ_Y) / RAIO) * 1.2 + anel.tom }
    }).sort((p, q) => p.luz - q.luz)
  })
}

/** O amarelado fica numa mancha só, do lado da luz, e não na ponta de cada cacho: assim cada um era uma flor. */
function corDaMiuda(f: FolhaDaCopa): Rgb {
  const [x, y] = meioDaFolha(f.folha)
  const tom = Math.round(f.tom * 2) / 2
  const cor = tomDaEscada(VERDE.escada, tom)
  return x * LUZ_X + y * LUZ_Y > RAIO * 0.1 ? misturar(cor, VERDE.quente, Math.min(0.34, Math.max(0, tom - 1.5) * 0.17)) : cor
}

/** A sombra do cacho miúdo nos de baixo: mais curta que a do gomo. */
const DO_CACHO = { dist: 7, forca: 0.4, suave: 4.5 }

export const aneis = carimboPintado({
  id: 'copa-redonda-aneis',
  nome: 'Copa redonda de folha miúda',
  casas: CASAS,
  altura: 2,
  sombra: 'deitada',
  montar: (c, cena) => {
    cena.corDoPiso = PISO_DA_FOLHA
    porMiolo(c, cena, RAIO * 0.74, VERDE.escada[0])
    cachosEmAneis(c.giro, c.semente).forEach((cacho, numero) => {
      porMassa(c, cena, cacho, numero, VERDE.escada[0], DO_CACHO)
      porFolhasDaCopa(c, cena, folhasDoGomo(c.semente, MIUDA, cacho, numero), corDaMiuda)
    })
  },
})

// ---------- as duas de sempre ----------

export const carimbo = copa('copa-redonda', 'Copa redonda', VERDE)
/** A mesma copa em oliva, para misturar na mata: uma quente para cada 4 a 6 verdes. */
export const oliva = copa('copa-redonda-oliva', 'Copa redonda oliva', OLIVA)

export const paleta: readonly Rgb[] = [...VERDE.escada, VERDE.quente, ...OLIVA.escada, OLIVA.quente, ...DO_SOL, ...DA_DIVISA, ...DA_SOMBRA]

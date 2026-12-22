/**
 * TOUCEIRA DE CAPIM COMPRIDO (22/12/2026): a bola despenteada de capim vista de cima, para o pé da pedra, o alto do
 * barranco e a beira da trilha, sozinha ou em bando. Como lê a 25% de zoom: um tufo redondo de miolo escuro e pontas
 * soltas, maior e mais cheio que o tufo de capim.
 *
 * O fio sai em MECHA: três ou quatro que nascem juntos, entortam para o mesmo lado e têm um tom só. É a mecha que se vê de
 * longe; com cada fio por conta própria a bola virava um borrão. O programa faz a sombra dela, pela altura.
 *
 * O que não serviu: folha larga saindo de um ponto só (iuca de vaso), miolo escuro grande (a 64 px era um buraco na grama)
 * e verde-oliva na de todo dia: em cima da grama do programa ele lia como capim queimado.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { contato, PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira } from './_capimETufos'
import { porFio } from './_capimSecoEAlto'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const ALTURA = 0.4

interface Cores {
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  readonly fundo: Rgb
  readonly ponta: Rgb
  /** Quanto da cor da ponta entra em cada camada, de baixo para cima, e de onde do fio ela começa. */
  readonly pontas: readonly number[]
  readonly desde: number
}

// No verde a ponta da camada de baixo fica escura: clara, a beira da bola sumia na grama.
const VERDE: Cores = { escada: ['#33593a', '#3e6f40', '#4e8747', '#67a153', '#86b966', '#a8cf80'].map(rgb), fio: rgb('#d3e6a4'), fundo: rgb('#2f5239'), ponta: rgb('#c0d98c'), pontas: [0, 0.3, 0.45], desde: 0.45 }
const OLIVA: Cores = { ...VERDE, escada: ['#385434', '#456a38', '#58803d', '#729849', '#90ae5a', '#acc272'].map(rgb), fio: rgb('#d6dea0'), fundo: rgb('#304a31'), ponta: rgb('#cdd48e'), pontas: [0.1, 0.35, 0.55], desde: 0.5 }
const PALHA: Cores = { ...VERDE, escada: ['#38583a', '#466c3c', '#5a8343', '#74994e', '#92ac5f', '#b0be76'].map(rgb), ponta: rgb('#decf94'), pontas: [0.75, 0.9, 0.95], desde: 0.36 }
const FERRUGEM: Cores = { ...PALHA, ponta: rgb('#b67b54') }

interface Camada {
  readonly mechas: number
  readonly fios: number
  /** Até onde vão, em frações do raio. */
  readonly comprimento: number
  readonly largura: number
  readonly tom: number
  /** Até que distância do meio eles nascem, em frações do raio. */
  readonly longe: number
}

interface Jeito {
  readonly casas: number
  readonly cores: Cores
  /** De baixo para cima. */
  readonly camadas: readonly Camada[]
  /** Quanto a mecha foge do rumo de fora (radianos), quanto o fio entorta no meio e quanto a ponta cai. */
  readonly cruza: number
  readonly arco: number
  readonly gancho: number
  readonly fita: number
  /** Quanto um fio é mais curto que o outro. */
  readonly desigual: number
}

/** Uma bola do desenho: o lugar e o raio são frações do meio lado do quadro, antes do giro. */
interface Bola {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Para onde o vento a deita (a partir do rumo do carimbo) e quanto. */
  readonly pende: number
  readonly quanto: number
  /** Para que lado as mechas enrolam: -1 a 1. */
  readonly enrola: number
}

const SOZINHAS: readonly (readonly Bola[])[] = [
  [{ x: 0, y: 0, raio: 0.96, pende: 0, quanto: 0.06, enrola: 0 }],
  [{ x: -0.06, y: 0, raio: 0.94, pende: 0, quanto: 0.16, enrola: 0.8 }],
  [{ x: -0.16, y: -0.06, raio: 0.8, pende: 2.8, quanto: 0.05, enrola: -0.4 }, { x: 0.52, y: 0.3, raio: 0.42, pende: 0.5, quanto: 0.1, enrola: 0.4 }],
  [{ x: -0.2, y: 0, raio: 0.9, pende: 0, quanto: 0.3, enrola: 0.2 }],
  [{ x: 0, y: 0, raio: 0.96, pende: 0, quanto: 0.04, enrola: -0.9 }],
  [{ x: 0.1, y: 0.1, raio: 0.8, pende: 0.6, quanto: 0.08, enrola: 0.5 }, { x: -0.5, y: -0.34, raio: 0.42, pende: 3.6, quanto: 0.1, enrola: -0.3 }],
  [{ x: 0, y: 0, raio: 0.94, pende: 1.5, quanto: 0.12, enrola: -0.3 }],
  [{ x: 0, y: 0, raio: 0.98, pende: 0, quanto: 0.1, enrola: 0.4 }],
]

/** Três bolas em arco: o lado de dentro do feijão é o de baixo. */
function feijao(ponta: number, meio: number, outra: number, dobra: number, enrola: number): readonly Bola[] {
  return [
    { x: -0.42, y: dobra, raio: ponta, pende: Math.PI, quanto: 0.1, enrola },
    { x: 0.41, y: dobra * 1.1, raio: outra, pende: 0, quanto: 0.1, enrola: -enrola },
    { x: -0.02, y: -dobra, raio: meio, pende: -Math.PI / 2, quanto: 0.06, enrola: enrola * 0.5 },
  ]
}
const FEIJOES: readonly (readonly Bola[])[] = [
  feijao(0.52, 0.6, 0.5, 0.12, 0.4),
  feijao(0.44, 0.58, 0.56, 0.16, -0.6),
  feijao(0.56, 0.56, 0.42, 0.08, 0.7),
  feijao(0.48, 0.62, 0.48, 0.18, 0),
  feijao(0.54, 0.52, 0.54, 0.15, -0.3),
  feijao(0.42, 0.6, 0.54, 0.1, 0.5),
  feijao(0.56, 0.52, 0.5, 0.18, -0.8),
  feijao(0.5, 0.58, 0.52, 0.05, 0.2),
]

/** O raio (px) da bola inteira: a menor tem menos mechas. */
const RAIO_CHEIO = 26
/** Quanto o fio começa do outro lado do pé (fração do raio): é o que cruza os fios no miolo. */
const RECUO = 0.2

function porCamada(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, b: Bola, numero: number, k: number): void {
  const camada = jeito.camadas[k]
  const { cores } = jeito
  const quadro = (jeito.casas * PX) / 2
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const cx = (b.x * co - b.y * si) * quadro
  const cy = (b.x * si + b.y * co) * quadro
  const raio = b.raio * quadro
  const sorte = sorteioDaPeca(c.semente, 9100 + k * 23 + numero * 57)
  const giroDaCamada = sorte(99, 1) * VOLTA
  const mechas = Math.round(camada.mechas * Math.min(1, 0.4 + (0.6 * raio) / RAIO_CHEIO))
  for (let m = 0; m < mechas; m += 1) {
    const lado = c.giro + giroDaCamada + ((m + 0.7 * (sorte(m, 1) - 0.5)) / mechas) * VOLTA
    const longe = raio * camada.longe * Math.sqrt(sorte(m, 11))
    const rumoDaMecha = lado + (sorte(m, 12) - 0.5) * jeito.cruza
    const arco = b.enrola * 0.35 * jeito.arco + (sorte(m, 2) - 0.5) * jeito.arco
    const gancho = b.enrola * 0.35 * jeito.gancho + (sorte(m, 13) - 0.5) * jeito.gancho
    const folego = (0.8 + 0.24 * sorte(m, 3)) * (1 + b.quanto * Math.cos(rumoDaMecha - c.giro - b.pende))
    const px = cx + Math.cos(lado) * longe
    const py = cy + Math.sin(lado) * longe
    for (let i = 0; i < camada.fios; i += 1) {
      const n = m * 8 + i
      const lugar = camada.fios === 1 ? 0 : i / (camada.fios - 1) - 0.5
      const rumo = rumoDaMecha + lugar * 0.1 + (sorte(n, 4) - 0.5) * 0.24
      const x = px - Math.sin(rumoDaMecha) * lugar * 6 - Math.cos(rumo) * raio * RECUO
      const y = py + Math.cos(rumoDaMecha) * lugar * 6 - Math.sin(rumo) * raio * RECUO
      const quer = (raio * camada.comprimento - longe * 0.6) * folego * (1.06 - jeito.desigual * sorte(n, 6)) + raio * RECUO
      // A ponta de verdade sai de lado, pelo gancho: é ela que tem de caber.
      const teto = ateABeira(x, y, rumo + Math.atan(gancho), quadro * 0.97) / Math.hypot(1, gancho)
      const virada = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
      const cor = tomDaEscada(cores.escada, camada.tom + 0.95 * virada + (sorte(m, 7) - 0.5) * 1.9 + (sorte(n, 8) - 0.5) * 0.7)
      porFio(
        c,
        cena,
        { x, y, rumo, comprimento: Math.min(quer, teto), largura: camada.largura * (0.85 + 0.35 * sorte(n, 9)), arco: arco + lugar * 0.05, gancho: gancho + lugar * 0.1, pe: 0.8, fita: jeito.fita },
        {
          cor,
          fio: misturar(cor, cores.fio, 0.5),
          forcaDoFio: 0.45,
          dobra: 0.1,
          fundo: cores.fundo,
          pe: 0.8,
          peCheio: 0.04,
          peFim: 0.32,
          ponta: { cor: cores.ponta, desde: cores.desde, forca: cores.pontas[k] },
        },
        { semente: numero * 400 + k * 100 + n + 2, sombra: 0, contorno: 0.05, projeta: 0.3 },
      )
    }
  }
}

function touceira(id: string, nome: string, jeito: Jeito, desenhos: readonly (readonly Bola[])[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: jeito.casas,
    altura: ALTURA,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      const bolas = desenhos[c.semente % desenhos.length]
      const quadro = (jeito.casas * PX) / 2
      bolas.forEach((b, numero) => {
        const x = (b.x * Math.cos(c.giro) - b.y * Math.sin(c.giro)) * quadro
        const y = (b.x * Math.sin(c.giro) + b.y * Math.cos(c.giro)) * quadro
        const raio = b.raio * quadro
        cena.sombras.push(contato(elipse(x, y, raio * 0.6, raio * 0.6), 0.24))
        cena.partes.push(c.peca(elipse(x, y, raio * 0.36, raio * 0.36), { classe: 'folha', rgb: jeito.cores.fundo }, { bisel: 0, contorno: 0, suave: 2.4, semente: numero * 200 + 1 }))
      })
      // Camada por camada, e não bola por bola: assim as três do feijão são uma planta só.
      for (let k = 0; k < jeito.camadas.length; k += 1) bolas.forEach((b, numero) => porCamada(c, cena, jeito, b, numero, k))
    },
  })
}

const DESPENTEADA: Jeito = {
  casas: 1,
  cores: VERDE,
  camadas: [
    { mechas: 10, fios: 4, comprimento: 1.04, largura: 2, tom: 1.1, longe: 0.36 },
    { mechas: 9, fios: 4, comprimento: 0.94, largura: 1.9, tom: 2.7, longe: 0.4 },
    { mechas: 6, fios: 3, comprimento: 0.8, largura: 1.8, tom: 4.2, longe: 0.42 },
  ],
  cruza: 1.5,
  arco: 0.34,
  gancho: 0.9,
  fita: 0.7,
  desigual: 0.28,
}
/** Coladas, a de cima é mais curta: comprida, uma riscava o miolo da outra e o monte virava cesto trançado. */
const FEIJAO: Jeito = {
  ...DESPENTEADA,
  casas: 1.8,
  camadas: [
    { mechas: 10, fios: 4, comprimento: 1.04, largura: 2.1, tom: 1.1, longe: 0.36 },
    { mechas: 9, fios: 4, comprimento: 0.86, largura: 2.1, tom: 2.7, longe: 0.4 },
    { mechas: 6, fios: 3, comprimento: 0.66, largura: 2, tom: 4.2, longe: 0.4 },
  ],
}
const ESPINHENTA: Jeito = {
  casas: 1,
  cores: OLIVA,
  camadas: [
    { mechas: 15, fios: 3, comprimento: 1.08, largura: 2.1, tom: 1, longe: 0.3 },
    { mechas: 12, fios: 3, comprimento: 0.98, largura: 2.1, tom: 2.6, longe: 0.32 },
    { mechas: 8, fios: 3, comprimento: 0.84, largura: 2, tom: 4.1, longe: 0.34 },
  ],
  cruza: 0.9,
  arco: 0.04,
  gancho: 0.12,
  fita: 0.1,
  desigual: 0.5,
}

export const carimbo = touceira('touceira-de-capim', 'Touceira de capim', DESPENTEADA, SOZINHAS)
/** De lança reta, em oliva: o capim que espeta. */
export const espinhenta = touceira('touceira-de-capim-espinhenta', 'Touceira espinhenta', ESPINHENTA, SOZINHAS)
/** Três coladas em feijão, para a beira da trilha e o pé da pedra grande. */
export const feijaoDeCapim = touceira('touceira-de-capim-tripla', 'Touceira tripla', FEIJAO, FEIJOES)
/** Fim de estação: a ponta seca, em palha ou em ferrugem. */
export const palha = touceira('touceira-de-capim-palha', 'Touceira de ponta palha', { ...DESPENTEADA, cores: PALHA }, SOZINHAS)
export const ferrugem = touceira('touceira-de-capim-ferrugem', 'Touceira de ponta ferrugem', { ...DESPENTEADA, cores: FERRUGEM }, SOZINHAS)

export const paleta: readonly Rgb[] = [VERDE, OLIVA, PALHA, FERRUGEM].flatMap((t) => [...t.escada, t.fio, t.ponta])

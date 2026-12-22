/**
 * CAPIM EM ESTRELA (22/12/2026): a roseta de capim vista bem de cima, a peça que mais se repete num campo aberto. Como lê
 * a 25% de zoom: um asterisco verde de meio escuro.
 *
 * Folhas finas que arqueiam de um pé só. Cada folha nova nasce no maior vão das velhas; a velha fica embaixo, comprida e
 * escura, e a nova em cima, curta e clara. Quem diz "planta" é o miolo fechado e fundo: de meio claro, ela lia como
 * estrela-do-mar. É rente ao chão: a sombrinha é pintada aqui, o programa não faz outra.
 *
 * O que não serviu: folha larga e reta (agave de vaso), contorno e chanfro fortes (a 64 px a roseta ia quase a preto e
 * lia como carrapicho) e folhas repartidas por igual em volta (asterisco de carimbo de borracha).
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { porLamina, type TintaDaLamina } from './_capimETufos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.7
/** O raio do quadro em px do protótipo: nenhuma ponta passa dele. */
const RAIO = (CASAS * 56) / 2

interface CoresDaEstrela {
  /** Do miolo às folhas que pegam sol. */
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  /** O miolo fechado da roseta. */
  readonly fundo: Rgb
  readonly neve?: Rgb
}

const VERDE: CoresDaEstrela = { escada: ['#386e44', '#45864b', '#569a51', '#6db05b', '#8bc070', '#a9d08c'].map(rgb), fio: rgb('#c0dc9e'), fundo: rgb('#2c5438') }
const LIMAO: CoresDaEstrela = { escada: ['#466a34', '#618739', '#7fa144', '#9ab656', '#b1c46e', '#c4d28a'].map(rgb), fio: rgb('#d9e0a6'), fundo: rgb('#3b592e') }
const GEADA: CoresDaEstrela = { escada: ['#3c5e6a', '#577a83', '#71929a', '#8aa8ae', '#a2bbc0', '#b8ccd0'].map(rgb), fio: rgb('#d3dfe3'), fundo: rgb('#314e59'), neve: rgb('#dee6ee') }

/** O feitio da folha: quantas (ou quantos pares) a roseta tem, a largura (fração do raio), o comprimento da mais nova e o quanto entorta. */
interface Feitio {
  readonly folhas: number
  readonly largura: number
  readonly curta: number
  readonly arco: number
  /** Quanto o comprimento foge da conta: 0 = certinho. */
  readonly desigual: number
  /** Meio vão entre as duas folhas de um par, em radianos; 0 = folha sozinha. */
  readonly par: number
}

const FEITIOS = {
  fina: { folhas: 12, largura: 0.165, curta: 0.6, arco: 0.13, desigual: 0.16, par: 0 },
  dupla: { folhas: 7, largura: 0.14, curta: 0.74, arco: 0.05, desigual: 0.08, par: 0.17 },
  larga: { folhas: 7, largura: 0.25, curta: 0.72, arco: 0.13, desigual: 0.2, par: 0 },
  agulha: { folhas: 16, largura: 0.12, curta: 0.55, arco: 0.08, desigual: 0.5, par: 0 },
} as const satisfies Record<string, Feitio>

/** Uma estrela do desenho: o lugar e o tamanho em frações do raio do quadro. */
interface Estrela {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly feitio: keyof typeof FEITIOS
  /** Quanto ela pende para +x: as folhas daquele lado crescem mais e as do outro encurtam. */
  readonly pende?: number
}

const DESENHOS: readonly (readonly Estrela[])[] = [
  [{ x: 0, y: 0, raio: 0.92, feitio: 'fina' }],
  [
    { x: -0.3, y: -0.2, raio: 0.6, feitio: 'fina' },
    { x: 0.46, y: 0.14, raio: 0.45, feitio: 'fina' },
    { x: -0.1, y: 0.64, raio: 0.32, feitio: 'larga' },
  ],
  [{ x: 0, y: 0, raio: 0.9, feitio: 'dupla' }],
  [{ x: 0, y: 0, raio: 0.74, feitio: 'larga' }],
  [{ x: 0, y: 0, raio: 0.96, feitio: 'agulha' }],
  [
    { x: -0.24, y: 0.1, raio: 0.7, feitio: 'dupla' },
    { x: 0.6, y: -0.3, raio: 0.34, feitio: 'larga' },
  ],
  [{ x: -0.16, y: 0, raio: 0.8, feitio: 'fina', pende: 0.34 }],
  [
    { x: 0.28, y: -0.14, raio: 0.6, feitio: 'agulha', pende: 0.2 },
    { x: -0.44, y: 0.34, raio: 0.45, feitio: 'fina' },
  ],
]

/** O ângulo de ouro: a folha nova nasce sempre no maior vão que as velhas deixaram. É assim que a roseta de verdade cresce. */
const OURO = Math.PI * (3 - Math.sqrt(5))
/** Com poucas folhas o ângulo de ouro deixa um buraco de um lado: até aqui elas se repartem por igual, pulando uma. */
const POUCAS = 8

/** Onde nasce a folha `i` de `total`, em voltas a partir da primeira. */
function lugarDaFolha(i: number, total: number): number {
  if (total > POUCAS) return i * OURO
  const pula = i * 2 < total ? i * 2 : i * 2 - total + (total % 2 === 0 ? 1 : 0)
  return (pula / total) * VOLTA
}

function porEstrela(c: ContextoDoCarimbo, cena: Cena, cores: CoresDaEstrela, e: Estrela, numero: number): void {
  const feitio = FEITIOS[e.feitio]
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const cx = (e.x * co - e.y * si) * RAIO
  const cy = (e.x * si + e.y * co) * RAIO
  const raio = e.raio * RAIO
  const sorte = sorteioDaPeca(c.semente, 8100 + numero * 31)
  const grossura = Math.max(1.7, feitio.largura * raio)
  // A sombra macia que abraça o pé: é ela que assenta a planta no chão claro. A de cada folha vem por cima.
  cena.sombras.push({ forma: elipse(cx + raio * 0.05, cy + raio * 0.04, raio * 0.5, raio * 0.5), z: 0, suave: raio * 0.3, forca: 0.2 })
  cena.partes.push(c.peca(elipse(cx, cy, raio * 0.17, raio * 0.17), { classe: 'folha', rgb: cores.fundo }, { bisel: 0, contorno: 0, suave: 1, semente: numero * 100 + 1 }))
  const defasagem = c.giro + sorte(0, 1) * VOLTA
  const total = feitio.folhas
  for (let i = 0; i < total; i += 1) {
    // Da mais velha (embaixo, comprida, escura) à mais nova (em cima, curta, clara).
    const nova = i / (total - 1)
    const a = defasagem + lugarDaFolha(i, total) + (sorte(i, 2) - 0.5) * 0.3
    const pende = 1 + (e.pende ?? 0) * Math.cos(a - c.giro)
    const comprimento = raio * pende * Math.min(1, (1 - (1 - feitio.curta) * nova) * (1 + (sorte(i, 3) - 0.62) * feitio.desigual * 1.6))
    const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
    const tom = 1.6 + 2.1 * nova + 0.8 * virada + (sorte(i, 5) - 0.5) * 0.8
    for (const lado of feitio.par > 0 ? [-1, 1] : [0]) {
      const rumo = a + lado * feitio.par
      const cor = tomDaEscada(cores.escada, tom + lado * 0.3)
      const recuo = raio * 0.08
      const tinta: TintaDaLamina = {
        cor,
        fio: misturar(cor, cores.fio, 0.6),
        forcaDoFio: 0.6,
        dobra: 0.12,
        fundo: cores.fundo,
        pe: 0.85,
        ...(cores.neve === undefined ? {} : { ponta: { cor: cores.neve, desde: 0.5, forca: 0.9 } }),
      }
      porLamina(
        c,
        cena,
        {
          x: cx - Math.cos(rumo) * recuo,
          y: cy - Math.sin(rumo) * recuo,
          rumo,
          comprimento: comprimento * (lado < 0 ? 0.9 : 1) + recuo,
          largura: grossura * (0.88 + 0.26 * sorte(i, 4)),
          // As duas do par abrem uma para cada lado, como tesoura.
          arco: lado * 0.06 + (sorte(i, 6 + lado) - 0.5) * 2 * feitio.arco,
          bojo: 0.6,
        },
        tinta,
        { semente: numero * 100 + i * 2 + (lado > 0 ? 3 : 2), alto: raio * (0.12 + 0.08 * nova), sombra: nova < 0.7 ? 0.25 : 0, bisel: 0.4, contorno: 0.04, projeta: 0.2 },
      )
    }
  }
}

function estrela(id: string, nome: string, cores: CoresDaEstrela): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      DESENHOS[c.semente % DESENHOS.length].forEach((e, numero) => porEstrela(c, cena, cores, e, numero))
    },
  })
}

export const carimbo = estrela('capim-em-estrela', 'Capim em estrela', VERDE)
/** A mesma roseta em verde-limão, para clarear o campo aqui e ali. */
export const limao = estrela('capim-em-estrela-limao', 'Capim em estrela limão', LIMAO)
/** A roseta do frio, de ponta branca. */
export const nevado = estrela('capim-em-estrela-nevado', 'Capim em estrela com geada', GEADA)

export const paleta: readonly Rgb[] = [...VERDE.escada, VERDE.fio, ...LIMAO.escada, LIMAO.fio, ...GEADA.escada, GEADA.fio]

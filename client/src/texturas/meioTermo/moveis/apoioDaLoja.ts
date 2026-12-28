/**
 * AJUDANTE DA LOJA E DA RUA DE HOJE (lotes M2 e M3 da Cidade viva, 28/12/2026): a OBRA, com que as vinte peças se desenham em
 * fatias (`pilhaDeFatias.ts`) sem cada uma repetir a conta da escala e do giro. Nela tudo é escrito em px do protótipo (56 por
 * casa): a obra leva a forma, a altura e o pincel para a escala da peça e para o lugar dela.
 *
 * As cores de embalagem são contidas, e o que está escrito num rótulo é sempre bloco e risco: nenhuma letra, marca ou logotipo.
 * Medidas e referências em `docs/planos/cidade-viva/lote-M2/LISTA.md` e `lote-M3/LISTA.md`.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { lisa } from './apoioDasReferencias'
import { pilhaNoLugar } from './apoioDosBlocos'
import { levada, type Lugar } from './apoioDosCaixotes'
import type { ContextoDoMovel } from './contexto'
import type { Forma, Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { alturas, novoFatiador, rumoDaSombra, sombraNoAr, type Fatiador, type OpcoesDaFatia } from './pilhaDeFatias'

export const BRANCO_GELO: Rgb = [0xd8, 0xda, 0xd6]
export const ACO: Rgb = [0xa8, 0xac, 0xae]
export const ARAME: Rgb = [0xb8, 0xbc, 0xbe]
export const PRETO_DE_PLASTICO: Rgb = [0x50, 0x52, 0x54]
export const MADEIRA_CLARA: Rgb = [0xc0, 0x9a, 0x6c]
export const VERMELHO_DE_LOJA: Rgb = [0xae, 0x5c, 0x50]
/** As embalagens, na ordem em que a prateleira as sorteia. */
export const EMBALAGENS: readonly Rgb[] = [
  [0xb4, 0x62, 0x54], [0xd0, 0xae, 0x64], [0x74, 0x92, 0xa8], [0xda, 0xd2, 0xc0], [0x82, 0x9c, 0x78], [0xc4, 0x8c, 0x5a], [0x8c, 0x74, 0x92], [0xa6, 0xb8, 0xb4],
]

/** Um sorteio fixo pelo número, de 0 a 1: a mesma prateleira sai igual no mestre e na jogadora. */
export function sorteado(n: number): number {
  return ((Math.imul(n + 1, 0x9e3779b1) >>> 12) & 1023) / 1024
}
export const embalagem = (n: number): Rgb => EMBALAGENS[Math.floor(sorteado(n) * EMBALAGENS.length)] ?? BRANCO_GELO

/** Pinta o ponto (`x`, `y`) da fatia de altura `z`, tudo em px do protótipo no lugar da obra. `topo` = é a face de cima. */
export type Pincel = (x: number, y: number, s: Float32Array, z: number, topo: boolean) => void

export const tinta = (s: Float32Array, [r, g, b]: Rgb): void => {
  s[0] = r
  s[1] = g
  s[2] = b
}
export const entre = (v: number, a: number, b: number): boolean => v >= a && v <= b
/** A posição dentro de uma repetição de `passo`, de 0 a `passo`, também para o lado negativo. */
export const naRepeticao = (v: number, passo: number): number => ((v % passo) + passo) % passo

export interface DaFatia extends Pick<OpcoesDaFatia, 'alfa' | 'bisel' | 'contorno' | 'luz' | 'metal' | 'suave' | 'tabua' | 'eixo'> {
  readonly pincel?: Pincel
  /** O que está apoiado em cima de algo vem numa camada depois do apoio (a ordem da 3/4). */
  readonly camada?: number
  /** O tom da frente, que só a 3/4 mostra. */
  readonly frente?: number
}

export interface Obra {
  /** Um volume, do pé `z0` ao alto `z1`. */
  bloco(forma: Forma, z0: number, z1: number, cor: Rgb | MaterialDaPeca, semente: number, o?: DaFatia): void
  /** Uma folha só, na altura `z`: o vidro, o papel, o que está pintado por cima. */
  chapa(forma: Forma, z: number, cor: Rgb | MaterialDaPeca, semente: number, o?: DaFatia): void
  /** A sombra no chão do que tem o pé `forma` e sobe `alto`: vai do pé até onde o alto cai. `solta` = está no ar, sem pé. */
  sombra(forma: Forma, alto: number, forca?: number, solta?: boolean): void
  /** A mesma obra com o meio em `x`, `y`, girada. */
  em(x: number, y: number, ang?: number): Obra
  /** A pilha crua no lugar desta obra, com a escala, para o que já se desenha em fatias (a bicicleta, a roda). */
  pilha(): { readonly f: Fatiador; readonly k: number }
}

/** O volume mais alto que isto é oco por dentro: o que se vê é a face de cima e a frente, e pintar o miolo de cada fatia é caro. */
const ALTO_DE_OCO = 6
const CASCA = 4
const PASSO = 1.4

const oca = (f: Forma, casca: number): Forma => ({ b: f.b, d: (x, y) => { const d = f.d(x, y); return Math.max(d, -(d + casca)) } })
const escalada = (f: Forma, k: number): Forma => ({ b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k })
/** A forma arrastada até (`dx`, `dy`): a sombra de uma coisa em pé, sem buraco entre o pé e o alto. */
function arrastada(f: Forma, dx: number, dy: number): Forma {
  const partes = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3))
  return {
    b: [f.b[0] + Math.min(0, dx), f.b[1] + Math.min(0, dy), f.b[2] + Math.max(0, dx), f.b[3] + Math.max(0, dy)],
    d(x, y) {
      let perto = Infinity
      for (let i = 0; i <= partes; i += 1) perto = Math.min(perto, f.d(x - (dx * i) / partes, y - (dy * i) / partes))
      return perto
    },
  }
}

interface Sombreada {
  readonly forma: Forma
  readonly alto: number
  readonly forca: number
  readonly solta: boolean
}

function novaObra(f: Fatiador, k: number, sombras: Sombreada[], lugar: Lugar): Obra {
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const posta = (forma: Forma): Forma => escalada(levada(forma, lugar), k)
  const textura = (pincel: Pincel | undefined, z: number, topo: boolean): Textura | undefined =>
    pincel === undefined ? undefined : (_u, _v, x, y, _p, s) => {
      const [dx, dy] = [x / k - lugar.x, y / k - lugar.y]
      pincel(dx * co + dy * si, dy * co - dx * si, s, z, topo)
    }
  const material = (cor: Rgb | MaterialDaPeca): MaterialDaPeca => ('classe' in cor ? cor : { classe: 'liso', rgb: cor })
  const daFace = ({ pincel, camada: _camada, frente: _frente, bisel = 0.9, contorno = 0.32, ...resto }: DaFatia, z: number, semente: number): OpcoesDaFatia => ({
    tabua: 0, ...resto, bisel: bisel * k, contorno, semente, eixo: (resto.eixo ?? 0) + lugar.ang, ...(pincel === undefined ? {} : { textura: textura(pincel, z, true) }),
  })
  return {
    bloco(forma, z0, z1, cor, semente, o = {}) {
      const cheia = posta(forma)
      const casca = z1 - z0 > ALTO_DE_OCO ? oca(cheia, CASCA * k) : cheia
      for (const z of alturas(z0, z1, PASSO)) {
        const topo = z >= z1 - 1e-6
        f.fatia(o.camada ?? 1, z * k, topo ? cheia : casca, material(cor), topo ? daFace(o, z, semente) : lisa(o.frente ?? 0.9, textura(o.pincel, z, false), semente + 1))
      }
    },
    chapa(forma, z, cor, semente, o = {}) {
      f.fatia(o.camada ?? 2, z * k, posta(forma), material(cor), daFace({ bisel: 0.4, contorno: 0.22, ...o }, z, semente))
    },
    sombra(forma, alto, forca = 0.24, solta = false) {
      sombras.push({ forma: posta(forma), alto: alto * k, forca, solta })
    },
    em: (x, y, ang = 0) => novaObra(f, k, sombras, { x: lugar.x + x * co - y * si, y: lugar.y + x * si + y * co, ang: lugar.ang + ang }),
    pilha: () => ({ f: pilhaNoLugar(f, { x: lugar.x * k, y: lugar.y * k, ang: lugar.ang }), k }),
  }
}

/**
 * Abre a obra na pegada `meia` (a meia pegada de fábrica, em px), desenha e põe as sombras. `a` e `b` são a meia pegada que a peça
 * tem agora, na mesma régua: esticada só no comprimento, `a` cresce e as coisas ficam do tamanho delas.
 */
export function comObra(c: ContextoDoMovel, cena: Cena, [mw, mh]: Ponto, desenhar: (o: Obra, a: number, b: number) => void): void {
  const k = Math.min(c.hw / mw, c.hh / mh)
  cena.corDoPiso = ESCURO_NEUTRO
  const f = novoFatiador(c.peca, cena, c.giro)
  const sombras: Sombreada[] = []
  desenhar(novaObra(f, k, sombras, { x: 0, y: 0, ang: 0 }), c.hw / k, c.hh / k)
  f.fechar()
  const [rx, ry] = rumoDaSombra(f.q)
  for (const { forma, alto, forca, solta } of sombras) {
    if (solta) cena.sombras.push(sombraNoAr(forma, alto, f.q, forca, 2.4))
    else cena.sombras.push({ forma: arrastada(forma, rx * alto, ry * alto), z: 0, forca, suave: 2.4 }, contato(forma, 0.3))
  }
}

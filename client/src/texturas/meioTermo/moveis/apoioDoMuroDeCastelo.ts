/**
 * APOIO DO MURO DE CASTELO (22/12/2026, família "Muro de castelo" do item 16 do goal): o que as cinco versões do contraforte
 * dividem: o corpo com a face de fora, a sombra de quem é alto junto do muro e baixo na ponta, e as fiadas de blocos.
 *
 * O LUGAR DA PEÇA: a linha da parede é o lado de CIMA da pegada, e a pedra sai dela para baixo. Quem gira a peça gira o muro
 * junto; a luz e a face escura ficam no lugar na tela (`luzNaCoisa`, `paraBaixo`).
 *
 * COMO UMA RAMPA SE LÊ DE CIMA. Vista a prumo, ela é um retângulo igual ao de um piso de lajes. Quem conta a altura são três
 * coisas: a face escura embaixo, a sombra larga perto do muro que afina até a ponta (`sombraDaRampa`) e o tom, que sobe do
 * muro para fora. A sombra de largura igual, a de sempre, fazia da rampa uma laje solta.
 */
import { hash } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type Sombra } from './motor'
import type { ContextoDoMovel } from './contexto'
import { liso, luzNaCoisa, traco, type Risco } from './apoioDosLivrosEPapeis'
import { chapa, contornoDaPedra, type TonsDaPedra } from './pedraPartida'
import { noObjeto } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'
import { paraBaixo } from './apoioDaRuinaDePedra'
import { vezes } from './apoioDosArcosDePedra'

/** Quanto da face da pedra aparece do lado de baixo da tela (px): é o que sobra da pegada em volta do bloco. */
export const FACE = 5.4

/** O contorno convexo dos pontos, na ordem da volta. */
export function envoltoria(pontos: readonly Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const volta: Ponto[] = []
    for (const p of lista) {
      while (volta.length >= 2) {
        const [o, a] = [volta[volta.length - 2], volta[volta.length - 1]]
        if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) > 0) break
        volta.pop()
      }
      volta.push(p)
    }
    volta.pop()
    return volta
  }
  return [...metade(ordem), ...metade([...ordem].reverse())]
}

/** Um canto do bloco (px) e a altura do topo ali: a rampa é alta junto do muro e baixa na ponta. */
export type CantoAlto = readonly [number, number, number]

const noChao = (cantos: readonly CantoAlto[]): Ponto[] => cantos.map(([x, y]): Ponto => [x, y])

/** A sombra no chão, já arrastada: cada canto a joga pela altura dele, então ela é larga no muro e fina na ponta. */
export function sombraDaRampa(c: ContextoDoMovel, cantos: readonly CantoAlto[], forca = 0.3, suave = 2, corte: (f: Forma) => Forma = (f) => f): Sombra {
  const q = quartosDoGiro(c.giro)
  const caidos = cantos.map(([x, y, z]): Ponto => {
    const [dx, dy] = noObjeto(SOMBRA_X * z, SOMBRA_Y * z, q)
    return [x + dx, y + dy]
  })
  return { forma: corte(contornoDaPedra(envoltoria([...noChao(cantos), ...caidos]), 0)), z: 0, solta: true, forca, suave }
}

/** Até onde a sombra do muro cai no topo do bloco (px), a força dela e quanto a rampa clareia do muro à ponta. */
const SOMBRA_DO_MURO = 13
const FORCA_DO_MURO = 0.62
const CLAREIA = 0.2

/**
 * A luz que corre a rampa inteira por cima das pedras: a sombra que o muro joga na primeira fiada (só quando ele fica do lado
 * da luz) e o clarear até a ponta. Com um tom por pedra e mais nada, o topo lia como pilha de tijolos no plano.
 */
export function descida(giro: number, y: number, y0: number, y1: number): Risco {
  const doMuro = FORCA_DO_MURO * Math.max(0, -luzNaCoisa(giro, 0)[1])
  return (_px, py, s) => {
    const daqui = y + py - y0
    s[3] += CLAREIA * (daqui / (y1 - y0) - 0.5)
    if (daqui < SOMBRA_DO_MURO) s[3] -= doMuro * (1 - Math.max(0, daqui) / SOMBRA_DO_MURO) ** 1.3
  }
}

/** O deslocamento (px) da face no referencial do objeto. De costas para quem olha, embaixo do bloco está o muro: não há face. */
export function daFace(giro: number, px = FACE): Ponto {
  const [bx, by] = paraBaixo(giro)
  return by < -0.5 ? [0, 0] : [bx * px, by * px]
}

export interface Corpo {
  readonly cantos: readonly CantoAlto[]
  readonly tons: TonsDaPedra
  readonly sem: number
  /** Onde caem as juntas da face: ao longo de x na da ponta, ao longo de y na dos lados (px). */
  readonly naPonta: readonly number[]
  readonly nosLados: readonly number[]
  /** Tira do corpo o que é do prédio: a quina que o contraforte de canto abraça. */
  readonly corte?: (f: Forma) => Forma
}

/** O escuro da face e da junta, em fração da sombra da pedra, e a força da junta entre duas pedras da face. */
const TOM_DA_FACE = 0.84
const FORCA_DA_JUNTA = 0.34

/** O corpo do bloco: a sombra no chão, a face do lado de baixo da tela e o escuro que aparece nas juntas do topo. */
export function porCorpo(c: ContextoDoMovel, cena: Cena, q: Corpo): void {
  const contorno = noChao(q.cantos)
  const [dx, dy] = daFace(c.giro)
  const inteiro = chapa(envoltoria([...contorno, ...contorno.map(([x, y]): Ponto => [x + dx, y + dy])]), 0.8, 0, q.sem)
  const corpo = q.corte === undefined ? inteiro : q.corte(inteiro)
  cena.sombras.push(contato(corpo, 0.34), sombraDaRampa(c, q.cantos))
  const daPonta = Math.abs(dy) > Math.abs(dx)
  const juntas = daPonta ? q.naPonta : q.nosLados
  const rgb = vezes(q.tons[0], TOM_DA_FACE)
  cena.partes.push(
    c.peca(corpo, liso(rgb), {
      bisel: 0.6,
      contorno: 0.14,
      semente: 1 + (q.sem % 997),
      textura: (_u, _v, x, y, _p, s, escala) => {
        const ao = daPonta ? x : y
        let perto = Infinity
        let antes = 0
        for (const j of juntas) {
          perto = Math.min(perto, Math.abs(ao - j))
          if (j < ao) antes += 1
        }
        s[3] += ruido(x * 0.33, y * 0.33) * 0.2 + (hash(antes, q.sem, 4801) - 0.5) * 0.2 - FORCA_DA_JUNTA * traco(perto, 0.55, escala)
      },
    }),
  )
}

/** A vaga de uma pedra na fiada (px) e onde ela está no bloco: 0 junto do muro, 1 na ponta. */
export interface Vaga {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly fiada: number
  readonly k: number
  readonly quantas: number
  readonly t: number
}

/** As fiadas de um bloco de meia largura `a`, do muro (`y0`) à ponta (`y1`): a de baixo tem sempre a junta fora da de cima. */
export function vagas(a: number, y0: number, y1: number, alto: number, largo: number, sem: number): Vaga[] {
  const filas = Math.max(2, Math.round((y1 - y0) / alto))
  const pares = Math.max(1, Math.round((2 * a) / largo))
  const solta = (i: number, k: number, quanto: number): number => (hash(i, sem + k, 4802) - 0.5) * 2 * quanto
  const ys = Array.from({ length: filas + 1 }, (_, i) => y0 + ((y1 - y0) * i) / filas + (i === 0 || i === filas ? 0 : solta(i, 90, 0.9)))
  return Array.from({ length: filas }, (_, i) => {
    const quantas = i % 2 === 0 ? pares : pares + 1
    const xs = Array.from({ length: quantas + 1 }, (_v, k) => -a + (2 * a * k) / quantas + (k === 0 || k === quantas ? 0 : solta(i, k, 1.7)))
    return Array.from({ length: quantas }, (_v, k): Vaga => ({ x0: xs[k], y0: ys[i], x1: xs[k + 1], y1: ys[i + 1], fiada: i, k, quantas, t: ((ys[i] + ys[i + 1]) / 2 - y0) / (y1 - y0) }))
  }).flat()
}

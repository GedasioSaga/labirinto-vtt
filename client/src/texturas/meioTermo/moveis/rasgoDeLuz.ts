/**
 * RASGO DE LUZ (22/12/2026, família "Portais de luz" do item 16 do goal): a passagem aberta no ar, sem moldura nenhuma,
 * vista do alto. Vai em qualquer chão, dentro ou fora: no meio da mata, na sala do ritual, na rua. Quase sempre em par, uma
 * ponta da viagem em cada lugar, com a mesma cor.
 *
 * COMO LÊ DE LONGE (25%): um risco claro e pontudo, quase em pé, com a cor derramada no chão em volta. Nada mais no mapa é
 * comprido, branco e sem sombra.
 *
 * COMO É FEITO: uma folha de luz de meia casa por três, um pouco inclinada e um pouco torta. Três coisas fazem dela um
 * corte no ar, e não uma pena, um cristal ou uma tira de papel:
 * - a ESPESSURA: do lado direito aparece a parede do corte, entre o lábio claro e o branco do fundo: funda junto do lábio e
 *   viva perto do branco. É ela que diz que há um lá dentro; numa cor só, clara, ela sumia;
 * - os FIAPOS: línguas finas e curvas que saem da beira rente a ela e fogem para a ponta mais perto. Uma beira de dentes
 *   iguais (a primeira tentativa) lia como serra;
 * - as pontas, em que o ar continua rachando em fios, e os riscos soltos dos lados.
 *
 * Sem sombra: é só luz. As outras versões (quase fechado, risco reto com clarão, e as três em violeta e âmbar) estão em
 * `versoes/rasgoDeLuzVersoes.ts`. Com a luz desligada no painel (`variante` 1), sobra a cicatriz: o fio apagado do rasgo
 * fechado.
 */
import type { Forma, Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { passo } from './fossoDeArena'
import { acesa, entre, fuso, halo, porLuz, tomDaLuz, tracoDeLuz, VERDE_AGUA, type TintaDaLuz } from './apoioDosPortaisDeLuz'

/** 0,8 x 3 casas, em px do desenho. */
export const PEGADA_DO_RASGO: Ponto = [44.8, 168]

// ---------- o eixo ----------

/** A linha do rasgo: as duas pontas e quanto ela entorta no caminho (px). */
export interface Eixo {
  readonly de: Ponto
  readonly ate: Ponto
  readonly torto: number
}

const desvioDo = (torto: number, t: number): number => (t <= 0 || t >= 1 ? 0 : torto * Math.sin(2 * Math.PI * t))

/** O ponto da tela a `t` da linha (0 = a ponta de cima, 1 = a de baixo) e `q` px à direita dela. */
export function doEixo({ de: [ax, ay], ate: [bx, by], torto }: Eixo, t: number, q: number): Ponto {
  const [dx, dy] = [bx - ax, by - ay]
  const longe = Math.hypot(dx, dy)
  const fora = q + desvioDo(torto, t)
  return [ax + dx * t + (dy / longe) * fora, ay + dy * t - (dx / longe) * fora]
}

// ---------- a folha de luz ----------

/** Um fiapo da beira: onde nasce (0 a 1), o lado, o comprimento (px), quanto abre para fora (graus) e a meia largura (px). */
export type Fiapo = readonly [number, -1 | 1, number, number, number]

export interface RasgoEscrito {
  readonly tinta: TintaDaLuz
  readonly eixo: Eixo
  /** A meia largura (px) ao longo da linha. */
  readonly meia: (t: number) => number
  /** Quanto a beira treme (px). */
  readonly treme: number
  readonly fiapos: readonly Fiapo[]
  /** A parede do corte, à direita: a largura dela na barriga (px). */
  readonly espessura: number
  /** Até onde a cor se desfaz para fora da beira (px). */
  readonly bafo: number
  readonly sem: number
}

/** Quanto da largura é lábio: o fio claro da beira, antes da parede do corte (px). */
const LABIO = 1.1
const PASSOS_DA_BEIRA = 256

/** A folha: o bafo de cor, os fiapos, o lábio claro, a parede do corte e o branco do fundo. */
export function folhaDeLuz(c: ContextoDoMovel, cena: Cena, { tinta, eixo, meia, treme, fiapos, espessura, bafo, sem }: RasgoEscrito): void {
  const [ax, ay] = eixo.de
  const [bx, by] = eixo.ate
  const [dx, dy] = [bx - ax, by - ay]
  const longe = Math.hypot(dx, dy)
  // A meia largura de cada lado, com a beira tremida, lida de uma tabela.
  const lado = (qual: number): Float32Array => Float32Array.from({ length: PASSOS_DA_BEIRA + 2 }, (_, i) => {
    const t = Math.min(1, i / PASSOS_DA_BEIRA)
    const barriga = Math.sin(Math.PI * t)
    return meia(t) + treme * barriga * (1.5 * ruido(t * 8 + sem, qual * 7) + 1.1 * ruido(t * 23, qual * 5 + sem))
  })
  const [daEsquerda, daDireita] = [lado(1), lado(2)]
  const largura = (t: number, q: number): number => {
    if (t <= 0 || t >= 1) return 0
    const tabela = q < 0 ? daEsquerda : daDireita
    const k = t * PASSOS_DA_BEIRA
    const i = Math.floor(k)
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (k - i)
  }
  /** Onde o ponto cai: ao longo da linha, fora dela e fora da beira (px; negativo por dentro). */
  const onde = { t: 0, q: 0, e: 0 }
  const ler = (x: number, y: number): void => {
    const t = ((x - ax) * dx + (y - ay) * dy) / (longe * longe)
    const q = ((x - ax) * dy - (y - ay) * dx) / longe - desvioDo(eixo.torto, t)
    const w = largura(t, q)
    const alem = t < 0 ? -t * longe : t > 1 ? (t - 1) * longe : 0
    const fora = Math.abs(q) - w
    onde.t = t
    onde.q = q
    onde.e = alem > 0 ? Math.sqrt(q * q + alem * alem) : fora
  }
  const maior = meia(0.35) + meia(0.65) + bafo
  const forma: Forma = {
    b: [Math.min(ax, bx) - maior, ay - bafo, Math.max(ax, bx) + maior, by + bafo],
    d(x, y) {
      ler(x, y)
      return onde.e - bafo
    },
  }
  // O bafo vai por baixo dos fiapos, e a folha, por cima.
  porLuz(c, cena, forma, tinta.viva, sem, (_u, _v, _x, _y, _p, s) => {
    const { t, q, e } = onde
    const fiapo = 0.6 + 1.1 * ruido(t * 17 + sem, q * 0.1) + 0.6 * ruido(t * 47, q * 0.16 + sem)
    const k = 1 - passo(0, bafo * Math.max(0.35, Math.min(1.1, fiapo + 0.3)), Math.max(0, e))
    s[4] = 1
    s[5] = 0.78 * k
  })
  for (const [i, [t, qual, comprido, abre, grossa]] of fiapos.entries()) {
    const w = largura(t, qual)
    const nasce = doEixo(eixo, t, qual * Math.max(0, w - 2.2 - grossa))
    const sentido = t < 0.5 ? -1 : 1
    const a = Math.atan2(dy * sentido, dx * sentido) + ((abre * Math.PI) / 180) * qual * -sentido
    const acaba: Ponto = [nasce[0] + Math.cos(a) * comprido, nasce[1] + Math.sin(a) * comprido]
    // A língua se curva de volta para a ponta: a barriga dela fica do lado de fora.
    tracoDeLuz(c, cena, nasce, acaba, grossa, tinta, sem + 60 + i * 2, 1, comprido * 0.07 * qual * sentido)
  }
  const dentro: Forma = {
    b: forma.b,
    d(x, y) {
      ler(x, y)
      return onde.e
    },
  }
  porLuz(c, cena, dentro, tinta.alva, sem + 1, (_u, _v, _x, _y, _p, s) => {
    const { t, q, e } = onde
    const barriga = Math.sin(Math.PI * Math.max(0, Math.min(1, t)))
    const parede = q > 0 ? LABIO + espessura * barriga ** 0.8 * (0.82 + 0.75 * ruido(t * 6 + sem, 3) + 0.4 * ruido(t * 21, sem)) : LABIO + 0.5
    const fundo = passo(parede - 0.8, parede + 0.6, -e)
    // A parede: o lábio claro, a tinta funda logo atrás dele e, já perto do branco, a viva.
    const naParede = q > 0 ? 0.78 - 0.42 * passo(0.2, LABIO + 0.8, -e) + 0.2 * passo(parede * 0.35, parede, -e) : 0.6
    const veio = ruido(q * 0.5 + sem, t * 5) + 0.45 * ruido(q * 1.3, t * 13 + sem)
    const noFundo = 1 - 0.24 * passo(0.2, 0.36, veio)
    tomDaLuz(s, tinta, naParede + (noFundo - naParede) * fundo)
    s[4] = 1
  }, 0.6)
}

/** O chão em volta, tingido: umas três casas, mais forte junto do rasgo. */
export function chaoTingido(c: ContextoDoMovel, cena: Cena, { viva, clara }: TintaDaLuz, rx: number, ry: number, alfa: number, sem: number): void {
  halo(c, cena, [0, 0], rx, ry, alfa, entre(viva, clara, 0.3), sem)
  halo(c, cena, [0, 0], rx * 0.52, ry * 0.76, alfa * 0.85, clara, sem + 1)
}

/** Um fio que racha o ar, da ponta para fora: vários trechos, cada um mais fino. */
export function rachadura(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[], meia: number, { viva, clara }: TintaDaLuz, sem: number): void {
  for (let i = 1; i < pontos.length; i += 1) {
    const [a, b] = [pontos[i - 1], pontos[i]]
    const grossa = meia * (1 - (i - 1) / pontos.length)
    // O trecho começa um pouco antes, dentro do outro: a emenda não some em ponta.
    const antes: Ponto = [a[0] - (b[0] - a[0]) * 0.3, a[1] - (b[1] - a[1]) * 0.3]
    porLuz(c, cena, fuso(antes, b, grossa + 0.5), viva, sem + i * 2, acesa(0.7), 1)
    porLuz(c, cena, fuso(antes, b, grossa), clara, sem + i * 2 + 1, acesa(0.95))
  }
}

/** A centelha: um losango mínimo, comprido no sentido do rasgo. */
export function centelha(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, tamanho: number, tinta: TintaDaLuz, sem: number): void {
  tracoDeLuz(c, cena, [x + tamanho * 0.1, y - tamanho], [x - tamanho * 0.1, y + tamanho], tamanho * 0.42, tinta, sem, 0.95)
}

/** O rasgo fechado, com a luz desligada: um fio quase da cor do ar, com a beira na tinta funda. */
export function cicatriz(c: ContextoDoMovel, cena: Cena, { funda, clara }: TintaDaLuz, eixo: Eixo, sem: number): void {
  const trechos: readonly (readonly [number, number, number])[] = [[0.06, 0.44, 1], [0.38, 0.7, 1.25], [0.66, 0.95, 0.9]]
  trechos.forEach(([de, ate, meia], i) => {
    const [a, b] = [doEixo(eixo, de, i - 1), doEixo(eixo, ate, 1 - i)]
    porLuz(c, cena, fuso(a, b, meia + 0.9), funda, sem + i * 2, acesa(0.5), 1.2)
    porLuz(c, cena, fuso(a, b, meia * 0.6), clara, sem + i * 2 + 1, acesa(0.6))
  })
}

// ---------- a versão de partida: aberto ----------

const EIXO_ABERTO: Eixo = { de: [7.4, -78], ate: [-7, 78], torto: 2.2 }

const FIAPOS_DO_ABERTO: readonly Fiapo[] = [
  [0.4, -1, 34, 11, 1.7],
  [0.27, -1, 20, 13, 1.2],
  [0.6, -1, 27, 12, 1.5],
  [0.76, -1, 17, 15, 1.1],
  [0.34, 1, 27, 12, 1.5],
  [0.2, 1, 16, 14, 1],
  [0.56, 1, 36, 11, 1.8],
  [0.71, 1, 21, 14, 1.2],
]

/** A meia largura da folha aberta: pontas longas, a barriga um pouco acima do meio. */
const meiaDoAberto = (t: number): number => 12.6 * Math.sin(Math.PI * t ** 0.94) ** 1.35

export const aberto = (tinta: TintaDaLuz, sem = 3): MontarMovel => (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_RASGO, (alvo) => {
    if (c.variante === 1) {
      cicatriz(c, alvo, tinta, EIXO_ABERTO, sem)
      return
    }
    chaoTingido(c, alvo, tinta, 86, 126, 0.56, sem)
    // Os riscos soltos dos lados, na mesma direção.
    tracoDeLuz(c, alvo, doEixo(EIXO_ABERTO, 0.12, -18), doEixo(EIXO_ABERTO, 0.48, -21), 0.8, tinta, sem + 10, 0.9)
    tracoDeLuz(c, alvo, doEixo(EIXO_ABERTO, 0.5, 21), doEixo(EIXO_ABERTO, 0.88, 17), 0.85, tinta, sem + 14, 0.9)
    tracoDeLuz(c, alvo, doEixo(EIXO_ABERTO, 0.26, 21.4), doEixo(EIXO_ABERTO, 0.4, 21.6), 0.6, tinta, sem + 18, 0.75)
    rachadura(c, alvo, [doEixo(EIXO_ABERTO, 0.04, 0), [9.4, -80.4], [7.2, -84]], 1.05, tinta, sem + 22)
    rachadura(c, alvo, [doEixo(EIXO_ABERTO, 0.96, 0), [-9.6, 80.6], [-7.6, 84]], 1.05, tinta, sem + 30)
    folhaDeLuz(c, alvo, { tinta, eixo: EIXO_ABERTO, meia: meiaDoAberto, treme: 1.5, fiapos: FIAPOS_DO_ABERTO, espessura: 6.6, bafo: 10, sem })
    centelha(c, alvo, doEixo(EIXO_ABERTO, 0.2, -13.4), 2, tinta, sem + 40)
    centelha(c, alvo, doEixo(EIXO_ABERTO, 0.8, -14.4), 1.8, tinta, sem + 44)
  })
}

export const montarRasgoDeLuz = aberto(VERDE_AGUA)

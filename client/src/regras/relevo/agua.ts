/**
 * O RIO E O LAGO NO RELEVO (30/12/2026): o rio corta a garganta por onde passa e só desce; onde o andar cai, ele cai também, em
 * cachoeira. A água de verdade é a `Agua` do mapa (cor, correnteza, espuma, som e "Barra a passagem"); aqui só se cava o chão e se
 * marca onde ela está. Medidas em quadrados. Veio do protótipo aprovado (`docs/design/relevo/fonte/agua.js`), com a mesma conta. Pura.
 */
import { AMOSTRA_DA_CURVA, curvaPelosPontos } from '../../lib/agua/forma'
import type { LagoDoRelevo, RioDoRelevo } from '../../types/mapa/relevo'
import { comprimento, type Ponto } from '../cidade/contas'
import { colunaDe, lerMancha, linhaDe } from './celulas'
import type { MalhaDoRelevo } from './malha'
import { FUNDO, larguraDaFace, TETO } from './medidas'

/** O nível da água olha também este tanto da margem: sem isso ela correria encostada num buraco sem cair nele. */
const MARGEM = 0.75
/** Folga entre a água e o pé da pedra. */
const FOLGA_DO_PE = 0.25
const FACE_MAIS_LARGA = larguraDaFace(TETO - FUNDO)

type Celulas = Pick<MalhaDoRelevo, 'L' | 'A'>
/** A célula de uma Sala plana: o rio não corta sala, passa por cima dela. */
export type EmSalaPlana = (q: number) => boolean

const celula = ({ L, A }: Celulas, x: number, y: number): number => {
  const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
  return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
}

/** O meio do rio em quadrados (x, y, x, y...), pela mesma curva com que a água é desenhada. */
export const fioDoRio = (linha: readonly Ponto[]): number[] => curvaPelosPontos(linha.map(([x, y]) => ({ x, y })), false, AMOSTRA_DA_CURVA)

/** O fio sem o que cai fora do mapa. */
function dentroDoMapa(M: Celulas, xy: readonly number[]): number[] {
  const o: number[] = []
  for (let k = 0; k < xy.length; k += 2) if (celula(M, xy[k], xy[k + 1]) >= 0) o.push(xy[k], xy[k + 1])
  return o
}

/** A linha corre para baixo como está? `null` = tanto faz: as duas pontas estão no mesmo nível. */
export function desceComoEsta(M: MalhaDoRelevo, linha: readonly Ponto[]): boolean | null {
  const xy = dentroDoMapa(M, fioDoRio(linha))
  if (xy.length < 4) return null
  const [comeco, fim] = [M.H[celula(M, xy[0], xy[1])], M.H[celula(M, xy[xy.length - 2], xy[xy.length - 1])]]
  return comeco === fim ? null : comeco > fim
}

/**
 * Cava o leito e a garganta. O rio parte da ponta mais alta; o nível é o mais baixo da largura toda e nunca sobe. Fora da largura desce
 * só o que a pedra ocupa: assim o pé dela encosta na água, e não entra. Cada célula responde ao ponto do fio mais perto dela.
 */
export function riscarRio(M: MalhaDoRelevo, { linha, largura }: Pick<RioDoRelevo, 'linha' | 'largura'>, naSala: EmSalaPlana): void {
  const { L, A, H, agua, beira } = M
  const xy = dentroDoMapa(M, fioDoRio(linha))
  const n = xy.length / 2
  if (n < 2) return
  const r = largura / 2
  const alcance = r + FACE_MAIS_LARGA + FOLGA_DO_PE
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let k = 0; k < xy.length; k += 2) {
    x0 = Math.min(x0, xy[k])
    x1 = Math.max(x1, xy[k])
    y0 = Math.min(y0, xy[k + 1])
    y1 = Math.max(y1, xy[k + 1])
  }
  const [i0, j0] = [Math.max(0, Math.floor((x0 - alcance) * 2)), Math.max(0, Math.floor((y0 - alcance) * 2))]
  const [w, h] = [Math.min(L, Math.ceil((x1 + alcance) * 2)) - i0, Math.min(A, Math.ceil((y1 + alcance) * 2)) - j0]
  // Listas do tamanho da caixa do rio: com um Map por célula, um rio de ponta a ponta travava o traço.
  const longe = new Float32Array(w * h).fill(Infinity)
  const quem = new Int32Array(w * h)
  const niveis = new Int8Array(n)
  const doAlto = H[celula(M, xy[0], xy[1])] >= H[celula(M, xy[n * 2 - 2], xy[n * 2 - 1])]
  let nivel = TETO
  for (let t = 0; t < n; t += 1) {
    const k = doAlto ? t : n - 1 - t
    const [x, y] = [xy[k * 2], xy[k * 2 + 1]]
    const embaixo = celula(M, x, y)
    if (!naSala(embaixo)) nivel = Math.min(nivel, H[embaixo])
    const ate = (r + MARGEM) ** 2
    for (let j = Math.max(j0, Math.floor((y - alcance) * 2)); j < j0 + h && j <= (y + alcance) * 2; j += 1) {
      const dy = (j + 0.5) / 2 - y
      for (let i = Math.max(i0, Math.floor((x - alcance) * 2)); i < i0 + w && i <= (x + alcance) * 2; i += 1) {
        const dx = (i + 0.5) / 2 - x
        const d = dx * dx + dy * dy
        const q = j * L + i
        if (d <= ate && H[q] < nivel && !naSala(q)) nivel = H[q]
        const o = (j - j0) * w + i - i0
        if (d >= longe[o]) continue
        longe[o] = d
        quem[o] = k
      }
    }
    niveis[k] = nivel
  }
  for (let o = 0; o < longe.length; o += 1) {
    const q = (j0 + Math.floor(o / w)) * L + i0 + (o % w)
    if (longe[o] === Infinity || naSala(q)) continue
    const alvo = niveis[quem[o]]
    const d = Math.sqrt(longe[o])
    if (d <= r) {
      if (agua[q] === 1 && H[q] < alvo) continue
      agua[q] = 1
      H[q] = alvo
    } else if (agua[q] === 0 && H[q] > alvo && d <= r + larguraDaFace(H[q] - alvo, beira[q]) + FOLGA_DO_PE) H[q] = alvo
  }
}

/** O lago é plano: vale o andar em que está a maior parte dele. */
export function riscarLago(M: MalhaDoRelevo, { celulas }: Pick<LagoDoRelevo, 'celulas'>, naSala: EmSalaPlana): void {
  const dele: number[] = []
  const quantas = new Map<number, number>()
  for (const c of lerMancha(celulas) ?? []) {
    const [i, j] = [colunaDe(c), linhaDe(c)]
    const q = j * M.L + i
    if (i >= M.L || j >= M.A || naSala(q) || M.agua[q] === 1) continue
    dele.push(q)
    quantas.set(M.H[q], (quantas.get(M.H[q]) ?? 0) + 1)
  }
  const [nivel] = [...quantas].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])
  for (const q of dele) if (M.H[q] === nivel) M.agua[q] = 1
}

/** Onde o rio cai: da quina de cima ao pé, no meio dele. */
export interface QuedaDoRio {
  readonly de: Ponto
  readonly ate: Ponto
  readonly altura: number
}

/**
 * As quedas ao longo de uma linha (x, y, x, y..., em quadrados vezes `grade`): onde há água e pedra na mesma célula. A água e a pedra
 * vão no que a jogadora viu, e por isso a conta dela dá as mesmas quedas que a do mestre. Degraus colados são uma queda só.
 * `corre`: em que células este rio corre; o da caverna não cava, e responde pelo chão aberto dela.
 */
export function quedasNaLinha(M: MalhaDoRelevo, xy: readonly number[], grade = 1, corre: (q: number) => boolean = (q) => M.agua[q] === 1): QuedaDoRio[] {
  const n = xy.length / 2
  const em = (k: number): number => celula(M, xy[k * 2] / grade, xy[k * 2 + 1] / grade)
  const lugar = (k: number): Ponto => [xy[k * 2] / grade, xy[k * 2 + 1] / grade]
  const cai = (k: number): boolean => {
    const q = em(k)
    return q >= 0 && M.face[q] === 1 && corre(q)
  }
  const o: QuedaDoRio[] = []
  for (let k = 0; k < n; k += 1) {
    if (!cai(k)) continue
    let fim = k
    while (fim + 1 < n && cai(fim + 1)) fim += 1
    const [antes, depois] = [Math.max(0, k - 1), Math.min(n - 1, fim + 1)]
    const altura = M.H[em(antes)] - M.H[em(depois)]
    const sabe = M.conhecido === undefined || (M.conhecido[em(antes)] === 1 && M.conhecido[em(depois)] === 1)
    // A pedra de um vizinho que só encosta na água não é queda. Onde ela não viu as duas pontas, a linha já vem na descida.
    if (altura > 0 || (altura === 0 && !sabe)) o.push({ de: lugar(antes), ate: lugar(depois), altura })
    else if (altura < 0) o.push({ de: lugar(depois), ate: lugar(antes), altura: -altura })
    k = fim
  }
  return o
}

/** As quedas que o rio faria se nascesse agora, sem refazer o andar: a prévia de quem ainda está puxando. */
export function preverQuedas(M: MalhaDoRelevo, rio: Pick<RioDoRelevo, 'linha' | 'largura'>): QuedaDoRio[] {
  const copia = { ...M, H: M.H.slice(), agua: M.agua.slice() }
  riscarRio(copia, rio, () => false)
  const xy = dentroDoMapa(M, fioDoRio(rio.linha))
  const o: { de: Ponto; ate: Ponto; altura: number }[] = []
  for (let k = 2; k < xy.length; k += 2) {
    const [a, b]: readonly [Ponto, Ponto] = [[xy[k - 2], xy[k - 1]], [xy[k], xy[k + 1]]]
    const degrau = copia.H[celula(M, ...a)] - copia.H[celula(M, ...b)]
    if (degrau === 0) continue
    const [de, ate] = degrau > 0 ? [a, b] : [b, a]
    const ultima = o.at(-1)
    const altura = Math.abs(degrau)
    // A pedra de um degrau que ainda não acabou emenda no seguinte: é a mesma cachoeira.
    if (ultima !== undefined && comprimento(a[0] - ultima.ate[0], a[1] - ultima.ate[1]) < larguraDaFace(ultima.altura)) {
      ultima.altura += altura
      if (degrau > 0) ultima.ate = ate
      else ultima.de = de
    } else o.push({ de, ate, altura })
  }
  return o
}

import { mesmaEstrutura } from '../../../lib/caminhamento/malha'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData, Wall } from '../../../types/map'
import { casinhaDe, type EspacoDoPiso, espacoDoPiso, MAIOR_COMODO_CASAS } from '../../moradia/espacoDeParedes'
import { vaosQueFecham } from '../../interior/planta/vaosQueFecham'

/*
 * OS LUGARES FECHADOS POR PAREDES DE UM PISO, todos de uma vez (Cidade viva, B5). A rua pintada não entra na casa feita só de
 * paredes, então toda casa pintada pergunta "isto é aberto?". `comodoFechado` responde por uma enchente a cada pergunta, e
 * mil casas custariam centenas de milissegundos: aqui uma enchente só numera o piso inteiro.
 *
 * A casa com um vão sem porta também conta como fechada (`vaosQueFecham`). Fechado é o que não chega à beira do mapa e tem
 * até `MAIOR_COMODO_CASAS`: a praça murada grande segue sendo rua.
 */

/** Quartos de casa por casa da grade, em cada direção (a casinha de `espacoDeParedes.ts` é meia casa). */
export const QUARTOS = 2
/** O lado do pedaço em que os vãos são procurados, em casas, e a margem dele: maior que a passagem mais larga que fecha. */
const PEDACO_CASAS = 16
const MARGEM_CASAS = 4
/** Pisos guardados: abrir porta, andar e mexer em objeto não refazem a conta. */
const GUARDADOS = 6

export interface EspacosDoPiso {
  readonly espaco: EspacoDoPiso
  /** Por casinha: 0 = aberto (a rua); de 1 em diante, o número do lugar fechado. */
  readonly lugar: Int32Array
}

type MapaDosEspacos = Pick<MapData, 'walls' | 'grid' | 'width' | 'height'>

interface Guardado {
  readonly piso: number
  readonly grid: number
  readonly width: number
  readonly height: number
  readonly paredes: readonly Wall[]
  readonly espacos: EspacosDoPiso
}
let guardados: Guardado[] = []
const porLista = new WeakMap<readonly Wall[], Guardado[]>()

/** `vaosQueFecham` compara todas com todas; por pedaços, cada ponta solta só olha as paredes que alcança. O resultado é o mesmo. */
function vaosDoPiso(paredes: readonly Wall[], grid: number): Wall[] {
  const lado = PEDACO_CASAS * grid
  const margem = MARGEM_CASAS * grid
  const pedacos = new Map<string, Wall[]>()
  for (const w of paredes) {
    const [c0, c1] = [Math.min(w.x1, w.x2), Math.max(w.x1, w.x2)]
    const [l0, l1] = [Math.min(w.y1, w.y2), Math.max(w.y1, w.y2)]
    for (let l = Math.floor((l0 - margem) / lado); l <= Math.floor((l1 + margem) / lado); l += 1) {
      for (let c = Math.floor((c0 - margem) / lado); c <= Math.floor((c1 + margem) / lado); c += 1) {
        const lista = pedacos.get(`${c},${l}`)
        if (lista === undefined) pedacos.set(`${c},${l}`, [w])
        else lista.push(w)
      }
    }
  }
  const vaos = new Map<string, Wall>()
  for (const [chave, lista] of pedacos) {
    // A ponta fora do pedaço não vê todas as paredes dela daqui: quem responde por ela é o pedaço onde ela está.
    for (const vao of vaosQueFecham(lista, [], grid)) if (`${Math.floor(vao.x1 / lado)},${Math.floor(vao.y1 / lado)}` === chave) vaos.set(vao.id, vao)
  }
  return [...vaos.values()]
}

/** Numera os lugares do piso: a enchente começa na beira de fora (a rua) e depois em cada casinha que sobrou. */
function numerar(e: EspacoDoPiso): Int32Array {
  const total = e.colunas * e.linhas
  const lugar = new Int32Array(total).fill(-1)
  const fila = new Int32Array(total)
  const teto = MAIOR_COMODO_CASAS * QUARTOS * QUARTOS
  let fim = 0
  const entrar = (i: number, numero: number): void => {
    if (lugar[i] !== -1) return
    lugar[i] = numero
    fila[fim] = i
    fim += 1
  }
  const encher = (numero: number): void => {
    for (let k = 0; k < fim; k += 1) {
      const i = fila[k] ?? 0
      const c = i % e.colunas
      if (c + 1 < e.colunas && e.leste[i] !== 1) entrar(i + 1, numero)
      if (c > 0 && e.leste[i - 1] !== 1) entrar(i - 1, numero)
      if (i + e.colunas < total && e.sul[i] !== 1) entrar(i + e.colunas, numero)
      if (i >= e.colunas && e.sul[i - e.colunas] !== 1) entrar(i - e.colunas, numero)
    }
  }
  for (let c = 0; c < e.colunas; c += 1) {
    entrar(c, 0)
    entrar(total - 1 - c, 0)
  }
  for (let l = 0; l < e.linhas; l += 1) {
    entrar(l * e.colunas, 0)
    entrar((l + 1) * e.colunas - 1, 0)
  }
  encher(0)
  let proximo = 1
  for (let i = 0; i < total; i += 1) {
    if (lugar[i] !== -1) continue
    fim = 0
    entrar(i, proximo)
    encher(proximo)
    if (fim > teto) for (let k = 0; k < fim; k += 1) lugar[fila[k] ?? 0] = 0
    else proximo += 1
  }
  return lugar
}

/** Os lugares fechados do piso. A mesma estrutura de paredes (porta abrindo e fechando inclusive) devolve o MESMO objeto. */
export function espacosDoPiso(map: MapaDosEspacos, piso: number): EspacosDoPiso {
  const serve = (g: Guardado): boolean => g.piso === piso && g.grid === map.grid && g.width === map.width && g.height === map.height
  const daLista = porLista.get(map.walls)
  const pronto = daLista?.find(serve)
  if (pronto !== undefined) return pronto.espacos
  const paredes = map.walls.filter((w) => pisoDe(w) === piso)
  let achado = guardados.find((g) => serve(g) && mesmaEstrutura(g.paredes, paredes))
  if (achado === undefined) {
    const espaco = espacoDoPiso({ walls: [...paredes, ...vaosDoPiso(paredes, map.grid)], grid: map.grid, width: map.width, height: map.height }, piso)
    achado = { piso, grid: map.grid, width: map.width, height: map.height, paredes, espacos: { espaco, lugar: numerar(espaco) } }
  }
  const usado = achado
  guardados = [usado, ...guardados.filter((g) => g !== usado)].slice(0, GUARDADOS)
  if (daLista === undefined) porLista.set(map.walls, [usado])
  else daLista.push(usado)
  return usado.espacos
}

/** As quatro casinhas de uma casa da grade do mapa; -1 = fora do mapa. */
export function casinhasDaCasa({ colunas, linhas }: Pick<EspacoDoPiso, 'colunas' | 'linhas'>, coluna: number, linha: number): readonly [number, number, number, number] {
  const [c, l] = [coluna * QUARTOS + 1, linha * QUARTOS + 1]
  if (coluna < 0 || linha < 0 || c + 1 >= colunas || l + 1 >= linhas) return [-1, -1, -1, -1]
  const i = l * colunas + c
  return [i, i + 1, i + colunas, i + colunas + 1]
}

/** O lugar da casa: 0 = aberto; n = o lugar fechado; -1 = fora do mapa ou cortada por uma parede entre dois lugares. */
export function espacoDaCasa({ espaco, lugar }: EspacosDoPiso, coluna: number, linha: number): number {
  const [a, b, c, d] = casinhasDaCasa(espaco, coluna, linha)
  if (a < 0) return -1
  const numero = lugar[a] ?? -1
  return lugar[b] === numero && lugar[c] === numero && lugar[d] === numero ? numero : -1
}

/** O lugar do ponto: 0 = aberto (ou fora do mapa); n = o lugar fechado. */
export function espacoDoPonto({ espaco, lugar }: EspacosDoPiso, x: number, y: number): number {
  const i = casinhaDe(espaco, x, y)
  return i < 0 ? 0 : (lugar[i] ?? 0)
}

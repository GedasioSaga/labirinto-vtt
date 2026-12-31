/** COPIAR as formas escolhidas: a cópia nasce ao lado, com a água dela, e com os rios, o lago e a cinza no vulcão. Puro. */
import type { Agua, MapData } from '../../../types/map'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import type { CaraDaAgua } from '../../caverna/aguaDaCaverna'
import type { MedidaDaMalha } from '../../caverna/malha'
import type { Caixa, Ponto } from '../../cidade/contas'
import type { AguaDoGesto, FeitoNoRelevo } from '../gestos'
import { cenaDoRelevo } from '../noMapa'
import { estaTrancada, partesNoAndar } from '../partesDoVulcao'
import { caixaDaForma } from './contorno'
import { mover, nadaMudou, semRepetir } from './editar'

/** Entre a forma e a cópia: a face das duas e um pouco de chão. */
const ENTRE_AS_DUAS = 2
/** Sem lugar ao lado, a cópia fica por cima, um pouco para o canto: dá para ver que são duas. */
const POR_CIMA = 3

/** O jeito da água sem o lugar dela: a cor, o som, a correnteza e o dano vão para a cópia. */
function caraDe({ id: _id, tipo: _tipo, pontos: _pontos, largura: _largura, reto: _reto, piso: _piso, ...cara }: Agua): CaraDaAgua {
  return cara
}

/** Para onde a cópia vai: a direita, a esquerda, embaixo ou em cima, o primeiro lado em que ela cabe inteira no mapa. */
function ladoLivre([x0, y0, x1, y1]: Caixa, { L, A }: MedidaDaMalha): Ponto {
  const [dx, dy] = [Math.ceil(x1 - x0) + ENTRE_AS_DUAS, Math.ceil(y1 - y0) + ENTRE_AS_DUAS]
  const lados: readonly Ponto[] = [[dx, 0], [-dx, 0], [0, dy], [0, -dy]]
  return lados.find(([x, y]) => x0 + x >= 0 && y0 + y >= 0 && x1 + x <= L / 2 && y1 + y <= A / 2) ?? [POR_CIMA, POR_CIMA]
}

export interface Copiado extends FeitoNoRelevo {
  /** As cópias, para ficarem escolhidas no lugar das outras. */
  readonly ids: readonly string[]
}

export function copiar(map: MapData, numero: number, ids: readonly string[], novoId: () => string = () => crypto.randomUUID()): Copiado {
  const cena = cenaDoRelevo(map, numero)
  const { piso, medida } = cena
  const escolhidas = semRepetir(piso, ids)
  if (escolhidas.length === 0) return { ...nadaMudou(cena), ids: [] }
  const dentro = new Set(escolhidas.flatMap((f): FormaDoRelevo[] => [f, ...(f.tipo === 'montanha' ? partesNoAndar(piso, f) : [])]))
  const todas = piso.formas.filter((f) => dentro.has(f))
  const novos = new Map(todas.map((f, k) => [f.id, String(piso.proximo + k)]))
  const doMapa = new Map((map.aguas ?? []).map((a) => [a.id, a]))
  const aguas: AguaDoGesto[] = []
  const copias = todas.flatMap((f): FormaDoRelevo[] => {
    const id = novos.get(f.id) ?? f.id
    const { trancada: _solta, ...livre } = f
    if (livre.tipo === 'montanha' && livre.vulcao !== undefined) {
      const { partes, partesDaMao } = livre.vulcao
      const trocados = (lista: readonly string[]): string[] => lista.flatMap((v) => novos.get(v) ?? [])
      return [{ ...livre, id, vulcao: { ...livre.vulcao, partes: trocados(partes), ...(partesDaMao === undefined ? {} : { partesDaMao: trocados(partesDaMao) }) } }]
    }
    if (livre.tipo !== 'rio' && livre.tipo !== 'lago') return [{ ...livre, id }]
    const agua = doMapa.get(livre.agua)
    if (agua === undefined) return []
    const nova = { id: novoId(), cara: caraDe(agua) }
    aguas.push(nova)
    return [{ ...livre, id, agua: nova.id }]
  })
  const caixa = escolhidas.map(caixaDaForma).reduce((a, b): Caixa => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])
  const nascem = escolhidas.flatMap((f) => novos.get(f.id) ?? [])
  const comAsDuas = { ...piso, proximo: piso.proximo + todas.length, formas: [...piso.formas, ...copias] }
  const feito = mover({ piso: comAsDuas, medida }, nascem, ...ladoLivre(caixa, medida))
  // Não coube ao lado, ou perderia o apoio: nada nasce, e o recado diz por quê.
  return feito.piso === comAsDuas ? { ...nadaMudou(cena, ...feito.avisos), ids: [] } : { ...feito, aguas, ids: nascem }
}

/** Alguma das escolhidas está trancada? A barrinha pergunta. */
export const algumaTrancada = (map: MapData, numero: number, ids: readonly string[]): boolean => ids.some((id) => estaTrancada(cenaDoRelevo(map, numero).piso, id))

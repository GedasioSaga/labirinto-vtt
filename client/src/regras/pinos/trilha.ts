/**
 * O CAMINHO DE PISTAS: um fio com número que liga pinos, até entre cenas. A trilha que passa por duas cenas tem o mesmo `id` nas duas e a
 * numeração seguida: cada mapa guarda só os passos dele.
 */
import type { MapData, Pin } from '../../types/map'
import type { FioDePinos, MostrarATrilha, TrilhaDePinos } from '../../types/mapa/pinosDeIntencao'
import { CORES_DE_TRILHA } from './intencoes'

export const MOSTRAR_A_TRILHA: readonly { id: MostrarATrilha; nome: string }[] = [
  { id: 'mestre', nome: 'Só eu vejo' },
  { id: 'fio', nome: 'Veem por onde passaram' },
  { id: 'conta', nome: 'E quantos faltam' },
]

export const novaTrilha = (id: string, nome: string, quantas: number): TrilhaDePinos => ({ id, nome, cor: CORES_DE_TRILHA[quantas % CORES_DE_TRILHA.length], mostrar: 'mestre', passos: [] })

const comTrilhas = (map: MapData, trilhasDePinos: TrilhaDePinos[]): MapData => {
  if (trilhasDePinos.length > 0) return { ...map, trilhasDePinos }
  const { trilhasDePinos: _fora, ...resto } = map
  return resto
}
export const porTrilha = (map: MapData, trilha: TrilhaDePinos): MapData => comTrilhas(map, [...(map.trilhasDePinos ?? []), trilha])
export const mudarTrilha = (map: MapData, id: string, pedaco: Partial<Pick<TrilhaDePinos, 'nome' | 'cor' | 'mostrar'>>): MapData => comTrilhas(map, (map.trilhasDePinos ?? []).map((t) => (t.id === id ? { ...t, ...pedaco } : t)))
export const tirarTrilha = (map: MapData, id: string): MapData => comTrilhas(map, (map.trilhasDePinos ?? []).filter((t) => t.id !== id))

/** Põe o pino no fim do fio; se já está nele, tira, e os de trás andam um. `ultimo`: o maior número já usado nas outras cenas. */
export function ligarNaTrilha(map: MapData, id: string, pinId: string, ultimo = 0): MapData {
  return comTrilhas(map, (map.trilhasDePinos ?? []).map((t) => {
    if (t.id !== id) return t
    const antigo = t.passos.find((passo) => passo.pinId === pinId)
    if (antigo === undefined) return { ...t, passos: [...t.passos, { pinId, n: Math.max(ultimo, ...t.passos.map(({ n }) => n)) + 1 }] }
    return { ...t, passos: t.passos.filter((passo) => passo !== antigo).map((passo) => (passo.n > antigo.n ? { ...passo, n: passo.n - 1 } : passo)) }
  }))
}

/** Os passos cujo pino ainda existe, na ordem do número. */
export function passosDaTrilha(trilha: TrilhaDePinos, pins: readonly Pin[]): { pin: Pin; n: number }[] {
  const porId = new Map(pins.map((pin) => [pin.id, pin]))
  return trilha.passos.flatMap(({ pinId, n }) => {
    const pin = porId.get(pinId)
    return pin === undefined ? [] : [{ pin, n }]
  }).sort((a, b) => a.n - b.n)
}

const passouPorEle = ({ mesa }: Pin): boolean => mesa?.usado === true || mesa?.resolvido === true || (mesa?.abriram ?? []).length > 0

/** O andar do grupo, só para o mestre: passo feito é pino usado, resolvido ou lido por alguém. */
export function progressoDaTrilha(trilha: TrilhaDePinos, pins: readonly Pin[]): { feitos: number; total: number; proximo: string | null } {
  const passos = passosDaTrilha(trilha, pins)
  return { feitos: passos.filter(({ pin }) => passouPorEle(pin)).length, total: passos.length, proximo: passos.find(({ pin }) => !passouPorEle(pin))?.pin.id ?? null }
}

/**
 * Os fios que ELA vê: só pelos pinos que ela já abriu e que recebe agora (`abertos`, em ordem de número). Um fio com um ponto só não conta que
 * há outro: sem o "E quantos faltam", nada diz quantos são.
 */
export function fiosPara(trilhas: readonly TrilhaDePinos[] | undefined, abertos: ReadonlySet<string>): FioDePinos[] {
  return (trilhas ?? []).flatMap((t): FioDePinos[] => {
    if (t.mostrar === 'mestre') return []
    const pontos = [...t.passos].sort((a, b) => a.n - b.n).map(({ pinId }) => pinId).filter((id) => abertos.has(id))
    if (pontos.length === 0) return []
    return [{ nome: t.nome, cor: t.cor, pontos, ...(t.mostrar === 'conta' ? { total: t.passos.length } : {}) }]
  })
}

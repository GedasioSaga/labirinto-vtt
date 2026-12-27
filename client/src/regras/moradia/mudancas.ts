import type { MapData, Periodo } from '../../types/map'
import type { CasaMorada, LojaAberta, LugarDaMoradia, Moradia } from '../../types/mapa/moradia'
import { MORADORES_MAX, objetoDaVaga, type Morador } from './quemMoraOnde'

/*
 * AS MUDANÇAS DA MORADIA (26/12/2026): o que os botões da População fazem no mapa. Puras; cada uma devolve o MESMO mapa se
 * nada mudou (a store não abre um passo do Ctrl+Z à toa), e a última casa ou loja tirada tira o campo inteiro.
 */

/** O 1º id livre: `casa-1`, `casa-2`... Estável e legível no arquivo. */
export function idLivre(prefixo: string, usados: readonly { id: string }[]): string {
  const ids = new Set(usados.map((u) => u.id))
  let n = 1
  while (ids.has(`${prefixo}-${n}`)) n += 1
  return `${prefixo}-${n}`
}

export function comMoradia(map: MapData, casas: CasaMorada[], lojas: LojaAberta[]): MapData {
  const { moradia: _antes, ...resto } = map
  if (casas.length === 0 && lojas.length === 0) return resto
  const moradia: Moradia = { ...(casas.length === 0 ? {} : { casas }), ...(lojas.length === 0 ? {} : { lojas }) }
  return { ...map, moradia }
}

const casasDe = (map: MapData): CasaMorada[] => map.moradia?.casas ?? []
const lojasDe = (map: MapData): LojaAberta[] => map.moradia?.lojas ?? []
const quantos = (n: number): number => Math.min(MORADORES_MAX, Math.max(1, Math.round(n)))

/** "Pôr moradores": a casa passa a ter gente. Várias de uma vez ("Todas as casas") são um passo só. */
export function comCasas(map: MapData, novas: readonly { lugar: LugarDaMoradia; moradores: number }[]): MapData {
  const casas = [...casasDe(map)]
  for (const { lugar, moradores } of novas) {
    if (moradores >= 1) casas.push({ id: idLivre('casa', casas), lugar, moradores: quantos(moradores) })
  }
  return casas.length === casasDe(map).length ? map : comMoradia(map, casas, lojasDe(map))
}

export function comMoradores(map: MapData, casaId: string, moradores: number): MapData {
  const n = quantos(moradores)
  const casa = casasDe(map).find((c) => c.id === casaId)
  if (casa === undefined || casa.moradores === n) return map
  return comMoradia(
    map,
    casasDe(map).map((c) => (c.id === casaId ? { ...c, moradores: n, ...(c.camas === undefined ? {} : { camas: c.camas.slice(0, n) }) } : c)),
    lojasDe(map),
  )
}

/** "Tirar os moradores": a loja que um deles cuidava volta a escolher sozinha. */
export function semCasa(map: MapData, casaId: string): MapData {
  if (!casasDe(map).some((c) => c.id === casaId)) return map
  const lojas = lojasDe(map).map((l) => {
    if (l.dono?.casa !== casaId) return l
    const { dono: _saiu, ...resto } = l
    return resto
  })
  return comMoradia(map, casasDe(map).filter((c) => c.id !== casaId), lojas)
}

/** Quem não tem cama muda para a casa que tem: `quantas` pessoas saem de uma e entram na outra, num passo só. */
export function comMudancaDeCasa(map: MapData, de: string, para: { casa: string } | { lugar: LugarDaMoradia }, quantas: number): MapData {
  const casa = casasDe(map).find((c) => c.id === de)
  if (casa === undefined || quantas < 1) return map
  const ficam = casa.moradores - quantas
  const semEles = ficam < 1 ? semCasa(map, de) : comMoradores(map, de, ficam)
  if ('lugar' in para) return comCasas(semEles, [{ lugar: para.lugar, moradores: quantas }])
  const destino = casasDe(semEles).find((c) => c.id === para.casa)
  return destino === undefined ? map : comMoradores(semEles, para.casa, destino.moradores + quantas)
}

export function comLoja(map: MapData, lugar: LugarDaMoradia): MapData {
  return comMoradia(map, casasDe(map), [...lojasDe(map), { id: idLivre('loja', lojasDe(map)), lugar }])
}

export function semLoja(map: MapData, lojaId: string): MapData {
  const lojas = lojasDe(map).filter((l) => l.id !== lojaId)
  return lojas.length === lojasDe(map).length ? map : comMoradia(map, casasDe(map), lojas)
}

/** As horas da loja e quem cuida dela (`null` = o app escolhe). */
export function comLojaMudada(map: MapData, lojaId: string, muda: { abre?: readonly Periodo[]; dono?: Morador | null }): MapData {
  return comMoradia(
    map,
    casasDe(map),
    lojasDe(map).map((l) => {
      if (l.id !== lojaId) return l
      const { dono, ficha, ...resto } = l
      const novo = muda.dono === undefined ? dono : muda.dono === null ? undefined : { casa: muda.dono.casa, n: muda.dono.n }
      // Escolher quem atende tira a ficha que atendia.
      return { ...resto, ...(ficha === undefined || muda.dono !== undefined ? {} : { ficha }), ...(muda.abre === undefined ? {} : { abre: [...muda.abre] }), ...(novo === undefined ? {} : { dono: novo }) }
    }),
  )
}

/** A cópia da cena troca o id das Salas, dos objetos e dos pinos (`lib/idsDaCopia.ts`): a casa e a loja apontam para os novos. */
export function comIdsDaMoradia(moradia: Moradia, sala: (id: string) => string, objeto: (id: string) => string, pino: (id: string) => string, ficha: (id: string) => string): Moradia {
  const vaga = (cama: string): string => (cama === '' ? '' : `${objeto(objetoDaVaga(cama))}${cama.slice(cama.lastIndexOf('#'))}`)
  const trocar = (lugar: LugarDaMoradia): LugarDaMoradia => ('sala' in lugar ? { sala: sala(lugar.sala) } : lugar)
  return {
    ...(moradia.casas === undefined ? {} : { casas: moradia.casas.map((c) => ({ ...c, lugar: trocar(c.lugar), ...(c.camas === undefined ? {} : { camas: c.camas.map(vaga) }) })) }),
    ...(moradia.lojas === undefined ? {} : { lojas: moradia.lojas.map((l) => ({ ...l, lugar: trocar(l.lugar), ...(l.balcao === undefined ? {} : { balcao: objeto(l.balcao) }), ...(l.banca === undefined ? {} : { banca: pino(l.banca) }), ...(l.ficha === undefined ? {} : { ficha: ficha(l.ficha) }) })) }),
  }
}

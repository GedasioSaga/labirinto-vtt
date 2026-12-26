import { MORADORES_MAX } from '../../regras/moradia/quemMoraOnde'
import type { MapData } from '../../types/map'
import type { CasaMorada, LojaAberta, LugarDaMoradia, Moradia } from '../../types/mapa/moradia'
import { idBom } from '../../regras/vida/diaNoArquivo'
import { leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'
import { PERIODOS } from '../periodo'
import { ehPiso } from '../pisoDaEntidade'

/**
 * QUEM MORA ONDE NO ARQUIVO (População usa os cômodos, 26/12/2026): `MapData.moradia` pelo leitor tolerante. Ausente
 * continua ausente; a casa ou a loja torta sai sozinha e o resto fica; lista vazia não deixa chave.
 */
const opcional = leitorTolerante('arquivo:mapa')

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function lerLugar(valor: unknown): LugarDaMoradia | null {
  if (!isRecord(valor)) return null
  if (idBom(valor.sala)) return { sala: valor.sala }
  if (!numero(valor.x) || !numero(valor.y)) return null
  return { x: valor.x, y: valor.y, ...(ehPiso(valor.piso) && valor.piso !== 0 ? { piso: valor.piso } : {}) }
}

function lerCasa(valor: unknown): CasaMorada | null {
  if (!isRecord(valor) || !idBom(valor.id)) return null
  const lugar = lerLugar(valor.lugar)
  const { moradores } = valor
  if (lugar === null || typeof moradores !== 'number' || !Number.isInteger(moradores) || moradores < 1) return null
  const quantos = Math.min(MORADORES_MAX, moradores)
  // A cama torta vira "nenhuma": o número de cada morador é a posição dele, e tirar uma andaria com as outras.
  const camas = Array.isArray(valor.camas) ? { camas: valor.camas.slice(0, quantos).map((c: unknown) => (idBom(c) ? c : '')) } : {}
  return { id: valor.id, lugar, moradores: quantos, ...camas }
}

function lerLoja(valor: unknown): LojaAberta | null {
  if (!isRecord(valor) || !idBom(valor.id)) return null
  const lugar = lerLugar(valor.lugar)
  if (lugar === null) return null
  const loja: LojaAberta = { id: valor.id, lugar }
  // As horas e o dono tortos saem sozinhos (voltam ao padrão), e a loja fica.
  const { abre, dono } = valor
  if (Array.isArray(abre)) loja.abre = PERIODOS.filter((p) => abre.includes(p))
  if (isRecord(dono) && idBom(dono.casa) && typeof dono.n === 'number' && Number.isInteger(dono.n) && dono.n >= 0 && dono.n < MORADORES_MAX) loja.dono = { casa: dono.casa, n: dono.n }
  if (idBom(valor.balcao)) loja.balcao = valor.balcao
  return loja
}

/** As boas da lista, sem id repetido (fica a primeira). */
function asBoas<T extends { id: string }>(valor: unknown, ler: (v: unknown) => T | null): T[] {
  const boas = new Map<string, T>()
  for (const cru of Array.isArray(valor) ? valor : []) {
    const lida = ler(cru)
    if (lida !== null && !boas.has(lida.id)) boas.set(lida.id, lida)
  }
  return [...boas.values()]
}

function lerMoradia(valor: unknown): Moradia | null {
  if (!isRecord(valor)) return null
  const casas = asBoas(valor.casas, lerCasa)
  const lojas = asBoas(valor.lojas, lerLoja)
  return { ...(casas.length === 0 ? {} : { casas }), ...(lojas.length === 0 ? {} : { lojas }) }
}

/** O campo `moradia` do mapa lido do disco, para espalhar no mapa: `{}` quando ausente, torto ou vazio. */
export function moradiaDoArquivo(valor: unknown): Pick<MapData, 'moradia'> {
  const moradia = opcional('moradia', valor, lerMoradia)
  return moradia === undefined || (moradia.casas === undefined && moradia.lojas === undefined) ? {} : { moradia }
}

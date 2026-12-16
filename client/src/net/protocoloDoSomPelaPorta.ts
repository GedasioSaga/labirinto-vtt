/**
 * SOM PELA PORTA (ideia 7) no fio: par com `somPelaPortaNoHost.ts`. Mestre -> jogador: `somPelaPorta` leva a lista
 * inteira do que ESTA jogadora ouve agora (lista vazia = nada). Cada item é o som que chega a ela, já com o volume e o
 * corte do agudo da porta fechada no caminho, e o lado por onde entra na sala dela.
 *
 * LISTA BRANCA: nunca vai a sala (id, nome, lugar), o nome do arquivo, o alcance, o "abafa" nem nada de sala secreta
 * que ela não conhece. A `chave` é um apelido opaco da sessão: não diz de que sala é. Jogador antigo ignora o tipo.
 */
import { lerSomDoObjeto } from '../lib/brilhoESomDoObjeto'
import { avisarCampoIgnorado } from '../lib/fio/leitorTolerante'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'
import { SONS_AO_MESMO_TEMPO_MAX } from '../lib/sons/sonsDosObjetos/mistura'
import { LADOS_DO_SOM, SOM_PELA_PORTA, TEXTO_MAX_DO_SOM } from '../regras/somPelaPorta'
import type { SomDoObjeto } from '../types/map'

const ROTA = 'somPelaPorta'
const FORMA_DA_CHAVE = /^[a-z0-9]{1,12}$/

/** Um som que chega. `som` leva só o que toca: fonte, volume, de vez em quando e trecho (o `alcance` vai fixo em 1). */
export interface SomPelaPortaNoFio {
  chave: string
  som: SomDoObjeto
  /** O corte do agudo, em Hz. */
  filtroHz: number
  abafado?: true
  /** Índice em `LADOS_DO_SOM`. Ausente = sem lado (dentro da sala, ou o som que vaza). */
  lado?: number
  /** O que ela lê: o texto que o mestre escreveu ("Marteladas"), nunca o nome da sala. */
  texto: string
}

export interface SomPelaPortaHostMessage {
  type: 'somPelaPorta'
  lista: SomPelaPortaNoFio[]
}

function lerItem(bruto: unknown): SomPelaPortaNoFio | null {
  if (!isRecord(bruto)) return null
  const { chave, filtroHz, texto, lado } = bruto
  const som = lerSomDoObjeto(bruto.som)
  if (typeof chave !== 'string' || !FORMA_DA_CHAVE.test(chave) || som === undefined || !ehTextoAte(texto, 1, TEXTO_MAX_DO_SOM)) return null
  if (!ehNumeroFinito(filtroHz) || filtroHz < SOM_PELA_PORTA.fechado || filtroHz > SOM_PELA_PORTA.aberto) return null
  // O nome do arquivo nunca deveria vir; se vier, não fica.
  const { nome: _nome, ...semNome } = som
  const item: SomPelaPortaNoFio = { chave, som: { ...semNome, alcance: 1 }, filtroHz, texto }
  if (bruto.abafado === true) item.abafado = true
  if (typeof lado === 'number' && Number.isInteger(lado) && lado >= 0 && lado < LADOS_DO_SOM.length) item.lado = lado
  return item
}

/** Valida o `somPelaPorta`; `null` se não for ele ou se a lista não for lista. Item torto sai sozinho. */
export function parseSomPelaPortaHostMessage(data: unknown): SomPelaPortaHostMessage | null {
  if (!isRecord(data) || data.type !== ROTA || !Array.isArray(data.lista)) return null
  const lista: SomPelaPortaNoFio[] = []
  for (const bruto of data.lista.slice(0, SONS_AO_MESMO_TEMPO_MAX)) {
    const item = lerItem(bruto)
    if (item === null) avisarCampoIgnorado(ROTA, 'lista[]')
    else lista.push(item)
  }
  return { type: ROTA, lista }
}

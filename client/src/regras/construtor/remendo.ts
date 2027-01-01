/**
 * O REMENDO: a diferença entre dois mapas, pequena para atravessar do worker. Da lista que mudou vai só o que é novo, e o resto é dito
 * pela posição que tinha antes. Do outro lado, quem não mudou continua o mesmo objeto: é por ele que o pintor sabe o que não repintar.
 * Os dois lados partem do mesmo mapa. Puro.
 */
import type { MapData } from '../../types/map'

type Trecho = { readonly de: number; readonly ate: number } | { readonly novos: readonly unknown[] }
export type Remendo = { readonly valor: unknown } | { readonly lista: readonly Trecho[] } | { readonly campos: Readonly<Record<string, Remendo | null>> }

type Ficha = Readonly<Record<string, unknown>>
const ehFicha = (v: unknown): v is Ficha => typeof v === 'object' && v !== null && !Array.isArray(v)
const ehLista = (v: unknown): v is readonly unknown[] => Array.isArray(v)

/** `null` = os dois dizem o mesmo. */
export function remendoDe(antes: unknown, depois: unknown): Remendo | null {
  if (antes === depois) return null
  if (ehLista(antes) && ehLista(depois)) return daLista(antes, depois)
  if (ehFicha(antes) && ehFicha(depois)) return daFicha(antes, depois)
  return { valor: depois }
}

function daFicha(antes: Ficha, depois: Ficha): Remendo | null {
  const campos: Record<string, Remendo | null> = {}
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    // O campo indefinido é o campo ausente: no texto do mapa ele some.
    if (antes[chave] !== undefined && depois[chave] === undefined) campos[chave] = null
    else {
      const mudou = remendoDe(antes[chave], depois[chave])
      if (mudou !== null) campos[chave] = mudou
    }
  }
  return Object.keys(campos).length === 0 ? null : { campos }
}

function daLista(antes: readonly unknown[], depois: readonly unknown[]): Remendo | null {
  const onde = new Map(antes.map((v, k) => [v, k]))
  // Só quem não foi achado pelo próprio objeto paga o texto: é a lista curta que a conta monta de novo a cada gesto.
  let porTexto: ReadonlyMap<string, number> | null = null
  const procurar = (v: unknown): number | undefined => {
    const aqui = onde.get(v)
    if (aqui !== undefined || typeof v !== 'object') return aqui
    porTexto ??= new Map(antes.map((a, k) => [JSON.stringify(a), k]))
    return porTexto.get(JSON.stringify(v))
  }
  const trechos: ({ de: number; ate: number } | { novos: unknown[] })[] = []
  for (const v of depois) {
    const [k, ultimo] = [procurar(v), trechos[trechos.length - 1]]
    if (k === undefined) {
      if (ultimo !== undefined && 'novos' in ultimo) ultimo.novos.push(v)
      else trechos.push({ novos: [v] })
    } else if (ultimo !== undefined && 'ate' in ultimo && ultimo.ate === k) ultimo.ate += 1
    else trechos.push({ de: k, ate: k + 1 })
  }
  const [so] = trechos
  const igual = trechos.length === 0 ? antes.length === 0 : trechos.length === 1 && 'ate' in so && so.de === 0 && so.ate === antes.length
  return igual ? null : { lista: trechos }
}

export function remendar(antes: unknown, remendo: Remendo): unknown {
  if ('valor' in remendo) return remendo.valor
  if ('lista' in remendo) {
    const lista = ehLista(antes) ? antes : []
    return remendo.lista.flatMap((t) => ('novos' in t ? t.novos : lista.slice(t.de, t.ate)))
  }
  const ficha: Record<string, unknown> = { ...(ehFicha(antes) ? antes : {}) }
  for (const [chave, mudou] of Object.entries(remendo.campos)) {
    if (mudou === null) delete ficha[chave]
    else ficha[chave] = remendar(ficha[chave], mudou)
  }
  return ficha
}

export const mapaRemendado = (map: MapData, remendo: Remendo): MapData => remendar(map, remendo) as MapData // as MapData: o remendo saiu de dois mapas, e o de antes é este

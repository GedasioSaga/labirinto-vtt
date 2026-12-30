/**
 * O QUE MORA NA SALA E NÃO ESTÁ NELA (22/12/2026, bug 11): o chão do balde, a gente de fundo, o gatilho, a esteira e a
 * "Água sobe" ficam em listas do mapa e dizem de que sala são pelo id. Apagar a sala tira tudo isso junto (antes, o lago
 * da enchente ficava no lugar da sala apagada); copiar traz com a sala nova. O contorno do lago não se copia aqui: ele
 * segue a sala (`comLagosPresosAsSalas`, `lib/agua/enchente.ts`).
 *
 * O perigo (fogo, fumaça) fica de fora da cópia: é o que está acontecendo na sala, não o que ela é.
 */
import type { Agua, AreaTrigger, MapData, PinceladaDeTextura } from '../types/map'
import { casaDoChao, chaoNoLugar } from './chaoDaPlanta'
import { pisoDe } from './pisoDaEntidade'
import { pedacoComASala } from './vida/gente/pedaco'

/** A sala (ou região) de que o passo de textura é, pelo id. `undefined` = o passo é do chão, de um desenho ou de uma área do mestre. */
function salaDoPasso(passo: PinceladaDeTextura): string | undefined {
  if (passo.tipo === 'sala') return passo.regiao
  const casa = casaDoChao(passo)
  if (casa !== undefined) return casa
  return (passo.tipo === 'balde' || passo.tipo === 'esvaziar') && passo.alvo.tipo === 'regiao' ? passo.alvo.id : undefined
}

const salaDaAgua = (agua: Agua): string | undefined => agua.enchente?.sala

/** A lista sem o que é das `salas`. Nada saiu: a própria lista; nada sobrou: `undefined` (o último tirado tira o campo). */
function semAsDe<T>(lista: T[] | undefined, salas: ReadonlySet<string>, salaDe: (item: T) => string | undefined): T[] | undefined {
  if (lista === undefined) return undefined
  const ficam = lista.filter((item) => {
    const sala = salaDe(item)
    return sala === undefined || !salas.has(sala)
  })
  return ficam.length === lista.length ? lista : ficam.length === 0 ? undefined : ficam
}

/** O mapa sem o que morava nas `salas` apagadas. Nada morava nelas: o MESMO mapa. */
export function semOQueMoraNasSalas(map: MapData, salas: ReadonlySet<string>): MapData {
  const { texturas, gente, gatilhos, conveyors, aguas, ...resto } = map
  const ficam = {
    texturas: semAsDe(texturas, salas, salaDoPasso),
    gente: semAsDe(gente, salas, (area) => area.sala),
    gatilhos: semAsDe(gatilhos, salas, (gatilho) => gatilho.regionId),
    conveyors: semAsDe(conveyors, salas, (esteira) => esteira.roomId),
    aguas: semAsDe(aguas, salas, salaDaAgua),
  }
  if (ficam.texturas === texturas && ficam.gente === gente && ficam.gatilhos === gatilhos && ficam.conveyors === conveyors && ficam.aguas === aguas) return map
  return {
    ...resto,
    ...(ficam.texturas === undefined ? {} : { texturas: ficam.texturas }),
    ...(ficam.gente === undefined ? {} : { gente: ficam.gente }),
    ...(ficam.gatilhos === undefined ? {} : { gatilhos: ficam.gatilhos }),
    ...(ficam.conveyors === undefined ? {} : { conveyors: ficam.conveyors }),
    ...(ficam.aguas === undefined ? {} : { aguas: ficam.aguas }),
  }
}

/** `lista` com a cópia de cada item de `origem` que mora numa sala copiada. O id que o mapa já tem é trocado. */
function comAsDe<T extends { id: string }>(
  lista: T[] | undefined,
  origem: readonly T[] | undefined,
  novaDe: ReadonlyMap<string, string>,
  salaDe: (item: T) => string | undefined,
  naSala: (item: T, sala: string) => T,
): T[] {
  const ids = new Set((lista ?? []).map((item) => item.id))
  const copias = (origem ?? []).flatMap((item) => {
    const sala = novaDe.get(salaDe(item) ?? '')
    return sala === undefined ? [] : [{ ...naSala(item, sala), id: ids.has(item.id) ? crypto.randomUUID() : item.id }]
  })
  return copias.length === 0 ? lista ?? [] : [...(lista ?? []), ...copias]
}

/**
 * O mapa com o que morava nas salas copiadas, agora nas cópias. `novaDe`: id da sala em `source` → id da cópia em
 * `map`. `recorte`: a sala que volta do Ctrl+X é a MESMA; a cópia nasce com o gatilho escondido dos jogadores e a água
 * parada no começo.
 */
export function comOQueMoraNasSalas(map: MapData, source: MapData, novaDe: ReadonlyMap<string, string>, recorte: boolean): MapData {
  const ondeEsta = (m: MapData, id: string | undefined): { x: number; y: number } => m.regions.find((r) => r.id === id)?.points[0] ?? { x: 0, y: 0 }
  const texturas = comAsDe(map.texturas, source.texturas, novaDe, salaDoPasso, (passo, sala): PinceladaDeTextura => {
    // O chão da planta é uma área: anda o tanto que a casa copiada andou.
    if (passo.tipo === 'balde' && passo.planta !== undefined) {
      const [de, para] = [ondeEsta(source, passo.planta.casa), ondeEsta(map, sala)]
      return chaoNoLugar(passo, (p) => ({ x: p.x + para.x - de.x, y: p.y + para.y - de.y }), sala)
    }
    if (passo.tipo === 'sala') return { ...passo, regiao: sala }
    return passo.tipo === 'balde' || passo.tipo === 'esvaziar' ? { ...passo, alvo: { tipo: 'regiao', id: sala } } : passo
  })
  const gente = comAsDe(map.gente, source.gente, novaDe, (area) => area.sala, (area, sala) => {
    const [era, ficou] = [source.regions.find((r) => r.id === area.sala), map.regions.find((r) => r.id === sala)]
    return area.pedaco === undefined || era === undefined || ficou === undefined ? { ...area, sala } : { ...area, sala, pedaco: pedacoComASala(area.pedaco, era, ficou) }
  })
  const gatilhos = comAsDe(map.gatilhos, source.gatilhos, novaDe, (g) => g.regionId, (g, regionId): AreaTrigger => ({ ...g, regionId, revealed: recorte && g.revealed }))
  const conveyors = comAsDe(map.conveyors, source.conveyors, novaDe, (c) => c.roomId, (c, roomId) => ({ ...c, roomId }))
  const aguas = comAsDe(map.aguas, source.aguas, novaDe, salaDaAgua, (agua, sala) => {
    if (agua.enchente === undefined) return agua
    if (recorte) return { ...agua, enchente: { ...agua.enchente, sala } }
    const { desde: _desde, esvaziando: _esvaziando, nivelGuardado: _nivel, ...parada } = agua.enchente
    return { ...agua, enchente: { ...parada, sala } }
  })
  // Colada em outra cena, a textura trazida de uma imagem do mestre leva a imagem (`comImagemDoCarimbo` faz o mesmo no carimbo).
  const usadas = new Set(texturas.flatMap((passo) => (passo.tipo === 'balde' ? [passo.textura] : [])))
  const importadas = (source.texturasImportadas ?? []).filter((t) => usadas.has(t.id) && !(map.texturasImportadas ?? []).some((daqui) => daqui.id === t.id))
  return {
    ...map,
    ...(texturas.length === 0 ? {} : { texturas: comAsSalasPorBaixo(texturas, map, novaDe) }),
    ...(importadas.length === 0 ? {} : { texturasImportadas: [...(map.texturasImportadas ?? []), ...importadas] }),
    ...(gente.length === 0 ? {} : { gente }),
    ...(gatilhos.length === 0 ? {} : { gatilhos }),
    ...(conveyors.length === 0 ? {} : { conveyors }),
    ...(aguas.length === 0 ? {} : { aguas }),
  }
}

/**
 * SALA POR CIMA DA TEXTURA (`salasPorCimaDasTexturas`, `lib/texturas.ts`): a sala nova ganha um passo que limpa o chão
 * de baixo dela. A cópia que traz o balde precisa desse passo ANTES do balde; posto no fim, ele apagaria o chão copiado.
 * Ele nasce no piso da sala: o Alt+arrastar não passa pelo `nascemNoPiso`.
 */
function comAsSalasPorBaixo(texturas: PinceladaDeTextura[], map: MapData, novaDe: ReadonlyMap<string, string>): PinceladaDeTextura[] {
  const antes = map.texturas?.length ?? 0
  const copiadas = texturas.slice(antes)
  if (copiadas.length === 0) return texturas
  const jaTem = new Set(copiadas.flatMap((passo) => (passo.tipo === 'sala' ? [passo.regiao] : [])))
  const novas = new Set(novaDe.values())
  const salas = map.regions.filter((r) => r.room !== undefined && novas.has(r.id) && !jaTem.has(r.id))
  return [...texturas.slice(0, antes), ...salas.map((r): PinceladaDeTextura => ({ id: crypto.randomUUID(), tipo: 'sala', regiao: r.id, ...(pisoDe(r) === 0 ? {} : { piso: pisoDe(r) }) })), ...copiadas]
}

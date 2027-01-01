/**
 * O QUE O MESTRE PRENDEU A UM LUGAR PRONTO (01/01/2027): o gatilho, o perigo e a gente que ele pôs numa Sala do lugar, o pino que abre uma porta, o
 * selo em cima de um objeto. Nada disso está na lista de peças do lugar. Refeito com a mesma planta, as Salas guardam o número delas, e o que está
 * nelas continua ali; o resto se perde com a peça, e é contado para a pergunta dizer antes. Puro.
 */
import { comIdsNovos } from '../../lib/idsDaCopia'
import { semOQueMoraNasSalas } from '../../lib/moraNaSala'
import { pedacoComASala } from '../../lib/vida/gente/pedaco'
import type { MapData } from '../../types/map'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import type { AreaDeGente } from '../../types/mapa/vida'

/** O lugar de antes e o refeito dele. */
export type ParDeLugares = readonly [era: LugarNoMapa, ficou: LugarNoMapa]

const salasDele = ({ pecas }: LugarNoMapa): string[] => pecas.filter((p) => p.tipo === 'sala' && p.doMestre !== true).map((p) => p.id)

/** A mesma planta tem as mesmas Salas, na mesma ordem: o lugar só virou, mudou de canto, de hora ou de cor. */
export const mesmasSalas = (era: LugarNoMapa, ficou: LugarNoMapa): boolean =>
  era.tipo === ficou.tipo && era.tamanho === ficou.tamanho && era.semente === ficou.semente && salasDele(era).length === salasDele(ficou).length

/** Tudo no mapa que aponta para uma peça pelo número dela. O passo `sala` da textura nasce sozinho com a Sala: não é do mestre. */
const oQueAponta = (m: MapData): readonly (readonly object[])[] => [
  m.props, m.pins, m.tokens, (m.texturas ?? []).filter((passo) => passo.tipo !== 'sala'), m.hazards ?? [], m.perigos ?? [], m.gatilhos ?? [], m.conveyors ?? [], m.gente ?? [], m.aguas ?? [], m.plataformas ?? [],
  m.bancasDaFeira ?? [], m.festaNoMapa ?? [], m.desafios ?? [], m.documentos ?? [], m.moradia?.casas ?? [], m.moradia?.lojas ?? [], m.vidaDaCena === undefined ? [] : [m.vidaDaCena],
]

/** O que não é do lugar e aponta para uma peça dele. `salasFicam` = as presas a uma Sala não contam. */
function presosA(map: MapData, pecas: readonly { readonly id: string }[], salasFicam: boolean): object[] {
  const ids = new Set(pecas.map((p) => p.id))
  // Troca-se o número de cada peça, e o que mudou apontava para ela: o campo novo que guardar um id já entra na conta.
  const outro = new Map([...ids].map((id) => [id, `${id}-outro`]))
  const [agora, trocado] = [oQueAponta(map), oQueAponta(comIdsNovos(map, { wall: outro, prop: outro, agua: outro, ...(salasFicam ? {} : { region: outro }) }))]
  const ehDoLugar = (coisa: object): boolean => 'id' in coisa && typeof coisa.id === 'string' && ids.has(coisa.id)
  return agora.flatMap((lista, qual) => lista.filter((coisa, i) => coisa !== trocado[qual][i] && !ehDoLugar(coisa) && JSON.stringify(coisa) !== JSON.stringify(trocado[qual][i])))
}

/** Diz se algo que não é do lugar aponta para a peça com este número. */
export function quemEApontada(map: MapData, pecas: readonly { readonly id: string }[]): (id: string) => boolean {
  const presos = JSON.stringify(presosA(map, pecas, false))
  return (id) => presos.includes(`"${id}"`)
}

/** Quantas coisas que não são do lugar apontam para uma peça dele. `salasFicam` = as presas a uma Sala não contam: elas continuam ali. */
export const quantosPresos = (map: MapData, { pecas }: Pick<LugarNoMapa, 'pecas'>, salasFicam: boolean): number => presosA(map, pecas, salasFicam).length

/** A gente que o mestre pôs nas `salas`, com o pedaço pintado seguindo a Sala que andou. */
function genteDoMestre(antes: MapData, depois: MapData, pares: readonly ParDeLugares[], salas: ReadonlySet<string>): AreaDeGente[] {
  const doLugar = new Set(pares.flatMap(([era]) => era.pecas.map((p) => p.id)))
  return (antes.gente ?? []).filter((area) => salas.has(area.sala) && !doLugar.has(area.id)).map((area) => {
    const [era, ficou] = [antes, depois].map((m) => m.regions.find((r) => r.id === area.sala))
    return area.pedaco === undefined || era === undefined || ficou === undefined ? area : { ...area, pedaco: pedacoComASala(area.pedaco, era, ficou) }
  })
}

/**
 * `depois` com as Salas de cada lugar refeito com a mesma planta sob o número que tinham em `antes`, e com a gente que o mestre pôs nelas. O que morava
 * numa Sala que não existe mais sai com ela.
 */
export function comAsSalasDeAntes(antes: MapData, depois: MapData, pares: readonly ParDeLugares[]): MapData {
  const deAntes = new Map(pares.filter(([era, ficou]) => mesmasSalas(era, ficou)).flatMap(([era, ficou]) => {
    const eram = salasDele(era)
    return salasDele(ficou).map((id, i) => [id, eram[i]] as const) // as const: um par, e não uma lista
  }))
  const voltaram = new Set(deAntes.values())
  const comElas = comIdsNovos(depois, { region: deAntes })
  const deSala = (id: string | undefined): string | undefined => (id === undefined ? undefined : deAntes.get(id))
  const feito: MapData = {
    ...comElas,
    regions: comElas.regions.map((r) => {
      const [id, parentId] = [deSala(r.id), deSala(r.parentId)]
      return id === undefined && parentId === undefined ? r : { ...r, ...(id === undefined ? {} : { id }), ...(parentId === undefined ? {} : { parentId }) }
    }),
    walls: comElas.walls.map((w) => {
      const regionId = deSala(w.regionId)
      return regionId === undefined ? w : { ...w, regionId }
    }),
  }
  const gente = genteDoMestre(antes, feito, pares, voltaram)
  const sumiram = new Set(pares.flatMap(([era]) => salasDele(era)).filter((id) => !voltaram.has(id)))
  return semOQueMoraNasSalas(gente.length === 0 ? feito : { ...feito, gente: [...(feito.gente ?? []), ...gente] }, sumiram)
}

import type { MapData, Prop } from '../../types/map'
import { type AjusteDosAssentos, type Assento, assentosDaSala } from '../../regras/vida/assentos'
import { type AlcanceDaSala, alcanceDaSalaPorId, seAlcancam } from '../../regras/vida/alcanceDaSala'
import { areaDaRua, type RuaViva, ruaViva } from '../../regras/populacao/rua/ruaViva'
import { contextoDeCamadas } from '../camadas/consulta'
import type { Ponto } from './tipos'

/**
 * OS ASSENTOS E O ALCANCE DA CENA, em cache (Cidade viva, parte 1, C3; o alcance desde a parte 5). A regra
 * (`regras/vida/alcanceDaSala.ts`) acha o que se alcança a pé numa sala com as portas como estão, e os assentos
 * (`regras/vida/assentos.ts`) usam essa busca para a chegada; as duas custam: aqui rodam uma vez por sala e só de novo
 * quando mudam os objetos, as PAREDES (a porta que abre ou fecha muda o alcance), as salas, os carimbos, o barranco, os
 * abismos, a grade ou as camadas. A busca do corpo do figurante é uma só para os assentos e para o passo da gente (`gente/passo.ts`).
 *
 * O mapa da cena é novo a cada tique (a ficha com vida anda), mas esses arrays ficam os mesmos: a chave é por eles, nunca
 * pelo mapa. O assento cujo objeto está numa camada oculta (do mestre ou dos jogadores) não conta: ninguém senta no ar,
 * e quem estava sentado nele levanta (`gente/senta.ts`). Sem React, Pixi, rede nem store.
 */

/** O que muda os assentos de uma sala. */
interface ChaveDaCena {
  readonly walls: MapData['walls']
  readonly regions: MapData['regions']
  readonly carimbos: MapData['carimbos']
  readonly barranco: MapData['barranco']
  readonly abismos: MapData['abismos']
  readonly abismoPintado: MapData['abismoPintado']
  readonly grid: number
  readonly hiddenLayers: MapData['hiddenLayers']
  readonly ocultasDoJogador: MapData['ocultasDoJogador']
  readonly opacidadeDasCamadas: MapData['opacidadeDasCamadas']
  readonly versaoDasCamadas: MapData['versaoDasCamadas']
  readonly modeloCamadas: MapData['modeloCamadas']
}

interface Guardado {
  readonly chave: ChaveDaCena
  /** `<sala>|<corpo>` → os assentos. */
  readonly porSala: Map<string, readonly Assento[]>
  /** Os da rua pintada, com a rua para que foram feitos: a pintura muda sem mudar nenhum dos arrays da chave. */
  readonly porRua: Map<string, { readonly rua: RuaViva; readonly assentos: readonly Assento[] }>
  /** `<sala>` → o alcance para o corpo do figurante (`null` = a sala não existe). */
  readonly alcances: Map<string, AlcanceDaSala | null>
}

const porObjetos = new WeakMap<readonly Prop[], Guardado>()

function chaveDe(map: MapData): ChaveDaCena {
  return {
    walls: map.walls,
    regions: map.regions,
    carimbos: map.carimbos,
    barranco: map.barranco,
    abismos: map.abismos,
    abismoPintado: map.abismoPintado,
    grid: map.grid,
    hiddenLayers: map.hiddenLayers,
    ocultasDoJogador: map.ocultasDoJogador,
    opacidadeDasCamadas: map.opacidadeDasCamadas,
    versaoDasCamadas: map.versaoDasCamadas,
    modeloCamadas: map.modeloCamadas,
  }
}

function mesmaChave(a: ChaveDaCena, b: ChaveDaCena): boolean {
  return (
    a.walls === b.walls &&
    a.regions === b.regions &&
    a.carimbos === b.carimbos &&
    a.barranco === b.barranco &&
    a.abismos === b.abismos &&
    a.abismoPintado === b.abismoPintado &&
    a.grid === b.grid &&
    a.hiddenLayers === b.hiddenLayers &&
    a.ocultasDoJogador === b.ocultasDoJogador &&
    a.opacidadeDasCamadas === b.opacidadeDasCamadas &&
    a.versaoDasCamadas === b.versaoDasCamadas &&
    a.modeloCamadas === b.modeloCamadas
  )
}

/** Os objetos que estão à mostra para o mestre E para os jogadores: o assento oculto de alguém deixaria gente no ar. */
function objetosAMostra(map: MapData): ReadonlySet<string> {
  const camadas = contextoDeCamadas(map)
  return new Set(map.props.filter((p) => camadas.aparece(camadas.camadaDe('objeto', p)) && camadas.jogadorVeItem('objeto', p)).map((p) => p.id))
}

/**
 * Os assentos da sala (o mestre), na ordem da regra, sem os de objeto em camada oculta. `corpoCasas` troca o corpo de
 * quem senta (a ficha com vida é maior que o figurante); ausente = o do figurante. A MESMA lista enquanto nada muda.
 */
export function assentosDaCena(map: MapData, salaId: string, corpoCasas?: number): readonly Assento[] {
  const guardado = guardadoDa(map)
  const nome = `${salaId}|${corpoCasas ?? ''}`
  const pronto = guardado.porSala.get(nome)
  if (pronto !== undefined) return pronto
  const rua = ruaViva(map, salaId)
  const daRua = guardado.porRua.get(nome)
  if (rua !== null && daRua !== undefined && daRua.rua.alcance === rua.alcance) return daRua.assentos
  const ajuste: Partial<AjusteDosAssentos> | undefined = corpoCasas === undefined ? undefined : { corpoCasas }
  // O corpo do figurante divide a busca com o passo da gente; o corpo da ficha faz a dele.
  const busca = corpoCasas === undefined ? (alcanceDaCena(map, salaId) ?? undefined) : undefined
  const aMostra = objetosAMostra(map)
  const assentos = assentosDaSala(map, salaId, ajuste, busca).filter((a) => aMostra.has(a.objeto))
  if (rua === null) guardado.porSala.set(nome, assentos)
  else guardado.porRua.set(nome, { rua, assentos })
  return assentos
}

/** O guardado dos objetos do mapa, refeito quando a chave muda. */
function guardadoDa(map: MapData): Guardado {
  const chave = chaveDe(map)
  const guardado = porObjetos.get(map.props)
  if (guardado !== undefined && mesmaChave(guardado.chave, chave)) return guardado
  const novo: Guardado = { chave, porSala: new Map(), porRua: new Map(), alcances: new Map() }
  porObjetos.set(map.props, novo)
  return novo
}

/**
 * O ALCANCE da sala para o corpo do figurante, com as portas como estão agora (a porta que fecha troca as paredes e
 * refaz). `null` = a sala não existe ou não é Sala. O MESMO objeto enquanto nada muda.
 */
export function alcanceDaCena(map: MapData, salaId: string): AlcanceDaSala | null {
  const guardado = guardadoDa(map)
  const pronto = guardado.alcances.get(salaId)
  if (pronto !== undefined) return pronto
  const alcance = alcanceDaSalaPorId(map, salaId)
  // A rua guarda a busca dela com a pintura; aqui ela ficaria velha na próxima pincelada.
  if (areaDaRua(map, salaId) === null) guardado.alcances.set(salaId, alcance)
  return alcance
}

/**
 * O TRECHO de quem está em `de`: os pontos que ele alcança a pé dali (`seAlcancam`). `undefined` = não se sabe (sem
 * sala, ou `de` longe de todo ponto livre da busca): quem chama decide o que vale sem saber.
 */
export function trechoDe(alcance: AlcanceDaSala | null, de: Ponto): ((p: Ponto) => boolean) | undefined {
  if (alcance === null) return undefined
  const meus = alcance.pedacos(de)
  if (meus.length === 0) return undefined
  return (p) => seAlcancam(meus, alcance.pedacos(p))
}

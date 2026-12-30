import type { MapData, Prop, Region } from '../../types/map'
import { type AjusteDosAssentos, type Assento, assentosDaSala } from '../../regras/vida/assentos'
import { type AlcanceDaSala, type AlcanceMedido, alcanceDaSala, PASSO_DA_BUSCA_CASAS, seAlcancam } from '../../regras/vida/alcanceDaSala'
import { areaDaRua, type RuaViva, ruaViva } from '../../regras/populacao/rua/ruaViva'
import { temPlataformaNoAr } from '../../regras/ceu/beirada'
import { contextoDeCamadas } from '../camadas/consulta'
import { type SalaDaVida, salaDaGente, salaDaVida } from './sala'
import { CORPO_DO_FIGURANTE, type Ponto } from './tipos'

/**
 * OS ASSENTOS E O ALCANCE DA CENA, em cache (Cidade viva, parte 1, C3; o alcance desde a parte 5). A regra
 * (`regras/vida/alcanceDaSala.ts`) acha o que se alcança a pé numa sala com as portas como estão, e os assentos
 * (`regras/vida/assentos.ts`) usam essa busca para a chegada; as duas custam: aqui rodam uma vez por sala e só de novo
 * quando mudam os objetos, as PAREDES (a porta que abre ou fecha muda o alcance), as salas, os carimbos, o barranco, os
 * abismos, a água, a grade ou as camadas. A busca do corpo do figurante é uma só para os assentos e para o passo da gente
 * (`gente/passo.ts`): o CHÃO DA GENTE (`chaoDaGente`), a Sala com os móveis e a água no caminho.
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
  readonly aguas: MapData['aguas']
  /** O Chão Liso que passa por cima da água, e o que flutua no céu; `null` = a cena não tem nenhum dos dois, e pintar o Chão não refaz nada. */
  readonly floor: MapData['floor'] | null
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
  /** `<sala>` → o chão dela (`null` = a sala não existe). O da rua mora com a pintura: aqui ficaria velho na próxima pincelada. */
  readonly chaos: Map<string, ChaoDaGente | null>
  /** `<sala>` → a mesma Sala sem os móveis no caminho. */
  readonly semMoveis: Map<string, ChaoMedido>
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
    aguas: map.aguas,
    floor: (map.aguas === undefined || map.aguas.length === 0) && !temPlataformaNoAr(map.floor) ? null : map.floor,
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
    a.aguas === b.aguas &&
    a.floor === b.floor &&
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
  const novo: Guardado = { chave, porSala: new Map(), porRua: new Map(), chaos: new Map(), semMoveis: new Map() }
  porObjetos.set(map.props, novo)
  return novo
}

/** Onde a gente de fundo pisa numa sala ou rua, e o que ela alcança dali com as portas como estão agora. */
export interface ChaoDaGente {
  readonly sala: SalaDaVida
  readonly alcance: AlcanceDaSala
  /** Ela contorna os móveis e a água. `false` = a Sala está tomada deles, e ela anda como a ficha com vida. */
  readonly desvia: boolean
}
interface ChaoMedido extends ChaoDaGente {
  readonly alcance: AlcanceMedido
}

/** Com os móveis e a água no caminho tem de sobrar pelo menos esta parte do chão que se alcança sem eles. */
const MENOR_PARTE_DO_CHAO = 0.2

const medir = (map: MapData, sala: SalaDaVida): AlcanceMedido => alcanceDaSala(map, sala, CORPO_DO_FIGURANTE * sala.grid, Math.max(1, PASSO_DA_BUSCA_CASAS * sala.grid))

/** O que decide a busca de uma Sala. A banca posta noutra rua muda os objetos do mapa, e nada disto. */
interface BuscaGuardada {
  readonly barreiras: SalaDaVida['barreiras']
  readonly agua: SalaDaVida['agua']
  readonly walls: MapData['walls']
  readonly alcance: AlcanceMedido
}
const buscas = new WeakMap<Region, BuscaGuardada>()

function buscaDaSala(map: MapData, sala: SalaDaVida): AlcanceMedido {
  const { barreiras, agua } = sala
  const antes = buscas.get(sala.sala)
  if (antes !== undefined && antes.barreiras === barreiras && antes.agua === agua && antes.walls === map.walls) return antes.alcance
  const alcance = medir(map, sala)
  buscas.set(sala.sala, { barreiras, agua, walls: map.walls, alcance })
  return alcance
}

/** A Sala sem os móveis e a água no caminho; `null` = é rua ou não existe. Só quem precisa saber o que eles fecharam pergunta. */
export function chaoSemMoveis(map: MapData, salaId: string): ChaoMedido | null {
  const { semMoveis } = guardadoDa(map)
  const pronto = semMoveis.get(salaId)
  if (pronto !== undefined) return pronto
  const sala = salaDaVida(map, salaId)
  if (sala === null || sala.rua !== undefined) return null
  const chao = { sala, alcance: medir(map, sala), desvia: false }
  semMoveis.set(salaId, chao)
  return chao
}

function montarChao(map: MapData, salaId: string): ChaoDaGente | null {
  const sala = salaDaGente(map, salaId)
  if (sala === null) return null
  if (sala.rua !== undefined) return { sala, alcance: sala.rua.alcance, desvia: true }
  const alcance = buscaDaSala(map, sala)
  const com: ChaoDaGente = { sala, alcance, desvia: true }
  if (alcance.chaoDaPorta > 0 && alcance.chaoDaPorta >= alcance.chaoLivre * MENOR_PARTE_DO_CHAO) return com
  // Pouco chão ligado à porta: são os móveis que tomam a Sala, ou são as portas dela que estão fechadas?
  const sem = chaoSemMoveis(map, salaId)
  return sem !== null && alcance.chaoDaPorta < sem.alcance.chaoDaPorta * MENOR_PARTE_DO_CHAO ? sem : com
}

/**
 * O CHÃO DA GENTE numa sala ou rua, com as portas como estão agora (a porta que fecha troca as paredes e refaz). Ela contorna
 * a mesa, o balcão, a banca e a água; a Sala que eles tomam quase inteira anda como antes, senão ninguém nasceria nela.
 * `null` = a sala não existe ou não é Sala. O MESMO objeto enquanto nada muda.
 */
export function chaoDaGente(map: MapData, salaId: string): ChaoDaGente | null {
  const { chaos } = guardadoDa(map)
  const pronto = chaos.get(salaId)
  if (pronto !== undefined) return pronto
  const chao = montarChao(map, salaId)
  // A rua guarda a busca dela com a pintura; aqui ela ficaria velha na próxima pincelada.
  if (areaDaRua(map, salaId) === null) chaos.set(salaId, chao)
  return chao
}

/** O ALCANCE da sala para o corpo do figurante (o de `chaoDaGente`). `null` = a sala não existe ou não é Sala. */
export function alcanceDaCena(map: MapData, salaId: string): AlcanceDaSala | null {
  return chaoDaGente(map, salaId)?.alcance ?? null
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

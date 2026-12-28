/**
 * A PLANTA DA CASA NO MAPA (Cidade viva, parte 5, P6; plano `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5): o
 * adaptador puro entre a regra e a fatia. `aplicarPlanta` (`regras/interior/planta/aplicarPlanta.ts`) devolve só as
 * peças da planta (paredes, móveis, a sala marcada); aqui elas viram o mapa inteiro que a fatia
 * (`fatiaDoInterior.ts`) põe no Ctrl+Z, e daqui sai o "Tirar a planta", que a regra ainda não tem.
 *
 * Mora do lado da store porque o P6 não mexe na assinatura de `aplicarPlanta.ts` (outro escritor anda na pasta da
 * planta ao mesmo tempo). Se a regra ganhar um `tirarAPlanta` ou uma semente própria dos móveis, este arquivo passa a
 * chamá-los no lugar de `semAPlanta` e de `sementeDosMoveis`.
 *
 * O que é da planta sai só pelas marcas: a parede com `planta.casa` e a assinatura que confere, o móvel com
 * `planta.casa` (pelo filtro do Trocar seguro, `tirarOsSoltos`), o chão do quintal (`lib/chaoDaPlanta.ts`) e a marca da sala. A parede que o dono mudou e o móvel
 * posto à mão (sem marca) ficam.
 */
import type { MapData, Region, Wall } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { FaltaDoArranjo } from '../../regras/interior/arranjo'
import { objetosDoComodo, tirarOsSoltos, trocarOsMoveis, type CitadoQueFicou, type ListasDeFora } from '../../regras/interior/citados'
import { gradeDaSala } from '../../regras/interior/gradeDaSala'
import { aplicarPlanta, type PedidoDeAplicar, type PlantaAplicada } from '../../regras/interior/planta/aplicarPlanta'
import { semParedesDoMestre } from '../../regras/interior/planta/paredesDoMestre'
import type { PlantaGerada } from '../../regras/interior/planta/gerador'
import { comAsMarcasNoLugar, contarMudancas, moveisMexidos, paredesMudadas, type MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { comPortasDeFora, deForaQueSaem, ehParedeDaPlanta, ehPedacoDeFora, portasDeFora, semPortasDeFora } from '../../regras/interior/planta/portasDeFora'
import { chaoDoQuintal } from '../../regras/interior/planta/chaoDoQuintal'
import { chaoDosComodos, ehChaoDeComodo } from '../../regras/interior/planta/chaoDosComodos'
import { semOChaoDaPlanta } from '../../lib/chaoDaPlanta'

/** "Dividir em cômodos" com uma planta: a escolhida na tela, gerada na grade da casa sem a planta (`casaSemAPlanta`). */
export interface PedidoDaPlantaNaCasa extends PedidoDeAplicar {
  readonly salaId: string
  readonly planta: PlantaGerada
  /** O que a sessão sabe e o mapa não (a mesa com jogo, o assento ocupado): o móvel citado fica. */
  readonly fora?: ListasDeFora
  /** "Trocar a planta" da casa com as paredes do dono: elas saem no mesmo passo em que a planta entra. */
  readonly refazerParedes?: boolean
  /** Com `refazerParedes`: os móveis soltos que estão na casa saem junto, pelo filtro do Trocar. Ausente = todos ficam. */
  readonly tirarSoltos?: boolean
}

/** O que sai com as paredes do dono para a 1ª planta entrar. Vazio = nada: a planta entra na casa como está. */
export type JeitoDeRefazer = Pick<PedidoDaPlantaNaCasa, 'refazerParedes' | 'tirarSoltos'>

/** "Outros móveis": a mesma planta, as mesmas paredes, outra vez dos móveis. */
export interface PedidoDosOutrosMoveis extends PedidoDaPlantaNaCasa {
  /** A vez dos móveis: 1 = os da planta aplicada; cada "Outros móveis" passa à seguinte. */
  readonly vez: number
}

/** Por que a planta não foi posta: a sala sumiu, ou não vira grade (`gradeDaSala`). */
export type RecusaDaPlantaNaCasa = 'sem-sala' | 'sem-casa'

/** Um cômodo mobiliado, para o status ("ficou sem...") e a miniatura. */
export interface ComodoComMoveis {
  /** O índice em `PlantaGerada.comodos`. */
  readonly indice: number
  readonly moveis: readonly string[]
  readonly faltou: readonly FaltaDoArranjo[]
  readonly variante?: string
}

export interface MoveisDaPlanta<M extends MapData = MapData> {
  readonly map: M
  readonly salaId: string
  /** O piso da sala: é onde as paredes e os móveis nascem. */
  readonly piso: number
  /** Os ids dos móveis postos agora. */
  readonly moveis: readonly string[]
  readonly comodos: readonly ComodoComMoveis[]
  /** Os móveis da planta de antes que ficaram (citados ou com algo dentro), com quem os cita: vão ao aviso. */
  readonly ficaram: readonly CitadoQueFicou[]
  readonly recusa?: RecusaDaPlantaNaCasa
}

export interface PlantaNaCasa<M extends MapData = MapData> extends MoveisDaPlanta<M> {
  /** Os ids das paredes da planta postas agora, as portas inclusive. */
  readonly paredes: readonly string[]
  /** O id da parede de cada porta, na ordem de `PlantaGerada.portas`. */
  readonly portas: readonly string[]
}

export interface OpcoesDoTirar {
  /**
   * Tira também as paredes da planta que o dono mudou ("Escolher outra planta (refaz as paredes)", e a troca de
   * planta). Ausente = só as de assinatura que confere ("Tirar a planta").
   */
  readonly todas?: boolean
  readonly fora?: ListasDeFora
}

export interface PlantaTirada<M extends MapData = MapData> {
  readonly map: M
  readonly salaId: string
  readonly paredesTiradas: readonly string[]
  /** As paredes da planta que o dono mudou (moveu, trancou, fez secreta): ficam, e o aviso as nomeia. */
  readonly paredesQueFicaram: readonly string[]
  readonly moveisTirados: readonly string[]
  /** Os móveis da planta que o mestre tirou do lugar: ficam, como as paredes que ele mudou. */
  readonly moveisQueFicaram: readonly string[]
  /** Os móveis da planta que ficaram (citados ou com algo dentro), com quem os cita: vão ao aviso. */
  readonly ficaram: readonly CitadoQueFicou[]
  /** A sala tinha a marca `planta` e a perdeu. */
  readonly marcaTirada: boolean
}

/** Um salto grande entre as vezes dos móveis: a semente de cada cômodo (`semente * 97 + k * 13 + 1`) não se repete. */
const SALTO_DA_VEZ_DOS_MOVEIS = 10_007

/**
 * A semente dos móveis na vez: a 1ª é a da planta (os mesmos móveis do "Dividir"). Adaptador: `aplicarPlanta` tira a
 * semente de cada cômodo de `PlantaGerada.semente`, que nas paredes não entra (`paredes.ts`, `recorteDoComodo.ts`).
 */
export function sementeDosMoveis(semente: number, vez: number): number {
  return vez <= 1 ? semente : semente + (vez - 1) * SALTO_DA_VEZ_DOS_MOVEIS
}

const NAS_VEZES = new WeakMap<PlantaGerada, Map<number, PlantaGerada>>()

/**
 * A planta com a semente dos móveis da vez. A mesma planta e a mesma vez dão a MESMA referência: a tela mobilia em fatias
 * antes do clique valer, e a regra acha os móveis prontos pela referência da planta (24/12/2026).
 */
export function plantaNaVez(planta: PlantaGerada, vez: number): PlantaGerada {
  if (vez <= 1) return planta
  const vezes = NAS_VEZES.get(planta) ?? new Map<number, PlantaGerada>()
  NAS_VEZES.set(planta, vezes)
  const guardada = vezes.get(vez) ?? { ...planta, semente: sementeDosMoveis(planta.semente, vez) }
  vezes.set(vez, guardada)
  return guardada
}

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

const salaDaCasa = (map: Pick<MapData, 'regions'>, salaId: string): Region | undefined =>
  map.regions.find((r) => r.id === salaId && r.room !== undefined)

/** Os móveis com a marca desta casa, dentro dela (o marcado que o dono levou para fora não é puxado). */
function moveisMarcados(map: Pick<MapData, 'regions' | 'props'>, sala: Region): string[] {
  return objetosDoComodo(map, sala).filter((p) => p.planta?.casa === sala.id).map((p) => p.id)
}

function semMarca(r: Region): Region {
  const { planta: _planta, ...resto } = r
  return resto
}

function semOQuintalPintado<M extends MapData>(map: M, salaId: string): M {
  const texturas = semOChaoDaPlanta(map.texturas, salaId)
  return texturas === map.texturas ? map : { ...map, texturas }
}

/**
 * Tira a planta da casa: as paredes marcadas e os móveis marcados, pelo filtro do Trocar seguro (sem `todas`, o que o
 * mestre mudou neles fica), o chão que ela pintou no quintal e a marca da sala. Nada a tirar = o mesmo mapa (não vira passo do Ctrl+Z).
 */
export function semAPlanta<M extends MapData>(map: M, salaId: string, opcoes: OpcoesDoTirar = {}): PlantaTirada<M> {
  const paredesTiradas: string[] = []
  const paredesQueFicaram: string[] = []
  const mudadas = new Set(opcoes.todas === true ? [] : paredesMudadas(map, salaId).map((w) => w.id))
  for (const w of map.walls) if (w.planta?.casa === salaId) (mudadas.has(w.id) ? paredesQueFicaram : paredesTiradas).push(w.id)
  const sai = new Set(paredesTiradas)
  const deFora = deForaQueSaem(map.walls, salaId, mudadas)
  const walls = semPortasDeFora(map.walls, salaId, (w) => deFora.has(w.id))
  // A peça de fora que ficou, e a que virou parede lisa por falta de vizinha, não saem com as de dentro.
  const semParedes: M = sai.size === 0 ? map : { ...map, walls: walls.filter((w) => !(sai.has(w.id) && ehParedeDaPlanta(w, salaId))) }
  const sala = salaDaCasa(semParedes, salaId)
  // No mapa de antes: são as paredes que dizem se a casa andou.
  const mexidos = new Set(sala === undefined || opcoes.todas === true ? [] : moveisMexidos(map, sala).map((p) => p.id))
  const moveis = tirarOsSoltos(semParedes, sala === undefined ? [] : moveisMarcados(semParedes, sala).filter((id) => !mexidos.has(id)), opcoes.fora)
  const marcaTirada = sala?.planta !== undefined
  const semAMarca: M = marcaTirada ? { ...moveis.map, regions: moveis.map.regions.map((r) => (r.id === salaId ? semMarca(r) : r)) } : moveis.map
  return { map: semOQuintalPintado(semAMarca, salaId), salaId, paredesTiradas, paredesQueFicaram, moveisTirados: moveis.tirados, moveisQueFicaram: [...mexidos], ficaram: moveis.ficaram, marcaTirada }
}

/**
 * O que trocar de planta desfaz: as paredes dela que o mestre mudou e os móveis dela que ele tirou do lugar. O móvel
 * citado ou com algo dentro fica na troca, e não conta.
 */
export function oQueATrocaDesfaz(map: MapData, salaId: string, fora?: ListasDeFora): MudancasNaPlanta {
  const sala = salaDaCasa(map, salaId)
  const saem = new Set(semAPlanta(map, salaId, { todas: true, fora }).moveisTirados)
  const moveis = sala === undefined ? 0 : moveisMexidos(map, sala).filter((p) => saem.has(p.id)).length
  return contarMudancas(paredesMudadas(map, salaId), moveis)
}

/**
 * Abre ou fecha as portas de dentro que a planta pôs: as de `quais`, ou todas. Só a porta da planta desta casa muda, e a
 * trancada e a secreta ficam como estão nos dois casos: são escolha do mestre. A assinatura não conta a porta aberta: "Tirar a planta"
 * segue valendo. Nada a mudar = o mesmo mapa.
 */
export function comAsPortasDaPlanta<M extends MapData>(map: M, salaId: string, quais: readonly string[] | 'todas', aberta: boolean): M {
  const muda = (w: Wall): boolean =>
    w.planta?.casa === salaId && w.door !== null && w.door.open !== aberta && (quais === 'todas' || quais.includes(w.id)) && !(w.door.locked || w.door.secret === true)
  if (!map.walls.some(muda)) return map
  return { ...map, walls: map.walls.map((w) => (w.door !== null && muda(w) ? { ...w, door: { ...w.door, open: aberta } } : w)) }
}

const semParedesDaPlanta = (walls: readonly Wall[], salaId: string): Wall[] => semPortasDeFora(walls, salaId).filter((w) => w.planta?.casa !== salaId)

/**
 * O portão do quintal da planta posta, ligado ou desligado: só a parede de fora muda (os móveis já deixam a frente dele
 * livre). Desligar tira também o portão que o mestre trancou: ele pediu, e o Ctrl+Z o devolve. Nada a mudar = o mesmo mapa.
 */
export function comOPortao<M extends MapData>(map: M, salaId: string, planta: PlantaGerada, ligado: boolean, novoId: () => string): M {
  const ehPortao = (w: Wall): boolean => ehPedacoDeFora(w, salaId) && w.door?.kind === 'gate'
  if (!ligado) {
    // A porta da oficina para a rua fica, com o pedaço de parede emendado nela; o muro do portão volta inteiro.
    const outras = map.walls.filter((w) => ehPedacoDeFora(w, salaId) && w.door !== null && !ehPortao(w)).map((w) => w.id)
    const saem = deForaQueSaem(map.walls, salaId, new Set(outras))
    const walls = semPortasDeFora(map.walls, salaId, (w) => saem.has(w.id))
    return walls === map.walls ? map : { ...map, walls: [...walls] }
  }
  if (map.walls.some(ehPortao)) return map
  const grade = gradeDaSala({ ...map, walls: semParedesDaPlanta(map.walls, salaId) }, salaId)
  if (grade === null) return map
  const { walls, postas } = comPortasDeFora(map.walls, grade, portasDeFora(grade, planta, map).filter((p) => p.tipo === 'portao'), novoId)
  return postas.length === 0 ? map : { ...map, walls: [...walls] }
}

/** O chão da cozinha e do banheiro da planta posta, ligado ou desligado; o do quintal e o do mestre ficam. Nada a mudar = o mesmo mapa. */
export function comOChaoPorComodo<M extends MapData>(map: M, salaId: string, planta: PlantaGerada, padrao: PadraoDaZona, ligado: boolean, novoId: () => string): M {
  const texturas = map.texturas ?? []
  const temChao = texturas.some((passo) => ehChaoDeComodo(passo, salaId))
  if (temChao === ligado) return map
  if (!ligado) {
    const ficam = texturas.filter((passo) => !ehChaoDeComodo(passo, salaId))
    return { ...map, texturas: ficam.length === 0 ? undefined : ficam }
  }
  const sala = salaDaCasa(map, salaId)
  const grade = sala === undefined ? null : gradeDaSala({ ...map, walls: semParedesDaPlanta(map.walls, salaId) }, salaId)
  if (sala === undefined || grade === null) return map
  const chao = chaoDosComodos(sala, grade, planta, padrao, novoId)
  return chao.length === 0 ? map : { ...map, texturas: [...texturas, ...chao] }
}

/** A casa que o dono mandou refazer: sem as paredes de dentro dele e, se ele pediu, sem os móveis soltos. A tela e `comAPlanta` partem dela. */
export function casaPorRefazer<M extends MapData>(map: M, salaId: string, { refazerParedes, tirarSoltos }: JeitoDeRefazer, fora?: ListasDeFora): { readonly map: M; readonly ficaram: readonly CitadoQueFicou[] } {
  if (refazerParedes !== true) return { map, ficaram: [] }
  const semParedes = semParedesDoMestre(map, salaId)
  return tirarSoltos === true ? trocarOsMoveis(semParedes, salaId, fora) : { map: semParedes, ficaram: [] }
}

/** A casa como a planta a recebe: sem nenhuma parede da planta e sem os móveis dela. A tela gera as plantas nesta. */
export function casaSemAPlanta<M extends MapData>(map: M, salaId: string, fora?: ListasDeFora): M {
  return semAPlanta(map, salaId, { todas: true, fora }).map
}

const comodosComMoveis = (aplicada: PlantaAplicada): ComodoComMoveis[] =>
  aplicada.comodos.map((c) => ({
    indice: c.indice,
    moveis: c.moveis,
    faltou: c.arranjo.faltou,
    ...(c.arranjo.variante === undefined ? {} : { variante: c.arranjo.variante }),
  }))

/**
 * Põe a planta na casa: tira a planta de antes (todas as paredes marcadas, os móveis marcados soltos), refaz a grade e
 * aplica a pedida, com as paredes, os móveis, o chão do quintal e a marca da sala. Recusa = o mesmo mapa.
 */
export function comAPlanta<M extends MapData>(map: M, pedido: PedidoDaPlantaNaCasa, novoId: () => string): PlantaNaCasa<M> {
  const sala = salaDaCasa(map, pedido.salaId)
  const vazio = { map, salaId: pedido.salaId, piso: sala === undefined ? 0 : pisoDe(sala), moveis: [], comodos: [], ficaram: [], paredes: [], portas: [] }
  if (sala === undefined) return { ...vazio, recusa: 'sem-sala' }
  const refeita = casaPorRefazer(map, sala.id, pedido, pedido.fora)
  const limpo = semAPlanta(refeita.map, sala.id, { todas: true, fora: pedido.fora })
  const grade = gradeDaSala(limpo.map, sala.id)
  if (grade === null) return { ...vazio, recusa: 'sem-casa' }
  const aplicada = aplicarPlanta(limpo.map, grade, pedido.planta, pedido, novoId)
  if (aplicada === null) return { ...vazio, recusa: 'sem-sala' }
  const chao = [...chaoDoQuintal(aplicada.sala, grade, pedido.planta, pedido.padrao, novoId), ...(pedido.chaoPorComodo === false ? [] : chaoDosComodos(aplicada.sala, grade, pedido.planta, pedido.padrao, novoId))]
  const posto: M = {
    ...limpo.map,
    ...(chao.length === 0 ? {} : { texturas: [...(limpo.map.texturas ?? []), ...chao] }),
    walls: [...aplicada.contorno.walls, ...aplicada.paredes],
    props: [...limpo.map.props, ...aplicada.moveis],
    regions: limpo.map.regions.map((r) => (r.id === aplicada.sala.id ? aplicada.sala : r)),
  }
  return {
    map: posto,
    salaId: sala.id,
    piso: grade.piso,
    paredes: [...aplicada.contorno.postas, ...aplicada.paredes].map((w) => w.id),
    portas: aplicada.portas,
    moveis: aplicada.moveis.map((p) => p.id),
    comodos: comodosComMoveis(aplicada),
    // O móvel de uma planta de antes que ficou passa pelos dois filtros: entra no aviso uma vez só.
    ficaram: [...refeita.ficaram, ...limpo.ficaram.filter((f) => !refeita.ficaram.some((r) => r.propId === f.propId))],
  }
}

/**
 * "Outros móveis": as paredes ficam (os mesmos ids, a porta aberta ou fechada como está), os móveis marcados saem pelo
 * filtro do Trocar e a planta é mobiliada de novo na vez pedida. A grade é a da casa sem as paredes da planta (a da
 * geração), só para a conta.
 */
export function comOutrosMoveis<M extends MapData>(mapa: M, pedido: PedidoDosOutrosMoveis, novoId: () => string): MoveisDaPlanta<M> {
  // Os móveis de antes dizem se a casa andou; os novos não sabem.
  const map = comAsMarcasNoLugar(mapa, pedido.salaId)
  const sala = salaDaCasa(map, pedido.salaId)
  const vazio = { map: mapa, salaId: pedido.salaId, piso: sala === undefined ? 0 : pisoDe(sala), moveis: [], comodos: [], ficaram: [] }
  if (sala === undefined) return { ...vazio, recusa: 'sem-sala' }
  const semMoveis = tirarOsSoltos(map, moveisMarcados(map, sala), pedido.fora)
  const daGeracao: M = { ...semMoveis.map, walls: semParedesDaPlanta(semMoveis.map.walls, sala.id) }
  const grade = gradeDaSala(daGeracao, sala.id)
  if (grade === null) return { ...vazio, recusa: 'sem-casa' }
  const aplicada = aplicarPlanta(daGeracao, grade, plantaNaVez(pedido.planta, pedido.vez), pedido, novoId)
  if (aplicada === null) return { ...vazio, recusa: 'sem-sala' }
  // Só os móveis: as paredes que a regra refez ficam de fora (as do mapa seguem, com os mesmos ids).
  return {
    map: {
      ...semMoveis.map,
      props: [...semMoveis.map.props, ...aplicada.moveis],
      regions: semMoveis.map.regions.map((r) => (r.id === sala.id && r.planta !== undefined ? { ...r, planta: { ...r.planta, vezDosMoveis: pedido.vez } } : r)),
    },
    salaId: sala.id,
    piso: grade.piso,
    moveis: aplicada.moveis.map((p) => p.id),
    comodos: comodosComMoveis(aplicada),
    ficaram: semMoveis.ficaram,
  }
}

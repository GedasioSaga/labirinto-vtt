import type { MapData, Prop, Region, TipoMobilia } from '../../types/map'
import type { Periodo } from '../../types/mapa/ambiente'
import type { Desafio } from '../../types/mapa/desafios'
import { nasceSoltoPorEscolha } from '../../lib/doMobilia/catalogo'
import { estatuasDoPuzzle } from '../../puzzles/estatuas/estatuas'
import type { NomeNaFrase } from '../automacao/frases'
import { nomeDoObjeto } from '../automacao/nomes'
import { noPoligono } from './gradeDaSala'
import { foiTiradoDoLugar, type LugaresDoMobiliar } from './lugarDoMestre'
import { comOSegredoDeBaixo } from './oQueEstaEmCima'

type MinigameDoPino = Desafio['minigame']

/*
 * O TROCAR SEGURO (interiores prontos, I3; PARTE-4, decisão 3): "Trocar os móveis" tira só os móveis SOLTOS da sala.
 * Fica, no mesmo lugar, todo objeto a que o mestre deu alguma coisa (`oQueOMestreDeu`: o segredo, o nome, o conteúdo, a
 * automação, a trava, a cor...), o que ele arrastou ou girou, o de grupo salvo e o CITADO POR ID. Quem cita:
 * - a linha do dia de uma ficha (`{ t: 'movel', id }`, `types/mapa/diaDaFicha.ts`);
 * - o desafio no objeto (`lugar` ou `outrosLugares`, `types/mapa/desafios.ts`);
 * - as estátuas e as marcas do puzzle de estátuas no mapa (`puzzle.futuro.noMapa`), no desafio ou no pino de antes;
 * - o acionável que o move: a automação e o "Muda o mundo" dos outros objetos e dos pinos (`citarOsAlvos`);
 * - a mesa com convite ou partida aberta de jogo de mesa (da sessão: a tela lê e passa em `fora`);
 * - o assento ocupado (da sessão, a partir da V2: a tela passa em `fora`).
 * Nada aqui lê store nem rede: o que é da sessão chega por parâmetro.
 */

/** Uma coisa que cita um objeto pelo id, com o nome que o aviso mostra. */
export type Citacao =
  | { readonly tipo: 'dia'; readonly ficha: string; readonly periodo: Periodo }
  | { readonly tipo: 'desafio'; readonly desafio: string }
  | { readonly tipo: 'estatua'; readonly desafio: string; readonly papel: 'estatua' | 'marca' }
  | { readonly tipo: 'automacao'; readonly quem: NomeNaFrase }
  | { readonly tipo: 'jogoDeMesa'; readonly jogo: string }
  | { readonly tipo: 'assento'; readonly quem: string }

/** A mesa com convite ou partida aberta: o objeto e o nome do jogo ("Xadrez"). */
export interface MesaComJogo {
  readonly propId: string
  readonly jogo: string
}

/** O assento com gente sentada (V2): o objeto e quem está nele. */
export interface AssentoOcupado {
  readonly propId: string
  readonly quem: string
}

/** O que é da sessão e não mora no mapa: a tela lê e passa. Ausente = nenhum. */
export interface ListasDeFora {
  readonly mesasComJogo?: readonly MesaComJogo[]
  readonly assentosOcupados?: readonly AssentoOcupado[]
  /** As salas secretas que algum jogador já achou (`OQueAMesaViu`): o móvel que sai delas não leva o que está nele para o segredo. */
  readonly descobertas?: ReadonlySet<string>
  /** Onde o Mobiliar pôs cada móvel: o que o mestre arrastou ou girou depois fica. */
  readonly lugares?: LugaresDoMobiliar
}

/** O mapa como os citados o leem. */
export type MapaDosCitados = Pick<MapData, 'regions' | 'props' | 'tokens' | 'pins' | 'desafios' | 'grupos'>

/** O motivo que não é campo do objeto: ele está num grupo salvo. */
export const MOTIVO_DO_GRUPO = 'grupo'
/** O outro: o mestre o arrastou ou girou depois que o Mobiliar o pôs. */
export const MOTIVO_DO_LUGAR = 'lugar'

/** Um móvel que ficou na sala, com quem o cita e o que o mestre deu a ele. */
export interface CitadoQueFicou {
  readonly propId: string
  readonly tipo: TipoMobilia | null
  readonly citacoes: readonly Citacao[]
  /** O que o mestre deu a ele: os campos do objeto no mapa (`oQueOMestreDeu`), o `MOTIVO_DO_GRUPO` e o `MOTIVO_DO_LUGAR`. */
  readonly motivos: readonly string[]
}

/** O que o Trocar fez: o mapa sem os soltos, quem saiu e os citados que ficaram (para o aviso). */
export interface TrocaDaSala {
  readonly map: MapData
  readonly tirados: readonly string[]
  readonly ficaram: readonly CitadoQueFicou[]
}

const PERIODOS: readonly Periodo[] = ['dia', 'tarde', 'noite']

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

function citar(porId: Map<string, Citacao[]>, propId: string, citacao: Citacao): void {
  const lista = porId.get(propId)
  if (lista === undefined) porId.set(propId, [citacao])
  else lista.push(citacao)
}

/** As estátuas e as marcas do puzzle de estátuas no mapa, num minigame (do desafio ou do pino de antes). */
function citarEstatuas(porId: Map<string, Citacao[]>, minigame: MinigameDoPino | undefined, desafio: string): void {
  if (minigame === undefined || minigame.jogo !== 'puzzle') return
  // O leitor do próprio puzzle (`futuro` aceita mecânica de versão mais nova, de tipo aberto): só a galeria de estátuas.
  const noMapa = estatuasDoPuzzle(minigame.puzzle)?.noMapa
  if (noMapa === undefined) return
  for (const e of noMapa.estatuas) citar(porId, e.propId, { tipo: 'estatua', desafio, papel: 'estatua' })
  for (const m of noMapa.marcas) citar(porId, m.propId, { tipo: 'estatua', desafio, papel: 'marca' })
}

/** O pino Alavanca na frase: "a alavanca Grade do pátio"; sem nome, ou com um que já diz "Alavanca", sem repetir. */
function nomeDoPino(pin: MapaDosCitados['pins'][number]): NomeNaFrase {
  const nome = pin.nome?.trim() ?? ''
  if (/^alavanca/i.test(nome)) return { artigo: 'a', nome }
  return { artigo: 'a', nome: `alavanca ${nome}`.trimEnd() }
}

/** Todo texto guardado em `valor`, em qualquer fundura. */
function* textosDe(valor: unknown): Generator<string> {
  if (typeof valor === 'string') yield valor
  else if (typeof valor === 'object' && valor !== null) for (const v of Object.values(valor)) yield* textosDe(v)
}

/**
 * O ALVO DE QUEM ACIONA (24/12/2026): o baú que a alavanca abre e o ralo que ela liga não têm campo nenhum do mestre, e o
 * Trocar os apagava sem aviso. Não olha o tipo do efeito nem o nome do campo: qualquer texto da ligação que seja o id de um
 * objeto do mapa o segura, e o efeito que ainda vai nascer já entra seguro. A alavanca que muda a si mesma não se cita.
 */
function citarOsAlvos(porId: Map<string, Citacao[]>, map: MapaDosCitados): void {
  const objetos = new Set(map.props.map((p) => p.id))
  const citarDe = (id: string, ligacoes: readonly unknown[], quem: () => NomeNaFrase): void => {
    const alvos = new Set([...textosDe(ligacoes)].filter((texto) => texto !== id && objetos.has(texto)))
    for (const alvo of alvos) citar(porId, alvo, { tipo: 'automacao', quem: quem() })
  }
  for (const p of map.props) if (p.automacao !== undefined || p.mudaOMundo !== undefined) citarDe(p.id, [p.automacao, p.mudaOMundo], () => nomeDoObjeto(p))
  for (const p of map.pins) if (p.automacao !== undefined || p.mudaOMundo !== undefined) citarDe(p.id, [p.automacao, p.mudaOMundo], () => nomeDoPino(p))
}

/** Quem cita cada objeto do mapa, pelo id. O objeto que ninguém cita não aparece. */
export function quemCita(map: MapaDosCitados, fora: ListasDeFora = {}): ReadonlyMap<string, readonly Citacao[]> {
  const porId = new Map<string, Citacao[]>()
  for (const ficha of map.tokens) {
    const dia = ficha.vida?.dia
    if (dia === undefined) continue
    for (const periodo of PERIODOS) {
      const onde = dia[periodo].onde
      if (onde.t === 'movel') citar(porId, onde.id, { tipo: 'dia', ficha: ficha.name, periodo })
    }
  }
  for (const d of map.desafios ?? []) {
    const lugares = [d.lugar, ...(d.outrosLugares ?? []).map((o) => o.lugar)]
    for (const lugar of lugares) if (lugar.tipo === 'objeto') citar(porId, lugar.propId, { tipo: 'desafio', desafio: d.nome })
    citarEstatuas(porId, d.minigame, d.nome)
  }
  for (const pin of map.pins) citarEstatuas(porId, pin.minigame, pin.description)
  citarOsAlvos(porId, map)
  for (const mesa of fora.mesasComJogo ?? []) citar(porId, mesa.propId, { tipo: 'jogoDeMesa', jogo: mesa.jogo })
  for (const assento of fora.assentosOcupados ?? []) citar(porId, assento.propId, { tipo: 'assento', quem: assento.quem })
  return porId
}

/** Os ids dos objetos em grupo salvo (`MapData.grupos`): o grupo é do mestre e não se desmancha por um clique. */
export function idsEmGrupo(map: Pick<MapData, 'grupos'>): ReadonlySet<string> {
  const ids = new Set<string>()
  for (const grupo of map.grupos ?? []) for (const membro of grupo.members) if (membro.kind === 'prop') ids.add(membro.id)
  return ids
}

/**
 * Os campos que o próprio Mobiliar escreve (`movelDaPeca`, em `aplicar.ts`; a marca da planta, em `planta/`). O lugar, o
 * giro, o tamanho, a forma e a versão mudam de peça para peça: por eles não dá para saber se o mestre mexeu.
 */
const DO_MOBILIAR: ReadonlySet<string> = new Set<keyof Prop>(['id', 'x', 'y', 'width', 'height', 'rotation', 'piso', 'mobilia', 'mobiliaForma', 'mobiliaVersao', 'emCima', 'planta'])

/** Os liga e desliga que a ficha do objeto grava desligados: `false` é o mesmo que não ter. */
const DESLIGADO_E_NADA: ReadonlySet<string> = new Set<keyof Prop>(['locked', 'hidden', 'secret'])

/** O campo está como no móvel recém-posto? */
function comoNasceu(campo: string, valor: unknown, tipo: TipoMobilia | undefined): boolean {
  if (DO_MOBILIAR.has(campo) || valor === undefined || valor === null || valor === '') return true
  if (campo === 'barraPassagem') return valor === false && nasceSoltoPorEscolha(tipo)
  return valor === false && DESLIGADO_E_NADA.has(campo)
}

/**
 * O QUE O MESTRE DEU AO MÓVEL, campo a campo. A lista é ao contrário (24/12/2026): até ali ela dizia o que segurava
 * (conteúdo, alarme, canhão...), e o Trocar apagava sem aviso o secreto, a alavanca com automação, o ralo, o de vídeo e o
 * que levava a outro mapa. Agora segura todo campo que o Mobiliar não escreve: o que ainda vai nascer já entra seguro.
 */
export function oQueOMestreDeu(p: Prop, emGrupo: ReadonlySet<string>): readonly string[] {
  const campos: readonly [string, unknown][] = Object.entries(p)
  const motivos = campos.flatMap(([campo, valor]) => (comoNasceu(campo, valor, p.mobilia) ? [] : [campo]))
  return emGrupo.has(p.id) ? [...motivos, MOTIVO_DO_GRUPO] : motivos
}

/** Os objetos da sala: os do piso dela com o centro dentro, fora das sub-salas (cada cômodo cuida dos seus). */
export function objetosDoComodo(map: Pick<MapData, 'regions' | 'props'>, sala: Region): Prop[] {
  const piso = pisoDe(sala)
  const subSalas = map.regions.filter((r) => r.parentId === sala.id && r.id !== sala.id && pisoDe(r) === piso && r.points.length >= 3)
  return map.props.filter((p) => {
    if (pisoDe(p) !== piso) return false
    const centro = { x: p.x, y: p.y }
    return noPoligono(centro, sala.points) && !subSalas.some((s) => noPoligono(centro, s.points))
  })
}

/** O mapa sem os móveis `tirados`. O que fica em cima de um que era secreto (o travado, o citado) segue fora da vista. */
function semOsMoveis<M extends MapData>(map: M, tirados: readonly string[], { descobertas }: ListasDeFora): M {
  const sai = new Set(tirados)
  return comOSegredoDeBaixo(map, { ...map, props: map.props.filter((p) => !sai.has(p.id)) }, tirados, descobertas)
}

/** Os móveis de `deles` que saem e os que ficam, com quem cita cada um e o que o mestre deu a ele. */
function separar(map: MapData, deles: readonly Prop[], fora: ListasDeFora): Pick<TrocaDaSala, 'tirados' | 'ficaram'> {
  const citados = quemCita(map, fora)
  const emGrupo = idsEmGrupo(map)
  const tirados: string[] = []
  const ficaram: CitadoQueFicou[] = []
  for (const p of deles) {
    const citacoes = citados.get(p.id) ?? []
    const motivos = foiTiradoDoLugar(p, fora.lugares, map.regions) ? [...oQueOMestreDeu(p, emGrupo), MOTIVO_DO_LUGAR] : oQueOMestreDeu(p, emGrupo)
    if (p.mobilia !== undefined && citacoes.length === 0 && motivos.length === 0) tirados.push(p.id)
    else ficaram.push({ propId: p.id, tipo: p.mobilia ?? null, citacoes, motivos })
  }
  return { tirados, ficaram }
}

/**
 * Trocar os móveis da sala: tira os soltos que ninguém cita; o resto fica no mesmo x, y e giro. Os que ficaram voltam
 * com o porquê, para o aviso; a imagem do mestre, que não é móvel, nem entra na conta. Sala que não existe: o mapa igual.
 */
export function trocarOsMoveis<M extends MapData>(map: M, salaId: string, fora: ListasDeFora = {}): TrocaDaSala & { readonly map: M } {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) return { map, tirados: [], ficaram: [] }
  const { tirados, ficaram } = separar(map, objetosDoComodo(map, sala).filter((p) => p.mobilia !== undefined), fora)
  if (tirados.length === 0) return { map, tirados, ficaram }
  return { map: semOsMoveis(map, tirados, fora), tirados, ficaram }
}

/**
 * Tira os móveis `ids` (os que o clique anterior da escolha pôs) pelo filtro do Trocar: sai só o solto que ninguém
 * cita. A escolha fica aberta sem modal, então entre dois cliques o mestre pode ligar a cadeira ao dia de uma ficha ou
 * pôr algo no baú; esse fica no mesmo lugar e volta em `ficaram`, com o porquê. Id que já não está no mapa não conta.
 */
export function tirarOsSoltos<M extends MapData>(map: M, ids: readonly string[], fora: ListasDeFora = {}): TrocaDaSala & { readonly map: M } {
  const pedidos = new Set(ids)
  const deles = map.props.filter((p) => pedidos.has(p.id))
  if (deles.length === 0) return { map, tirados: [], ficaram: [] }
  const { tirados, ficaram } = separar(map, deles, fora)
  if (tirados.length === 0) return { map, tirados, ficaram }
  return { map: semOsMoveis(map, tirados, fora), tirados, ficaram }
}

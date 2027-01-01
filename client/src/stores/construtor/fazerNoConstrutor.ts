/**
 * FAZER NO CONSTRUTOR: a porta única da tela. O gesto entra na fila na hora (`esperando`, de onde a tela tira o rascunho), a conta corre no
 * worker da cidade e a resposta vira UM passo do desfazer. No arrasto (`juntar`) só o último pedido vale: a resposta atrasada não acha dono.
 * Se outra ferramenta mexeu no mapa enquanto a conta corria, o gesto é refeito em cima do de agora.
 */
import { soOsQueExistem } from '../../regras/construtor/escolha'
import { criarAtendente, LIDOS, type DonosDasPecas, type PedidoDoConstrutor, type VoltaDoConstrutor } from '../../regras/construtor/atender'
import type { DadosDaCidade } from '../../regras/construtor/dados'
import { marcaDosConhecidos, type ContaDaGente } from '../../regras/construtor/genteDoMapa'
import { comALuzDoFarol } from '../../regras/construtor/farolNaPonta'
import type { GestoDoConstrutor } from '../../regras/construtor/gestos'
import { comAsLojasNaPorta } from '../../regras/construtor/lojaNaPorta'
import { olharDe } from '../../regras/construtor/olhar'
import { ehDoLugar, plantasDoLugar } from '../../regras/construtor/pegarDoLugar'
import { mapaRemendado } from '../../regras/construtor/remendo'
import type { MapData } from '../../types/map'
import type { Cidade as CidadeDaPopulacao } from '../../types/populacao'
import { useAdventureStore } from '../adventureStore'
import { mandarAoFio, ouvirOFio } from '../cidade/fioDaConta'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'

export interface JeitoDoPedido {
  /** O nome deste arrasto (`novoArrasto`): os passos dele são um Ctrl+Z só, e cada um vale a partir do começo. */
  readonly juntar?: string
  /** O que mais muda no mapa no mesmo Ctrl+Z, quando o gesto dá certo. */
  readonly junto?: (map: MapData) => MapData
  /** Depois de o gesto entrar no mapa. */
  readonly aoEntrar?: () => void
}
interface Pedido extends Pick<JeitoDoPedido, 'junto' | 'aoEntrar'> {
  /** `null` = só abrir. */
  gesto: GestoDoConstrutor | null
  readonly juntar: string | undefined
  /** A cena em que o gesto nasceu. */
  readonly cena: string
  numero: number
  base: MapData
}
/** Um mapa que o atendente também tem. */
interface Revisao {
  readonly numero: number
  readonly map: MapData
  readonly dados: DadosDaCidade
  readonly donos: DonosDasPecas
  /** Quem mora: depois de um Ctrl+Z o placar volta junto com o mapa. */
  readonly gente?: ContaDaGente
}

const AVISO_DA_CENA_TROCADA = 'A cena mudou antes de a cidade ficar pronta: o último gesto nela não valeu.'
const TRANCADA = 'A camada da cidade está trancada. Destranque Telhados e Terreno para mexer.'
const REVISOES_GUARDADAS = 60
/** Copiar não muda nada, e o chão não é peça que se escolhe: a muralha que pediu o chão de dentro continua na ficha. */
const NAO_MUDAM_A_ESCOLHA: ReadonlySet<GestoDoConstrutor['tipo']> = new Set(['copiar', 'porChao', 'tirarChao'])
const NENHUMA: readonly CidadeDaPopulacao[] = []

let fila: Pedido[] = []
let emCurso: Pedido | null = null
let contador = 0
let revisoes: readonly Revisao[] = []
/** O arrasto no meio: cada passo dele parte da revisão em que ele começou. */
let arrasto: { readonly juntar: string; readonly de: number; /** A planta do lugar que o primeiro passo tornou dele: nos outros ela volta a ser chamada como era. */ era?: { readonly id: number; readonly virou: number } } | null = null
/** As cidades da População de agora. Lidas a cada pedido: o cartão de antes também faz gesto, sem nunca acordar o Construtor. */
const cidadesDeAgora = (): readonly CidadeDaPopulacao[] => useAdventureStore.getState().adventure?.populacao?.cidades ?? NENHUMA
/** As cidades da População que o atendente tem. `null` = nenhuma ainda. */
let enviadas: readonly CidadeDaPopulacao[] | null = null
/** Quem era conhecido na última leitura: com um novo, o próximo gesto relê o mapa, para a família dele não trocar de casa. */
let conhecidos = ''
/** Sem worker, a mesma conta corre aqui. */
let daPagina: ((pedido: PedidoDoConstrutor) => VoltaDoConstrutor) | null = null

const mesmoMapa = (a: MapData, b: MapData): boolean => a === b || LIDOS.every((campo) => a[campo] === b[campo])
const revisaoDe = (map: MapData): Revisao | undefined => revisoes.find((r) => mesmoMapa(r.map, map))
const guardar = (nova: Revisao): void => {
  revisoes = [nova, ...revisoes].filter((r, k) => k < REVISOES_GUARDADAS || r.numero === arrasto?.de)
}

/** Quem mora na cidade deste mapa; `null` = ainda não contada. */
export const genteDoConstrutor = (map: MapData): ContaDaGente | null => revisaoDe(map)?.gente ?? null
/** Os registros da cidade deste mapa, para desenhar alça e achar o que há no clique; `null` = ainda não aberta (`acordarOConstrutor`). */
export const dadosDoConstrutor = (map: MapData): DadosDaCidade | null => revisaoDe(map)?.dados ?? null
/** O registro que esta peça de chão ou esta água é; `null` = nenhum, ou a cidade ainda não foi aberta. */
export function registroDaPeca(map: MapData, peca: string): number | null {
  const daqui = [...(map.cidade?.construtor?.elo.pecas ?? []), ...(map.cidade?.construtor?.elo.aguas ?? []), ...(revisaoDe(map)?.donos ?? [])]
  return daqui.find(([, qual]) => qual === peca)?.[0] ?? null
}

ouvirOFio({
  aoVoltar: (volta) => {
    if ('construtor' in volta) receber(volta)
  },
  aoQuebrar: () => {
    revisoes = []
    enviadas = null
    if (emCurso !== null) fila.unshift(emCurso)
    emCurso = null
    andar()
  },
})

function mostrarAFila(): void {
  const todos = emCurso === null ? fila : [emCurso, ...fila]
  useConstrutorStore.setState({ esperando: todos.flatMap((p) => p.gesto ?? []), abrindo: todos.some((p) => p.gesto === null) })
}

function mandar(pedido: Pedido): void {
  const { map } = useMapStore.getState()
  const cidades = cidadesDeAgora()
  contador += 1
  pedido.numero = contador
  pedido.base = map
  const marca = marcaDosConhecidos({ map, cidades })
  const noMeioDoArrasto = arrasto !== null && arrasto.juntar === pedido.juntar
  const achada = revisaoDe(map)
  const naTela = pedido.gesto !== null && marca !== conhecidos && !noMeioDoArrasto ? undefined : achada
  const populacao = cidades === enviadas ? {} : { populacao: cidades }
  if (pedido.gesto === null && achada !== undefined && cidades === enviadas) {
    acabar()
    return
  }
  enviadas = cidades
  if (pedido.gesto === null && achada !== undefined) {
    enviar({ numero: contador, construtor: { ...populacao, conta: achada.numero } })
    return
  }
  if (naTela === undefined) conhecidos = marca
  // A revisão que nasce de ler o mapa tem o número do pedido com sinal trocado: nenhum gesto dá esse número.
  const sobre = naTela?.numero ?? -contador
  const continua = arrasto !== null && arrasto.juntar === pedido.juntar && naTela !== undefined && revisoes.some((r) => r.numero === arrasto?.de)
  if (!continua) arrasto = pedido.juntar === undefined ? null : { juntar: pedido.juntar, de: sobre }
  const { gesto } = pedido
  if (gesto?.tipo === 'mudarPlanta' && arrasto?.era?.virou === gesto.id) pedido.gesto = { ...gesto, id: arrasto.era.id }
  const conta: PedidoDoConstrutor = {
    numero: contador,
    construtor: {
      ...populacao,
      ...(naTela === undefined ? { abre: { mapa: JSON.stringify(map), revisao: sobre } } : {}),
      ...(pedido.gesto === null ? {} : { faz: { gesto: pedido.gesto, sobre, de: arrasto?.de ?? sobre, revisao: contador } }),
    },
  }
  enviar(conta)
}

function enviar(conta: PedidoDoConstrutor): void {
  if (mandarAoFio(conta)) return
  daPagina ??= criarAtendente()
  receber(daPagina(conta))
}

function acabar(): void {
  emCurso = null
  andar()
}

function andar(): void {
  if (emCurso === null) {
    emCurso = fila.shift() ?? null
    if (emCurso !== null) {
      mostrarAFila()
      mandar(emCurso)
      return
    }
  }
  mostrarAFila()
}

function dizer(frase: string, onde: VoltaDoConstrutor['construtor']['fez'] | null = null): void {
  useConstrutorStore.setState({ recado: { frase, onde: onde?.como === 'recusado' ? onde.onde : null } })
}

function receber({ numero, construtor: { aberta, gente, fez } }: VoltaDoConstrutor): void {
  const pedido = emCurso
  // O mapa lido vale mesmo se o gesto que o pediu já foi trocado por outro: mas só para o mapa de quem pediu.
  if (pedido === null || pedido.numero !== numero) return
  if (aberta !== undefined) guardar({ numero: aberta.revisao, map: pedido.base, dados: aberta.dados, donos: aberta.donos })
  const { map } = useMapStore.getState()
  if (map.id !== pedido.cena) {
    if (pedido.gesto !== null) dizer(AVISO_DA_CENA_TROCADA)
    acabar()
    return
  }
  if (fez.como === 'perdida') revisoes = []
  if (fez.como === 'perdida' || !mesmoMapa(map, pedido.base)) {
    mandar(pedido)
    return
  }
  if (fez.como === 'recusado') dizer(fez.frase, fez)
  else if (fez.como === 'feito') aplicar(pedido, fez)
  if (gente !== undefined) revisoes = revisoes.map((r) => (r.numero === gente.revisao ? { ...r, gente: gente.conta } : r))
  acabar()
}

function aplicar(pedido: Pedido, { remendo, revisao, ficou, dados: relidos, donos, aviso }: Extract<VoltaDoConstrutor['construtor']['fez'], { como: 'feito' }>): void {
  if (remendo !== null) {
    let posto: MapData | null = null
    const entrou = useMapStore.getState().porDoConstrutor((m) => {
      const remendado = comALuzDoFarol(m, comAsLojasNaPorta(m, mapaRemendado(m, remendo)))
      posto = pedido.junto?.(remendado) ?? remendado
      return posto
    }, pedido.juntar)
    if (!entrou) {
      dizer(TRANCADA)
      return
    }
    const { map } = useMapStore.getState()
    // Tirar uma árvore do lugar não toca nos registros: continuam os que a leitura deu.
    const doMapa = map.cidade?.construtor
    const dados = relidos !== undefined ? relidos : doMapa === undefined || doMapa === pedido.base.cidade?.construtor ? revisaoDe(pedido.base)?.dados : doMapa.dados
    // O passo do meio de um arrasto não volta em Ctrl+Z nenhum.
    const passado = revisaoDe(pedido.base)?.numero
    if (arrasto !== null && arrasto.juntar === pedido.juntar && passado !== arrasto.de) revisoes = revisoes.filter((r) => r.numero !== passado)
    // Se a store mexeu em mais alguma coisa no mesmo passo, o atendente não tem este mapa: o próximo gesto o lê de novo.
    if (posto !== null && mesmoMapa(map, posto) && dados !== undefined) guardar({ numero: revisao, map, dados, donos: donos ?? revisaoDe(pedido.base)?.donos ?? [] })
  }
  const [planta] = ficou
  if (arrasto !== null && arrasto.juntar === pedido.juntar && pedido.gesto?.tipo === 'mudarPlanta' && ehDoLugar(pedido.gesto.id) && planta !== undefined) arrasto.era = { id: pedido.gesto.id, virou: planta.id }
  useConstrutorStore.setState({ recado: aviso === undefined ? null : { frase: aviso, onde: null } })
  if (pedido.gesto === undefined || !NAO_MUDAM_A_ESCOLHA.has(pedido.gesto.tipo)) useConstrutorStore.getState().escolher(ficou)
  pedido.aoEntrar?.()
}

/**
 * Lê a cidade do mapa no worker, antes do primeiro gesto. A tela chama ao abrir a ferramenta, e de novo quando a População muda: aí, com o mapa
 * já lido, só a gente se conta outra vez.
 */
export function acordarOConstrutor(): void {
  const { map } = useMapStore.getState()
  fila.push({ gesto: null, juntar: undefined, cena: map.id, numero: 0, base: map })
  andar()
}

export function fazerNoConstrutor(gesto: GestoDoConstrutor, { juntar, junto, aoEntrar }: JeitoDoPedido = {}): void {
  const { map } = useMapStore.getState()
  if (juntar !== undefined) {
    fila = fila.filter((p) => p.juntar !== juntar)
    if (emCurso?.juntar === juntar) emCurso = null
  }
  fila.push({ gesto, juntar, junto, aoEntrar, cena: map.id, numero: 0, base: map })
  andar()
}

let arrastos = 0
/** Um nome novo para cada vez que a mão desce: dois arrastos da mesma régua são dois Ctrl+Z. */
export function novoArrasto(): string {
  arrastos += 1
  return `construtor-${arrastos}`
}

/** A seleção sem o que um Ctrl+Z levou. */
export function selecaoQueExiste(): ReturnType<typeof soOsQueExistem> {
  const { itens } = useConstrutorStore.getState().selecao
  const { map } = useMapStore.getState()
  const dados = dadosDoConstrutor(map)
  return dados === null ? itens : soOsQueExistem(olharDe(dados, plantasDoLugar(map.cidade, map)), itens)
}

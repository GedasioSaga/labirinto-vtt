/**
 * O QUE ESTÁ EM CIMA DE UM MÓVEL (22/12/2026, item 15; `Prop.emCima`): o que anda junto com ele e o que sai junto do
 * recorte. Pura. Conta o que o mestre vê em cima: a peça marcada (`emCima`) e a que por tipo já fica em cima (o prato, a
 * vela), com o centro na pegada girada do móvel, no mesmo piso. Sem id guardado: apagar a mesa não deixa referência
 * pendurada, e nenhum id de móvel secreto vai ao jogador.
 */
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { ehMobiliaDeDestrocos } from '../../lib/conteudoDoObjeto'
import { ficaEmCima, moraNoChao } from '../../lib/doMobilia/catalogo'
import { canInteract } from '../../lib/itemTransform'
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import { propSamplePoints } from '../../lib/nevoa/amostras'
import { boxRings, inAnyRing } from '../../lib/nevoa/caixas'
import { faseDasZonasOcultas } from '../../lib/nevoa/faseDasZonasOcultas'
import { secretRoomsOf } from '../../lib/nevoa/salaSecreta'
import type { SelectionItem } from '../../lib/selectionModel'
import type { MapData, Prop, RegionPoint, TipoMobilia } from '../../types/map'

const pisoDe = (p: { readonly piso?: number }): number => p.piso ?? 0

/** Folga de conta, em px. */
const EPS = 1e-6

/** O centro da peça cai na pegada girada do móvel. */
function centroNaPegada(peca: Pick<Prop, 'x' | 'y'>, movel: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>): boolean {
  const a = (-(movel.rotation ?? 0) * Math.PI) / 180
  const dx = peca.x - movel.x
  const dy = peca.y - movel.y
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= movel.width / 2 + EPS && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= movel.height / 2 + EPS
}

/** Os tablados: moram no chão, por baixo de tudo, mas o que está em cima é deles (os tambores no palco da festa, 30/12/2026). */
const TABLADOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['palcoDeBardo'])
const ehTablado = ({ mobilia }: Prop): boolean => mobilia !== undefined && TABLADOS.has(mobilia)

/** O objeto segura coisas em cima: não é de chão, não é um prédio inteiro nem está, ele mesmo, em cima de outro. */
const segura = (p: Prop): boolean => !ficaEmCima(p) && (!moraNoChao(p) || ehTablado(p)) && !ehConstrucao(p.mobilia)

/** A peça está em cima deste móvel. O prato da mesa que está no palco é da mesa: o tablado só segura o que não tem outro móvel embaixo. */
function estaNele(peca: Prop, movel: Prop, props: readonly Prop[]): boolean {
  if (pisoDe(movel) !== pisoDe(peca) || !centroNaPegada(peca, movel)) return false
  return !ehTablado(movel) || !props.some((p) => p.id !== peca.id && !ehTablado(p) && segura(p) && pisoDe(p) === pisoDe(peca) && centroNaPegada(peca, p))
}

/** O móvel em que cada peça marcada `emCima` está, pelo id dela: o mais de cima da pilha, no mesmo piso. */
export function movelDeCadaCoisa(props: readonly Prop[], quais: (peca: Prop) => boolean): ReadonlyMap<string, Prop> {
  const donos = new Map<string, Prop>()
  const coisas = props.filter((p) => p.emCima === true && quais(p))
  if (coisas.length === 0) return donos
  const queSeguram = props.filter(segura)
  const moveis = [...queSeguram.filter(ehTablado), ...queSeguram.filter((p) => !ehTablado(p))]
  for (const p of coisas) for (const m of moveis) if (pisoDe(m) === pisoDe(p) && centroNaPegada(p, m)) donos.set(p.id, m)
  return donos
}

/**
 * Os ids pedidos mais os das peças de cima com o centro na pegada de um deles, no mesmo piso. O vaso entre duas mesas
 * coladas é da mesa em que o centro dele cai; o que está em cima do tapete não anda com ele.
 */
export function comOsDeCima(map: Pick<MapData, 'props'>, ids: readonly string[]): readonly string[] {
  const pedidos = new Set(ids)
  const moveis = map.props.filter((p) => pedidos.has(p.id) && segura(p))
  if (moveis.length === 0) return ids
  const juntos = map.props.filter((p) => !pedidos.has(p.id) && ficaEmCima(p) && moveis.some((m) => estaNele(p, m, map.props)))
  return juntos.length === 0 ? ids : [...ids, ...juntos.map((p) => p.id)]
}

/**
 * O que está em cima dos objetos escolhidos sem ter sido escolhido: anda com eles. O móvel travado não anda, e o que está
 * nele também fica.
 */
export function emCimaDosEscolhidos(map: Pick<MapData, 'props'>, escolhidos: readonly string[]): readonly string[] {
  const ids = new Set(escolhidos)
  const andam = map.props.filter((p) => ids.has(p.id) && canInteract(p)).map((p) => p.id)
  return comOsDeCima(map, andam).filter((id) => !ids.has(id))
}

/** A seleção com o que está em cima dos objetos dela, no fim: copiar, duplicar e recortar a mesa levam o que é dela. */
export function selecaoComOsDeCima(map: Pick<MapData, 'props'>, selecao: readonly SelectionItem[]): readonly SelectionItem[] {
  const ids = selecao.flatMap((item) => (item.kind === 'prop' ? [item.id] : []))
  const juntos = comOsDeCima(map, ids).slice(ids.length)
  return juntos.length === 0 ? selecao : [...selecao, ...juntos.map((id): SelectionItem => ({ kind: 'prop', id }))]
}

/**
 * Depois de um passo que moveu objetos cada um para um lado (alinhar, distribuir): o que estava em cima de cada um anda o
 * mesmo tanto que ele. O que o mestre escolheu junto já andou por conta própria e fica como está.
 */
export function levarOsDeCima<M extends Pick<MapData, 'props'>>(antes: M, depois: M, escolhidos: readonly string[]): M {
  const ids = new Set(escolhidos)
  const lugar = new Map(depois.props.map((p) => [p.id, p]))
  const passos = new Map<string, { readonly dx: number; readonly dy: number }>()
  for (const movel of antes.props) {
    const agora = ids.has(movel.id) ? lugar.get(movel.id) : undefined
    if (agora === undefined || (agora.x === movel.x && agora.y === movel.y)) continue
    for (const id of comOsDeCima(antes, [movel.id])) if (!ids.has(id)) passos.set(id, { dx: agora.x - movel.x, dy: agora.y - movel.y })
  }
  if (passos.size === 0) return depois
  return {
    ...depois,
    props: depois.props.map((p) => {
      const passo = passos.get(p.id)
      return passo === undefined ? p : { ...p, x: p.x + passo.dx, y: p.y + passo.dy }
    }),
  }
}

/** Metade do que a peça ocupa em cada eixo do móvel, com o giro dela em relação a ele. */
function meiosNoEixo(peca: Prop, movel: Prop): { readonly x: number; readonly y: number } {
  const a = (((peca.rotation ?? 0) - (movel.rotation ?? 0)) * Math.PI) / 180
  const cos = Math.abs(Math.cos(a))
  const sen = Math.abs(Math.sin(a))
  return { x: (peca.width * cos + peca.height * sen) / 2, y: (peca.width * sen + peca.height * cos) / 2 }
}

/**
 * Os objetos com o móvel já no tamanho novo e o que estava em cima dele espalhado na mesma proporção, sem passar da beira:
 * encolher a mesa não deixa o prato pendurado para fora. A coisa não muda de tamanho aqui; a que ficou maior que o móvel
 * vai para o meio. `deAntes`: os objetos do começo do gesto, como em `giradoComOsDeCima`.
 *
 * O barril que vira cacos (e volta) muda de tamanho sem ser esticado: o que está em cima fica no lugar, só para dentro da
 * beira. Quebrar não mexe em nada em cima, e encolher na proporção a cada "Fechar e repor" levava o prato para o meio.
 */
export function noTamanhoComOsDeCima(props: Prop[], id: string, deAntes: Prop[]): Prop[] {
  const antes = deAntes.find((p) => p.id === id)
  const agora = props.find((p) => p.id === id)
  if (antes === undefined || agora === undefined) return props
  const ids = new Set(comOsDeCima({ props: deAntes }, [id]).slice(1))
  if (ids.size === 0) return props
  const juntos = new Map(deAntes.filter((p) => ids.has(p.id)).map((p) => [p.id, p]))
  const viraCacos = ehMobiliaDeDestrocos(antes.mobilia) !== ehMobiliaDeDestrocos(agora.mobilia)
  const [porX, porY] = viraCacos ? [1, 1] : [agora.width / antes.width, agora.height / antes.height]
  const a = ((antes.rotation ?? 0) * Math.PI) / 180
  const noEixo = (v: number, meia: number): number => (meia <= 0 ? 0 : Math.min(meia, Math.max(-meia, v)))
  return props.map((p) => {
    const de = juntos.get(p.id)
    if (de === undefined) return p
    const dx = de.x - antes.x
    const dy = de.y - antes.y
    // O tamanho de agora: na edição em massa a coisa pode ter mudado no mesmo passo.
    const meios = meiosNoEixo(p, antes)
    const u = noEixo((dx * Math.cos(a) + dy * Math.sin(a)) * porX, agora.width / 2 - meios.x)
    const v = noEixo((-dx * Math.sin(a) + dy * Math.cos(a)) * porY, agora.height / 2 - meios.y)
    return { ...p, x: agora.x + u * Math.cos(a) - v * Math.sin(a), y: agora.y + u * Math.sin(a) + v * Math.cos(a) }
  })
}

/**
 * A peça está em cima de um móvel que a jogadora não recebe? O recorte a tira junto (e a luz dela): sozinha no ar, ela
 * denunciaria a mesa. Na dúvida (o centro cai num à vista e num escondido), esconde.
 *
 * O móvel escondido ou secreto conta sempre; o mostrado de novo guarda `secret: false` e não conta. `ficaDeFora` diz do que
 * o recorte tira por outro motivo: a camada que os jogadores não veem, a sala secreta, o teto fechado, a zona oculta.
 */
export function emCimaDeEscondido(peca: Prop, props: readonly Prop[], ficaDeFora: (movel: Prop) => boolean = () => false): boolean {
  if (!ficaEmCima(peca)) return false
  return props.some((m) => m.id !== peca.id && segura(m) && estaNele(peca, m, props) && (m.hidden === true || m.secret === true || ficaDeFora(m)))
}

const NENHUMA: ReadonlySet<string> = new Set()

/** O ponto não chega a jogador nenhum: está numa sala secreta que ninguém achou ou numa zona oculta, fora do que o pincel revelou. */
function lugarFechado(map: MapData, piso: number, descobertas: ReadonlySet<string>): (p: RegionPoint) => boolean {
  const salas = boxRings(secretRoomsOf(map).filter((r) => pisoDe(r) === piso && !descobertas.has(r.id)).map((r) => r.points))
  const soDoPiso = { ...map, concealZones: (map.concealZones ?? []).filter((zona) => pisoDe(zona) === piso) }
  const { inConcealZone } = faseDasZonasOcultas({ map: soDoPiso, revealedToPlayer: (id) => descobertas.has(id) })
  return (p) => inAnyRing(salas, p) || inConcealZone(p)
}

/** O que esconde a peça dos jogadores, com o móvel de baixo na conta. */
interface OQueEsconde {
  /** O móvel de baixo, por ele mesmo: secreto, oculto ou numa camada que os jogadores não veem. */
  readonly oMovel: boolean
  /** O lugar do móvel: uma ponta dele numa sala secreta ou zona oculta (`lugarFechado`). */
  readonly oLugarDoMovel: boolean
  /** O lugar da própria peça: sozinha ali, ela continua fora da vista. */
  readonly oLugarDela: boolean
}

function oQueEsconde(map: MapData, peca: Prop, descobertas: ReadonlySet<string>): OQueEsconde {
  const camadas = contextoDeCamadas(map)
  const fechado = lugarFechado(map, pisoDe(peca), descobertas)
  return {
    oMovel: emCimaDeEscondido(peca, map.props, (movel) => !camadas.jogadorVeItem('objeto', movel)),
    oLugarDoMovel: emCimaDeEscondido(peca, map.props, (movel) => propSamplePoints(movel).some(fechado)),
    oLugarDela: propSamplePoints(peca).some(fechado),
  }
}

/**
 * Tirada de cima do móvel, a peça apareceria para os jogadores no ponto em que está? Vale para o item que vira pino
 * (`lib/itemNoMapa.ts`). Dentro de uma sala secreta inteira, não: a sala a esconde, e revelada a sala ela tem de aparecer.
 */
export function soOMovelEsconde(map: MapData, peca: Prop, descobertas: ReadonlySet<string> = NENHUMA): boolean {
  const esconde = oQueEsconde(map, peca, descobertas)
  return esconde.oMovel || (esconde.oLugarDoMovel && !lugarFechado(map, pisoDe(peca), descobertas)(peca))
}

/**
 * Depois de tirar ou trocar os móveis `mexidos`: o que nenhum jogador recebia por estar em cima de um deles, e agora
 * apareceria sozinho no ar, passa a secreto. Vale para o travado que ficou quando a mesa secreta saiu, para o que o mestre
 * pôs na mesa que virou tapete, para o próprio prato trocado por cadeira e para o prato da mesa com só a ponta na sala
 * secreta (23/12/2026). Nada a esconder = o mesmo `depois`.
 *
 * O prato que o LUGAR dele já esconde fica como está: a mesa inteira na sala secreta sai, e o prato aparece quando a sala
 * for revelada. `descobertas`: as salas secretas que algum jogador já achou (`OQueAMesaViu`), que não escondiam dele.
 */
export function comOSegredoDeBaixo<M extends MapData>(antes: M, depois: M, mexidos: readonly string[], descobertas: ReadonlySet<string> = NENHUMA): M {
  if (mexidos.length === 0) return depois
  const perto = new Set(comOsDeCima(antes, mexidos))
  const eram = new Map(antes.props.filter((p) => perto.has(p.id)).map((p) => [p.id, p]))
  const apareceria = (p: Prop): boolean => {
    const era = eram.get(p.id)
    if (era === undefined || p.secret === true) return false
    const [antesDela, agora] = [oQueEsconde(antes, era, descobertas), oQueEsconde(depois, p, descobertas)]
    return (antesDela.oMovel && !agora.oMovel) || (antesDela.oLugarDoMovel && !agora.oLugarDoMovel && !agora.oLugarDela)
  }
  const segredos = new Set(depois.props.filter(apareceria).map((p) => p.id))
  return segredos.size === 0 ? depois : { ...depois, props: depois.props.map((p) => (segredos.has(p.id) ? { ...p, secret: true } : p)) }
}

/**
 * Depois de trocar o móvel `id` por outro no mesmo lugar (o tipo, a vista, a versão, a forma, o tamanho, "Fechar e repor"):
 * o que está em cima dele vai para dentro da pegada nova, e o móvel que já não segura nada não deixa segredo no ar.
 */
export function trocadoComOsDeCima<M extends MapData>(antes: M, depois: M, id: string, descobertas: ReadonlySet<string> = NENHUMA): M {
  const era = antes.props.find((p) => p.id === id)
  const agora = depois.props.find((p) => p.id === id)
  if (era === undefined || agora === undefined) return depois
  const mudouDeTamanho = era.width !== agora.width || era.height !== agora.height
  const juntos = mudouDeTamanho && segura(agora) ? { ...depois, props: noTamanhoComOsDeCima(depois.props, id, antes.props) } : depois
  return comOSegredoDeBaixo(antes, juntos, [id], descobertas)
}

/**
 * Os objetos com o móvel girado para `rotation` e o que está em cima dele junto, em volta do mesmo centro: girar a mesa
 * não deixa o prato no ar. Ausente = sem giro. Mesmo giro ou objeto que sumiu: a lista que entrou.
 *
 * `deAntes`: no giro ao vivo, os objetos do começo do gesto. Quem vai junto e o lugar de cada um saem dele: decidido a
 * cada quadro, a mesa que passa por cima do vaso da vizinha o levaria, e o Esc não o devolveria ao lugar.
 */
export function giradoComOsDeCima(props: Prop[], id: string, rotation: number | undefined, deAntes: Prop[] = props): Prop[] {
  const movel = deAntes.find((p) => p.id === id)
  const agora = props.find((p) => p.id === id)
  if (movel === undefined || agora === undefined || agora.rotation === rotation) return props
  const graus = (rotation ?? 0) - (movel.rotation ?? 0)
  const a = (graus * Math.PI) / 180
  const ids = new Set(comOsDeCima({ props: deAntes }, [id]))
  const juntos = new Map(deAntes.filter((p) => ids.has(p.id)).map((p) => [p.id, p]))
  const comGiro = (p: Prop, giro: number | undefined): Prop => {
    const { rotation: _antes, ...semGiro } = p
    return giro === undefined ? semGiro : { ...p, rotation: giro }
  }
  return props.map((p) => {
    if (p.id === id) return comGiro(p, rotation)
    const antes = juntos.get(p.id)
    if (antes === undefined) return p
    // De volta ao giro do começo: o lugar exato, sem o resto da conta.
    if (graus === 0) return { ...comGiro(p, antes.rotation), x: antes.x, y: antes.y }
    const dx = antes.x - movel.x
    const dy = antes.y - movel.y
    const giro = ((((antes.rotation ?? 0) + graus) % 360) + 360) % 360
    return { ...comGiro(p, giro === 0 ? undefined : giro), x: movel.x + dx * Math.cos(a) - dy * Math.sin(a), y: movel.y + dx * Math.sin(a) + dy * Math.cos(a) }
  })
}

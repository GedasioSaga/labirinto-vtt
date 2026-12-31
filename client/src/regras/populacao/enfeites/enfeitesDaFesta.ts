import { mulberry32, sementeDoTexto } from '../../../lib/dados3d/acaso'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { lugarDaZona } from '../../../lib/vida/gente/pedaco'
import { dentroDaSala, type SalaDaVida } from '../../../lib/vida/sala'
import type { MapData, Prop, SomDoObjeto } from '../../../types/map'
import { type ArrumacaoGuardada, type EnfeitesPedidos, type FestaNoLugar, type LugarDaPeca, PAPEIS_DA_FESTA, type PapelNaFesta } from '../../../types/mapa/festaNoMapa'
import { type EnfeitesDaFesta, LIMITES_DOS_ENFEITES } from '../../../types/populacao'
import { comGuardadas, guardadaDe, temOLugar } from '../arrumacaoGuardada'
import type { EnfeitesNaCena } from '../eventosNaCena'
import { pontoNaPintura } from '../rua/mancha'
import { areaDaRua, ruaViva } from '../rua/ruaViva'
import { comAPracaDaFesta } from './pracaDaFesta'
import { type EnfeitesQueFaltam, type PecaDaFesta, pecasNovas } from './lugaresDosEnfeites'
import { comAMusicaPassada, pecaDaMusica } from './musicaDaFesta'

/*
 * OS ENFEITES DA FESTA (30/12/2026): com a festa ligada e a chave dos enfeites, os lugares da zona dela ganham o palco, a roda e os varais; na
 * hora em que ela acaba, eles saem. São objetos de verdade do mapa, como as bancas da feira, e `MapData.festaNoMapa` guarda quais são e o que
 * o cartão pedia. O mestre arruma a festa à mão e nada disso se perde: mudar uma escolha no cartão refaz só o que mudou, a peça desligada e
 * ligada volta para onde estava, o que ele apagou não volta, e a festa que acaba guarda a arrumação dela (`arrumacaoGuardada.ts`). Só `arrumadaDeNovo` sorteia tudo outra vez.
 *
 * Puro: quem aplica nas cenas, fora do Ctrl+Z, é `stores/bancasDaFeira.ts`. A mudança roda também nos mapas do Ctrl+Z, e cada um responde por si.
 */

const pedidosDe = ({ palco, roda, bandeirinhas, lanternas, musicos }: EnfeitesDaFesta): EnfeitesPedidos => ({ palco, roda, bandeirinhas, lanternas, musicos })
const mesmaMusica = (a: SomDoObjeto | undefined, b: SomDoObjeto | undefined): boolean => JSON.stringify(a) === JSON.stringify(b)
const mesmosPedidos = (a: EnfeitesPedidos, b: EnfeitesPedidos): boolean =>
  a.palco === b.palco && a.roda === b.roda && a.bandeirinhas === b.bandeirinhas && a.lanternas === b.lanternas && a.musicos === b.musicos

/** O que o cartão pede e o lugar não tem. O que o mestre apagou segue no registro, e por isso não falta: só falta o que não coube. */
function oQueFalta(pecas: FestaNoLugar['pecas'], pedidas: EnfeitesPedidos): EnfeitesQueFaltam {
  const quantas = (papel: PapelNaFesta): number => pecas.filter((p) => p.papel === papel).length
  return {
    palco: pedidas.palco && quantas('palco') === 0,
    roda: quantas('roda') === 0 ? pedidas.roda : 'nada',
    bandeirinhas: Math.max(0, pedidas.bandeirinhas - quantas('bandeirinhas')),
    lanternas: Math.max(0, pedidas.lanternas - quantas('lanternas')),
  }
}

/** A área da festa neste lugar: a pergunta barata, que vale em cada mapa do Ctrl+Z. */
const ehDaFesta = (map: MapData, sala: string, zona: string | null): boolean => zona !== null && temOLugar(map, sala) && map.gente?.some((a) => a.sala === sala && a.zona === zona) === true

/** O tamanho do lugar, em casas: a festa que não cabe em todos fica nos maiores. */
function casasDoLugar(map: MapData, id: string): number {
  const points = map.regions.find((r) => r.id === id)?.points
  if (points === undefined) return ruaViva(map, id)?.quantas ?? 0
  return Math.abs(points.reduce((soma, p, i) => { const q = points[(i + 1) % points.length] ?? p; return soma + p.x * q.y - q.x * p.y }, 0)) / 2 / map.grid ** 2
}

/** Os lugares que ganham enfeites: até `LIMITES_DOS_ENFEITES.lugares`, os que já têm antes dos outros. */
function lugaresDaFesta(map: MapData, salas: readonly string[]): readonly string[] {
  if (salas.length <= LIMITES_DOS_ENFEITES.lugares) return salas
  const tem = (id: string): number => (map.festaNoMapa?.some((f) => f.sala === id) === true ? 1 : 0)
  return [...salas].sort((a, b) => tem(b) - tem(a) || casasDoLugar(map, b) - casasDoLugar(map, a)).slice(0, LIMITES_DOS_ENFEITES.lugares)
}

/** A peça com a cor e a música do cartão. */
function vestida({ papel, prop }: PecaDaFesta, { cor, musica }: Pick<EnfeitesDaFesta, 'cor' | 'musica'>, daMusica: boolean): PecaDaFesta {
  if (papel === 'lanternas') return { papel, prop: { ...prop, luz: { ...prop.luz, cor } } }
  return daMusica ? { papel, prop: { ...prop, som: { ...musica } } } : { papel, prop }
}

function calada(prop: Prop): Prop {
  const { som: _calou, ...resto } = prop
  return resto
}

/** O que muda num lugar que já tem a festa. */
interface Acerto {
  readonly sala: string
  readonly saem: readonly string[]
  readonly entram: readonly PecaDaFesta[]
  readonly pedidas: EnfeitesPedidos
  readonly cor: string
  readonly musica: SomDoObjeto
  /** A chave de limpar o lugar foi ligada no meio da festa. Desligada, ela vale para a próxima. */
  readonly limpa?: true
  readonly sairam: LugarDaPeca[]
}

/** O que muda nos enfeites de uma cena. */
export interface MudancaDosEnfeites {
  readonly tira: readonly string[]
  /** `volta` = o que o lugar guardava da última festa; `null` = peças novas. */
  readonly poe: readonly { readonly festa: FestaNoLugar; readonly props: readonly Prop[]; readonly volta: ArrumacaoGuardada | null }[]
  readonly acerta: readonly Acerto[]
}

function sorteDo({ sala, vez = 0 }: Pick<FestaNoLugar, 'sala' | 'vez'>, quantas: number): () => number {
  return mulberry32(sementeDoTexto(`festa|${sala}|${vez}|${quantas}`))
}

/** O lugar da festa, ou só o pedaço dele que é da zona dela. */
const ondeEla = (map: MapData, sala: string, zona: string): SalaDaVida | null => lugarDaZona(map, sala, (a) => a.zona === zona)

/** A festa nova do lugar, com tudo o que couber. */
function festaNova(map: MapData, sala: string, { enfeites, zona }: EnfeitesNaCena, vez: number, novoId: () => string): { festa: FestaNoLugar; props: Prop[] } {
  const [lugar, pedidas] = [ondeEla(map, sala, zona), pedidosDe(enfeites)]
  const pecas = lugar === null ? [] : pecasNovas(map, lugar, pedidas, [], sorteDo({ sala, vez }, 0), novoId, { limpa: enfeites.limpa })
  const festa: FestaNoLugar = { sala, pecas: pecas.map(({ papel, prop }) => ({ papel, id: prop.id })), pedidas, cor: enfeites.cor, musica: enfeites.musica, ...(enfeites.limpa === true ? { limpa: true as const } : {}), ...(vez === 0 ? {} : { vez }) } // as const: a marca só existe ligada
  const comMusica = pecaDaMusica(festa, pecas.map((p) => p.prop))?.id
  return { festa, props: pecas.map((p) => vestida(p, enfeites, p.prop.id === comMusica).prop) }
}

/** As peças da festa que estão no mapa, na ordem do registro. */
function pecasDe(map: MapData, festa: FestaNoLugar): PecaDaFesta[] {
  const props = new Map(map.props.map((p) => [p.id, p] as const))
  return festa.pecas.flatMap(({ papel, id }) => {
    const prop = props.get(id)
    return prop === undefined ? [] : [{ papel, prop }]
  })
}

/** Onde estão estas peças da festa, para voltarem. Os tambores vão com o palco. */
const lugaresDe = (pecas: readonly PecaDaFesta[]): LugarDaPeca[] =>
  pecas.flatMap(({ papel, prop: { x, y, rotation = 0, width } }) => (papel === 'tambores' ? [] : [{ papel, x, y, giro: rotation, largura: width }]))

/** Os lugares que ainda esperam a peça deles: nunca mais do que as que faltam para o máximo de cada uma. */
function osQueEsperam(lugares: readonly LugarDaPeca[], entram: readonly PecaDaFesta[], pecas: FestaNoLugar['pecas']): LugarDaPeca[] {
  const cabem = new Map(PAPEIS_DA_FESTA.map((papel) => [papel, (papel === 'palco' || papel === 'roda' ? 1 : LIMITES_DOS_ENFEITES.varais) - [...pecas, ...entram].filter((p) => p.papel === papel).length]))
  return lugares.filter(({ papel, x, y }) => {
    const resta = cabem.get(papel) ?? 0
    if (resta <= 0 || entram.some((p) => p.papel === papel && p.prop.x === x && p.prop.y === y)) return false
    cabem.set(papel, resta - 1)
    return true
  })
}

/** O que falta e o que sobra neste lugar para a festa ser a do cartão; `null` = nada. */
function acertoDe(map: MapData, festa: FestaNoLugar, { enfeites, zona }: EnfeitesNaCena, novoId: () => string): Acerto | null {
  const [antes, pedidas] = [festa.pedidas, pedidosDe(enfeites)]
  const passaALimpar = enfeites.limpa === true && festa.limpa !== true
  const mudou = passaALimpar || !mesmosPedidos(antes, pedidas)
  if (!mudou && festa.cor === enfeites.cor && mesmaMusica(festa.musica, enfeites.musica)) return null
  const com = (papel: PapelNaFesta): string[] => festa.pecas.filter((p) => p.papel === papel).map((p) => p.id)
  const saem = [
    ...(antes.palco && !pedidas.palco ? [...com('palco'), ...com('tambores')] : []),
    ...(antes.roda !== pedidas.roda ? com('roda') : []),
    // O que sobra são os últimos. O apagado à mão conta: 3 com um apagado, pedindo 2, deixa os dois primeiros.
    ...(['bandeirinhas', 'lanternas'] as const).flatMap((papel) => (pedidas[papel] < antes[papel] ? com(papel).slice(pedidas[papel]) : [])),
  ]
  const semEles = saem.length === 0 ? map : { ...map, props: map.props.filter((p) => !saem.includes(p.id)) }
  const lugar = mudou ? ondeEla(semEles, festa.sala, zona) : null
  const ficam = festa.pecas.filter((p) => !saem.includes(p.id))
  const quer = oQueFalta(ficam, pedidas)
  // Só se procura lugar para a peça da escolha que mudou; a praça que passa a se abrir dá outra chance a todas as que não couberam.
  const faltam: EnfeitesQueFaltam = passaALimpar ? quer : {
    palco: quer.palco && !antes.palco,
    roda: antes.roda === pedidas.roda ? 'nada' : quer.roda,
    bandeirinhas: pedidas.bandeirinhas > antes.bandeirinhas ? quer.bandeirinhas : 0,
    lanternas: pedidas.lanternas > antes.lanternas ? quer.lanternas : 0,
  }
  const estavam = [...lugaresDe(pecasDe(map, festa).filter((p) => saem.includes(p.prop.id))), ...(festa.sairam ?? [])]
  const entram = lugar === null ? [] : pecasNovas(semEles, lugar, faltam, pecasDe(semEles, festa), sorteDo(festa, festa.pecas.length + saem.length), novoId, { limpa: passaALimpar || festa.limpa, estavam })
  return { sala: festa.sala, saem, entram: entram.map((p) => vestida(p, enfeites, false)), pedidas, cor: enfeites.cor, musica: enfeites.musica, sairam: osQueEsperam(estavam, entram, ficam), ...(passaALimpar ? { limpa: true as const } : {}) } // as const: a marca só existe ligada
}

/** A arrumação guardada, pronta para voltar: a peça que ficou fora do lugar (a parede mudou) dá a vez a uma nova, onde couber, e a que não coube tenta de novo. */
function festaQueVolta(map: MapData, { festa, props }: Extract<ArrumacaoGuardada, { evento: 'festa' }>, { enfeites, zona }: EnfeitesNaCena, novoId: () => string): { festa: FestaNoLugar; props: Prop[] } {
  const lugar = ondeEla(map, festa.sala, zona)
  const ficam = lugar === null ? props : props.filter((p) => pisoDe(p) === lugar.piso && dentroDaSala(lugar, p))
  if (lugar === null) return { festa, props }
  const fora = new Set(props.filter((p) => !ficam.includes(p)).map((p) => p.id))
  const semElas = { ...festa, pecas: festa.pecas.filter((p) => !fora.has(p.id)) }
  const comElas = { ...map, props: [...map.props, ...ficam] }
  const novas = pecasNovas(comElas, lugar, oQueFalta(semElas.pecas, festa.pedidas), pecasDe(comElas, semElas), sorteDo(festa, fora.size), novoId, { limpa: festa.limpa, estavam: festa.sairam })
  if (fora.size + novas.length === 0) return { festa, props }
  const chegam = novas.map(({ papel, prop }) => ({ papel, id: prop.id }))
  const agora = { ...semElas, pecas: [...semElas.pecas, ...chegam] }
  const [tocava, toca] = [pecaDaMusica(festa, ficam), pecaDaMusica(agora, [...ficam, ...novas.map((p) => p.prop)])]
  // Coube um palco que não cabia: a música da roda vai para ele como estava, e a roda se cala.
  const passa = tocava?.som !== undefined && toca?.id !== tocava.id
  const juntas = [...ficam.map((p) => (passa && p === tocava ? calada(p) : p)), ...novas.map((p) => vestida(p, enfeites, !passa && p.prop.id === toca?.id).prop)]
  return { festa: agora, props: comAMusicaPassada({ pecas: [...festa.pecas, ...chegam] }, props, juntas) }
}

/** O que falta para a cena ter os enfeites que a festa quer agora (`null` = nenhum); `null` = nada a mudar. */
export function enfeitesQueFaltam(map: MapData, querem: EnfeitesNaCena | null, novoId: () => string): MudancaDosEnfeites | null {
  const postas = map.festaNoMapa ?? []
  if (postas.length === 0 && querem === null) return null
  const salas = querem === null ? [] : lugaresDaFesta(map, querem.salas)
  const tira = postas.filter((f) => !salas.includes(f.sala)).map((f) => f.sala)
  if (querem === null) return tira.length === 0 ? null : { tira, poe: [], acerta: [] }
  const limpo = semAsFestasDe(map, new Set(tira))
  const acerta = postas.flatMap((f) => (salas.includes(f.sala) ? (acertoDe(limpo, f, querem, novoId) ?? []) : []))
  const poe = salas.filter((sala) => !postas.some((f) => f.sala === sala)).map((sala) => {
    const volta = guardadaDe(limpo, 'festa', sala)
    return volta === null ? { ...festaNova(limpo, sala, querem, 0, novoId), volta } : { ...festaQueVolta(limpo, volta, querem, novoId), volta }
  })
  return tira.length + acerta.length + poe.length === 0 ? null : { tira, poe, acerta }
}

function semAsFestasDe(map: MapData, salas: ReadonlySet<string>): MapData {
  const saem = (map.festaNoMapa ?? []).filter((f) => salas.has(f.sala))
  if (saem.length === 0) return map
  const ids = new Set(saem.flatMap((f) => f.pecas.map((p) => p.id)))
  const { festaNoMapa = [], ...resto } = map
  const ficam = festaNoMapa.filter((f) => !salas.has(f.sala))
  return { ...resto, props: map.props.filter((p) => !ids.has(p.id)), ...(ficam.length === 0 ? {} : { festaNoMapa: ficam }) }
}

/** O mapa com um lugar acertado: as peças que saem e entram, a cor e a música que mudaram no cartão. */
function comAcerto(map: MapData, festa: FestaNoLugar, { saem, entram, pedidas, cor, musica, limpa, sairam }: Acerto): { festa: FestaNoLugar; props: Prop[] } {
  const tem = new Set(festa.pecas.map((p) => p.id))
  const chegam = entram.filter((p) => !tem.has(p.prop.id))
  const { sairam: _antes, ...resto } = festa
  const agora: FestaNoLugar = { ...resto, pecas: [...festa.pecas.filter((p) => !saem.includes(p.id)), ...chegam.map(({ papel, prop }) => ({ papel, id: prop.id }))], pedidas, cor, musica, ...(limpa === undefined ? {} : { limpa }), ...(sairam.length === 0 ? {} : { sairam }) }
  const todas = [...map.props.filter((p) => !saem.includes(p.id)), ...chegam.map((p) => p.prop)]
  const [tocava, toca] = [pecaDaMusica(festa, map.props)?.id, pecaDaMusica(agora, todas)?.id]
  const mudouACor = festa.cor !== cor
  const mudouAMusica = tocava !== toca || !mesmaMusica(festa.musica, musica)
  const lanternas = new Set(agora.pecas.filter((p) => p.papel === 'lanternas').map((p) => p.id))
  const props = todas.map((p): Prop => {
    if (mudouACor && lanternas.has(p.id)) return { ...p, luz: { ...p.luz, cor } }
    if (!mudouAMusica || (p.id !== toca && p.id !== tocava)) return p
    return p.id === toca ? { ...p, som: { ...musica } } : calada(p)
  })
  return { festa: agora, props }
}

const limpaAPraca = ({ festaNoMapa = [] }: Pick<MapData, 'festaNoMapa'>): boolean => festaNoMapa.some((f) => f.limpa === true)

/**
 * O mapa com a mudança. Serve também aos mapas do Ctrl+Z: o que ainda tem a festa naquele lugar guarda as peças dele, onde estavam; o que não
 * tem o lugar na zona da festa (`zona`; `null` = não há festa) não ganha nada, e o que já tem a dele não a repete. Nada a mudar: o MESMO mapa.
 */
export function comMudancaDosEnfeites(map: MapData, { tira, poe, acerta }: MudancaDosEnfeites, zona: string | null): MapData {
  const saem = (map.festaNoMapa ?? []).filter((f) => tira.includes(f.sala))
  const guardadas = saem.flatMap((festa): ArrumacaoGuardada[] => (festa.pecas.length === 0 ? [] : [{ evento: 'festa', sala: festa.sala, festa, props: pecasDe(map, festa).map((p) => p.prop) }]))
  let agora = comGuardadas(semAsFestasDe(map, new Set(saem.map((f) => f.sala))), 'festa', guardadas, new Set())
  for (const acerto of acerta) {
    const festa = agora.festaNoMapa?.find((f) => f.sala === acerto.sala)
    if (festa === undefined) continue
    const feito = comAcerto(agora, festa, acerto)
    agora = { ...agora, props: feito.props, festaNoMapa: agora.festaNoMapa?.map((f) => (f === festa ? feito.festa : f)) }
  }
  const voltaram = new Set<string>()
  for (const { festa, props, volta } of poe) {
    const { sala } = festa
    if (!ehDaFesta(agora, sala, zona) || agora.festaNoMapa?.some((f) => f.sala === sala) === true) continue
    const daqui = guardadaDe(agora, 'festa', sala)
    const dele = daqui !== null && daqui !== volta ? daqui : null
    // Num mapa do Ctrl+Z a rua pode ter outra pintura: a peça que cairia fora dela não entra.
    const rua = areaDaRua(agora, sala)
    const cabem = dele?.props ?? (rua === null ? props : props.filter((p) => pontoNaPintura(rua, p)))
    agora = { ...agora, props: [...agora.props, ...cabem], festaNoMapa: [...(agora.festaNoMapa ?? []), dele?.festa ?? festa] }
    voltaram.add(sala)
  }
  const pronta = voltaram.size === 0 ? agora : comGuardadas(agora, 'festa', [], voltaram)
  return limpaAPraca(map) || limpaAPraca(pronta) ? comAPracaDaFesta(pronta) : pronta
}

/** "Arrumar de novo": as festas desta cena com tudo sorteado outra vez, sem o que o mestre mexeu. Sem festa aqui, o MESMO mapa. */
export function festasArrumadasDeNovo(map: MapData, querem: EnfeitesNaCena | null, novoId: () => string): MapData {
  const postas = map.festaNoMapa ?? []
  if (querem === null || postas.length === 0) return map
  let agora = semAsFestasDe(map, new Set(postas.map((f) => f.sala)))
  for (const { sala, vez = 0 } of postas) {
    const { festa, props } = festaNova(agora, sala, querem, vez + 1, novoId)
    agora = { ...agora, props: [...agora.props, ...props], festaNoMapa: [...(agora.festaNoMapa ?? []), festa] }
  }
  return limpaAPraca(map) || limpaAPraca(agora) ? comAPracaDaFesta(agora) : agora
}

/** O que o mestre pediu e não coube num lugar, em número de peças. */
export interface FaltaDeEnfeite {
  readonly sala: string
  readonly palco: boolean
  readonly roda: boolean
  readonly varais: number
}

/** Os lugares da festa em que faltou vão. A peça apagada à mão segue no registro, então não conta como falta. */
export function faltasDeEnfeites(map: MapData): FaltaDeEnfeite[] {
  return (map.festaNoMapa ?? []).flatMap(({ sala, pecas, pedidas }) => {
    const { palco, roda, bandeirinhas, lanternas } = oQueFalta(pecas, pedidas)
    const falta = { sala, palco, roda: roda !== 'nada', varais: bandeirinhas + lanternas }
    return falta.palco || falta.roda || falta.varais > 0 ? [falta] : []
  })
}

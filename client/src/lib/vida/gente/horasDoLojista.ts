import { horaDeDormir } from '../../../regras/moradia/horaDeDormir'
import type { Leito } from '../../../regras/moradia/leitos'
import { pontoNoLugar, type LugarDaCena } from '../../../regras/moradia/lugares'
import { camasDasFichas, moradiaDaCena, type LojaComDono, type PostoDoBalcao } from '../../../regras/moradia/quemMoraOnde'
import { numeroDaCama } from '../../../regras/populacao/quemE'
import { linhaDoPeriodo, PERTO_DO_BICHO_CASAS } from '../../../regras/vida/jeitos'
import type { MapData, Periodo, Prop, Token } from '../../../types/map'
import type { DiaDaFicha, LinhaDoDia, PontoDoDia } from '../../../types/mapa/diaDaFicha'
import { palpiteDoDia } from '../jeitos/palpite'

/*
 * O DIA DE QUEM CUIDA DA LOJA e virou ficha (População, fatia 3): atende nas horas dela, dorme na primeira em que ela fecha e nas outras
 * fica em casa. As horas são da loja: mudá-las lá muda o dia da ficha, senão os jogadores leriam "aberta" com o balcão vazio. Puro.
 */

/** A folga entre a beira da cama e quem está de pé ao lado, em casas: a do palpite do dia (`jeitos/palpite.ts`). */
const AO_LADO_CASAS = 0.75
const PERIODOS: readonly Periodo[] = ['dia', 'tarde', 'noite']

/** De pé ao lado da cama, dentro da casa; cercada por todos os lados, em cima dela. */
function aoLadoDa(cama: Prop, lugar: LugarDaCena, piso: number, grid: number): PontoDoDia {
  const giro = ((cama.rotation ?? 0) * Math.PI) / 180
  const [l, a] = [cama.width / 2 + AO_LADO_CASAS * grid, cama.height / 2 + AO_LADO_CASAS * grid]
  const lados = [[l, 0], [-l, 0], [0, a], [0, -a]].map(([x = 0, y = 0]) => ({ x: Math.round(cama.x + Math.cos(giro) * x - Math.sin(giro) * y), y: Math.round(cama.y + Math.sin(giro) * x + Math.cos(giro) * y) }))
  return lados.find((p) => pontoNoLugar(lugar, piso, p.x, p.y)) ?? { x: cama.x, y: cama.y }
}

/** A linha de quem dorme naquele leito; `null` = a cama não está mais no lugar. */
export function dormeNo(leito: Pick<Leito, 'propId' | 'piso'>, lugar: LugarDaCena, grid: number): LinhaDoDia | null {
  const cama = lugar.camas.find((p) => p.id === leito.propId)
  return cama === undefined ? null : { faz: 'dorme', onde: { t: 'movel', id: cama.id, ...aoLadoDa(cama, lugar, leito.piso, grid) } }
}

/** A linha de quem atende atrás daquele balcão. */
export const atendeNo = (posto: Pick<PostoDoBalcao, 'propId' | 'x' | 'y'>): LinhaDoDia => ({ faz: 'atende', onde: { t: 'movel', id: posto.propId, x: Math.round(posto.x), y: Math.round(posto.y) } })

/**
 * Em casa, fora do sono e da loja: passeia na sala dela. A casa só de paredes não tem Sala para passear, então ela fica ao lado da cama (e a
 * linha diz a cama, que pode ser em outro andar); sem cama também, por perto de onde está.
 */
export function emCasa(sala: string | undefined, dorme: LinhaDoDia | null, aqui: PontoDoDia): LinhaDoDia {
  if (sala !== undefined) return { faz: 'passeia', onde: { t: 'sala', id: sala } }
  if (dorme?.onde.t === 'movel') return { faz: 'fica', onde: dorme.onde }
  return { faz: 'passeia', onde: { t: 'perto', x: aqui.x, y: aqui.y, raio: PERTO_DO_BICHO_CASAS } }
}

export interface HorasDoLojista {
  /** As horas da loja; vazio = ela não cuida mais de nenhuma. */
  readonly abre: readonly Periodo[]
  /** As horas de antes desta mudança. */
  readonly abria: readonly Periodo[]
  /** O móvel é o balcão dela, ou o que já esteve no lugar dele e saiu do mapa. */
  readonly ehOBalcao: (movelId: string) => boolean
  readonly atende: LinhaDoDia
  /** `null` = sem cama: na hora de dormir ela fica em casa. */
  readonly dorme: LinhaDoDia | null
  readonly emCasa: LinhaDoDia
}

/**
 * O dia com as horas da loja. Atende na hora que acabou de abrir e na que já atendia NESTE balcão; a hora fechada só muda se nela atendia
 * aqui, ou se o sono mudou de hora (a linha de dormir de antes sai junto). O que o mestre escreveu nas outras fica como ele deixou, e o
 * sono não toma o lugar disso.
 */
export function diaDoLojista(dia: DiaDaFicha, { abre, abria, ehOBalcao, atende, dorme, emCasa: casa }: HorasDoLojista): DiaDaFicha {
  const era = (p: Periodo): LinhaDoDia => linhaDoPeriodo(dia, p)
  const atendiaEm = (p: Periodo): boolean => {
    const { faz, onde } = era(p)
    return faz === 'atende' && onde.t === 'movel' && ehOBalcao(onde.id)
  }
  const sono = horaDeDormir(abre)
  const livreEm = (p: Periodo): boolean => era(p).faz === 'dorme' || JSON.stringify(era(p)) === JSON.stringify(casa)
  const mudouOSono = atendiaEm(sono) || (sono !== horaDeDormir(abria) && livreEm(sono))
  const linha = (p: Periodo): LinhaDoDia => {
    if (abre.includes(p)) return atendiaEm(p) || !abria.includes(p) ? atende : era(p)
    if (p === sono) return mudouOSono ? (dorme ?? casa) : era(p)
    return atendiaEm(p) || (mudouOSono && era(p).faz === 'dorme') ? casa : era(p)
  }
  const { sempreIgual, ...resto } = dia
  const novo = { ...resto, dia: linha('dia'), tarde: linha('tarde'), noite: linha('noite') }
  const todasIguais = [novo.tarde, novo.noite].every((l) => JSON.stringify(l) === JSON.stringify(novo.dia))
  return sempreIgual === true && todasIguais ? { ...novo, sempreIgual } : novo
}

/** As vagas em que um morador dorme agora. */
const leitosDosMoradores = (map: MapData): Leito[] => moradiaDaCena(map).casas.flatMap((c) => [...c.camas.values()])

/** O mapa sem as camas dos moradores: o palpite do dia pega a mais perto que achar, e quem virou ficha não toma a cama de outro. */
export function semCamasDosMoradores(map: MapData): MapData {
  const deles = new Set(leitosDosMoradores(map).map((l) => l.propId))
  return deles.size === 0 ? map : { ...map, props: map.props.filter((p) => !deles.has(p.id)) }
}

/**
 * Uma cama sem dono na casa da ficha, de preferência a que era dela: a loja aberta o dia todo a deixou sem hora de dormir, e o dia não
 * guarda mais onde era. A casa se acha pela Sala; a que é só de paredes, pela cama que deu à ficha o número dela no censo.
 */
function camaVagaEmCasa(map: MapData, { vida, censo }: Token): LinhaDoDia | null {
  const { lugares } = moradiaDaCena(map)
  const tomadas = new Set(leitosDosMoradores(map).map((l) => l.chave))
  const dasFichas = new Set(camasDasFichas(map.tokens))
  const vaga = (l: Leito): boolean => !tomadas.has(l.chave) && !dasFichas.has(l.propId)
  const eraDela = (l: Leito): boolean => censo !== undefined && numeroDaCama(censo.zona, l.chave) === censo.n
  const salaId = vida?.sala
  const temSala = (l: LugarDaCena): boolean => salaId !== undefined && l.partes.some((p) => p.tipo === 'sala' && p.salas.some((s) => s.id === salaId))
  const casa = lugares.find(temSala) ?? lugares.find((l) => l.leitos.some((c) => eraDela(c) && vaga(c))) ?? lugares.find((l) => l.leitos.some(eraDela))
  const cama = casa?.leitos.find((l) => eraDela(l) && vaga(l)) ?? casa?.leitos.find(vaga)
  return casa === undefined || cama === undefined ? null : dormeNo(cama, casa, map.grid)
}

/** Onde a ficha dorme: a cama que o dia dela já diz, senão uma vaga na casa dela, senão a do palpite, nunca a de um morador. */
function camaDaFicha(map: MapData, ficha: Token, dia: DiaDaFicha): LinhaDoDia | null {
  const doDia = PERIODOS.map((p) => dia[p]).find((l) => l.faz === 'dorme' && l.onde.t === 'movel')
  if (doDia !== undefined) return doDia
  const vaga = camaVagaEmCasa(map, ficha)
  if (vaga !== null) return vaga
  const { noite } = palpiteDoDia(semCamasDosMoradores(map), ficha, 'vendedor').dia
  return noite.faz === 'dorme' && noite.onde.t === 'movel' ? noite : null
}

/** O mapa com o dia da ficha refeito pelas horas `abre` daquela loja, que antes abria em `abria`; nada mudou: o MESMO mapa. */
function comODiaDaLoja(map: MapData, loja: LojaComDono | undefined, abre: readonly Periodo[], abria: readonly Periodo[]): MapData {
  const ficha = loja === undefined || loja.ficha === null ? undefined : map.tokens.find((t) => t.id === loja.ficha)
  const vida = ficha?.vida
  const posto = loja?.posto ?? null
  if (ficha === undefined || vida?.dia === undefined || posto === null) return map
  const dorme = camaDaFicha(map, ficha, vida.dia)
  const ehOBalcao = (id: string): boolean => id === posto.propId || !map.props.some((p) => p.id === id)
  const dia = diaDoLojista(vida.dia, { abre, abria, ehOBalcao, atende: atendeNo(posto), dorme, emCasa: emCasa(vida.sala, dorme, ficha) })
  if (JSON.stringify(dia) === JSON.stringify(vida.dia)) return map
  return { ...map, tokens: map.tokens.map((t) => (t.id === ficha.id ? { ...t, vida: { ...vida, dia } } : t)) }
}

const lojaPeloId = (map: MapData, lojaId: string): LojaComDono | undefined => moradiaDaCena(map).lojas.find((l) => l.loja.id === lojaId)

/** As horas da loja mudaram de `antes` para `map`: a ficha que cuida dela muda o dia junto. */
export function comFichaNasHoras(antes: MapData, map: MapData, lojaId: string): MapData {
  const loja = lojaPeloId(map, lojaId)
  return comODiaDaLoja(map, loja, loja?.abre ?? [], lojaPeloId(antes, lojaId)?.abre ?? [])
}

/** A ficha deixa a loja (o mestre pôs outro no balcão ou fechou a loja de vez): sem isto, ela seguiria atrás do balcão com o novo. */
export function comFichaForaDaLoja(map: MapData, lojaId: string): MapData {
  const loja = lojaPeloId(map, lojaId)
  return comODiaDaLoja(map, loja, [], loja?.abre ?? [])
}

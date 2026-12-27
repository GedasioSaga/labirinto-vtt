import { horaDeDormir } from '../../../regras/moradia/horaDeDormir'
import type { Leito } from '../../../regras/moradia/leitos'
import { pontoNoLugar, type LugarDaCena } from '../../../regras/moradia/lugares'
import { camasDasFichas, moradiaDaCena, type LojaComDono, type PostoDoBalcao } from '../../../regras/moradia/quemMoraOnde'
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
 * Em casa, fora do sono e da loja: passeia na sala dela. A casa só de paredes não tem Sala para passear, então ela fica ao lado da cama; sem
 * cama também, por perto de onde está.
 */
export function emCasa(sala: string | undefined, dorme: LinhaDoDia | null, aqui: PontoDoDia): LinhaDoDia {
  if (sala !== undefined) return { faz: 'passeia', onde: { t: 'sala', id: sala } }
  if (dorme?.onde.t === 'movel') return { faz: 'fica', onde: { t: 'ponto', x: dorme.onde.x, y: dorme.onde.y } }
  return { faz: 'passeia', onde: { t: 'perto', x: aqui.x, y: aqui.y, raio: PERTO_DO_BICHO_CASAS } }
}

export interface HorasDoLojista {
  /** As horas da loja; vazio = ela não cuida mais de nenhuma. */
  readonly abre: readonly Periodo[]
  readonly balcaoId: string
  readonly atende: LinhaDoDia
  /** `null` = sem cama: na hora de dormir ela fica em casa. */
  readonly dorme: LinhaDoDia | null
  readonly emCasa: LinhaDoDia
}

/**
 * O dia com as horas da loja. A hora fechada só muda se nela ela atendia NESTE balcão, ou se o sono mudou de hora (a linha de dormir de
 * antes sai junto); o que o mestre escreveu nas outras fica como ele deixou.
 */
export function diaDoLojista(dia: DiaDaFicha, { abre, balcaoId, atende, dorme, emCasa: casa }: HorasDoLojista): DiaDaFicha {
  const era = (p: Periodo): LinhaDoDia => linhaDoPeriodo(dia, p)
  const atendiaEm = (p: Periodo): boolean => {
    const { faz, onde } = era(p)
    return faz === 'atende' && onde.t === 'movel' && onde.id === balcaoId
  }
  const sono = horaDeDormir(abre)
  const mudouOSono = atendiaEm(sono) || sono !== horaDeDormir(PERIODOS.filter(atendiaEm))
  const linha = (p: Periodo): LinhaDoDia => {
    if (abre.includes(p)) return atende
    if (p === sono) return mudouOSono ? (dorme ?? casa) : era(p)
    return atendiaEm(p) || (mudouOSono && era(p).faz === 'dorme') ? casa : era(p)
  }
  const { sempreIgual, ...resto } = dia
  const novo = { ...resto, dia: linha('dia'), tarde: linha('tarde'), noite: linha('noite') }
  const todasIguais = [novo.tarde, novo.noite].every((l) => JSON.stringify(l) === JSON.stringify(novo.dia))
  return sempreIgual === true && todasIguais ? { ...novo, sempreIgual } : novo
}

/** Uma cama sem dono na casa da ficha: a dela, quando a loja aberta o dia todo a deixou sem hora de dormir. */
function camaVagaEmCasa(map: MapData, salaId: string | undefined): LinhaDoDia | null {
  if (salaId === undefined) return null
  const { casas, lugares } = moradiaDaCena(map)
  const lugar = lugares.find((l) => l.partes.some((p) => p.tipo === 'sala' && p.salas.some((s) => s.id === salaId)))
  if (lugar === undefined) return null
  const tomadas = new Set(casas.flatMap((c) => [...c.camas.values()].map((l) => l.chave)))
  const dasFichas = new Set(camasDasFichas(map.tokens))
  const vaga = lugar.leitos.find((l) => !tomadas.has(l.chave) && !dasFichas.has(l.propId))
  return vaga === undefined ? null : dormeNo(vaga, lugar, map.grid)
}

/** Onde a ficha dorme: a cama que o dia dela já diz, senão uma vaga na casa dela, senão a do palpite. */
function camaDaFicha(map: MapData, ficha: Token, dia: DiaDaFicha): LinhaDoDia | null {
  const doDia = PERIODOS.map((p) => dia[p]).find((l) => l.faz === 'dorme' && l.onde.t === 'movel')
  if (doDia !== undefined) return doDia
  const vaga = camaVagaEmCasa(map, ficha.vida?.sala)
  if (vaga !== null) return vaga
  const { noite } = palpiteDoDia(map, ficha, 'vendedor').dia
  return noite.faz === 'dorme' && noite.onde.t === 'movel' ? noite : null
}

/** O mapa com o dia da ficha refeito pelas horas `abre` daquela loja; nada mudou: o MESMO mapa. */
function comODiaDaLoja(map: MapData, loja: LojaComDono | undefined, abre: readonly Periodo[]): MapData {
  const ficha = loja === undefined || loja.ficha === null ? undefined : map.tokens.find((t) => t.id === loja.ficha)
  const vida = ficha?.vida
  const posto = loja?.posto ?? null
  if (ficha === undefined || vida?.dia === undefined || posto === null) return map
  const dorme = camaDaFicha(map, ficha, vida.dia)
  const dia = diaDoLojista(vida.dia, { abre, balcaoId: posto.propId, atende: atendeNo(posto), dorme, emCasa: emCasa(vida.sala, dorme, ficha) })
  if (JSON.stringify(dia) === JSON.stringify(vida.dia)) return map
  return { ...map, tokens: map.tokens.map((t) => (t.id === ficha.id ? { ...t, vida: { ...vida, dia } } : t)) }
}

const lojaPeloId = (map: MapData, lojaId: string): LojaComDono | undefined => moradiaDaCena(map).lojas.find((l) => l.loja.id === lojaId)

/** As horas da loja mudaram: a ficha que cuida dela muda o dia junto. */
export function comFichaNasHoras(map: MapData, lojaId: string): MapData {
  const loja = lojaPeloId(map, lojaId)
  return comODiaDaLoja(map, loja, loja?.abre ?? [])
}

/** A ficha deixa a loja (o mestre pôs outro no balcão ou fechou a loja de vez): sem isto, ela seguiria atrás do balcão com o novo. */
export function comFichaForaDaLoja(map: MapData, lojaId: string): MapData {
  return comODiaDaLoja(map, lojaPeloId(map, lojaId), [])
}

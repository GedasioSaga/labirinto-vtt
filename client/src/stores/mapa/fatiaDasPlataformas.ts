/**
 * Fatia da store do mapa: pôr, mudar, acionar e tirar PLATAFORMAS (mecânica 3b, `types/mapa/plataformas.ts`), cada
 * passo com desfazer. O "Subir"/"Descer" é um passo só: a plataforma vai à parada seguinte e as fichas com o centro
 * em cima trocam de piso com ela, na mesma casa (`comFichaNoPiso` leva junto a tocha, o pino preso e quem é levado).
 * A viagem (o relógio da animação) fica na plataforma só para a sessão; a leitura do arquivo a descarta.
 */
import type { MapData, Region } from '../../types/map'
import type { AparenciaDaPlataforma, Plataforma, SentidoDaPlataforma } from '../../types/mapa/plataformas'
import { LADO_DA_PLATAFORMA_CASAS, paradasValidas, planejarViagem, segundosDaPlataforma, SEGUNDOS_DA_PLATAFORMA, TETO_DE_PLATAFORMAS } from '../../regras/plataforma'
import { comFichaNoPiso } from '../../lib/pisos'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { ContextoDaStore } from './contexto'

/** O que o painel muda. `paradas` torta (menos de 2) não muda nada. */
export interface MudancaDaPlataforma {
  x?: number
  y?: number
  largura?: number
  altura?: number
  paradas?: readonly number[]
  segundos?: number
  aparencia?: AparenciaDaPlataforma
  jogadorChama?: boolean
  secret?: boolean
}

export interface AcoesDasPlataformas {
  /**
   * Põe uma plataforma de 2 x 2 casas no meio da sala, parada no piso dela e com parada no de cima. Devolve o id, ou
   * `null`. `nomeFora`: tira o nome da sala de cima da plataforma, no mesmo passo do desfazer.
   */
  porPlataformaNaSala: (salaId: string, nomeFora?: NomeForaDaPlataforma) => string | null
  /** `juntar`: a mesma chave em sequência é um passo só do desfazer (o deslizante). */
  mudarPlataforma: (id: string, mudanca: MudancaDaPlataforma, juntar?: string) => void
  /** Sobe ou desce para a parada seguinte com quem está em cima. `false` = sem parada no sentido ou ainda andando. */
  acionarPlataforma: (id: string, sentido: SentidoDaPlataforma) => boolean
  tirarPlataforma: (id: string) => void
}

function comPlataformas(map: MapData, plataformas: Plataforma[]): MapData {
  if (plataformas.length > 0) return { ...map, plataformas }
  const sem = { ...map }
  delete sem.plataformas
  return sem
}

/** O lado em px preso à faixa do painel (em casas), sempre um número inteiro de casas. */
function ladoEmPx(px: number, grid: number): number {
  const casas = Math.round(px / grid)
  return Math.min(LADO_DA_PLATAFORMA_CASAS.max, Math.max(LADO_DA_PLATAFORMA_CASAS.min, Number.isFinite(casas) ? casas : LADO_DA_PLATAFORMA_CASAS.padrao)) * grid
}

function mudada(p: Plataforma, m: MudancaDaPlataforma, grid: number): Plataforma {
  const nova: Plataforma = { ...p }
  if (m.x !== undefined && Number.isFinite(m.x)) nova.x = m.x
  if (m.y !== undefined && Number.isFinite(m.y)) nova.y = m.y
  if (m.largura !== undefined) nova.largura = ladoEmPx(m.largura, grid)
  if (m.altura !== undefined) nova.altura = ladoEmPx(m.altura, grid)
  if (m.segundos !== undefined) nova.segundos = segundosDaPlataforma(m.segundos)
  if (m.aparencia !== undefined) nova.aparencia = m.aparencia
  if (m.paradas !== undefined) {
    const paradas = paradasValidas(m.paradas)
    if (paradas !== null) {
      nova.paradas = paradas
      // A parada em que ela estava saiu da lista: ela fica na mais perto.
      if (!paradas.includes(nova.atual)) nova.atual = paradas.reduce((melhor, piso) => (Math.abs(piso - p.atual) < Math.abs(melhor - p.atual) ? piso : melhor), paradas[0] ?? 0)
    }
  }
  if (m.jogadorChama === true) nova.jogadorChama = true
  else if (m.jogadorChama === false) delete nova.jogadorChama
  if (m.secret === true) nova.secret = true
  else if (m.secret === false) delete nova.secret
  return nova
}

/**
 * Onde o nome da sala vai para não ficar embaixo da plataforma que nasce (o `labelOffset` novo), ou `null` (não
 * mexe). Quem chama passa a conta (`pixi/plataformasNoEditor.ts`, que mede o rótulo): a store não puxa desenho.
 */
export type NomeForaDaPlataforma = (sala: Region, regioes: readonly Region[], grid: number, p: Pick<Plataforma, 'x' | 'y' | 'largura' | 'altura'>) => { x: number; y: number } | null

/** O meio da caixa da sala, na casa da grade. */
function meioDaSala(sala: Region, grid: number): { x: number; y: number } {
  const xs = sala.points.map((p) => p.x)
  const ys = sala.points.map((p) => p.y)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  return { x: Math.round(cx / grid) * grid, y: Math.round(cy / grid) * grid }
}

export function criarFatiaDasPlataformas(ctx: ContextoDaStore): AcoesDasPlataformas {
  const { get, withHistory } = ctx
  const existe = (id: string): Plataforma | undefined => (get().map.plataformas ?? []).find((p) => p.id === id)
  return {
    porPlataformaNaSala: (salaId, nomeFora) => {
      const { map } = get()
      const sala = map.regions.find((r) => r.id === salaId)
      if (sala === undefined || sala.points.length < 3 || (map.plataformas ?? []).length >= TETO_DE_PLATAFORMAS) return null
      const grid = map.grid
      const lado = LADO_DA_PLATAFORMA_CASAS.padrao * grid
      const meio = meioDaSala(sala, grid)
      const piso = pisoDe(sala)
      const id = crypto.randomUUID()
      const nova: Plataforma = {
        id,
        x: meio.x - lado / 2,
        y: meio.y - lado / 2,
        largura: lado,
        altura: lado,
        paradas: [piso, piso + 1],
        atual: piso,
        segundos: SEGUNDOS_DA_PLATAFORMA.padrao,
        aparencia: 'madeira',
        sala: salaId,
      }
      // O mesmo passo do desfazer põe a plataforma e tira o nome da sala de cima dela (o nome já arrastado fica).
      const room = sala.room
      const offset = room === undefined || room.labelOffset !== undefined ? null : (nomeFora?.(sala, map.regions, grid, nova) ?? null)
      const salaComNome: Region | null = room === undefined || offset === null ? null : { ...sala, room: { ...room, labelOffset: offset } }
      withHistory((m) => comPlataformas(salaComNome === null ? m : { ...m, regions: m.regions.map((r) => (r.id === salaId ? salaComNome : r)) }, [...(m.plataformas ?? []), nova]))
      return id
    },
    mudarPlataforma: (id, mudanca, juntar) => {
      if (existe(id) === undefined) return
      withHistory((m) => comPlataformas(m, (m.plataformas ?? []).map((p) => (p.id === id ? mudada(p, mudanca, m.grid) : p))), juntar)
    },
    acionarPlataforma: (id, sentido) => {
      const p = existe(id)
      if (p === undefined) return false
      const plano = planejarViagem(p, sentido, get().map.tokens, Date.now())
      if (plano === null) return false
      withHistory((m) => {
        const comFichas = plano.vaoJunto.reduce((acc, fichaId) => comFichaNoPiso(acc, fichaId, plano.para), m)
        return comPlataformas(comFichas, (comFichas.plataformas ?? []).map((q) => (q.id === id ? { ...q, atual: plano.para, viagem: plano.viagem } : q)))
      })
      return true
    },
    tirarPlataforma: (id) => {
      if (existe(id) === undefined) return
      withHistory((m) => comPlataformas(m, (m.plataformas ?? []).filter((p) => p.id !== id)))
    },
  }
}

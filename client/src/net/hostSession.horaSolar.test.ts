/**
 * A HORA DO CALENDÁRIO na tela de cada jogadora (22/12/2026, item 44): a da cena externa recebe a luz e a hora solar; a de
 * dentro da cripta não recebe tela nova; e nada do calendário nem da agenda vai no fio, só a data que o mestre mostra.
 */
import { expect, it } from 'vitest'
import { momentoNoMinuto, novaAgenda, type AgendaDaCampanha } from '../lib/agendaDaCampanha'
import { createEmptyMap } from '../lib/mapFactory'
import { periodoDaAgenda, horaDoSolDaAventura } from '../regras/calendario/horaDaSessao'
import { calendarioDeFabrica, comModelo, MODELOS_DE_CALENDARIO } from '../regras/calendario/modelos'
import type { CalendarioDaCampanha } from '../regras/calendario/tipos'
import type { MapData } from '../types/map'
import { dataParaAMesa } from './campanha/dataNoHost'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const DEZESSETE_E_DEZ = 1030
const DEZESSETE_E_QUARENTA = 1060
const [, FANTASIA] = MODELOS_DE_CALENDARIO

function cena(sceneId: string, ficha: string, marcas: Partial<MapData> = {}) {
  return { sceneId, name: sceneId, map: { ...createEmptyMap(`m-${sceneId}`, sceneId, 40, 40, 50), tokens: [{ id: ficha, characterId: null, name: ficha, x: 1000, y: 1000, size: 1, image: null }], ...marcas } }
}

function agendaNo(minuto: number): AgendaDaCampanha {
  const calendario: CalendarioDaCampanha = { ...comModelo(calendarioDeFabrica(), FANTASIA), dataParaTodos: true }
  return { ...novaAgenda(), agora: momentoNoMinuto(3, minuto), eventos: [{ id: 'ev', titulo: 'Emboscada na ponte', quando: momentoNoMinuto(3, 1200) }], calendario }
}

it('a hora anda dentro da mesma tarde: tela nova só para quem está a céu aberto, e o calendário não vai junto', () => {
  let agenda = agendaNo(DEZESSETE_E_DEZ)
  let n = 0
  const world: HostWorld = { open: cena('praca', 'ana', { externa: true }), background: [cena('cripta', 'bia')] }
  const s = createHostSession({
    code: 'AB12CD',
    visionRadius: 700,
    now: () => 0,
    randomId: () => `id-${(n += 1)}`,
    getPeriodo: () => periodoDaAgenda(agenda),
    getHoraDoSol: () => horaDoSolDaAventura({ version: 1, id: 'a', name: 'a', startSceneId: 'praca', scenes: [], agenda }),
  })
  for (const [clientId, ficha] of [['c-ana', 'ana'], ['c-bia', 'bia']]) {
    const welcome = s.handleMessage(clientId, { type: 'join', code: 'AB12CD', name: ficha }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, ficha)
  }
  const luzDaAna = ({ outbound }: HostResult) => outbound.flatMap(({ clientId, msg }) => (clientId === 'c-ana' && msg.type === 'snapshot' ? [msg.luz] : []))[0]

  const antes = s.broadcast(world)
  agenda = agendaNo(DEZESSETE_E_QUARENTA)
  const depois = s.broadcast(world)

  expect([...new Set(depois.outbound.map(({ clientId }) => clientId))]).toEqual(['c-ana'])
  const [luzAntes, luzDepois] = [luzDaAna(antes), luzDaAna(depois)]
  expect(luzDepois?.periodo).toBe(luzAntes?.periodo)
  expect(luzDepois?.horaSolar).toBeGreaterThan(luzAntes?.horaSolar ?? Infinity)
  expect(luzDepois?.forca).toBeGreaterThan(luzAntes?.forca ?? Infinity)

  const mes = agenda.calendario?.meses[0].nome ?? ''
  const telas = JSON.stringify([antes, depois])
  for (const segredo of ['minuto', 'calendario', 'agenda', 'nascer', 'Emboscada', mes]) expect(telas, segredo).not.toContain(segredo)
  // A data vai por fora da tela, já em texto: com o mês, e sem a hora (a chave dela está desligada) nem o evento.
  const data = dataParaAMesa(agenda)
  expect(data).toEqual({ texto: expect.stringContaining(mes), estacao: 'Primavera', hora: null, luas: [expect.anything(), expect.anything()] })
  expect(JSON.stringify(data)).not.toContain('Emboscada')
})

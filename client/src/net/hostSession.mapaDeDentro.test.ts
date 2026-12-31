import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../lib/dados3d/acaso'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Pin, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

/**
 * O MAPA DE DENTRO DO VEÍCULO na sessão (V1, 26/12/2026): quem entra, quem é recusado e o que cada lado recebe. As ISCAS são
 * nomes, ids e posições que só existem num dos lados: nenhuma pode aparecer em mensagem nenhuma para o outro.
 */

const CODE = 'AB12CD'
const PORTO = 'isca-fora-cena'
const CONVES = 'isca-dentro-conves'
const PORAO = 'isca-dentro-porao'
const LUGARES = 20
const CASA = 50

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome de ${id}`, x, y, size: 1, image: null, ...extra })
const pino = (id: string, x: number, y: number, destino: Pin['destino'], extra: Partial<Pin> = {}): Pin => ({ id, x, y, kind: 'viagem', description: `texto de ${id}`, image: null, passagem: 'livre', destino, ...extra })

interface Arranjo {
  /** Fichas de jogador que já estão no convés e no porão. */
  dentro?: number
  tripulacao?: number
  anaEm?: { x: number; y: number }
  mar?: true
  contaTripulacao?: true
}

/** O navio de 6 casas no porto, com a porta na borda; a Ana dirige, a Bia está na rua, encostada na porta. */
function mundo({ dentro = 0, tripulacao = 0, anaEm = { x: 987, y: 1013 }, mar, contaTripulacao }: Arranjo = {}): HostWorld {
  const porto: MapData = {
    ...createEmptyMap('isca-fora-mapa', 'Isca Fora do Porto', 2000, 2000, CASA),
    tokens: [
      ficha('isca-fora-navio', 1000, 1000, {
        size: 6,
        veiculo: { lugares: LUGARES, passageiros: ['ficha-ana', 'isca-fora-remador'], entrada: 'isca-fora-porta', ...(contaTripulacao ? { contaTripulacao } : {}) },
      }),
      ficha('ficha-ana', anaEm.x, anaEm.y),
      ficha('isca-fora-remador', 1031, 969),
      // Do outro lado do casco: encostar no navio basta, a porta fica a mais de 5 casas dela.
      ficha('ficha-bia', 825, 975),
      ficha('isca-fora-vizinho', 1225, 1075),
    ],
    pins: [
      pino('isca-fora-porta', 1105, 1105, { sceneId: CONVES, pinId: 'isca-dentro-saida' }, { presoA: 'isca-fora-navio' }),
      // Um segundo caminho para o convés, que não é a porta: por ele o navio entraria nele mesmo.
      pino('isca-fora-corda', 1105, 905, { sceneId: CONVES, pinId: 'isca-dentro-escotilha' }),
    ],
    ...(mar ? { aguas: [{ id: 'isca-fora-mar', tipo: 'mar', cor: '#204060', barra: true, reto: true, pontos: [{ x: 0, y: 0 }, { x: 2000, y: 0 }, { x: 2000, y: 2000 }, { x: 0, y: 2000 }] }] } : {}),
  }
  const noConves = Array.from({ length: dentro }, (_, i) => ficha(`isca-dentro-j${i}`, 125 + 50 * (i % 10), 125 + 50 * Math.floor(i / 10), { playerCharacter: true }))
  const conves: MapData = {
    ...createEmptyMap('isca-dentro-mapa', 'Isca Dentro do Conves', 1500, 1000, CASA),
    // Metade no convés, metade no porão: a lotação conta as duas cenas.
    tokens: [...noConves.slice(0, Math.ceil(dentro / 2)), ...Array.from({ length: tripulacao }, (_, i) => ficha(`isca-dentro-npc${i}`, 125 + 50 * i, 625))],
    pins: [
      pino('isca-dentro-saida', 725, 525, { sceneId: PORTO, pinId: 'isca-fora-porta' }),
      pino('isca-dentro-escotilha', 925, 525, { sceneId: PORTO, pinId: 'isca-fora-corda' }),
      pino('isca-dentro-escada', 325, 525, { sceneId: PORAO, pinId: 'isca-dentro-topo' }),
    ],
  }
  const porao: MapData = {
    ...createEmptyMap('isca-dentro-mapa-porao', 'Isca Dentro do Porao', 1000, 1000, CASA),
    tokens: noConves.slice(Math.ceil(dentro / 2)),
    pins: [pino('isca-dentro-topo', 325, 525, { sceneId: CONVES, pinId: 'isca-dentro-escada' })],
  }
  return {
    open: { sceneId: PORTO, name: 'Isca Fora do Porto', map: porto },
    background: [
      { sceneId: CONVES, name: 'Isca Dentro do Conves', map: conves },
      { sceneId: PORAO, name: 'Isca Dentro do Porao', map: porao },
    ],
  }
}

type Mensagens = { clientId: string; msg: unknown }[]

function mesa(inicio: HostWorld) {
  let n = 0
  let agora = 1_000_000
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const entrar = (clientId: string, nome: string, tokenId: string): string => {
    const primeiro = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, inicio).outbound[0]?.msg
    if (primeiro?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(primeiro.playerId, tokenId)
    return primeiro.resumeToken
  }
  const bilheteDaAna = entrar('c-ana', 'Ana', 'ficha-ana')
  entrar('c-bia', 'Bia', 'ficha-bia')
  s.broadcast(inicio)
  return {
    s,
    bilheteDaAna,
    pedir: (quem: 'c-ana' | 'c-bia', pinId: string, w: HostWorld): HostResult => {
      agora += 10_000
      return s.handleMessage(quem, { type: 'pin.travel.request', pinId }, w)
    },
  }
}

const recusa = (r: HostResult): string | null => {
  const msg = r.outbound[0]?.msg
  return msg?.type === 'pin.travel.rejected' ? msg.reason : null
}

/** O mundo depois da passagem: a ficha muda de cena, e quem saiu do veículo sai da lista dele. */
function depois(w: HostWorld, r: HostResult): HostWorld {
  const t = r.applyTransfer
  if (t === undefined) throw new Error('esperava a passagem')
  const cenas = [w.open, ...w.background]
  const quem = cenas.flatMap((c) => c.map.tokens).find((x) => x.id === t.tokenId)
  if (quem === undefined) throw new Error('sem a ficha')
  const [open, ...background] = cenas.map((c) => {
    const tokens = c.map.tokens
      .filter((x) => x.id !== t.tokenId)
      .map((x) => (x.veiculo === undefined ? x : { ...x, veiculo: { ...x.veiculo, passageiros: (x.veiculo.passageiros ?? []).filter((id) => id !== t.tokenId) } }))
    return { ...c, map: { ...c.map, tokens: c.sceneId === t.toSceneId ? [...tokens, { ...quem, x: t.x, y: t.y }] : tokens } }
  })
  if (open === undefined) throw new Error('sem a cena aberta')
  return { ...w, open, background }
}

const iscasEm = (mensagens: Mensagens, clientId: string, isca: RegExp): string[] =>
  mensagens.filter((o) => o.clientId === clientId).flatMap((o) => JSON.stringify(o.msg).match(isca) ?? [])

describe('hostSession: o mapa de dentro do veículo', () => {
  it('100 toques de quem dirige: na porta passa só a ficha, e por outro caminho o navio nunca entra no próprio convés', { timeout: 30_000 }, () => {
    const sorte = mulberry32(2612)
    const entrou: string[] = []
    const barrado: string[] = []
    for (let i = 0; i < 100; i++) {
      // Qualquer casa do navio: a de longe da porta também entra, porque ela vai a bordo.
      const anaEm = { x: 875 + 50 * Math.floor(sorte() * 6), y: 875 + 50 * Math.floor(sorte() * 6) }
      const w = mundo({ anaEm })
      const pelaPorta = mesa(w).pedir('c-ana', 'isca-fora-porta', w)
      entrou.push(pelaPorta.applyTransfer === undefined ? `recusa: ${recusa(pelaPorta)}` : `${pelaPorta.applyTransfer.tokenId} ${pelaPorta.applyTransfer.veiculo === undefined ? 'sozinha' : 'com o navio'} em ${pelaPorta.applyTransfer.toSceneId}`)
      const pelaCorda = mesa(mundo({ anaEm: { x: 1105, y: 925 } }))
      barrado.push(String(recusa(pelaCorda.pedir('c-ana', 'isca-fora-corda', mundo({ anaEm: { x: 1105, y: 925 } })))))
    }
    expect([...new Set(entrou)]).toEqual([`ficha-ana sozinha em ${CONVES}`])
    expect([...new Set(barrado)]).toEqual(['unavailable'])
  })

  it('a 21ª pessoa é recusada com "cheio", quem já é do veículo passa, a tripulação só conta com a chave, e do alto-mar não se sai', () => {
    // Por fora vão a Ana e o remador. Com 17 dentro são 19: a Bia é a 20ª. Com 18, é a 21ª.
    const cabe = mundo({ dentro: 17, tripulacao: 5 })
    expect(mesa(cabe).pedir('c-bia', 'isca-fora-porta', cabe).applyTransfer?.toSceneId, 'a 20ª entra').toBe(CONVES)
    const cheio = mundo({ dentro: 18, tripulacao: 5 })
    const recusada = mesa(cheio).pedir('c-bia', 'isca-fora-porta', cheio)
    expect(recusada.outbound, 'só o motivo, sem número nem nome').toEqual([{ clientId: 'c-bia', msg: { type: 'pin.travel.rejected', reason: 'cheio' } }])
    expect(mesa(cheio).pedir('c-ana', 'isca-fora-porta', cheio).applyTransfer?.toSceneId, 'quem já ia por fora não muda a conta').toBe(CONVES)
    const comTripulacao = mundo({ dentro: 13, tripulacao: 5, contaTripulacao: true })
    expect(recusa(mesa(comTripulacao).pedir('c-bia', 'isca-fora-porta', comTripulacao)), '2 por fora, 13 e a tripulação de 5').toBe('cheio')

    const mar = mundo({ mar: true })
    const naMesa = mesa(mar)
    const dentro = depois(mar, naMesa.pedir('c-ana', 'isca-fora-porta', mar))
    naMesa.s.broadcast(dentro)
    expect(recusa(naMesa.pedir('c-ana', 'isca-dentro-saida', dentro)), 'só água que barra em volta').toBe('sem_saida')
    // O mesmo mar com a camada Chão escondida dos jogadores: a recusa contaria que há água em volta do navio.
    const semOMar = (cena: HostWorld['open']): HostWorld['open'] => ({ ...cena, map: { ...cena.map, versaoDasCamadas: 2, ocultasDoJogador: ['chao'] } })
    expect(recusa(naMesa.pedir('c-ana', 'isca-dentro-saida', { ...dentro, open: semOMar(dentro.open), background: dentro.background.map(semOMar) }))).toBeNull()

    // A única terra está atrás de uma parede que uma faixa oculta esconde: ela desembarca na que vê, e não na água do lado de cá.
    const comATerra = [[0, 0], [2000, 0], [2000, 1000], [1200, 1000], [1200, 1300], [2000, 1300], [2000, 2000], [0, 2000]].map(([x, y]) => ({ x, y }))
    const comTerra = (zona: boolean): HostWorld => ({
      ...dentro,
      open: {
        ...dentro.open,
        map: {
          ...dentro.open.map,
          aguas: (dentro.open.map.aguas ?? []).map((agua) => ({ ...agua, pontos: comATerra })),
          walls: [{ id: 'isca-parede', x1: 1200, y1: 900, x2: 1200, y2: 1400, blocksLight: true, blocksMove: true, door: null }],
          concealZones: zona ? [{ id: 'z', name: 'isca-zona', revealed: false, points: [{ x: 1160, y: 850 }, { x: 1240, y: 850 }, { x: 1240, y: 1450 }, { x: 1160, y: 1450 }] }] : [],
        },
      },
    })
    expect(recusa(naMesa.pedir('c-ana', 'isca-dentro-saida', comTerra(false))), 'a parede à vista segura').toBe('sem_saida')
    expect(naMesa.pedir('c-ana', 'isca-dentro-saida', comTerra(true)).applyTransfer?.x, 'atrás da parede que ela não vê').toBeGreaterThan(1200)
  })

  it('o fio: quem está dentro não recebe nome, id nem posição da cena de fora, e quem está na rua não recebe lotação nem quem está dentro', () => {
    const w = mundo({ dentro: 4, tripulacao: 2 })
    const { s, pedir, bilheteDaAna } = mesa(w)
    const naRua: Mensagens = [...s.broadcast({ ...w, open: { ...w.open, map: { ...w.open.map } } }).outbound]
    const passagem = pedir('c-ana', 'isca-fora-porta', w)
    let agora = depois(w, passagem)
    const mensagens: Mensagens = [...passagem.outbound, ...s.broadcast(agora).outbound]
    // O navio anda com todo mundo dentro, e atravessa para outro lugar do porto: posições que só existem lá fora.
    for (const [x, y] of [[1337, 1441], [1553, 777]] as const) {
      const dx = x - (agora.open.map.tokens.find((t) => t.id === 'isca-fora-navio')?.x ?? 0)
      const dy = y - (agora.open.map.tokens.find((t) => t.id === 'isca-fora-navio')?.y ?? 0)
      const map: MapData = {
        ...agora.open.map,
        tokens: agora.open.map.tokens.map((t) => (t.id === 'isca-fora-navio' ? { ...t, x, y } : t)),
        pins: agora.open.map.pins.map((p) => (p.presoA === 'isca-fora-navio' ? { ...p, x: p.x + dx, y: p.y + dy } : p)),
      }
      agora = { ...agora, open: { ...agora.open, map } }
      mensagens.push(...s.broadcast(agora).outbound)
    }
    // Cair da rede e voltar estando dentro: o retrato inteiro sai de novo.
    const volta = s.handleMessage('c-ana2', { type: 'join', code: CODE, name: 'Ana', resume: bilheteDaAna }, agora)
    mensagens.push(...volta.outbound.map((o) => ({ ...o, clientId: 'c-ana' })), ...s.broadcast(agora).outbound.map((o) => (o.clientId === 'c-ana2' ? { ...o, clientId: 'c-ana' } : o)))

    expect(mensagens.filter((o) => o.clientId === 'c-ana').length, 'a Ana recebeu a cena de dentro').toBeGreaterThan(1)
    expect(JSON.stringify(mensagens.filter((o) => o.clientId === 'c-ana')), 'e ela é o convés').toContain('isca-dentro-saida')
    // Quem dirige é a exceção (V2, "Fulano no leme"): só o nome, que ela já tinha visto lá fora, e só nessa mensagem.
    const doVolante = mensagens.filter(({ clientId, msg }) => clientId === 'c-ana' && JSON.stringify(msg).startsWith('{"type":"volante.'))
    expect(doVolante.map(({ msg }) => msg)).toContainEqual({ type: 'volante.estado', volante: { lugar: 'dentro', leme: 'alguem', nome: 'nome de isca-fora-remador' } })
    expect(iscasEm(doVolante, 'c-ana', /"(?!nome")\w+":"isca-[^"]*"|"(?:x|y|lugares|passageiros|motorista|entrada)"/g), 'nem id, nem lugar, nem lotação').toEqual([])
    const oResto = mensagens.filter((m) => !doVolante.includes(m))
    expect(iscasEm(oResto, 'c-ana', /isca-fora[\w-]*|Isca Fora[\w ]*|"[xy]":(?:1337|1441|1553|777)\b|"lugares|"passageiros|"entrada"|contaTripulacao/g), 'dentro, nada de fora').toEqual([])
    const tudoDaBia = [...naRua, ...mensagens]
    expect(iscasEm(tudoDaBia, 'c-bia', /isca-fora-porta/g).length, 'a Bia vê a porta (a prova de que a isca pegaria)').toBeGreaterThan(0)
    expect(iscasEm(tudoDaBia, 'c-bia', /isca-dentro[\w-]*|Isca Dentro[\w ]*|"lugares|"passageiros|"motorista|"entrada"|contaTripulacao|"meu"|"destino"/g), 'na rua, nem lotação nem quem está dentro').toEqual([])
  })
})

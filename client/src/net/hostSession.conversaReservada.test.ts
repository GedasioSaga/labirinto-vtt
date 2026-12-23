/**
 * CONVERSA RESERVADA (22/12/2026, item 41): a rolagem "só para o mestre", o sussurro e a fala de um personagem do mestre só
 * na cena. O teste procura as palavras no JSON de TUDO o que cada conexão recebeu, da TV e de quem cai e volta também:
 * campo novo que conte o segredo reprova aqui sem ninguém lembrar de olhar.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { Token } from '../types/map'
import { createHostSession, type HostResult, type HostScene, type HostWorld } from './hostSession'

const CODIGO = 'AB12CD'
const CHAVE_DA_TV = 'chave-da-tv'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y: 100, size: 1, image: null })
const cena = (id: string, tokens: Token[]): HostScene => ({ sceneId: `s-${id}`, name: `Cena ${id}`, map: { ...createEmptyMap(`m-${id}`, `Cena ${id}`, 30, 10, 50), tokens } })

/** Ana e Bia no salão (a cena aberta do mestre); Caio na cripta, longe dali; a torre, vazia. */
const MUNDO: HostWorld = { open: cena('salao', [ficha('lanterna', 100), ficha('tocha', 150)]), background: [cena('cripta', [ficha('machado', 200)]), cena('torre', [])] }

/** A mesa com a TV, guardando tudo o que cada conexão recebeu. */
function mesa() {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 700, now: () => (agora += 5_000), randomId: () => `id-${(n += 1)}`, tableKey: CHAVE_DA_TV })
  const recebidas = new Map<string, string[]>()
  const guardar = <R extends HostResult>(r: R): R => {
    for (const { clientId, msg } of r.outbound) recebidas.set(clientId, [...(recebidas.get(clientId) ?? []), JSON.stringify(msg)])
    return r
  }
  const entra = (clientId: string, name: string, resume?: string): { playerId: string; resumeToken: string } => {
    const r = guardar(s.handleMessage(clientId, { type: 'join', code: CODIGO, name, ...(resume === undefined ? {} : { resume }) }, MUNDO))
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    return { playerId: welcome.playerId, resumeToken: welcome.resumeToken }
  }
  const ana = entra('c-ana', 'Ana')
  const bia = entra('c-bia', 'Bia')
  const caio = entra('c-caio', 'Caio')
  guardar(s.handleMessage('c-tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, MUNDO))
  s.assignToken(ana.playerId, 'lanterna')
  s.assignToken(bia.playerId, 'tocha')
  s.assignToken(caio.playerId, 'machado')
  guardar(s.broadcast(MUNDO))
  return {
    s,
    ana,
    bia,
    entra,
    guardar,
    pede: (clientId: string, msg: Record<string, unknown>) => guardar(s.handleMessage(clientId, msg, MUNDO)),
    /** Tudo o que a conexão recebeu, num texto só. */
    tudoDe: (clientId: string): string => (recebidas.get(clientId) ?? []).join('\n'),
  }
}

describe('hostSession: a conversa reservada', () => {
  it('a rolagem e o sussurro da Ana ficam entre ela e o mestre, e a fala do personagem fica na cena', () => {
    const { s, ana, bia, entra, guardar, pede, tudoDe } = mesa()

    // Ela rola só para o mestre: o mestre vê, ela vê, e mais ninguém recebe nada.
    const rolagem = pede('c-ana', { type: 'dice.rolar', count: 2, sides: 6, modifier: 97, mais: [{ count: 1, sides: 4 }], soMestre: true })
    expect(rolagem.diceRoll).toMatchObject({ from: 'Ana', soMestre: true, results: { length: 3 } })
    expect(rolagem.outbound.map((o) => o.clientId)).toEqual(['c-ana'])

    // Ela sussurra ao mestre; ele responde; e ela fala com a Bia. O mestre lê as três.
    const aoMestre = pede('c-ana', { type: 'sussurro.enviar', reqId: 's1', para: null, text: 'roubei o anel do rei' })
    expect(aoMestre.outbound).toContainEqual({ clientId: 'c-ana', msg: { type: 'sussurro.resultado', reqId: 's1', ok: true } })
    expect(guardar(s.masterSussurro(ana.playerId, 'o anel queima no seu dedo')).sent).toBe(true)
    pede('c-ana', { type: 'sussurro.enviar', reqId: 's2', para: 'Bia', text: 'me encontra no poço' })
    expect(s.masterChat(MUNDO).sussurros?.map(({ de, para, text }) => `${de} > ${para}: ${text}`)).toEqual([
      'Ana > Mestre: roubei o anel do rei',
      'Mestre > Ana: o anel queima no seu dedo',
      'Ana > Bia: me encontra no poço',
    ])
    // Sussurrar para quem não está na sala, ou para si mesma, volta com o motivo.
    expect(pede('c-ana', { type: 'sussurro.enviar', reqId: 's3', para: 'Zeca', text: 'oi' }).outbound).toEqual([{ clientId: 'c-ana', msg: { type: 'sussurro.resultado', reqId: 's3', ok: false, reason: 'sem_destino' } }])

    // O personagem do mestre fala só na cena aberta: o Caio, na cripta, não ouve.
    const fala = guardar(s.masterChatSend('A ponte caiu ontem', { npc: ' Velho Tomé ', cena: { key: 'm-salao', mundo: MUNDO } }))
    expect(fala).toMatchObject({ sent: true, chatAppended: { sceneKey: 'm-salao', entry: { from: 'Mestre', npc: 'Velho Tomé', fromMaster: true } } })
    expect(tudoDe('c-bia')).toContain('A ponte caiu ontem')

    // A Bia cai e volta: a história dela traz o sussurro que é dela, e nada do que era só do mestre. O que chegou enquanto
    // ela estava fora vem depois, como novo: na história, ninguém avisaria a ela.
    s.disconnect('c-bia')
    pede('c-ana', { type: 'sussurro.enviar', reqId: 's4', para: 'Bia', text: 'corre que o guarda vem' })
    entra('c-bia2', 'Bia', bia.resumeToken)
    guardar(s.broadcast(MUNDO))
    const [historia, novo, ...maisSussurros] = tudoDe('c-bia2').split('\n').filter((linha) => linha.startsWith('{"type":"sussurro.'))
    expect(historia).toContain('me encontra no poço')
    expect(historia).not.toContain('corre que o guarda vem')
    expect(novo).toMatch(/^{"type":"sussurro\.msg".*corre que o guarda vem/)
    expect(maisSussurros).toEqual([])
    expect(tudoDe('c-bia2')).toContain('Velho Tomé')

    const reservadas = ['"modifier":97', 'soMestre', 'roubei o anel', 'queima no seu dedo']
    for (const conexao of ['c-bia', 'c-bia2', 'c-caio', 'c-tv']) for (const palavra of reservadas) expect(tudoDe(conexao), `${conexao} não pode receber "${palavra}"`).not.toContain(palavra)
    for (const conexao of ['c-caio', 'c-tv']) expect(tudoDe(conexao)).not.toContain('me encontra no poço')
    expect(tudoDe('c-caio')).not.toContain('A ponte caiu ontem')
    // A conversa no fio não conta o id de quem falou nem a cena (entre aspas: o id da própria mensagem é da mesma família).
    const conversa = tudoDe('c-bia').split('\n').filter((linha) => linha.startsWith('{"type":"sussurro.') || linha.startsWith('{"type":"chat.')).join('\n')
    for (const interno of [ana.playerId, bia.playerId, 'm-salao', 's-salao']) expect(conversa).not.toContain(`"${interno}"`)

    // A Ana, que cai e volta, reencontra as duas conversas dela.
    s.disconnect('c-ana')
    entra('c-ana2', 'Ana', ana.resumeToken)
    for (const dela of ['roubei o anel', 'queima no seu dedo', 'me encontra no poço']) expect(tudoDe('c-ana2')).toContain(dela)
  })

  it('o mestre fala numa cena que não está aberta no mapa: só quem está lá recebe, e a cena vazia guarda para quem chegar', () => {
    const { s, guardar, tudoDe } = mesa()
    const naCripta = guardar(s.masterChatSend('o altar esconde uma porta', { cena: { key: 'm-cripta', mundo: MUNDO } }))
    expect(naCripta).toMatchObject({ sent: true, chatAppended: { sceneKey: 'm-cripta', entry: { fromMaster: true } } })
    expect(tudoDe('c-caio')).toContain('o altar esconde uma porta')

    // Ninguém na torre: a fala sai, fica na conversa dela e não chega a ninguém.
    const naTorre = guardar(s.masterChatSend('o sino toca sozinho', { cena: { key: 'm-torre', mundo: MUNDO } }))
    expect(naTorre).toMatchObject({ sent: true, chatAppended: { sceneKey: 'm-torre' } })
    expect(s.masterChat(MUNDO).scenes.map(({ name, messages }) => [name, messages.map((linha) => linha.text)])).toEqual([
      ['Cena cripta', ['o altar esconde uma porta']],
      ['Cena torre', ['o sino toca sozinho']],
    ])
    for (const conexao of ['c-ana', 'c-bia', 'c-tv']) expect(tudoDe(conexao), conexao).not.toContain('o altar esconde uma porta')
    for (const conexao of ['c-ana', 'c-bia', 'c-caio', 'c-tv']) expect(tudoDe(conexao), conexao).not.toContain('o sino toca sozinho')

    // A Bia sobe à torre e lê o que ficou; a Ana, no salão, continua sem saber.
    guardar(s.broadcast({ open: cena('salao', [ficha('lanterna', 100)]), background: [cena('cripta', [ficha('machado', 200)]), cena('torre', [ficha('tocha', 150)])] }))
    expect(tudoDe('c-bia')).toContain('o sino toca sozinho')
    expect(tudoDe('c-ana')).not.toContain('o sino toca sozinho')

    // A cena que saiu da aventura não vira fala no Global.
    expect(s.masterChatSend('segredo sem dono', { cena: { key: 'm-apagada', mundo: MUNDO } })).toEqual({ outbound: [], sent: false })
  })
})

/**
 * A NARRAÇÃO NA TELA (26/12/2026) no fio: só a fala do Narrador leva o `tela`, só ao vivo, só a quem a lê. O teste procura a
 * palavra e a marca em TUDO o que cada conexão recebeu, a TV e quem cai e volta também.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { AJUSTES_DE_FABRICA } from '../regras/narracao'
import type { Token } from '../types/map'
import { createHostSession, type HostResult, type HostScene, type HostWorld } from './hostSession'

const CODIGO = 'AB12CD'
const CHAVE_DA_TV = 'chave-da-tv'
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `ficha-${id}`, x, y: 100, size: 1, image: null })
const cena = (id: string, tokens: Token[]): HostScene => ({ sceneId: `s-${id}`, name: `Cena ${id}`, map: { ...createEmptyMap(`m-${id}`, `Cena ${id}`, 30, 10, 50), tokens } })
/** Ana e Bia no salão, Caio na cripta. */
const MUNDO: HostWorld = { open: cena('salao', [ficha('lanterna', 100), ficha('tocha', 150)]), background: [cena('cripta', [ficha('machado', 200)])] }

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
    s, ana, bia, entra, guardar,
    subiu: (clientId: string, id: string) => guardar(s.handleMessage(clientId, { type: 'narracao.subiu', id }, MUNDO)),
    linhasDe: (clientId: string): string[] => recebidas.get(clientId) ?? [],
    tudoDe: (clientId: string): string => (recebidas.get(clientId) ?? []).join('\n'),
  }
}

const NA_TELA = { narrador: true, naTela: { letra: 120, tempo: 150, som: 30 } } as const // as const: só fixa o `true`

describe('hostSession: a narração na tela', () => {
  it('só a fala do Narrador sobe, com os ajustes do mestre, e o mestre lê em quantas telas ela subiu', () => {
    const { s, guardar, subiu, linhasDe, tudoDe } = mesa()
    const fala = guardar(s.masterChatSend('A porta range.', NA_TELA))
    const id = fala.chatAppended?.entry.id ?? ''
    expect(fala.chatAppended?.entry).toMatchObject({ narrador: true, fromMaster: true, from: 'Mestre' })
    // A marca de subir viaja só no envelope ao vivo: a linha guardada, e a do disco, não a têm.
    expect(JSON.stringify(fala.chatAppended)).not.toContain('tela')
    expect(JSON.parse(linhasDe('c-ana').at(-1) ?? '{}')).toMatchObject({ type: 'chat.msg', msg: { narrador: true }, tela: NA_TELA.naTela })
    expect(s.masterChat(MUNDO).naTela?.get(id)).toEqual({ para: ['Ana', 'Bia', 'Caio'], subiu: [] })
    // Cada página diz quando a frase apareceu de verdade. A repetida, a da TV e a de uma linha que não existe não contam.
    expect(subiu('c-ana', id).chatChanged).toBe(true)
    expect(subiu('c-ana', id).chatChanged).toBeUndefined()
    subiu('c-tv', id)
    subiu('c-bia', 'id-que-nao-existe')
    subiu('c-bia', id)
    expect(s.masterChat(MUNDO).naTela?.get(id)).toEqual({ para: ['Ana', 'Bia', 'Caio'], subiu: ['Ana', 'Bia'] })
    // Quantas telas é só do mestre.
    expect(tudoDe('c-ana')).not.toContain('subiu')

    // O mestre, o NPC, o Narrador com a chave desligada e a jogadora: no chat, e só nele.
    const semSubir = [
      guardar(s.masterChatSend('Boa noite.', { naTela: AJUSTES_DE_FABRICA })),
      guardar(s.masterChatSend('Quem vem lá?', { ...NA_TELA, npc: 'Velho Tomé' })),
      guardar(s.masterChatSend('Chove.', { narrador: true })),
      guardar(s.handleMessage('c-ana', { type: 'chat.send', reqId: 'r1', channel: 'global', text: 'oi', mentions: [], narrador: true, tela: NA_TELA.naTela }, MUNDO)),
    ]
    for (const r of semSubir) for (const { msg } of r.outbound) expect(JSON.stringify(msg)).not.toContain('"tela"')
    expect(semSubir.map((r) => r.chatAppended?.entry.narrador)).toEqual([undefined, undefined, true, undefined])
    expect(s.masterChat(MUNDO).naTela?.size).toBe(1)

    // Só na cena: quem está noutra não recebe nem a linha nem a marca. Apagou, sai da conta também.
    const naCena = guardar(s.masterChatSend('O salão gela.', { ...NA_TELA, cena: { key: 'm-salao', mundo: MUNDO } }))
    expect(tudoDe('c-caio')).not.toContain('O salão gela')
    expect(s.masterChat(MUNDO).naTela?.get(naCena.chatAppended?.entry.id ?? '')?.para).toEqual(['Ana', 'Bia'])
    s.masterChatDelete(null, id)
    expect(s.masterChat(MUNDO).naTela?.has(id)).toBe(false)
    for (const conexao of ['c-tv']) expect(tudoDe(conexao)).not.toContain('range')
  })

  it('o sussurro do Narrador chega só a quem ele escolheu, e quem estava fora o lê no chat, sem frase velha', () => {
    const { s, ana, bia, entra, guardar, subiu, linhasDe, tudoDe } = mesa()
    const antes = { bia: linhasDe('c-bia').length, caio: linhasDe('c-caio').length, tv: linhasDe('c-tv').length }
    expect(guardar(s.masterSussurro(ana.playerId, 'Só você ouve o choro.', undefined, NA_TELA)).sent).toBe(true)
    expect(JSON.parse(linhasDe('c-ana').at(-1) ?? '{}')).toMatchObject({ type: 'sussurro.msg', msg: { narrador: true, deMestre: true, text: 'Só você ouve o choro.' }, tela: NA_TELA.naTela })
    // Os outros não recebem NADA: nem a frase, nem um aviso de que houve uma.
    expect({ bia: linhasDe('c-bia').length, caio: linhasDe('c-caio').length, tv: linhasDe('c-tv').length }).toEqual(antes)
    const doMestre = s.masterChat(MUNDO)
    const id = doMestre.sussurros?.at(-1)?.id ?? ''
    expect(doMestre.sussurros?.at(-1)?.narrador).toBe(true)
    // Uma página que adivinhe o id não entra na conta.
    subiu('c-bia', id)
    expect(s.masterChat(MUNDO).naTela?.get(id)).toEqual({ para: ['Ana'], subiu: [] })
    subiu('c-ana', id)
    expect(s.masterChat(MUNDO).naTela?.get(id)).toEqual({ para: ['Ana'], subiu: ['Ana'] })

    // A Bia cai. O que o Narrador disse enquanto ela estava fora ela lê na volta, no chat e no sussurro, sem subir.
    s.disconnect('c-bia')
    const enquantoFora = guardar(s.masterChatSend('O sino toca três vezes.', NA_TELA))
    expect(s.masterChat(MUNDO).naTela?.get(enquantoFora.chatAppended?.entry.id ?? '')?.para).toEqual(['Ana', 'Caio'])
    guardar(s.masterSussurro(bia.playerId, 'Bia, alguém mexeu na sua mala.', undefined, NA_TELA))
    const paraQuemEstaFora = s.masterChat(MUNDO).sussurros?.at(-1)?.id ?? ''
    expect(s.masterChat(MUNDO).naTela?.get(paraQuemEstaFora)).toEqual({ para: [], subiu: [] })
    entra('c-bia2', 'Bia', bia.resumeToken)
    guardar(s.broadcast(MUNDO))
    expect(tudoDe('c-bia2')).toContain('O sino toca três vezes.')
    expect(tudoDe('c-bia2')).toContain('mexeu na sua mala')
    expect(tudoDe('c-bia2')).toContain('"narrador":true')
    expect(tudoDe('c-bia2')).not.toContain('"tela"')
  })
})

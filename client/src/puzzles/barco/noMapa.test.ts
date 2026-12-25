import { describe, expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { validateTokenMove } from '../../lib/moveValidation'
import { VEHICLE_SEATS_MAX } from '../../lib/vehicle'
import { createHostSession, type HostWorld } from '../../net/hostSession'
import { mapaComPuzzle } from '../../net/puzzleNoHost'
import { GESTO_DA_OBRA } from './barco'
import { barco, cais, EFEITOS, GRADE, LUGARES, PASSO } from './cais.fixture'
import { ligarOBarco, porNoBarco, tirarDoBarco, valendoNoBarco } from './noMapa'

/** A MELHORIA NO BARCO DO MAPA (25/12/2026): soma uma vez só, sai sem deixar resto, e a jogadora só sabe do passo que é dela. */
describe('A melhoria valendo no barco do mapa', () => {
  it('soma uma vez só, para no teto de lugares, sai sem deixar resto e vai para o arquivo', () => {
    const solto = cais()
    expect(porNoBarco(solto, 'd1', 'velaMaior'), 'sem barco ligado nada muda').toBe(solto)
    const antes = ligarOBarco(solto, 'd1', 'barco')
    const cheio = EFEITOS.reduce((map, { id }) => porNoBarco(porNoBarco(map, 'd1', id), 'd1', id), antes)
    expect(barco(cheio)).toEqual({ lugares: VEHICLE_SEATS_MAX, passageiros: ['ana', 'bia'], melhorias: [{ id: 'velaMaior', de: 'd1', casas: 2 }, { id: 'porao', de: 'd1', lugares: VEHICLE_SEATS_MAX - LUGARES }] })
    expect(cheio.lights).toMatchObject([{ attachedTokenId: 'barco', radius: 4 * GRADE }])
    expect(valendoNoBarco(cheio, 'd1', 'figura'), 'a figura de proa só enfeita').toBe(false)
    const lido = deserializeMap(serializeMap(cheio))
    expect([barco(lido), lido.desafios?.[0].barcoLigado]).toEqual([barco(cheio), 'barco'])
    const vazio = EFEITOS.reduce((map, { id }) => tirarDoBarco(map, 'd1', id), cheio)
    expect([barco(vazio), vazio.lights]).toEqual([barco(antes), antes.lights])
    // Trocar de barco devolve ao de antes o que era dele.
    expect(barco(ligarOBarco(cheio, 'd1', 'outro'))).toEqual({ lugares: LUGARES, passageiros: ['ana', 'bia'] })
  })

  it('a vela pronta faz quem dirige andar mais, e só a tela dela sabe disso', () => {
    let map = porNoBarco(ligarOBarco(cais(), 'd1', 'barco'), 'd1', 'lanterna')
    let n = 0
    let agora = 1000
    const s = createHostSession({ code: 'AB12CD', visionRadius: 900, now: () => (agora += 2000), randomId: () => `id-${(n += 1)}` })
    const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Cais', map }, background: [] })
    const fio: Record<string, string> = { ana: '', bia: '' }
    const anotar = (r: ReturnType<typeof s.broadcast>) => {
      for (const { clientId, msg } of r.outbound) if (clientId in fio) fio[clientId] += JSON.stringify(msg)
      return r
    }
    for (const nome of ['ana', 'bia']) {
      const entrou = anotar(s.handleMessage(nome, { type: 'join', code: 'AB12CD', name: nome }, mundo())).outbound[0]?.msg
      if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(entrou.playerId, nome)
      anotar(s.broadcast(mundo()))
    }
    const alcance = (quem: string): number => {
      const r = validateTokenMove(map, { playerId: 'p', tokenId: quem, x: 220 + 12 * GRADE, y: 200 }, { p: [quem] })
      return r.ok ? Math.round((r.x - 220) / GRADE) : -1
    }
    expect(alcance('ana')).toBe(PASSO)
    anotar(s.handleMessage('ana', { type: 'puzzle.entrar', desafioId: 'd1' }, mundo()))
    const melhorou = [{ tipo: 'material', obra: 'velaMaior', vagaId: 'lona' } as const, { tipo: 'trabalhar', obra: 'velaMaior', ate: GESTO_DA_OBRA.velaMaior.passos } as const].map((acao) => {
      const { applyPuzzle, outbound } = anotar(s.handleMessage('ana', { type: 'puzzle.acao', desafioId: 'd1', rev: 0, acao }, mundo()))
      if (applyPuzzle === undefined) throw new Error(`recusou ${acao.tipo}: ${JSON.stringify(outbound).slice(0, 400)}`)
      map = mapaComPuzzle(map, applyPuzzle)
      if (applyPuzzle.melhorou !== undefined) map = porNoBarco(map, 'd1', applyPuzzle.melhorou)
      return applyPuzzle.melhorou
    })
    expect(melhorou).toEqual([undefined, 'velaMaior'])
    expect([alcance('ana'), alcance('bia')], 'quem dirige anda mais; a passageira, não').toEqual([PASSO + 2, PASSO])
    anotar(s.broadcast(mundo()))
    expect(fio.ana).toContain('"passoDoBarco":2')
    expect(fio.bia).not.toContain('passoDoBarco')
    expect(fio.bia, 'a lanterna do barco chega como luz').toContain('"attachedTokenId":"barco"')
    for (const texto of Object.values(fio)) for (const segredo of ['barcoLigado', '"de":"d1"', 'daMelhoria']) expect(texto).not.toContain(segredo)
  })
})

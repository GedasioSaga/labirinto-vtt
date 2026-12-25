import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../../lib/desafios'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { validateTokenMove } from '../../lib/moveValidation'
import { VEHICLE_SEATS_MAX, vehicleOf } from '../../lib/vehicle'
import { createHostSession, type HostWorld } from '../../net/hostSession'
import { mapaComPuzzle } from '../../net/puzzleNoHost'
import type { MapData, Token } from '../../types/map'
import type { MelhoriaDoBarco } from '../tipos'
import { barcoPadrao, GESTO_DA_OBRA, itemDoMaterial, materialPronto } from './barco'
import { ligarOBarco, porNoBarco, tirarDoBarco, valendoNoBarco } from './noMapa'

/** A MELHORIA NO BARCO DO MAPA (25/12/2026): soma uma vez só, sai sem deixar resto, e a jogadora só sabe do passo que é dela. */
const GRADE = 40
const PASSO = 3
const LUGARES = 10
const EFEITOS: readonly { id: MelhoriaDoBarco; valor: number }[] = [
  { id: 'velaMaior', valor: 2 },
  { id: 'porao', valor: 5 },
  { id: 'lanterna', valor: 4 },
  { id: 'figura', valor: 0 },
]
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

function cais(): MapData {
  const base = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (base.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const melhorias = EFEITOS.map(({ id, valor }) => ({ id, valor, efeito: true, materiais: [materialPronto('lona', 1)] }))
  const futuro = { ...barcoPadrao(), modo: 'melhorar' as const, melhorias, quantas: 0 }
  return {
    ...createEmptyMap('mapa', 'Cais', 40, 30, GRADE),
    movement: { maxStepCells: PASSO },
    tokens: [
      { ...ficha('barco', 220, 200), veiculo: { lugares: LUGARES, passageiros: ['ana', 'bia'] } },
      { ...ficha('outro', 420, 200), veiculo: { lugares: 2 } },
      { ...ficha('ana', 220, 200), mochila: [{ id: 'lona', nome: 'Lona', itemId: itemDoMaterial('lona'), quantidade: 1 }] },
      ficha('bia', 220, 200),
    ],
    desafios: [{ ...base, minigame: { ...base.minigame, puzzle: { ...base.minigame.puzzle, encaixes: [], troca: null, futuro } } }],
  }
}

const barco = (map: MapData, id = 'barco') => {
  const token = map.tokens.find((outro) => outro.id === id)
  return token === undefined ? null : vehicleOf(token)
}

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
    let map = ligarOBarco(cais(), 'd1', 'barco')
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
    for (const texto of Object.values(fio)) for (const segredo of ['barcoLigado', '"de":"d1"']) expect(texto).not.toContain(segredo)
  })
})

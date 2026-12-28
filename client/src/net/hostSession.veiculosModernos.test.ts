/**
 * OS VEÍCULOS DE HOJE NA MESA (28/12/2026): os oito viram ficha e voltam iguais, a viatura que a jogadora dirige aponta para onde
 * anda, o giroflex que o mestre apaga na ficha apaga na tela dela, e o veículo oculto não chega.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { criarMovel } from '../lib/mobilia'
import { useMapStore } from '../stores/mapStore'
import type { MapData, TipoMobilia, Token } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

const G = 50
const VEICULOS: readonly (readonly [TipoMobilia, number])[] = [
  ['viaturaDePolicia', 4], ['ambulancia', 4], ['moto', 2], ['bicicleta', 1], ['onibus', 20], ['furgao', 8], ['caminhao', 3], ['foodTruck', 3],
]
const loja = () => useMapStore.getState()
const mapa = (): MapData => loja().map
const veiculo = (): Token | undefined => mapa().tokens.find((t) => t.corpo !== undefined)
const patio = (tipo: TipoMobilia): MapData => ({
  ...createEmptyMap('m', 'Pátio', 30, 30, G),
  props: [{ ...criarMovel(tipo, { x: 12 * G, y: 12 * G }, G, 'so-do-mestre'), rotation: 45 }],
  tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 12 * G, y: 14 * G, size: 1, image: null, playerCharacter: true }],
})

describe('os veículos de hoje', () => {
  it('os oito viram ficha com os lugares deles, olhando para a frente da arte, e voltam iguais; o carro batido não vira', () => {
    for (const [tipo, lugares] of VEICULOS) {
      loja().loadMap(patio(tipo))
      const antes = mapa().props
      expect(loja().virarVeiculo('so-do-mestre'), tipo).toBeNull()
      // Sem giro a arte olha para a direita (90); com 45 de giro, 135.
      expect(veiculo(), tipo).toMatchObject({ rotation: 135, veiculo: { lugares } })
      expect(loja().virarObjeto(veiculo()?.id ?? ''), tipo).toBeNull()
      expect(mapa().props, tipo).toEqual(antes)
    }
    loja().loadMap(patio('carroBatido'))
    expect(loja().virarVeiculo('so-do-mestre')).not.toBeNull()
  })

  describe('a viatura com a jogadora', () => {
    let s: HostSession
    let agora = 0
    let ultima: readonly Token[] = []
    const manda = (msg: Record<string, unknown>) => {
      agora += 1000
      const r = s.handleMessage('c1', JSON.stringify(msg), mapa())
      if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
      if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)
      return r.outbound[0]?.msg
    }
    const naTelaDela = (): Token | undefined => {
      for (const { msg } of s.broadcast(mapa()).outbound) if (msg.type === 'snapshot') ultima = msg.map.tokens
      return ultima.find((t) => t.corpo !== undefined)
    }

    beforeEach(() => {
      let n = 0
      ultima = []
      loja().loadMap(patio('viaturaDePolicia'))
      s = createHostSession({ code: 'VTR123', visionRadius: 2000, now: () => agora, randomId: () => `id-${(n += 1)}` })
      const welcome = s.handleMessage('c1', { type: 'join', code: 'VTR123', name: 'c1' }, mapa()).outbound.find((o) => o.msg.type === 'welcome')?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'ana')
      loja().virarVeiculo('so-do-mestre')
    })

    it('ela dirige e a frente segue o caminho; o mestre apaga e enfraquece o giroflex na ficha, a tela dela mostra e a peça de volta guarda', () => {
      const id = veiculo()?.id ?? ''
      manda({ type: 'vehicle.board', reqId: 'v', tokenId: 'ana', vehicleId: id })
      expect(manda({ type: 'token.move', reqId: 'a', tokenId: 'ana', x: 12 * G, y: 18 * G })).toMatchObject({ type: 'token.move.accepted' })
      expect(veiculo()).toMatchObject({ x: 12 * G, y: 18 * G, rotation: 180 })
      expect(naTelaDela()?.corpo?.objeto).not.toHaveProperty('luminoso')

      // O arrasto da força é um passo só do Ctrl+Z; o interruptor, outro.
      const passos = loja().past.length
      for (const forca of [0.7, 0.5, 0.3]) loja().mudarLuzesDoVeiculo(id, { forca })
      loja().mudarLuzesDoVeiculo(id, { desligado: true })
      expect(loja().past.length - passos).toBe(2)
      expect(naTelaDela()?.corpo?.objeto.luminoso).toEqual({ forca: 0.3, desligado: true })
      expect(JSON.stringify(naTelaDela())).not.toContain('so-do-mestre')
      expect(deserializeMap(serializeMap(mapa())).tokens).toEqual(mapa().tokens)
      loja().undo()
      expect(naTelaDela()?.corpo?.objeto.luminoso).toEqual({ forca: 0.3 })
      manda({ type: 'vehicle.unboard', reqId: 'u', tokenId: 'ana', vehicleId: id })
      expect(loja().virarObjeto(id)).toBeNull()
      expect(mapa().props[0]).toMatchObject({ mobilia: 'viaturaDePolicia', luminoso: { forca: 0.3 }, rotation: 90 })
    })

    it('a viatura oculta não chega a ela, nem com o giroflex aceso', () => {
      expect(naTelaDela()).toBeDefined()
      loja().updateToken(veiculo()?.id ?? '', { hidden: true })
      loja().mudarLuzesDoVeiculo(veiculo()?.id ?? '', { forca: 1 })
      expect(naTelaDela()).toBeUndefined()
      expect(JSON.stringify(ultima)).not.toContain('viaturaDePolicia')
    })
  })
})

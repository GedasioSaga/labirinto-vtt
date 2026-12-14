// @vitest-environment node
/**
 * OBJETO QUE BRILHA E FAZ SOM (0.6.41): o campo vai inteiro ao arquivo, e ao jogador só do objeto que ele vê, sem o
 * nome do arquivo. A luz do brilho chega com as outras luzes.
 */
import { describe, expect, it } from 'vitest'
import { midiasDaMensagem, SONS_DE_OBJETO_LIBERADOS_MAX } from '../net/liberacaoDosSons'
import type { MapData, Prop, SomDoObjeto, Token } from '../types/map'
import { BRILHO_PADRAO, comAlarmeNoMapa, lerBrilhoDoObjeto, lerSomDoObjeto } from './brilhoESomDoObjeto'
import { luzesDosItens } from './luzDoItem'
import { sonsAOuvir } from './sons/sonsDosObjetos/mistura'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'

const ARQUIVO = `${'a'.repeat(64)}.mp3`
const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 250, y: 300, size: 1, image: null }
const objeto = (extra: Partial<Prop> = {}): Prop => ({ id: 'caixa', src: '', x: 325, y: 300, width: 50, height: 50, linkedMapPath: null, ...extra })
const mapa = (...props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Torre', 20, 20, 50), tokens: [lara], props })
const daJogadora = (map: MapData, raio = 400): MapData => filterMapForPlayer(map, 'p', { p: ['lara'] }, raio).map

describe('o brilho e o som no arquivo e na jogadora', () => {
  it('o alarme vai e volta no arquivo; a jogadora recebe o som e a luz, e mapa sem eles salva como sempre', () => {
    const comAlarme = comAlarmeNoMapa(mapa(objeto()), 'caixa')
    const json = serializeMap(comAlarme)
    const lido = deserializeMap(json)
    expect(lido.props[0]?.brilho).toEqual(BRILHO_PADRAO)
    expect(serializeMap(lido)).toBe(json)
    const recebido = daJogadora(lido)
    expect(recebido.props[0]?.som).toEqual({ fonte: 'pronto:alarme', volume: 0.7, alcance: 10 })
    expect(recebido.props[0]?.brilho).toBeUndefined()
    expect(recebido.lights).toHaveLength(1)
    expect(recebido.lights[0]).toMatchObject({ color: BRILHO_PADRAO.cor, radius: 200, ritmo: { tipo: 'pulsa', minimo: 0 }, tingeDoObjeto: { forca: 0.8 } })
    expect(serializeMap(mapa(objeto()))).not.toMatch(/brilho|"som"/)
  })

  it('objeto escondido, quebrado ou apagado do mapa cala e apaga, nas duas telas', () => {
    const comAlarme = comAlarmeNoMapa(mapa(objeto()), 'caixa')
    const alarme = comAlarme.props[0] ?? objeto()
    const ouvidos = [{ x: lara.x, y: lara.y }]
    expect(luzesDosItens(comAlarme)).toHaveLength(1)
    expect(sonsAOuvir(comAlarme.props, ouvidos, 50)).toHaveLength(1)
    const semOAlarme = (map: MapData) => {
      expect(luzesDosItens(map), 'o mestre não vê o brilho').toEqual([])
      expect(sonsAOuvir(map.props, ouvidos, 50), 'o mestre não ouve').toEqual([])
      const daTela = daJogadora(map)
      expect(daTela.lights, 'a jogadora não vê o brilho').toEqual([])
      expect(daTela.props.some((p) => p.som !== undefined), 'a jogadora não ouve').toBe(false)
    }
    semOAlarme(mapa({ ...alarme, hidden: true }))
    semOAlarme(mapa({ ...alarme, mobilia: 'caixaQuebrada' }))
    semOAlarme({ ...comAlarme, props: [] })
  })

  it('mapa salvo antes da 0.6.41 abre e salva igual, com objetos, luzes e fichas', () => {
    const antigo = serializeMap({ ...mapa(objeto({ mobilia: 'bau' }), objeto({ id: 'barril', x: 500, mobilia: 'barril' })), lights: [{ id: 'l1', x: 100, y: 100, radius: 200, color: '#ffaa55', intensity: 0.8 }] })
    expect(antigo).not.toMatch(/brilho|"som"|ritmo|tinge/)
    expect(serializeMap(deserializeMap(antigo))).toBe(antigo)
  })

  it('segredo não vaza: objeto oculto, desligado ou fora da vista não leva som, e o nome do arquivo fica com o mestre', () => {
    const som: SomDoObjeto = { fonte: `midia:${ARQUIVO}`, volume: 0.5, alcance: 12, nome: 'Grito do porão' }
    const visto = daJogadora(mapa(objeto({ som })))
    expect(visto.props[0]?.som).toEqual({ fonte: `midia:${ARQUIVO}`, volume: 0.5, alcance: 12 })
    for (const escondido of [objeto({ som, secret: true }), objeto({ som, hidden: true }), objeto({ som: { ...som, desligado: true } }), objeto({ som, x: 950, y: 950 })]) {
      expect(JSON.stringify(daJogadora(mapa(escondido), 200))).not.toContain(ARQUIVO)
    }
  })
})

describe('valor torto e arquivo liberado', () => {
  it('torto sai, número fora da faixa é preso, e o resto fica', () => {
    for (const torto of [null, 'alarme', 3, [], {}, { fonte: 'http://x/a.mp3', volume: 1, alcance: 5 }, { fonte: 'pronto:nada', volume: 1, alcance: 5 }]) expect(lerSomDoObjeto(torto), JSON.stringify(torto)).toBeUndefined()
    expect(lerSomDoObjeto({ fonte: 'pronto:fogo', volume: 9, alcance: 500, aCada: { min: 30, max: 5 } })).toEqual({ fonte: 'pronto:fogo', volume: 1, alcance: 40, aCada: { min: 5, max: 30 } })
    expect(lerBrilhoDoObjeto({ cor: 'vermelho', alcance: 4, forca: 1 })).toBeUndefined()
  })

  it('a tela libera só os arquivos dos objetos que ela leva, no mapa inteiro e no remendo, com teto', () => {
    const som = { fonte: `midia:${ARQUIVO}`, volume: 1, alcance: 5 }
    expect(midiasDaMensagem({ type: 'snapshot', map: { props: [{ som }, { som }, { som: { ...som, fonte: 'pronto:alarme' } }, {}] } })).toEqual([ARQUIVO])
    expect(midiasDaMensagem({ type: 'patch', map: { items: { props: { change: [{ som }] } } } })).toEqual([ARQUIVO])
    const muitos = Array.from({ length: 40 }, (_, i) => ({ som: { ...som, fonte: `midia:${i.toString(16).padStart(64, '0')}.ogg` } }))
    expect(midiasDaMensagem({ type: 'delta', map: { set: { props: muitos } } })).toHaveLength(SONS_DE_OBJETO_LIBERADOS_MAX)
  })
})

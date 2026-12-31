/**
 * A BASE DA MARINHA PELO PAINEL: o que os botões Pôr, Refazer, Mudar e Tirar fazem ao mapa, já com tudo o que cada passo do editor acerta sozinho.
 * O robô (`regras/marinha/bases.robo.test.ts`) confere a planta; aqui se confere o que chega ao mapa do mestre e o que é dele.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { isTokenPathClear } from '../lib/collision'
import { naAreiaPintada } from '../lib/agua/bancos'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { criarMovel } from '../lib/mobilia'
import { ehPecaDeCanhao } from '../regras/canhao'
import { ESCOLHAS_DE_FABRICA } from '../regras/marinha/escolhas'
import { plantaDaBase } from '../regras/marinha/planta'
import { paredesDoChaoParaAFicha } from '../regras/movimento/paredes'
import { podePegar } from '../regras/pegaDoCanhao'
import { alturaNoPonto } from '../regras/relevo/altura'
import { porMontanha } from '../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../regras/relevo/noMapa'
import type { MapData, Token } from '../types/map'
import type { BaseNoMapa, EscolhasDaBase } from '../types/mapa/marinha'
import type { BaseFeita, RecusaDaBase } from './mapa/fatiaDaMarinha'
import { useMapStore } from './mapStore'

const G = 50
const store = () => useMapStore.getState()
const mapa = (): MapData => store().map
const abrir = (map: MapData, pisoAtivo = 0): void => {
  store().loadMap(map)
  useMapStore.setState({ pisoAtivo })
}
const com = (muda: Partial<EscolhasDaBase>): EscolhasDaBase => ({ ...ESCOLHAS_DE_FABRICA, semente: 77, ...muda })
const FORTALEZA = com({ tipo: 'fortaleza', jeito: 'aneis' })
const POSTO = com({ tipo: 'simples', jeito: 'vigia' })

const feita = (volta: BaseFeita | RecusaDaBase): BaseFeita => {
  if (typeof volta === 'string') throw new Error(`a base não entrou: ${volta}`)
  return volta
}
const por = (escolhas: EscolhasDaBase, casas: readonly [number, number] = [40, 40]): BaseFeita => feita(store().porBase(escolhas, plantaDaBase(escolhas), { x: casas[0] * G, y: casas[1] * G }, ''))
const refazer = (base: BaseNoMapa, escolhas: EscolhasDaBase): BaseFeita => feita(store().refazerBase(base.id, escolhas, plantaDaBase(escolhas)))
const pisosDe = (lista: readonly { readonly piso?: number }[]): number[] => [...new Set(lista.map((p) => p.piso ?? 0))].sort()
const doMestre = (map: MapData): MapData => ({ ...map, props: [...map.props, criarMovel('armario', { x: 60 * G, y: 20 * G }, G, 'do-mestre')] })

describe('a base da Marinha no mapa do mestre', () => {
  beforeEach(() => abrir(createEmptyMap('m', 'Base', 60, 60, G)))

  it('a torre da fortaleza fica em três andares, e Refazer visto de outro andar não a tira do dela; nada disso conta como mexida, nem reabrindo o arquivo', () => {
    const { base } = por(FORTALEZA)
    expect([pisosDe(mapa().walls), pisosDe(mapa().regions), pisosDe(mapa().stairs)]).toEqual([[0, 1, 2], [0, 1, 2], [0, 1]])
    expect(store().baseMexida(base.id)).toBe(false)
    abrir(deserializeMap(serializeMap(mapa())), 1)
    expect(store().baseMexida(base.id), 'reaberta do arquivo').toBe(false)

    refazer(base, { ...FORTALEZA, semente: 78 })
    expect([pisosDe(mapa().walls), pisosDe(mapa().stairs)]).toEqual([[0, 1, 2], [0, 1]])
    expect(mapa().walls.filter((w) => (w.piso ?? 0) === 0).length).toBeGreaterThan(mapa().walls.length / 2)
    // O canhão do alto da muralha é de quem subiu: do pé do muro, do lado de fora, ninguém o pega.
    const canhao = mapa().props.find((p) => p.mobilia === 'canhaoDeMuralha' && p.canhao !== undefined)
    if (canhao === undefined) throw new Error('a fortaleza não tem canhão no alto')
    const giro = ((canhao.rotation ?? 0) * Math.PI) / 180
    const aDistancia = (casas: number) => ({ x: canhao.x + Math.cos(giro) * casas * G, y: canhao.y + Math.sin(giro) * casas * G })
    expect([podePegar(canhao, aDistancia(-1.2), mapa()), podePegar(canhao, aDistancia(2.9), mapa())]).toEqual([null, 'Chegue mais perto'])
    expect(ehPecaDeCanhao('casamata')).toBe(true)
  })

  it('o morro da ilha tem altura e se sobe a pé até a bateria; tirar a ilha não leva a montanha de outro andar', () => {
    const vazio = createEmptyMap('m', 'Ilha', 170, 130, G)
    const { map: comMontanha } = comOGestoNoRelevo(vazio, 1, porMontanha(cenaDoRelevo(vazio, 1), { x: 60, y: 60, raio: 12, semente: 3 }))
    abrir(comMontanha)
    const { base } = por(com({ tipo: 'ilha', jeito: 'baia' }))
    const bateria = mapa().props.find((p) => p.mobilia === 'canhaoGiratorioDuplo' && alturaNoPonto(mapa(), p) === 6)
    if (bateria === undefined) throw new Error('não há canhão no alto do morro')
    // Uma onda de passos de um quadrado, com a mesma regra do passo da ficha: da bateria ao chão da ilha.
    const vistos = new Set<string>()
    let onda = [{ x: bateria.x - G, y: bateria.y + 2 * G }]
    let chegou = false
    for (let volta = 0; volta < 70 && onda.length > 0 && !chegou; volta += 1) {
      onda = onda.flatMap((de) => [[G, 0], [-G, 0], [0, G], [0, -G]].flatMap(([dx, dy]) => {
        const ate = { x: de.x + dx, y: de.y + dy }
        const chave = `${ate.x.toFixed(0)},${ate.y.toFixed(0)}`
        const ficha = { id: 'f', ...de, size: 1 } as Token // as: só o que o passo lê
        if (vistos.has(chave) || !isTokenPathClear(ficha, ate, paredesDoChaoParaAFicha([], mapa(), ficha))) return []
        vistos.add(chave)
        chegou ||= alturaNoPonto(mapa(), ate) === 0
        return [ate]
      }))
    }
    expect(chegou, 'do alto do morro ao chão').toBe(true)
    // A areia do mar é só a praia em volta: por cima da terra ela taparia o pátio, as ruas e a mata.
    const emTerra = mapa().props.filter((p) => p.mobilia === 'estatuaDoAlmirante' || p.mobilia === 'canhaoGiratorioDuplo')
    expect([emTerra.length > 0, emTerra.some((p) => (mapa().aguas ?? []).some((a) => naAreiaPintada(a.bancos, G, p.x, p.y)))]).toEqual([true, false])
    expect(store().tirarBase(base.id)).toBe(true)
    expect(mapa().alturas?.flatMap((a) => a.formas.map((f) => [a.piso, f.tipo]))).toEqual([[1, 'montanha']])
  })

  it('o que o mestre muda numa peça da base conta como mexida; a porta que alguém abriu e o nome novo, não', () => {
    const { base } = por(POSTO)
    const mudar = (muda: (m: MapData) => MapData): boolean => {
      const antes = mapa()
      useMapStore.setState({ map: muda(antes) })
      const mexida = store().baseMexida(base.id)
      useMapStore.setState({ map: antes })
      return mexida
    }
    const naPorta = (door: object) => (m: MapData): MapData => {
      const k = m.walls.findIndex((w) => w.door !== null)
      return { ...m, walls: m.walls.map((w, i) => (i === k && w.door !== null ? { ...w, door: { ...w.door, ...door } } : w)) }
    }
    const noArmario = (campos: object) => (m: MapData): MapData => ({ ...m, props: m.props.map((p) => (p.mobilia === 'armarioDeFerro' || p.mobilia === 'beliche' ? { ...p, ...campos } : p)) })
    expect(mudar(naPorta({ open: true })), 'a porta aberta').toBe(false)
    expect(mudar(naPorta({ locked: true })), 'a porta trancada').toBe(true)
    expect(mudar(noArmario({ mobiliaVersao: 'outra' })), 'a versão').toBe(true)
    expect(mudar(noArmario({ secret: true })), 'o segredo').toBe(true)
    store().renomearBase(base.id, 'Posto da Neblina')
    expect(store().baseMexida(base.id), 'o nome novo').toBe(false)
    // O nome apagado não tira a base da lista ao reabrir.
    store().renomearBase(base.id, '')
    expect(deserializeMap(serializeMap(mapa())).basesDaMarinha?.map((b) => b.nome.length > 0)).toEqual([true])
  })

  it('a base que cresce contorna o que é do mestre, e o mapa com as fichas dele não conta como vazio', () => {
    abrir(doMestre(createEmptyMap('m', 'Base', 90, 60, G)))
    const { base } = por(POSTO, [24, 24])
    const { base: maior } = refazer(base, com({ tipo: 'media', jeito: 'patio' }))
    const dentro = ({ x, y }: { readonly x: number; readonly y: number }, { x: x0, y: y0, largura, altura }: BaseNoMapa): boolean => x > x0 && y > y0 && x < x0 + largura && y < y0 + altura
    expect(dentro({ x: 60 * G, y: 20 * G }, maior)).toBe(false)

    const heroi = { id: 'heroi', characterId: null, name: 'Heroi', x: 45 * G, y: 45 * G, size: 1, image: null } as Token // as: a ficha mínima de hoje
    abrir({ ...createEmptyMap('m', 'Fichas', 100, 100, G), tokens: [heroi] })
    const { base: longeDele } = por(POSTO, [45, 45])
    expect(dentro(heroi, longeDele)).toBe(false)
    expect(mapa().aguas?.some((a) => a.reto === true), 'o mar até a borda').toBe(false)
  })
})

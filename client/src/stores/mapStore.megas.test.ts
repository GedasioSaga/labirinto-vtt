/**
 * AS MEGAESTRUTURAS PELO PAINEL: o que os botões Pôr, Refazer, Tirar e "O que se mexe" fazem ao mapa, já com tudo o que cada passo do editor acerta
 * sozinho. O robô (`regras/megaestruturas/megas.robo.test.ts`) confere a planta; aqui se confere o que chega ao mapa do mestre e o que é dele.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { aguaQueBarraNoPonto } from '../lib/agua/regra'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { criarMovel } from '../lib/mobilia'
import { efeitoDeComporta } from '../regras/automacao/efeitos/comporta'
import { novoMundo } from '../regras/automacao/mundo'
import { comOTipoDeMega, MEGA_DE_FABRICA } from '../regras/megaestruturas/escolhas'
import { plantaDaMega } from '../regras/megaestruturas/planta'
import type { MapData } from '../types/map'
import type { EscolhasDaMega } from '../types/mapa/megaestruturas'
import type { MegaFeita, RecusaDaMega } from './mapa/fatiaDasMegas'
import { useMapStore } from './mapStore'

const G = 50
const store = () => useMapStore.getState()
const mapa = (): MapData => store().map
const TORRE: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, 'torreFabrica'), tamanho: 'pequena', semente: 77 }
const feita = (volta: MegaFeita | RecusaDaMega): MegaFeita => {
  if (typeof volta === 'string') throw new Error(`ela não entrou: ${volta}`)
  return volta
}
const por = (escolhas: EscolhasDaMega, emPedacos = false): MegaFeita => feita(store().porMega(escolhas, plantaDaMega(escolhas), { x: 30 * G, y: 30 * G }, '', emPedacos))
const semVazias = (map: MapData): string => JSON.stringify(map)

describe('as megaestruturas no mapa do mestre', () => {
  beforeEach(() => store().loadMap({ ...createEmptyMap('m', 'Mega', 70, 70, G), props: [criarMovel('armario', { x: 69 * G, y: 69 * G }, G, 'do-mestre')] }))

  it('entra em levas e um Ctrl+Z tira tudo; o arquivo aberto de novo não parece mexido, e o que o mestre muda parece', () => {
    const antes = semVazias(mapa())
    const { mega } = por(TORRE, true)
    expect(mapa().props.length, 'a primeira leva').toBeLessThan(20)
    while (store().proximaLeva()) expect(mapa().megaestruturas).toHaveLength(1)
    expect(mega.pecas.filter((p) => p.tipo === 'objeto').every((p) => mapa().props.some((q) => q.id === p.id))).toBe(true)
    expect(store().megaMexida(mega.id)).toBe(false)
    const inteiro = mapa()
    store().undo()
    expect(semVazias(mapa())).toBe(antes)

    const gravado = serializeMap(inteiro)
    expect(JSON.parse(gravado).versaoDoFormato, 'o formato que ela pede').toBe(75)
    store().loadMap(deserializeMap(gravado))
    expect(store().megaMexida(mega.id), 'reaberta do arquivo').toBe(false)
    const maquina = mapa().props.find((p) => p.mobilia === 'turbogerador')
    if (maquina === undefined) throw new Error('a torre não tem turbina')
    store().moveProp(maquina.id, maquina.x + 10, maquina.y)
    expect(store().megaMexida(mega.id), 'com a turbina fora do lugar').toBe(true)
  })

  it('a chave para tudo de uma vez sem contar como mexida; Refazer troca a planta e deixa o que é do mestre; Tirar leva só o que é dela', () => {
    const { mega } = por(TORRE)
    const girando = (): number => mapa().props.filter((p) => mega.pecas.some((q) => q.id === p.id) && p.efeitos?.giro?.desligado === true).length
    expect(girando()).toBe(0)
    store().mexerMega(mega.id, { mexe: { ...mega.mexe, ligado: false } })
    expect(girando(), 'as máquinas paradas pela chave').toBeGreaterThan(1)
    expect(store().megaMexida(mega.id), 'a chave dela não é mexer nela').toBe(false)

    const outra: EscolhasDaMega = { ...TORRE, semente: 78, estado: 'emRuina' }
    const { mega: nova } = feita(store().refazerMega(mega.id, outra, plantaDaMega(outra)))
    expect(mapa().megaestruturas?.map((m) => m.estado)).toEqual(['emRuina'])
    expect(mega.pecas.some((p) => mapa().props.some((q) => q.id === p.id)), 'sobrou peça da de antes').toBe(false)
    expect(store().tirarMega(nova.id)).toBe(true)
    expect(mapa().props.map((p) => p.id)).toEqual(['do-mestre'])
    expect([mapa().walls, mapa().regions, mapa().stairs, mapa().abismos ?? [], mapa().plataformas ?? [], mapa().megaestruturas ?? []].map((l) => l.length)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('na barragem, a calha da comporta fechada fica seca e se anda nela; a alavanca da galeria, um andar abaixo, abre, e a água volta', () => {
    por({ ...comOTipoDeMega(MEGA_DE_FABRICA, 'barragem'), tamanho: 'pequena', semente: 77 })
    const fechada = mapa().props.find((p) => p.mobilia === 'comporta' && p.mobiliaVersao !== 'aberta')
    const alavanca = mapa().props.find((p) => p.mobilia === 'alavancaDeParede' && p.automacao?.efeitos.some((e) => e.tipo === 'comporta' && e.alvo === fechada?.id && e.valor === 'abrir') === true)
    if (fechada === undefined || alavanca?.automacao === undefined) throw new Error('nenhuma alavanca abre a comporta fechada')
    expect(alavanca.piso).toBe(-1)
    const naCalha = { x: fechada.x, y: fechada.y + 3 * G }
    expect(aguaQueBarraNoPonto(mapa(), 0)(naCalha), 'a calha seca').toBeNull()
    const mundo = efeitoDeComporta.aplicar({ efeito: alavanca.automacao.efeitos[0], sentido: 'ida', indice: 0, atrasoS: 0 }, novoMundo(mapa(), 0))
    expect(aguaQueBarraNoPonto(mundo.mapa, 0)(naCalha), 'a água de volta').not.toBeNull()
  })
})

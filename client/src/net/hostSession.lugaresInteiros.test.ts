/**
 * OS LUGARES INTEIROS (01/01/2027): o lugar pronto, a cena pronta, a base da Marinha, a megaestrutura e o vulcão põem dezenas de peças de
 * uma vez, e a tela da jogadora segue a mesma regra das peças soltas (`oQueElaViu.situacoes.ts`): ela depende só do que ela viu. A caverna e
 * o relevo que se editam, a árvore tirada, o moinho e o chão da mão têm a prova de cada um.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comACena } from '../regras/cenaPronta/cenas'
import { comOLugar, type LugarPosto } from '../regras/lugares/montar'
import { ESCOLHAS_DE_FABRICA, comOTipo } from '../regras/marinha/escolhas'
import { comABase } from '../regras/marinha/montar'
import { plantaDaBase } from '../regras/marinha/planta'
import { MEGA_DE_FABRICA, comOTipoDeMega } from '../regras/megaestruturas/escolhas'
import { comAMega } from '../regras/megaestruturas/montar'
import { plantaDaMega } from '../regras/megaestruturas/planta'
import { VULCAO_NOVO, porVulcao } from '../regras/relevo/vulcao'
import type { MapData } from '../types/map'
import { TIPOS_DE_CENA, TODOS_OS_LUGARES, type EscolhasDoLugar } from '../types/mapa/lugares'
import type { EscolhasDaBase, TipoDeBase } from '../types/mapa/marinha'
import { TIPOS_DE_MEGA, type EscolhasDaMega } from '../types/mapa/megaestruturas'
import { G, caixa, comPecas, muro, recebe, type Lugar, type Passo } from './oQueElaViu.fixture'

const campo: MapData = { ...createEmptyMap('m', 'Mapa', 160, 120, G), offFloor: 'free' }
/** O canto de cima e da esquerda do lugar, e de onde ele não se vê. */
const EM: Lugar = [60, 45]
const LONGE: Lugar = [5, 5]
/** A que distância dele ela passa, e quanto o lugar fechado passa dele, em casas. */
const DE_PERTO = 4.5
const FOLGA = 1

interface Posto {
  readonly map: MapData
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}
const ids = (): (() => string) => {
  let n = 0
  return () => `peca-${(n += 1)}`
}
function posto(map: MapData | undefined, lugar: { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number } | undefined): Posto {
  if (map === undefined || lugar === undefined) throw new Error('o lugar não coube')
  const [x0, y0] = [lugar.x / G, lugar.y / G]
  return { map, x0, y0, x1: x0 + lugar.largura / G, y1: y0 + lugar.altura / G }
}
const doLugar = (feito: LugarPosto | null): Posto => posto(feito?.map, feito?.lugar)
const ESCOLHAS: Omit<EscolhasDoLugar, 'tipo'> = { tamanho: 'pequeno', cor: 'azul', entrada: 0, gente: 'nenhuma', semente: 918273 }
const BASES: readonly TipoDeBase[] = ['simples', 'media', 'fortaleza']

const INTEIROS = new Map<string, () => Posto>([
  ...TODOS_OS_LUGARES.map((tipo): [string, () => Posto] => [tipo, () => doLugar(comOLugar(campo, 0, { ...ESCOLHAS, tipo }, { em: EM }, ids()))]),
  ...TIPOS_DE_CENA.map((tipo): [string, () => Posto] => [tipo, () => doLugar(comACena(campo, 0, { ...ESCOLHAS, tipo }, { em: EM }, ids()))]),
  ...BASES.map((tipo): [string, () => Posto] => [`base ${tipo}`, () => {
    const escolhas: EscolhasDaBase = { ...comOTipo(ESCOLHAS_DE_FABRICA, tipo), tamanho: 'menor', guarnicao: 0, entorno: 'terra' }
    const feita = comABase(campo, 0, escolhas, plantaDaBase(escolhas), { em: EM }, ids())
    return posto(feita?.map, feita?.base)
  }]),
  ...TIPOS_DE_MEGA.map((tipo): [string, () => Posto] => [tipo, () => {
    const escolhas: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, tipo), tamanho: 'pequena' }
    const feita = comAMega(campo, 0, escolhas, plantaDaMega(escolhas), { em: EM }, ids())
    return posto(feita?.map, feita?.mega)
  }]),
  ['vulcão', () => {
    const { map } = porVulcao(campo, 0, { ...VULCAO_NOVO, raio: 8, rios: 1, cinza: 1, atividade: 'dormindo' }, { lugar: [75, 55], semente: 7, novoId: ids(), novoIdDoCarimbo: ids() })
    return { map, x0: 58, y0: 38, x1: 92, y1: 72 }
  }],
])

/** A mesma cena sem peça nenhuma: fica só o que é dela inteira, como a hora e o ar. */
const semAsPecas = (map: MapData): MapData => ({
  ...map,
  floor: [], regions: [], walls: [], props: [], lights: [], stairs: [], drawings: [], pins: [],
  texturas: undefined, aguas: undefined, carimbos: undefined, alturas: undefined, cavernas: undefined, trilhos: undefined, trens: undefined, plataformas: undefined,
  abismos: undefined, penhascos: undefined, barranco: undefined, cidade: undefined, gente: undefined, lugares: undefined, basesDaMarinha: undefined, megaestruturas: undefined,
})

const naZona = ({ x0, y0, x1, y1 }: Posto, map: MapData): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: caixa(x0 - FOLGA, y0 - FOLGA, x1 + FOLGA, y1 + FOLGA) }] })
function naSecreta({ x0, y0, x1, y1 }: Posto, map: MapData): MapData {
  const [a, b, c, d]: Lugar[] = [[x0 - FOLGA, y0 - FOLGA], [x1 + FOLGA, y0 - FOLGA], [x1 + FOLGA, y1 + FOLGA], [x0 - FOLGA, y1 + FOLGA]]
  const daCasa = { regionId: 'casa' }
  return comPecas(map, {
    regions: [{ id: 'casa', points: caixa(a[0], a[1], c[0], c[1]), tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa' }, secret: true }],
    walls: [muro('casa-n', a, b, daCasa), muro('casa-l', b, c, daCasa), muro('casa-s', c, d, daCasa), muro('casa-o', d, a, daCasa)],
  })
}

/** Só na tela de quem lembra: a TV da mesa mostra a cena de agora. */
const APAGADO = 'apagado longe'

/** As situações em que as duas mesas, iguais no que ela viu, não mandaram a mesma coisa. */
function erros(lugar: Posto): string[] {
  const { map, x0, y0, x1, y1 } = lugar
  const sem = semAsPecas(map)
  const meio: Lugar = [(x0 + x1) / 2, (y0 + y1) / 2]
  const emVolta = (mesa: MapData): Passo[] => [{ map: mesa, ana: [x0 - DE_PERTO, meio[1]] }, { map: mesa, ana: [meio[0], y0 - DE_PERTO] }]
  const porDentro = (mesa: MapData): Passo[] => [...emVolta(mesa), { map: mesa, ana: [(x0 + meio[0]) / 2, meio[1]] }, { map: mesa, ana: meio }]
  const longe = (mesa: MapData): Passo => ({ map: mesa, ana: LONGE })
  const pares: Record<string, readonly [Passo[], Passo[]]> = {
    'nunca visto': [[longe(map)], [longe(sem)]],
    'dentro da zona oculta': [emVolta(naZona(lugar, map)), emVolta(naZona(lugar, sem))],
    'dentro da sala secreta fechada': [emVolta(naSecreta(lugar, map)), emVolta(naSecreta(lugar, sem))],
    [APAGADO]: [[...porDentro(map), longe(map), longe(sem)], [...porDentro(map), longe(map), longe(map)]],
  }
  const telas: readonly ('ana' | 'tv')[] = ['ana', 'tv']
  const diferem = telas.flatMap((quem) => {
    const falas = (passos: Passo[]): string => recebe(passos, null, quem).passos.join('\n')
    return Object.entries(pares).flatMap(([nome, [a, b]]) => ((quem === 'tv' && nome === APAGADO) || falas(a) === falas(b) ? [] : [`${nome} (${quem})`]))
  })
  // E o lugar à vista chega, senão a prova não diz nada.
  return JSON.stringify(recebe(porDentro(map)).tela) === JSON.stringify(recebe(porDentro(sem)).tela) ? [...diferem, 'à vista: não chegou'] : diferem
}

const SEM_PRESSA_MS = 120_000

describe('o lugar inteiro segue o que ela viu', () => {
  it.each([...INTEIROS])('%s', { timeout: SEM_PRESSA_MS }, (_nome, fazer) => {
    expect(erros(fazer())).toEqual([])
  })
})

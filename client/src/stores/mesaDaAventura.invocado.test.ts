/**
 * G1 (laboratório §3.3, "nasce colado no dono"), a prova no mapa de verdade: a mesa do app acha a área livre encostada
 * no dono (`casaAoLadoDoDono`) e, quando a imagem do cartão é `midia:`, põe a foto no token depois que ela carrega
 * (`fotoDoInvocado`): antes o token nascido sozinho ficava com o disco de iniciais.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { casasDoAlcance } from '../lib/batalha/alcance/casas'
import { mapaDoAlcance } from '../lib/batalha/alcance/segmentos'
import { textoDoDeslocamento, trechosDaParedeEscondida } from '../lib/batalha/deslocamento'
import type { PedidoDeDeslocamento } from '../lib/batalha/mesa'
import { caminhoNaPrevia, type FichaNaPrevia } from '../lib/batalha/previaDoMover'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar } from '../regras/caverna/gestos'
import { ALTO } from '../regras/caverna/malha'
import { porNivel } from '../regras/caverna/niveis'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { relevoDoAndar } from '../regras/relevo/dePe'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { encaixarPonte } from '../regras/relevo/passagens'
import type { MapData, Region, Token, Wall } from '../types/map'
import type { ManchaDeCelulas, PatamarDoRelevo } from '../types/mapa/relevo'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => {
    throw new Error('sem disco neste teste')
  }),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))
const FOTO = 'data:image/png;base64,QUJD'
vi.mock('../lib/batalha/fotoDoCartao', () => ({ fotoDoCartao: vi.fn(async (imagem: string | null) => (imagem === 'midia:armadura.png' ? FOTO : null)) }))

const { useMapStore } = await import('./mapStore')
const { mesaDaAventura } = await import('./mesaDaAventura')
const { ligarChaoNaTelaDela } = await import('./chaoNaTelaDela')
const { createEmptyMap } = await import('../lib/mapFactory')

const CENA = 'cena_do_colado'
/** O lado da casa do mapa de teste (px). */
const GRADE = 50
const token = (id: string, col: number, row: number, size = 1): Token => ({ id, characterId: null, name: id, x: (col + size / 2) * GRADE, y: (row + size / 2) * GRADE, size, image: null })

describe('a mesa do app: o invocado que nasce colado no dono (G1)', () => {
  it('a área 2x2 livre encostada no dono (a casa da Rosa ocupada fica de fora) e a foto midia: chega ao token', async () => {
    useMapStore.setState({ map: { ...createEmptyMap(CENA, 'Colado', 16, 10, GRADE), tokens: [token('kael', 2, 2), token('rosa', 1, 1)] } })
    // As áreas encostadas que pegam a casa da Rosa (1,1) não servem; a primeira livre, de cima para baixo, é a (2,0)-(3,1).
    expect(mesaDaAventura.casaAoLadoDoDono?.(CENA, 'kael', 2)).toEqual({ x: 3 * GRADE, y: 1 * GRADE })
    useMapStore.setState((estado) => ({ map: { ...estado.map, tokens: [...estado.map.tokens, token('armadura', 2, 0, 2)] } }))
    mesaDaAventura.fotoDoInvocado?.(CENA, 'armadura', 'midia:armadura.png')
    await vi.waitFor(() => expect(useMapStore.getState().map.tokens.find((candidato) => candidato.id === 'armadura')?.imageData).toBe(FOTO))
    // A foto que não carrega deixa o token como está (o disco de iniciais), sem erro.
    mesaDaAventura.fotoDoInvocado?.(CENA, 'kael', 'midia:sumiu.png')
    await new Promise((pronto) => setTimeout(pronto, 0))
    expect(useMapStore.getState().map.tokens.find((candidato) => candidato.id === 'kael')?.imageData).toBeUndefined()
  })
})

describe('a mesa do app: o invocado e o companion nascem onde a tela da dona deixa (29/12/2026)', () => {
  afterEach(() => ligarChaoNaTelaDela(() => null))

  const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * GRADE, y1: y1 * GRADE, x2: x2 * GRADE, y2: y2 * GRADE, blocksLight: true, blocksMove: true, door: null })
  /** As duas casas em que eles nascem com a volta livre: o invocado em (1, 1), o companion em (3, 2). */
  const asDuas = [token('uma', 1, 1), token('duas', 3, 2)]
  interface Caso {
    dono?: Token
    tokens?: Token[]
    /** O que a tela da dona tem, em cima do dono. `undefined` = ficha sem dona. */
    dela?: { tokens?: Token[]; walls?: Wall[]; cortadas?: Token[] }
    invocado: [col: number, row: number]
    companion: [col: number, row: number]
  }
  const CASOS: Record<string, Caso> = {
    'ficha que ela não vê: não desvia': { tokens: asDuas, dela: {}, invocado: [1, 1], companion: [3, 2] },
    'ficha à vista: desvia': { tokens: asDuas, dela: { tokens: asDuas }, invocado: [2, 1], companion: [1, 2] },
    'parede à vista: do lado de cá': { dela: { walls: [parede('de pé', 3, 0, 3, 10), parede('deitada', 0, 2, 16, 2)] }, invocado: [1, 2], companion: [1, 2] },
    'casa em que ela não chega: a próxima': { dela: { cortadas: asDuas }, invocado: [2, 1], companion: [1, 2] },
    'sem dona, no canto do mapa: dentro dele': { dono: token('kael', 15, 9), tokens: [token('a', 14, 8), token('b', 15, 8), token('c', 14, 9)], invocado: [13, 7], companion: [13, 7] },
  }
  it.each(Object.entries(CASOS))('%s', (_caso, { dono = token('kael', 2, 2), tokens = [], dela, invocado, companion }) => {
    const mapa = { ...createEmptyMap(CENA, 'Colado', 16, 10, GRADE), tokens: [dono, ...tokens] }
    useMapStore.setState({ map: mapa })
    if (dela !== undefined) {
      const { tokens: aVista = [], walls = [], cortadas = [] } = dela
      ligarChaoNaTelaDela((tokenId) => (tokenId === 'kael' ? { mapa: { ...mapa, tokens: aVista, walls }, cortada: (_de, casa) => cortadas.some(({ x, y }) => x === casa.x && y === casa.y) } : null))
    }
    const centro = ([col, row]: [number, number]) => ({ x: (col + 0.5) * GRADE, y: (row + 0.5) * GRADE })
    expect(mesaDaAventura.casaAoLadoDoDono?.(CENA, 'kael', 1), 'o invocado').toEqual(centro(invocado))
    const [posto] = mesaDaAventura.porCompanionsAoLado?.(CENA, 'kael', [{ personagemId: 'p-mimi', nome: 'Mimi' }]) ?? []
    expect(useMapStore.getState().map.tokens.find(({ id }) => id === posto?.tokenId), 'o companion').toMatchObject(centro(companion))
  })
})

describe('a mesa do app: o empurrão que para na parede (28/12/2026)', () => {
  it('a parede da sala secreta fechada segura a ficha e sai marcada como escondida; a que as jogadoras conhecem, não', () => {
    /** O empurrão de 5 casas que a parede de x = 6 casas segura; `secreta`: ela é da sala que ninguém achou. */
    const empurrar = (secreta: boolean) => {
      const cantos = [[6, 0], [9, 0], [9, 5], [6, 5]].map(([col, row]) => ({ x: col * GRADE, y: row * GRADE }))
      const walls = cantos.map((p, i): Wall => ({ id: `w${i}`, x1: p.x, y1: p.y, x2: cantos[(i + 1) % 4].x, y2: cantos[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: 'sala' }))
      const sala: Region = { id: 'sala', points: cantos, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, ...(secreta ? { secret: true } : {}) }
      useMapStore.setState({ map: { ...createEmptyMap(CENA, 'Colado', 16, 10, GRADE), tokens: [token('kael', 2, 2), token('rosa', 3, 2)], walls, regions: [sala] } })
      return mesaDaAventura.deslocarToken?.(CENA, 'rosa', { de: 'kael', rumo: 'longe', casas: 5 })
    }
    const aVista = empurrar(false)
    expect(aVista).toMatchObject({ casas: 2, parou: 'parede' })
    expect(aVista).not.toHaveProperty('paredeEscondida')
    expect(empurrar(true)).toEqual({ ...aVista, paredeEscondida: true })
  })
})

describe('a mesa do app: o empurrão no relevo (30/12/2026)', () => {
  type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]
  const chao = ([x0, y0, x1, y1]: Caixa): ManchaDeCelulas => {
    const feita = gravarMancha(Array.from({ length: (y1 - y0) * (x1 - x0) * 4 }, (_, k) => celula(x0 * 2 + (k % ((x1 - x0) * 2)), y0 * 2 + Math.floor(k / ((x1 - x0) * 2)))))
    if (feita === null) throw new Error('mancha vazia')
    return feita
  }
  /** O mapa com estes pedaços do chão a +6. */
  const comAltos = (caixas: readonly Caixa[], patamares?: PatamarDoRelevo[]): MapData => ({
    ...createEmptyMap(CENA, 'Relevo', 30, 16, GRADE),
    alturas: [{ grade: GRADE, proximo: 9, formas: caixas.map((caixa, k) => ({ id: `${k + 1}`, tipo: 'pincel', sobe: 6, celulas: chao(caixa) })), cara: CARA_PADRAO, ...(patamares === undefined ? {} : { patamares }) }],
  })
  const empurrar = (map: MapData, de: Token, quem: Token, casas: number) => {
    useMapStore.setState({ map: { ...map, tokens: [de, quem] } })
    return mesaDaAventura.deslocarToken?.(CENA, quem.id, { de: de.id, rumo: 'longe', casas })
  }

  it('a parede e a queda do relevo que as jogadoras não conhecem valem, e o registro delas não as conta', () => {
    const aberto = comAltos([[0, 0, 8, 16]])
    const oculto: MapData = { ...aberto, versaoDasCamadas: 2, ocultasDoJogador: ['terreno'] }
    const daBeira = (map: MapData) => empurrar(map, token('kael', 6, 2), token('rosa', 7, 2), 3)
    const noPe = (map: MapData) => empurrar(map, token('kael', 14, 2), token('rosa', 13, 2), 6)
    const caiu = daBeira(aberto)
    expect(caiu).toMatchObject({ parou: { queda: 6 } })
    expect(caiu).not.toHaveProperty('paredeEscondida')
    expect(daBeira(oculto)).toEqual({ ...caiu, paredeEscondida: true })
    const bateu = noPe(aberto)
    expect(bateu).toMatchObject({ parou: 'parede' })
    expect(bateu).not.toHaveProperty('paredeEscondida')
    expect(noPe(oculto)).toEqual({ ...bateu, paredeEscondida: true })

    // O degrau da caverna, na mesma conta: o alto vai até x = 11, e o resto é chão.
    const naCaverna = (map: MapData, gesto: (cena: ReturnType<typeof cenaDaCaverna>) => ReturnType<typeof cavar>): MapData => comOGesto(map, 0, gesto(cenaDaCaverna(map, 0, { casca: 1, irregular: 0 })), { grao: 1, aparencia: APARENCIA_PADRAO })
    const cavada = naCaverna(createEmptyMap(CENA, 'Caverna', 30, 16, GRADE), (cena) => cavar(cena, [[4, 3], [26, 3]], 5))
    const comDegrau = naCaverna(cavada, (cena) => porNivel(cena, [[3, 3], [8, 3]], 6, ALTO, false))
    const semTerreno: MapData = { ...comDegrau, versaoDasCamadas: 2, ocultasDoJogador: ['terreno'] }
    for (const [de, quem, casas, parou] of [[token('kael', 9, 2), token('rosa', 10, 2), 3, { queda: 2 }], [token('kael', 14, 2), token('rosa', 13, 2), 6, 'parede']] as const) { // as const: cada linha é (de, quem, casas, parada)
      const naMesa = empurrar(comDegrau, de, quem, casas)
      expect(naMesa).toMatchObject({ parou })
      expect(naMesa).not.toHaveProperty('paredeEscondida')
      expect(empurrar(semTerreno, de, quem, casas)).toEqual({ ...naMesa, paredeEscondida: true })
    }

    // A sala secreta que subiu inteira: a encosta em volta dela é tão secreta quanto ela.
    const cofre: Region = { id: 'cofre', points: [[12, 0], [16, 0], [16, 5], [12, 5]].map(([x, y]) => ({ x: x * GRADE, y: y * GRADE })), tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Cofre' } }
    const assentado: MapData = { ...comAltos([[0, 0, 2, 2]], [{ h: 6, celulas: chao([12, 0, 16, 5]), sala: cofre.id }]), regions: [cofre] }
    expect(empurrar(assentado, token('kael', 22, 2), token('rosa', 21, 2), 6)).toMatchObject({ parou: 'parede', paredeEscondida: true })

    // O que elas leem no registro: andou, sem queda, sem chão e sem parede.
    if (caiu === null || caiu === undefined) throw new Error('esperava o empurrão')
    const frase = textoDoDeslocamento({ quem: 'alvo', rumo: 'longe' }, caiu.casas, caiu.parou, 'Kael', 'Rosa')
    expect(frase).toMatch(/caiu 6/)
    const publico = trechosDaParedeEscondida(frase, 4, caiu.parou).reduce((texto, t) => texto.replace(t.trecho, t.publico), `${frase}, bateu no chão: 4`)
    expect(publico).not.toMatch(/caiu|chão|parede|4|6/)
  })

  it('quem está em cima da ponte: vê e atinge de lá, cai em lugar livre como a prévia disse, e o Desfazer o devolve para cima dela', () => {
    const vale = comAltos([[0, 0, 6, 16], [14, 0, 20, 16]])
    const malha = relevoDoAndar(vale, 0)?.malha
    const ponte = malha === undefined ? 'semTopo' : encaixarPonte(malha, [4, 5], [16, 5], 'pedra')
    if (typeof ponte === 'string') throw new Error(`ponte: ${ponte}`)
    const [andar] = vale.alturas ?? []
    const comPonte: MapData = { ...vale, alturas: [{ ...andar, formas: [...andar.formas, { ...ponte, id: '3', tipo: 'ponte' }] }] }
    const emCima = (id: string, row: number): Token => ({ ...token(id, 9, row), naPonte: '3' })
    const mapa: MapData = { ...comPonte, tokens: [emCima('kael', 4), emCima('rosa', 5), token('bia', 9, 6)] }
    useMapStore.setState({ map: mapa })
    const alcance = mapaDoAlcance(mapa, 0)
    const atinge = (id: string): boolean => {
      const quemUsa = mesaDaAventura.posicaoDoToken?.(CENA, id)?.pegada
      return quemUsa !== undefined && casasDoAlcance({ ...alcance, forma: { tipo: 'linha', ate: 8 }, quemUsa, direcao: 'oeste' }).some((c) => c.col === 3)
    }
    // Do alto da ponte o tiro chega ao alto do penhasco; de baixo dela, a pedra o segura.
    expect([atinge('rosa'), atinge('bia')]).toEqual([true, false])

    const naMira = (id: string): FichaNaPrevia => {
      const ficha = mesaDaAventura.posicaoDoToken?.(CENA, id)?.pegada
      if (ficha === undefined) throw new Error(`sem ${id}`)
      return { tokenId: id, nome: id, ficha }
    }
    const fichas = ['kael', 'rosa', 'bia'].map(naMira)
    const previa = caminhoNaPrevia({ quem: 'alvo', rumo: 'longe', casas: 3 }, fichas[0], fichas[1], alcance, fichas).caminho
    const feito = mesaDaAventura.deslocarToken?.(CENA, 'rosa', { de: 'kael', rumo: 'longe', casas: 3 })
    // A Bia está logo embaixo: a Rosa cai na casa seguinte.
    expect(feito).toMatchObject({ parou: { queda: 6, em: { col: 9, row: 7 } }, daPonte: true })
    expect(previa.parou).toEqual(feito?.parou)
    const rosa = (): Token | undefined => useMapStore.getState().map.tokens.find(({ id }) => id === 'rosa')
    expect(rosa()?.naPonte).toBeUndefined()
    if (feito === null || feito === undefined) throw new Error('esperava o empurrão')
    expect(mesaDaAventura.voltarEmpurrao?.(CENA, 'rosa', feito)).toBe(true)
    expect(rosa()).toMatchObject({ x: 9.5 * GRADE, y: 5.5 * GRADE, naPonte: '3' })
  })
})

describe('a mesa do app: o deslocamento que só a tela dela deixa (28/12/2026)', () => {
  /** A parede atravessada em x = `col` casas. */
  const paredeEm = (col: number): Wall => ({ id: `w${col}`, x1: col * GRADE, y1: 0, x2: col * GRADE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null })
  const salto: PedidoDeDeslocamento = { de: { col: 5, row: 2 }, rumo: 'salto', casas: 4 }
  const peloChao: PedidoDeDeslocamento = { ...salto, rumo: 'ate' }
  const outra = token('outra', 5, 2)
  type Caso = { pedido: PedidoDeDeslocamento; walls?: Wall[]; tokens?: Token[]; naTela?: boolean; sai?: string; so: boolean }
  const CASOS: Record<string, Caso> = {
    'livre': { pedido: salto, so: false },
    'parede que ela não vê': { pedido: salto, walls: [paredeEm(4)], so: true },
    'parede à vista': { pedido: salto, walls: [paredeEm(4)], naTela: true, so: false },
    'ficha que ela não vê': { pedido: salto, tokens: [outra], so: true },
    'ficha à vista': { pedido: salto, tokens: [outra], naTela: true, so: false },
    'a ficha que já deixou a casa': { pedido: salto, tokens: [outra], sai: 'outra', so: false },
    'longe demais': { pedido: { ...salto, casas: 2 }, walls: [paredeEm(4)], so: false },
    'pelo chão, parede colada nela': { pedido: peloChao, walls: [paredeEm(3)], so: true },
    'pelo chão, anda parte e para': { pedido: peloChao, walls: [paredeEm(4)], so: false },
    'a referência fora da cena': { pedido: { ...salto, de: 'sumiu' }, walls: [paredeEm(4)], so: false },
  }
  it.each(Object.entries(CASOS))('%s', (_caso, { pedido, walls = [], tokens = [], naTela = false, sai, so }) => {
    const semNada = { ...createEmptyMap(CENA, 'Salto', 16, 10, GRADE), tokens: [token('kael', 2, 2)] }
    const doMestre = { ...semNada, walls, tokens: [...semNada.tokens, ...tokens] }
    useMapStore.setState({ map: doMestre })
    const dela = naTela ? doMestre : semNada
    const tela = { mapaDoAlcance: () => mapaDoAlcance(dela, 0), fichas: new Set(dela.tokens.map(({ id }) => id)) }
    expect(mesaDaAventura.soNaTelaDela?.(CENA, 'kael', pedido, tela, sai)).toBe(so)
    expect(mesaDaAventura.soNaTelaDela?.(CENA, 'kael', pedido, { mapaDoAlcance: () => null }), 'sem tela da cena').toBe(false)
    expect(useMapStore.getState().map, 'só lê').toBe(doMestre)
  })
})

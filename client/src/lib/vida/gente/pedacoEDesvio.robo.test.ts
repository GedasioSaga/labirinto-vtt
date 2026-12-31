/**
 * O QUE A GENTE CONTORNA, E ONDE ELA FICA (30/12/2026): as barracas e o chafariz que a cidade de telhados pinta no chão, o palco e o fogo da
 * festa; a ficha com vida, que desvia dos móveis e só passa por cima quando não há outro caminho; e a rua que perde um canto e segue uma só.
 */
import { describe, expect, it } from 'vitest'
import { gravarQuintal } from '../../../regras/cidade/blocoDoQuintal'
import type { Casa } from '../../../regras/gas'
import { comRuaPintada, semCasasDaRua } from '../../../regras/populacao/rua/mancha'
import type { MapData, Prop } from '../../../types/map'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../mobilia'
import { parede, sala } from '../../perigoPlanta.fixture'
import { comFichasMovidas, type FichasComVida, passoDasFichasComVida } from '../fichas'
import { type Figurante, PASSO_DA_GENTE_MS, PASSO_DA_VIDA_MS, type Ponto } from '../tipos'
import { lugarDaHora } from '../dia'
import { assentosDaCena } from '../assentosDaCena'
import { quantosAgoraNaSala } from './area'
import { type EntradaDaGente, passoDaGente } from './passo'
import { comPedacoPintado, comPedacosSeguidos, semPedaco, semPedacos } from './pedaco'

const G = 50
const movel = (id: string, tipo: Parameters<typeof criarMovel>[0], x: number, y: number, largura: number, altura: number): Prop => ({ ...criarMovel(tipo, { x: x * G, y: y * G }, G, id), width: largura * G, height: altura * G })

/** A gente de fundo por `segundos`; `olhar` vê todos a cada passo dela. */
function andarGente(map: MapData, segundos: number, semente: number, olhar: (gente: readonly Figurante[], agora: number) => void, extra: Partial<Pick<EntradaDaGente, 'emEvento' | 'aVista' | 'assentos'>> = {}): void {
  let [figurantes, proximoId]: [readonly Figurante[], number] = [[], 1]
  const [motor, sorte] = [motorImediato(), mulberry32(semente)]
  for (let agora = 0; agora <= segundos * 1000; agora += PASSO_DA_GENTE_MS) {
    ;({ figurantes, proximoId } = passoDaGente({ sceneId: 'v', map, figurantes, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, sorte, motor, ...extra }))
    olhar(figurantes, agora)
  }
}

describe('o que a gente contorna', () => {
  it('ninguém pisa no chafariz, na barraca nem na carroça da cidade de telhados, nem no palco, no fogo e no mastro', () => {
    const doChao = { chafariz: { x: 8, y: 8 }, barraca: { x: 15, y: 6 }, carroca: { x: 15, y: 11 } }
    const quintal = gravarQuintal([
      { tipo: 'objeto', peca: 'chafariz', ...doChao.chafariz, giro: 0, tam: 1 },
      { tipo: 'objeto', peca: 'barraca0', ...doChao.barraca, giro: 0, tam: 1 },
      { tipo: 'objeto', peca: 'carroca', ...doChao.carroca, giro: 0, tam: 1 },
    ])
    const map: MapData = {
      ...createEmptyMap('m', 'Vila', 32, 20, G),
      regions: [sala('praca', 'Praça', G, G, 30 * G, 18 * G)],
      cidade: { grade: G, proximo: 1, bairros: [], casas: [], quintal },
      props: [movel('palco', 'palcoDeBardo', 23, 6, 3, 2), movel('fogo', 'fogueira', 23, 12, 1, 1), movel('mastro', 'mastroDeFitas', 27, 12, 2, 2)],
      gente: [{ id: 'g', sala: 'praca', quantidade: 40 }],
    }
    const naCaixa = (p: Ponto, x: number, y: number, meiaLargura: number, meiaAltura: number): boolean => Math.abs(p.x / G - x) < meiaLargura && Math.abs(p.y / G - y) < meiaAltura
    const conta = { chafariz: 0, barraca: 0, carroca: 0, palco: 0, fogo: 0, mastro: 0 }
    andarGente(map, 90, 5, (gente) => {
      for (const f of gente) {
        if (Math.hypot(f.x / G - doChao.chafariz.x, f.y / G - doChao.chafariz.y) < 1.6) conta.chafariz += 1
        if (naCaixa(f, doChao.barraca.x, doChao.barraca.y, 0.8, 0.8)) conta.barraca += 1
        if (naCaixa(f, doChao.carroca.x, doChao.carroca.y, 0.8, 1.3)) conta.carroca += 1
        if (naCaixa(f, 23, 6, 1.4, 0.9)) conta.palco += 1
        if (naCaixa(f, 23, 12, 0.4, 0.4)) conta.fogo += 1
        if (naCaixa(f, 27, 12, 0.6, 0.6)) conta.mastro += 1
      }
    })
    expect(conta).toEqual({ chafariz: 0, barraca: 0, carroca: 0, palco: 0, fogo: 0, mastro: 0 })
  })
})

describe('a ficha com vida', () => {
  it('desvia da mesa e do balcão no dia dela, e passa por cima do balcão que vai de parede a parede', () => {
    const passeia = { faz: 'passeia' as const, onde: { t: 'sala' as const, id: 'salao' } }
    const noFundo = { faz: 'fica' as const, onde: { t: 'ponto' as const, x: 26 * G, y: 4 * G } }
    const ficha = (id: string, x: number, y: number, linha: typeof passeia | typeof noFundo): MapData['tokens'][number] => ({
      id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, npc: true, vida: { jeito: 'morador', dia: { dia: linha, tarde: linha, noite: linha } },
    })
    let map: MapData = {
      ...createEmptyMap('m', 'Taverna', 30, 16, G),
      regions: [sala('salao', 'Salão', G, G, 15 * G, 15 * G), sala('copa', 'Copa', 17 * G, G, 29 * G, 15 * G)],
      // A mesa e o balcão no meio do salão; na copa, o balcão vai de uma parede à outra.
      walls: [parede('copa-n', 17 * G, G, 29 * G, G), parede('copa-s', 17 * G, 15 * G, 29 * G, 15 * G)],
      props: [movel('mesa', 'mesa', 8, 5, 6, 2), movel('balcao', 'balcao', 8, 10, 7, 1), movel('de-ponta-a-ponta', 'balcao', 22, 8, 1, 14)],
      tokens: [ficha('passeia', 3, 3, passeia), ficha('atravessa', 18.5, 12, noFundo)],
    }
    const naMesa = (p: Ponto): boolean => Math.abs(p.x / G - 8) < 2.7 && Math.abs(p.y / G - 5) < 0.8
    const noBalcao = (p: Ponto): boolean => Math.abs(p.x / G - 8) < 3.2 && Math.abs(p.y / G - 10) < 0.3
    let fichas: FichasComVida = new Map()
    const [motor, sorte] = [motorImediato(), mulberry32(3)]
    const conta = { dentro: 0, lados: new Set<string>() }
    for (let agora = 0; agora < 240_000; agora += PASSO_DA_VIDA_MS) {
      const r = passoDasFichasComVida({ sceneId: 'v', map, fichas, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor, paradas: new Set(), periodo: 'dia' })
      fichas = r.fichas
      map = comFichasMovidas(map, r.movimentos)
      const ela = map.tokens[0]
      if (ela === undefined) throw new Error('a ficha sumiu')
      if (naMesa(ela) || noBalcao(ela)) conta.dentro += 1
      conta.lados.add(ela.y < 4 * G ? 'cima' : ela.y > 11 * G ? 'baixo' : 'meio')
    }
    expect({ dentro: conta.dentro, lados: [...conta.lados].sort() }).toEqual({ dentro: 0, lados: ['baixo', 'cima', 'meio'] })
    expect(map.tokens[1], 'chegou ao outro lado do balcão').toMatchObject({ x: 26 * G, y: 4 * G })
    expect(fichas.get('atravessa')?.porCima, 'a licença acaba com o trecho').toBeUndefined()
    // Atrás de um balcão que toma o canto dela, quem passeia por perto anda por cima dele, como sempre andou, em vez de ficar parada.
    const apertada = ficha('apertada', 8, 10, passeia)
    expect(lugarDaHora({ ...map, props: [movel('toma-tudo', 'balcao', 8, 10, 6, 6)] }, apertada, { faz: 'passeia', onde: { t: 'perto', x: 8 * G, y: 10 * G, raio: 2 } }, sorte)).not.toBeNull()
  })
})

describe('a gente só num pedaço da Sala grande', () => {
  it('a festa de uma zona é só dela: a do outro pedaço não dança nem toca; e à vista da jogadora quem falta chega a pé pela beira da praça', () => {
    const quadra = (c0: number, l0: number, c1: number, l1: number): Casa[] => Array.from({ length: (c1 - c0) * (l1 - l0) }, (_, i): Casa => [c0 + (i % (c1 - c0)), l0 + Math.floor(i / (c1 - c0))])
    const vazio: MapData = {
      ...createEmptyMap('m', 'Largo', 40, 20, G),
      // Sem parede nem porta: a beira aberta é por onde se chega.
      regions: [sala('salao', 'Largo', G, G, 31 * G, 15 * G)],
      props: [movel('palco', 'palcoDeBardo', 8, 4, 3, 2), movel('fogo', 'fogueira', 8, 9, 1, 1)],
      festaNoMapa: [{ sala: 'salao', pecas: [{ papel: 'palco', id: 'palco' }, { papel: 'roda', id: 'fogo' }], pedidas: { palco: true, roda: 'fogueira', bandeirinhas: 0, lanternas: 0, musicos: 2 } }],
    }
    const map = comPedacoPintado(comPedacoPintado(vazio, 'z-praca', 'salao', quadra(3, 2, 14, 13)), 'z-mercado', 'salao', quadra(18, 4, 26, 11))
    const [praca, mercado] = map.gente ?? []
    if (praca === undefined || mercado === undefined) throw new Error('faltou a área')
    const conta = { doMercadoNaFesta: 0, dancando: new Set<number>(), noMercado: new Set<number>() }
    const noPedacoDoMercado = (p: Ponto): boolean => p.x > 17 * G && p.x < 27 * G && p.y > 3 * G && p.y < 12 * G
    andarGente(map, 90, 7, (gente) => {
      for (const f of gente) {
        // Para onde vai ou onde parou: quem chega pela beira pode passar por ali a caminho do pedaço dele.
        const la = f.alvo ?? f
        const naFesta = Math.hypot(la.x / G - 8, la.y / G - 9) < 3 || (Math.abs(la.x / G - 8) < 1.5 && Math.abs(la.y / G - 4) < 1)
        if (f.area === praca.id && naFesta) conta.dancando.add(f.id)
        if (f.area === mercado.id && naFesta) conta.doMercadoNaFesta += 1
        if (f.area === mercado.id && noPedacoDoMercado(f)) conta.noMercado.add(f.id)
      }
    }, { emEvento: { feira: new Set(), festa: new Set([praca.id]) }, aVista: noPedacoDoMercado, assentos: { daSala: (id) => assentosDaCena(map, id), ocupacao: new Map() } })
    expect(conta.dancando.size, 'a da praça dança').toBeGreaterThan(5)
    expect({ doMercadoNaFesta: conta.doMercadoNaFesta, chegaramAoPedacoQueElaVe: conta.noMercado.size > 5 }).toEqual({ doMercadoNaFesta: 0, chegaramAoPedacoQueElaVe: true })
  })

  it('nasce, para e senta só onde se pintou, cada zona no seu; o pedaço segue a Sala, e "A sala toda" o apaga', () => {
    const bloco = (c0: number, l0: number, c1: number, l1: number): Casa[] => Array.from({ length: (c1 - c0) * (l1 - l0) }, (_, i): Casa => [c0 + (i % (c1 - c0)), l0 + Math.floor(i / (c1 - c0))])
    const salao = sala('salao', 'Salão', G, G, 31 * G, 15 * G)
    const cadeira = (id: string, x: number): Prop => movel(id, 'cadeira', x, 8, 1, 1)
    const vazio: MapData = { ...createEmptyMap('m', 'Castelo', 40, 20, G), regions: [salao], props: [cadeira('dentro', 5), cadeira('fora', 10)] }
    // O pedaço tem duas partes, uma em cada ponta: para ir de uma à outra a gente cruza o salão.
    const doBaile = [...bloco(2, 5, 8, 11), ...bloco(26, 5, 30, 11)]
    const pintado = comPedacoPintado(vazio, 'z-baile', 'salao', doBaile)
    const map = comPedacoPintado(pintado, 'z-guarda', 'salao', bloco(12, 2, 16, 5))
    expect(map.gente?.map((a) => [a.zona, a.sala])).toEqual([['z-baile', 'salao'], ['z-guarda', 'salao']])
    const [baile, guarda] = map.gente ?? []
    if (baile === undefined || guarda === undefined) throw new Error('faltou a área')
    // Quem para na beira pode levar um empurrão de ombro para fora: até um quinto de casa conta como nele.
    const nele = (casas: readonly Casa[], p: Ponto): boolean => casas.some(([c, l]) => Math.abs(p.x / G - c - 0.5) < 0.7 && Math.abs(p.y / G - l - 0.5) < 0.7)
    const conta = { baileFora: 0, guardaFora: 0, cruzando: 0, naCadeiraDeFora: 0 }
    const naCadeiraDeDentro = new Set<number>()
    const parou = new Map<number, Ponto>()
    andarGente(map, 120, 11, (gente) => {
      for (const f of gente) {
        const antes = parou.get(f.id)
        const parado = antes !== undefined && Math.hypot(antes.x - f.x, antes.y - f.y) < 0.01 && f.alvo === null
        parou.set(f.id, { x: f.x, y: f.y })
        const dela = nele(f.area === baile.id ? doBaile : bloco(12, 2, 16, 5), f)
        if (parado && !dela && f.sentadoEm === undefined) conta[f.area === baile.id ? 'baileFora' : 'guardaFora'] += 1
        if (f.area === baile.id && !dela) conta.cruzando += 1
        if (f.sentadoEm?.chave.startsWith('fora#') === true) conta.naCadeiraDeFora += 1
        if (f.sentadoEm?.chave.startsWith('dentro#') === true) naCadeiraDeDentro.add(f.id)
      }
    }, { assentos: { daSala: (id) => assentosDaCena(map, id), ocupacao: new Map() } })
    expect(conta).toMatchObject({ baileFora: 0, guardaFora: 0, naCadeiraDeFora: 0 })
    expect(naCadeiraDeDentro.size, 'a cadeira do pedaço serve').toBeGreaterThan(0)
    expect(conta.cruzando, 'o caminho cruza o salão').toBeGreaterThan(0)
    // O cartão da Sala soma as duas zonas, e no pedaço cabe uma pessoa por casa pintada: 24 no baile e 12 na guarda.
    expect(quantosAgoraNaSala(map, 'salao', 'dia', new Map())).toBe(24 + 12)

    // A borracha tira as casas de todas; pintar por cima tira da outra; a zona com a Sala toda fica com o resto.
    expect(semPedaco(map, 'salao', bloco(12, 2, 16, 5)).gente?.map((a) => a.zona)).toEqual(['z-baile'])
    const toda = semPedacos(map, ['salao'], 'z-guarda')
    expect(toda.gente?.map((a) => [a.zona, a.pedaco])).toEqual([['z-guarda', undefined]])
    const semCanto = semPedaco(toda, 'salao', bloco(1, 1, 5, 15))
    expect(semCanto.gente?.[0]?.pedaco).toMatchObject({ coluna: 5, linha: 1, colunas: 26, linhas: 14 })
    expect(semPedaco(semCanto, 'salao', bloco(1, 1, 5, 15)), 'nada a tirar: o mesmo mapa').toBe(semCanto)
    // A Sala que anda leva o pedaço; a que só mudou de forma o deixa onde está.
    const levada = { ...map, regions: [{ ...salao, points: salao.points.map((p) => ({ x: p.x + 3 * G, y: p.y + 2 * G })) }] }
    expect(comPedacosSeguidos(map, levada).gente?.map((a) => [a.pedaco?.coluna, a.pedaco?.linha])).toEqual([[5, 7], [15, 4]])
    const maior = { ...map, regions: [{ ...salao, points: salao.points.map((p) => ({ x: p.x > 2 * G ? p.x + 4 * G : p.x, y: p.y })) }] }
    expect(comPedacosSeguidos(map, maior)).toBe(maior)
  })
})

describe('a rua que perde casas', () => {
  it('a que já nasceu em pedaços segue uma só sem um canto, e só vira duas quando a borracha a corta', () => {
    const faixa = (c0: number, c1: number): Casa[] => Array.from({ length: (c1 - c0) * 3 }, (_, i): Casa => [c0 + (i % (c1 - c0)), 5 + Math.floor(i / (c1 - c0))])
    // O traço passou por cima de um lago nas colunas 10 a 13: os dois lados são a mesma rua.
    const pintada = comRuaPintada(createEmptyMap('m', 'Vila', 40, 20, G), 'z', { casas: [...faixa(2, 10), ...faixa(14, 30)], piso: 0 }, false)
    const ruas = (map: MapData): (string | undefined)[] => (map.gente ?? []).map((a) => a.nome ?? a.id)
    const comNome: MapData = { ...pintada, gente: pintada.gente?.map((a) => ({ ...a, nome: 'Rua do Sal' })) }
    expect(ruas(semCasasDaRua(comNome, { casas: [[2, 5]], piso: 0 })), 'sem um canto').toEqual(['Rua do Sal'])
    expect(ruas(semCasasDaRua(comNome, { casas: faixa(20, 22), piso: 0 })), 'cortada ao meio').toEqual(['Rua do Sal', 'rua-2'])
  })
})

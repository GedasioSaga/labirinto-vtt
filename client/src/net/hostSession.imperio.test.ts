/**
 * O IMPÉRIO NO FIO (P57), com as situações da névoa todas na mesma prova. A lista: 1 monumento visto em parte; 2 por cima do muro; 3 do
 * alto; 4 à noite e na cena escura; 5 porta aberta, de fora; 6 dentro, com o telhado aberto só para ela; 7 aqueduto por cima dela;
 * 8 tempestade; 9 areia e enfeite do terreno; 10 zona oculta no palácio e no pátio; 11 sala secreta no palácio; 12 borda do mapa;
 * 13 lembrança: monumento com outro nome longe dela; 14 recarregar e mesa retomada; 15 duas jogadoras, uma dentro e uma fora; 16 tela da
 * mesa; 17 Visão de jogador; 18 camadas Chão e Telhados escondidas; 19 obra nascendo e desfazer; 20 imagem dos jogadores.
 *
 * A mesa com a capital inteira manda, letra por letra, o que manda a mesa que só tem o que a ficha alcança.
 */
import { describe, expect, it } from 'vitest'
import { abrigoDoJogador, prediosDela } from '../lib/abrigoDoAmbiente'
import { filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { mapForImageExport } from '../lib/mapImageExport'
import { abrigoDoMestreNoPiso, criarTesteDoAbrigo } from '../regras/chuvaDeFogo'
import { LADO_DO_BLOCO, lugarDoBloco } from '../regras/cidade/blocoDoQuintal'
import { cantosDoRetangulo, dentroDoContorno, pontoMaisPerto } from '../regras/cidade/contas'
import { terrenoDeFabrica } from '../regras/cidade/emVolta/escolhasDoTerreno'
import { TEMPESTADE_DE_FABRICA } from '../regras/cidade/emVolta/tempestade'
import { FABRICA_DO_IMPERIO } from '../regras/cidade/imperio/estilos'
import { cantosDoMonumento } from '../regras/cidade/imperio/obstaculos'
import { pilhasDaCidade } from '../regras/cidade/imperio/pilhasDaCidade'
import { ehPortaDeObra } from '../regras/cidade/imperio/portasDasObras'
import { dentroDoPredio, prediosComGente, prediosDoMapa } from '../regras/cidade/imperio/tetosDasObras'
import { GRADE as G, levasDaCidade } from '../regras/cidade/mar/mar.testkit'
import { TRECHO } from '../regras/cidade/modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../regras/cidade/noMapa'
import type { GestoDoMonumento } from '../regras/cidade/imperio/gestosDoImperio'
import { escolhasLidas } from '../regras/cidade/pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../regras/cidade/pronta/planta'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import type { MapData, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'

const RAIO = 8
const ALCANCE = RAIO * 3
const SEMENTE = 7
const CHAVE_DA_TV = 'chave-da-tela'
type Lugar = readonly [x: number, y: number]

const escolhas = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo: 'oriental' }, terreno: terrenoDeFabrica('ferro') })
const levas = levasDaCidade({ ...escolhas, tamanhoDaPronta: casasNaCidade(escolhas, casasDaComum(escolhas), SEMENTE) }, SEMENTE)
const erguida = levas[levas.length - 1]
const cidadeDe = (map: MapData) => {
  if (map.cidade === undefined) throw new Error('sem cidade')
  return map.cidade
}
/** Cada monumento com um nome que não aparece em mais lugar nenhum. */
const NOMEADO: MapData = { ...erguida, offFloor: 'free', cidade: { ...cidadeDe(erguida), pronta: { botao: 'pronta', semente: SEMENTE, escolhas, casas: 1, origem: [0, 0], lados: [1, 1], ruas: [], grama: '', marca: '' }, monumentos: (cidadeDe(erguida).monumentos ?? []).map((m, i) => ({ ...m, nome: `Nome${i}Daqui` })) } }

/** Uma porta do palácio, o lado de dentro e o de fora dela. */
const palacio = (cidadeDe(NOMEADO).monumentos ?? [])[0]
const predios = prediosDoMapa(NOMEADO)
const meioDe = (w: Wall): Lugar => [(w.x1 + w.x2) / 2 / G, (w.y1 + w.y2) / 2 / G]
function aEntrada(): { readonly porta: Wall; readonly dentro: (casas: number) => Lugar; readonly fora: (casas: number, deLado?: number) => Lugar } {
  const portas = NOMEADO.walls.filter((w) => ehPortaDeObra(w.id)).sort((a, b) => Math.hypot(meioDe(a)[0] - palacio.x, meioDe(a)[1] - palacio.y) - Math.hypot(meioDe(b)[0] - palacio.x, meioDe(b)[1] - palacio.y))
  for (const porta of portas) {
    const [x, y] = meioDe(porta)
    const l = Math.hypot(porta.x2 - porta.x1, porta.y2 - porta.y1)
    const [ux, uy] = [(porta.x2 - porta.x1) / l, (porta.y2 - porta.y1) / l]
    for (const s of [1, -1]) {
      const ate = (casas: number, deLado = 0): Lugar => [x - uy * s * casas + ux * deLado, y + ux * s * casas + uy * deLado]
      const [d, f] = [ate(3.5), ate(-3)].map(([a, b]) => ({ x: a * G, y: b * G }))
      if (predios.some((p) => dentroDoPredio(p, d)) && !predios.some((p) => dentroDoPredio(p, f))) return { porta, dentro: (casas) => ate(casas), fora: (casas, deLado) => ate(-casas, deLado) }
    }
  }
  throw new Error('sem porta')
}
const { porta: PORTA, dentro, fora } = aEntrada()

const ficha = (id: string, [x, y]: Lugar): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
const com = (map: MapData, onde: Lugar, extra: Partial<MapData> = {}, mais: readonly Token[] = []): MapData => ({ ...map, ...extra, tokens: [ficha('ana', onde), ...mais] })
const abrir = (map: MapData): MapData => ({ ...map, walls: map.walls.map((w) => (w.id === PORTA.id && w.door !== null ? { ...w, door: { ...w.door, open: true } } : w)) })
const quadrado = ([x, y]: Lugar, lado: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + (a * lado) / 2) * G, y: (y + (b * lado) / 2) * G }))
/** Uma sala que o mestre desenhou no fundo do palácio. */
const aCripta = (extra: Partial<Region>): Region => ({ id: 'cripta', points: quadrado(dentro(3.5), 2.4), tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cripta', roof: false }, ...extra })
const vista = (map: MapData, quem = 'ana', lembra?: Parameters<typeof filterMapForPlayer>[4]): MapData => filterMapForPlayer(map, quem, { ana: ['ana'], bia: ['bia'] }, RAIO * G, lembra).map

function abrirMesa(map: MapData, nomes: readonly string[] = ['ana'], tableKey = CHAVE_DA_TV): HostSession {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, tableKey })
  for (const nome of nomes) {
    const [welcome] = s.handleMessage(nome, { type: 'join', code: 'CD12AB', name: nome }, map).outbound.map((o) => o.msg)
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, nome)
    s.handleMessage(nome, { type: 'view.patches' }, map)
  }
  return s
}
function fio(mapas: readonly MapData[], nomes?: readonly string[]): string[] {
  const s = abrirMesa(mapas[0], nomes)
  const ids = new Map<string, string>()
  return mapas.map((m) => JSON.stringify(s.broadcast(m).outbound).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => {
    const nome = ids.get(id) ?? `trecho-${ids.size}`
    ids.set(id, nome)
    return nome
  }))
}

/** Só o que está perto destes lugares; o resto da cidade, os monumentos, as escolhas e a semente saem ou viram outros. */
function soOPerto(map: MapData, lugares: readonly Lugar[]): MapData {
  const perto = (x: number, y: number, folga = ALCANCE): boolean => lugares.some(([a, b]) => Math.abs(x - a) <= folga && Math.abs(y - b) <= folga)
  const cidade = cidadeDe(map)
  const obras = (cidade.obras ?? []).filter(([[, x, y, , w, d]]) => perto(x, y, ALCANCE + Math.max(w, d)))
  return {
    ...map,
    walls: map.walls.filter((w) => perto(w.x1 / G, w.y1 / G)),
    floor: map.floor.filter(({ shape }) => shape.kind !== 'corridor' || lugares.some(([a, b]) => pontoMaisPerto(shape.points.map((p): Lugar => [p.x / G, p.y / G]), a, b).d < ALCANCE)),
    cidade: {
      ...cidade, proximo: 9_999_999, obras,
      aquedutos: (cidade.aquedutos ?? []).filter((a) => lugares.some(([x, y]) => pontoMaisPerto(a.p, x, y).d < ALCANCE)),
      casas: cidade.casas.filter(([, x, y]) => perto(x, y)),
      monumentos: (cidade.monumentos ?? []).filter((m) => perto(m.x, m.y, ALCANCE + Math.max(m.w, m.d))),
      bairros: cidade.bairros.map((b) => ({ ...b, nome: 'Outro nome', semente: b.semente + 1000 })),
      imperio: cidade.imperio === undefined ? undefined : { ...cidade.imperio, muralhas: 1, mata: 0.9, monumentos: 3 },
      quintal: cidade.quintal.filter((b) => { const [i, j] = (lugarDoBloco(b.id) ?? [0, 0]).map((v) => (v + 0.5) * LADO_DO_BLOCO); return perto(i, j, ALCANCE + LADO_DO_BLOCO) }),
    },
  }
}

const SEGREDOS = ['"monumentos"', '"aquedutos"', '"semente"', '"proximo"', '"pronta"', '"classe"', '"bairros"', 'palacio', 'mercado', 'biblioteca', '"muralhas"', '"canal"', '"doce"', '"obras"']

describe('o Império na tela da jogadora', () => {
  it('ela recebe só o que descobriu: nem a semente, nem o tipo do monumento, nem quantos há, em nenhuma situação', () => {
    const espia = ficha('espia', dentro(3.5))
    const deFora = com(NOMEADO, fora(3), {}, [espia])
    // 1 e 5: de fora, com a porta fechada e depois aberta, quem está lá dentro longe do vão não sai.
    expect(vista(deFora).tokens.map((t) => t.id), 'porta fechada').toEqual(['ana'])
    expect(vista(abrir({ ...deFora, tokens: [ficha('ana', fora(6, 4)), espia] })).tokens.map((t) => t.id), 'porta aberta, de lado').toEqual(['ana'])
    expect(vista(abrir(deFora)).tokens.map((t) => t.id), 'porta aberta, de frente: o telhado tampa').toEqual(['ana'])
    // 6 e 15: dentro, a de dentro a vê; a de fora, não.
    const duas = { ...deFora, tokens: [ficha('ana', dentro(2)), ficha('bia', fora(5, 3)), espia] }
    expect(vista(duas).tokens.map((t) => t.id)).toContain('espia')
    expect(vista(duas, 'bia').tokens.map((t) => t.id)).toEqual(['bia'])
    // O telhado abre na tela da que está dentro, e só na dela.
    const abertosNaTela = (quem: string): number => { const m = vista(duas, quem); return prediosComGente(prediosDoMapa(m), m.tokens).length }
    expect([abertosNaTela('ana'), abertosNaTela('bia')]).toEqual([1, 0])
    // 10 e 11: a zona oculta e a sala secreta dentro do palácio.
    const sala = (extra: Partial<Region>): MapData => ({ ...duas, tokens: [ficha('ana', dentro(1.2)), espia], regions: [aCripta(extra)] })
    expect(vista(sala({ secret: true })).tokens.map((t) => t.id), 'sala secreta').toEqual(['ana'])
    expect(JSON.stringify(vista(sala({ hidden: true })))).not.toContain('Cripta')
    // 2, 3, 4, 8, 12, 17, 18: nada do que é do mestre sai em nenhuma delas.
    const tempestade = { tempestadeDeFerro: { ...TEMPESTADE_DE_FABRICA, ligada: true } }
    const situacoes: Record<string, MapData> = {
      'à noite': com(NOMEADO, fora(3), { periodoFixo: 'noite' }), 'cena escura': com(NOMEADO, fora(3), { dark: true, lights: [] }), 'tempestade': com(NOMEADO, fora(3), { ambiente: tempestade }),
      'na borda': com(NOMEADO, [1.5, 1.5]), 'na areia': com(NOMEADO, [6, NOMEADO.height / 3]), 'dentro': com(NOMEADO, dentro(2)),
    }
    for (const [nome, map] of Object.entries(situacoes)) {
      const texto = JSON.stringify(vista(map))
      expect(SEGREDOS.filter((s) => texto.includes(s)), nome).toEqual([])
      const nomes = new Set(texto.match(/Nome\d+Daqui/g) ?? [])
      expect(nomes.size, `${nome}: os nomes`).toBeLessThanOrEqual(1)
    }
    expect(vista(situacoes.tempestade).ambiente?.tempestadeDeFerro?.ligada).toBe(true)
    expect(vista(situacoes['na areia']).estiloDasCasas?.terreno?.qual).toBe('ferro')
    // Longe da areia ela não sabe que há dunas em volta; com os telhados escondidos, nem que há cidade.
    const semTelhados = vista(com(NOMEADO, fora(3), { versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }))
    expect(semTelhados.casasVistas).toBeUndefined()
    expect([semTelhados, vista(deFora)].map((m) => m.walls.some((w) => ehPortaDeObra(w.id))), 'as portas dos monumentos saem com os telhados').toEqual([false, true])
    // 8: quem está no palácio está abrigado, e na tela da jogadora, que já o viu por fora, só o prédio em que ela está.
    const jaViu = (map: MapData): MapData => filterMapForPlayer(map, 'ana', { ana: ['ana'] }, RAIO * G, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, planOfWholeMap(map)).map
    const abrigada = (onde: Lugar): readonly boolean[] => { const m = jaViu(com(NOMEADO, onde)); return [abrigoDoJogador(m, prediosDela(m)), abrigoDoMestreNoPiso(NOMEADO, 0)].map((a) => criarTesteDoAbrigo(a)({ x: onde[0] * G, y: onde[1] * G })) }
    expect([abrigada(dentro(2)), abrigada(fora(3))]).toEqual([[true, true], [false, false]])
    // 10: a zona oculta em cima de quase todo o templo leva o templo inteiro, com as portas e o nome.
    const templo = cidadeDe(NOMEADO).monumentos?.find((m) => m.tipo === 'templo')
    if (templo === undefined) throw new Error('sem templo')
    const doTemplo = cantosDoMonumento(templo, 0.4)
    const [cos, sen] = [Math.cos(templo.giro), Math.sin(templo.giro)]
    const naFrenteDele = [templo.d / 2 + 2, -templo.d / 2 - 2].map((v): Lugar => [templo.x - v * sen, templo.y + v * cos])
    const vistos = (extra: Partial<MapData>): number => Math.max(...naFrenteDele.map((onde) => {
      const m = jaViu(com(NOMEADO, onde, extra))
      return (m.casasVistas ?? []).filter(({ o, c: [, x, y] }) => o !== undefined && dentroDoContorno(doTemplo, x, y)).length + m.walls.filter((w) => ehPortaDeObra(w.id) && dentroDoContorno(doTemplo, ...meioDe(w))).length + Number(JSON.stringify(m).includes(templo.nome ?? ''))
    }))
    expect(vistos({}), 'sem zona, ela conhece o templo').toBeGreaterThan(1)
    const quaseTodo = cantosDoRetangulo(templo.x, templo.y, templo.giro, templo.w * 0.8, templo.d * 0.8).map(([x, y]) => ({ x: x * G, y: y * G }))
    expect(vistos({ concealZones: [{ id: 'z', name: 'Depósito', points: quaseTodo, revealed: false }] }), 'a zona em cima dele').toBe(0)
    // 16: a tela da mesa mostra o que o grupo vê, sem nada do que é do mestre.
    const s = abrirMesa(deFora)
    const mundo = { open: { sceneId: 'c', name: 'Capital', map: deFora }, background: [] }
    s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Tela', role: 'table', tableKey: CHAVE_DA_TV }, mundo)
    s.setTableScene('c')
    const naTv = JSON.stringify(s.broadcast(mundo).outbound.filter((o) => o.clientId === 'tv'))
    expect(naTv).toContain('"casasVistas"')
    expect(SEGREDOS.concat('espia').filter((x) => naTv.includes(x))).toEqual([])
    // 20: na imagem dos jogadores os telhados estão todos no lugar.
    const imagem = mapForImageExport({ ...duas, regions: [aCripta({})] }, { grid: false, masterOnly: false })
    expect(imagem.cidade?.obras).toEqual(NOMEADO.cidade?.obras)
    // E ninguém que está debaixo deles aparece, nem a sala de lá: só a ficha de fora e a porta.
    expect([imagem.tokens.map((t) => t.id), imagem.regions.length, imagem.walls.some((w) => w.id === PORTA.id)]).toEqual([['bia'], 0, true])
  }, 120_000)

  it('nas vinte situações, a mesa inteira e a que só tem o que ela alcança mandam o mesmo texto, letra por letra', () => {
    const DEPOIS = [4, 4] as const // literal: um lugar só
    const zona = (onde: Lugar): Partial<MapData> => ({ concealZones: [{ id: 'z', name: 'Depósito', points: quadrado(onde, 6), revealed: false }] })
    const noMorro = (onde: Lugar): Partial<MapData> => {
      const celulas = gravarMancha(Array.from({ length: 256 }, (_, k) => celula(Math.round(onde[0] * 2) - 8 + (k % 16), Math.round(onde[1] * 2) - 8 + Math.floor(k / 16))))
      if (celulas === null) throw new Error('sem morro')
      return { alturas: [{ grade: G, proximo: 2, formas: [{ id: 'r1', tipo: 'pincel', sobe: 6, celulas }], cara: { ...CARA_PADRAO, veLonge: true } }] }
    }
    const voa = (map: MapData, onde: Lugar): MapData => ({ ...map, tokens: [{ ...ficha('ana', onde), movimento: { jeito: 'voar', altura: 8 } }] })
    const comBia = (map: MapData, onde: Lugar): MapData => com(map, onde, {}, [ficha('bia', fora(5, 3))])
    const [aqueduto, muro] = [cidadeDe(NOMEADO).aquedutos?.[0]?.p, cidadeDe(NOMEADO).muralhas?.[0]?.pecas.find(([tipo]) => tipo === TRECHO)]
    if (aqueduto === undefined || muro === undefined) throw new Error('sem aqueduto ou muralha')
    const embaixo: Lugar = [(aqueduto[0][0] + aqueduto[1][0]) / 2, (aqueduto[0][1] + aqueduto[1][1]) / 2]
    const [, mx, my, giroDoMuro] = muro
    const aoLadoDoMuro: Lugar = [mx - Math.sin(giroDoMuro) * 3, my + Math.cos(giroDoMuro) * 3]
    const naAreia: Lugar = [6, NOMEADO.height / 3]

    /** Cada linha: o nome, por onde ela passa e o mapa em cada lugar. */
    const situacoes: readonly (readonly [nome: string, por: readonly Lugar[], em: (map: MapData, onde: Lugar, i: number) => MapData, nomes?: readonly string[]])[] = [
      ['1 em parte, de lado', [fora(6, 4)], (m, p) => com(m, p)],
      ['2 ao pé do muro', [aoLadoDoMuro], (m, p) => com(m, p)],
      ['3 do alto: voando', [fora(6)], voa],
      ['3 do alto: em cima do morro', [naAreia], (m, p) => com(m, p, noMorro(p))],
      ['4 à noite', [fora(3)], (m, p) => com(m, p, { periodoFixo: 'noite' })],
      ['4 na cena escura', [fora(3)], (m, p) => com(m, p, { dark: true, lights: [] })],
      ['5 e 6 a porta aberta e lá dentro, e de volta', [fora(6), fora(3), dentro(2), fora(3), fora(9)], (m, p, i) => com(i === 2 ? abrir(m) : m, p)],
      ['7 debaixo do aqueduto', [embaixo], (m, p) => com(m, p)],
      ['8 na tempestade', [fora(3), naAreia], (m, p) => com(m, p, { ambiente: { tempestadeDeFerro: { ...TEMPESTADE_DE_FABRICA, ligada: true } } })],
      ['9 na areia', [naAreia], (m, p) => com(m, p)],
      ['10 zona oculta no palácio', [fora(3), dentro(2)], (m, p) => com(m, p, zona(dentro(4)))],
      ['10 zona oculta no pátio', [fora(6), fora(3)], (m, p) => com(m, p, zona(fora(4, 6)))],
      ['10 zona oculta no aqueduto', [[embaixo[0] + 5, embaixo[1] + 5]], (m, p) => com(m, p, zona(embaixo))],
      ['11 sala secreta', [dentro(1.2)], (m, p) => com(m, p, { regions: [aCripta({ secret: true })] })],
      ['12 na borda', [[1.5, 1.5]], (m, p) => com(m, p)],
      ['15 uma dentro e uma fora', [dentro(2), fora(3)], comBia, ['ana', 'bia']],
      ['18 sem os telhados', [fora(3)], (m, p) => com(m, p, { versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] })],
      ['18 sem o chão', [fora(3)], (m, p) => com(m, p, { versaoDasCamadas: 2, ocultasDoJogador: ['chao'] })],
    ]
    const diferentes = situacoes.flatMap(([nome, por, em, nomes]) => {
      const lugares = [...por, ...(nomes === undefined ? [] : [fora(5, 3)])]
      const passos = (map: MapData): MapData[] => por.map((onde, i) => em(map, onde, i))
      const [inteira, perto] = [NOMEADO, soOPerto(NOMEADO, lugares)].map((m) => ({ fio: fio(passos(m), nomes), visao: JSON.stringify(vista(em(m, por[0], 0))) }))
      const errados = inteira.fio.flatMap((texto, i) => (texto === perto.fio[i] ? [] : [`${nome}, passo ${i}`]))
      // 17: a Visão de jogador do mestre é o mesmo recorte.
      return inteira.visao === perto.visao ? errados : [...errados, `${nome}, na Visão de jogador`]
    })
    expect(diferentes).toEqual([])

    // 13: o que muda no palácio com ela longe não chega: outro nome, virado, trocado ou fora do mapa. O nome que o mestre esconde sai na hora.
    const mudado = (gesto: GestoDoMonumento): MapData => {
      const depois = comACidade(NOMEADO, contaDoGesto(cenaDoMapa(NOMEADO), gesto))
      if (JSON.stringify(depois.cidade?.monumentos) === JSON.stringify(NOMEADO.cidade?.monumentos)) throw new Error(`nada mudou: ${JSON.stringify(gesto)}`)
      return depois
    }
    const comMuda = (muda: Extract<GestoDoMonumento, { tipo: 'mudarMonumento' }>['muda']): MapData => mudado({ tipo: 'mudarMonumento', id: palacio.id, muda })
    const deLonge = (depois: MapData): string => fio([com(NOMEADO, fora(3)), com(NOMEADO, DEPOIS), com(depois, DEPOIS)])[2]
    const igual = deLonge(NOMEADO)
    const mudancas: Record<string, MapData> = { 'outro nome': comMuda({ nome: 'Outro' }), virado: comMuda({ giro: palacio.giro + Math.PI }), trocado: comMuda({ tipo: 'jardim' }), apagado: mudado({ tipo: 'apagarMonumento', id: palacio.id }) }
    expect(Object.entries(mudancas).filter(([, m]) => deLonge(m) !== igual).map(([nome]) => nome)).toEqual([])
    // Ao lado do prédio principal, que é o que leva o nome.
    const principal = pilhasDaCidade(cidadeDe(NOMEADO)).find((p) => p.nome === palacio.nome)?.pilha[0]
    if (principal === undefined) throw new Error('sem prédio principal')
    const [, px, py, , pw, pd] = principal
    const naFrente = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b]): Lugar => [px + a * (pw / 2 + 2), py + b * (pd / 2 + 2)]).find((p) => JSON.stringify(vista(com(NOMEADO, p))).includes(palacio.nome ?? ''))
    if (naFrente === undefined) throw new Error('o nome do palácio não aparece de lado nenhum')
    const lembrado = (map: MapData): boolean => { const s = abrirMesa(com(NOMEADO, naFrente)); s.broadcast(com(NOMEADO, naFrente)); return JSON.stringify(s.handleMessage('ana', { type: 'view.resync' }, com(map, DEPOIS)).outbound.concat(s.broadcast(com(map, DEPOIS)).outbound)).includes(palacio.nome ?? '') }
    expect([lembrado(NOMEADO), lembrado(comMuda({ nomeEscondido: true }))], 'o nome lembrado').toEqual([true, false])

    // 14: a página recarregada e a mesa que voltou.
    const deVolta = (map: MapData): string => {
      const s = abrirMesa(com(map, fora(3)), [])
      const [welcome] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, com(map, fora(3))).outbound.map((o) => o.msg)
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'ana')
      s.broadcast(com(map, fora(3)))
      s.disconnect('ana')
      return JSON.stringify(s.handleMessage('ana-2', { type: 'join', code: 'CD12AB', name: 'ana', resume: welcome.resumeToken }, com(map, fora(6))).outbound).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'trecho')
    }
    expect(deVolta(NOMEADO) === deVolta(soOPerto(NOMEADO, [fora(3), fora(6)])), 'de volta').toBe(true)

    // 19: a obra que sobe longe dela, a cada leva.
    for (const leva of levas.filter((l) => l.cidade !== undefined).slice(0, 40).filter((_, i) => i % 8 === 0)) {
      const texto = fio([com({ ...leva, offFloor: 'free' }, DEPOIS)])[0]
      expect(SEGREDOS.filter((s) => texto.includes(s))).toEqual([])
    }
  }, 300_000)
})

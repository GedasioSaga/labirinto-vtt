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
import { filterMapForPlayer } from '../lib/fogFilter'
import { mapForImageExport } from '../lib/mapImageExport'
import { LADO_DO_BLOCO, lugarDoBloco } from '../regras/cidade/blocoDoQuintal'
import { terrenoDeFabrica } from '../regras/cidade/emVolta/escolhasDoTerreno'
import { TEMPESTADE_DE_FABRICA } from '../regras/cidade/emVolta/tempestade'
import { FABRICA_DO_IMPERIO } from '../regras/cidade/imperio/estilos'
import { ehPortaDeObra } from '../regras/cidade/imperio/portasDasObras'
import { dentroDoPredio, prediosComGente, prediosDoMapa } from '../regras/cidade/imperio/tetosDasObras'
import { GRADE as G, levasDaCidade } from '../regras/cidade/mar/mar.testkit'
import { escolhasLidas } from '../regras/cidade/pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../regras/cidade/pronta/planta'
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
const NOMEADO: MapData = { ...erguida, offFloor: 'free', cidade: { ...cidadeDe(erguida), monumentos: (cidadeDe(erguida).monumentos ?? []).map((m, i) => ({ ...m, nome: `Nome${i}Daqui` })) } }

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
    floor: map.floor.filter((f) => f.shape.kind !== 'corridor' || lugares.some(([a, b]) => f.shape.kind === 'corridor' && [f.shape.x1, f.shape.x2].some((x) => Math.abs(x / G - a) < ALCANCE * 3) && [f.shape.y1, f.shape.y2].some((y) => Math.abs(y / G - b) < ALCANCE * 3))),
    cidade: {
      ...cidade, proximo: 9_999_999, obras, aquedutos: [],
      casas: cidade.casas.filter(([, x, y]) => perto(x, y)),
      monumentos: (cidade.monumentos ?? []).slice(0, 1),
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
    const sala = (extra: Partial<Region>): MapData => ({ ...duas, tokens: [ficha('ana', dentro(1.2)), espia], regions: [{ id: 'cripta', name: 'Cripta', points: quadrado(dentro(3.5), 2.4), fillStyle: 'solid', color: '#777777', ...extra }] })
    expect(vista(sala({ secret: true, room: { roof: false } })).tokens.map((t) => t.id), 'sala secreta').toEqual(['ana'])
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
    // 16: a tela da mesa mostra o que o grupo vê, sem nada do que é do mestre.
    const s = abrirMesa(deFora)
    const mundo = { open: { sceneId: 'c', name: 'Capital', map: deFora }, background: [] }
    s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Tela', role: 'table', tableKey: CHAVE_DA_TV }, mundo)
    s.setTableScene('c')
    const naTv = JSON.stringify(s.broadcast(mundo).outbound.filter((o) => o.clientId === 'tv'))
    expect(naTv).toContain('"casasVistas"')
    expect(SEGREDOS.concat('espia').filter((x) => naTv.includes(x))).toEqual([])
    // 20: na imagem dos jogadores os telhados estão todos no lugar.
    expect(mapForImageExport(duas, { grid: false, masterOnly: false }).cidade?.obras).toEqual(NOMEADO.cidade?.obras)
  }, 120_000)

  it('a mesa inteira e a que só tem o que ela alcança mandam o mesmo texto: andando, com a lembrança, com a tela da mesa e a cada leva', () => {
    // 13 e 14: anda da porta para longe, e o que muda lá longe não chega a ela.
    const caminho: readonly Lugar[] = [fora(6), fora(3), dentro(2), fora(3), fora(9)]
    const passos = (map: MapData): MapData[] => caminho.map((onde, i) => com(i === 2 ? abrir(map) : map, onde))
    const [inteira, perto] = [fio(passos(NOMEADO)), fio(passos(soOPerto(NOMEADO, caminho)))]
    inteira.forEach((texto, i) => expect(texto === perto[i], `passo ${i}`).toBe(true))
    const mudou = { ...NOMEADO, cidade: { ...cidadeDe(NOMEADO), monumentos: (cidadeDe(NOMEADO).monumentos ?? []).map((m) => ({ ...m, nome: 'Outro' })) } }
    const [, longe] = fio([com(NOMEADO, [4, 4]), com(mudou, [4, 4])])
    expect(longe, 'o nome trocado longe dela').not.toContain('Outro')
    // 19: a obra que sobe longe dela.
    const canto: Lugar = [4, 4]
    for (const leva of levas.filter((l) => l.cidade !== undefined).slice(0, 40).filter((_, i) => i % 8 === 0)) {
      const texto = fio([com({ ...leva, offFloor: 'free' }, canto)])[0]
      expect(SEGREDOS.filter((s) => texto.includes(s))).toEqual([])
    }
  }, 120_000)
})

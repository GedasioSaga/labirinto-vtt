/**
 * A CIDADE NO FIO (P30): a jogadora recebe só as casas, os fundos e os pedaços de rua que conhece, e nada do que recebe conta o
 * resto. As situações da névoa vão todas na mesma prova: consertadas uma por vez, uma abre a outra.
 */
import { describe, expect, it } from 'vitest'
import { paintRevealBrush } from '../lib/concealBrush'
import { filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove } from '../lib/moveValidation'
import { gravarQuintal, type PecaDoQuintal } from '../regras/cidade/blocoDoQuintal'
import { caminho, mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { nomeDoLugar } from '../regras/cidade/paredes'
import { ESCOLHAS_PADRAO } from '../regras/cidade/gestos'
import type { MapData, RegionPoint } from '../types/map'
import type { CasaLeve, CidadeDoMapa } from '../types/mapa/cidade'
import { createHostSession, type HostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const HORA = 3_600_000

const ficha = (id: string, [x, y]: Lugar, piso?: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })
const comAsDuas = (map: MapData, ana: Lugar, bia: Lugar): MapData => ({ ...map, tokens: [ficha('ana', ana), ficha('bia', bia)] })

const abrirMesa = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, ...extra })
}

/** A jogadora entra, e a ficha com o nome dela passa a ser dela. */
function entrar(s: HostSession, quem: 'ana' | 'bia', onde: MapData | HostWorld, resume?: string) {
  const mensagens = s.handleMessage(quem, { type: 'join', code: 'CD12AB', name: quem, ...(resume === undefined ? {} : { resume }) }, onde).outbound.map((o) => o.msg)
  const [welcome] = mensagens
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  if (resume === undefined) s.assignToken(welcome.playerId, quem)
  return { id: welcome.playerId, volta: welcome.resumeToken, mensagens }
}

/** Tudo o que o cliente da Ana recebe enquanto a mesa passa por estes mapas, um por passo. */
function fioDaAna(mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  const { mensagens } = entrar(s, 'ana', mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...mensagens, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}

/** A última tela inteira destas mensagens. */
function telaDe(mensagens: readonly HostMessage[]): MapData {
  const telas = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  if (telas.length === 0) throw new Error('esperava snapshot')
  return telas[telas.length - 1]
}
const para = (quem: string, { outbound }: ReturnType<HostSession['broadcast']>): HostMessage[] => outbound.filter((o) => o.clientId === quem).map((o) => o.msg)

/** A tela dela no fim destes passos, sem os patches: o que sairia inteiro para quem está ali. */
function telaDaAna(mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, 'ana', mapas[0])
  return telaDe(mapas.flatMap((m) => para('ana', s.broadcast(m))))
}

const casa = (n: number, [x, y]: Lugar, cor = 1, bairro = 1): CasaLeve => [n, x, y, 0, 0, 0, cor, bairro, 0]
const cidadeCom = (casas: readonly CasaLeve[], extra: Partial<CidadeDoMapa> = {}): CidadeDoMapa => ({
  grade: G, proximo: 90, casas, quintal: [],
  bairros: [{ id: 1, nome: 'Bairro dos ourives', contorno: [[0, 0], [60, 0], [60, 20], [0, 20]], semente: 77, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }],
  ...extra,
})
const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' }
const comCasas = (...casas: CasaLeve[]): MapData => ({ ...vazio, cidade: cidadeCom(casas) })

const AQUI: Lugar = [10, 9]
const LONGE: Lugar = [40, 9]
const PERTO: Lugar = [14, 9]
const ATRAS: Lugar = [17.2, 9]
const LA: Lugar = [44, 9]
const nomes = (...lugares: Lugar[]): string[] => lugares.map(([x, y]) => nomeDoLugar(x, y)).sort()
const casasNaTela = (map: MapData): string[] => (map.casasVistas ?? []).map((c) => c.id).sort()
const quadrado = ([x, y]: Lugar, meio: number): RegionPoint[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))

/** Os segredos do bairro: nenhuma chave destas vai para a jogadora. */
const PROIBIDAS = /"(cidade|bairros?|casas|total|n|semente|nome|vazios|marcas|escolhas|paleta|contorno|proximo|ruasDele|quintal|modelo|planta|abertas|sala|mostrada|telhado)":/

describe('a cidade no fio da jogadora', () => {
  it('as situações da névoa: só vai a casa que ela viu, lembrada como viu, e a escondida não existe nem segura', () => {
    const inteira = comCasas(casa(1, PERTO), casa(2, ATRAS), casa(3, LA))
    // Nunca vista e atrás de outra: não vai. Vista de longe: a de antes continua, do jeito que ela viu.
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI)]))).toEqual(nomes(PERTO))
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI), comAna(inteira, LONGE)]))).toEqual(nomes(PERTO, LA))

    // Longe dela o mestre apaga uma, faz outra e troca o telhado: só muda quando ela vê o lugar de novo.
    const NOVA: Lugar = [10, 13]
    const mudada: MapData = { ...inteira, cidade: cidadeCom([casa(3, LA), casa(4, NOVA)]) }
    const longe = telaDaAna([comAna(inteira, AQUI), comAna(inteira, LONGE), comAna(mudada, LONGE)])
    expect(casasNaTela(longe)).toEqual(nomes(PERTO, LA))
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI), comAna(inteira, LONGE), comAna(mudada, LONGE), comAna(mudada, AQUI)]))).toEqual(nomes(NOVA, LA))
    const pintada: MapData = { ...inteira, cidade: cidadeCom([casa(1, PERTO, 3), casa(3, LA)]) }
    const cor = (map: MapData): number | undefined => map.casasVistas?.find((c) => c.id === nomes(PERTO)[0])?.c[5]
    const antes = cor(telaDaAna([comAna(inteira, AQUI)]))
    expect(cor(telaDaAna([comAna(inteira, AQUI), comAna(inteira, LONGE), comAna(pintada, LONGE)]))).toBe(antes)
    expect(cor(telaDaAna([comAna(inteira, AQUI), comAna(inteira, LONGE), comAna(pintada, LONGE), comAna(pintada, AQUI)]))).not.toBe(antes)

    // A que mora na zona oculta, na sala secreta fechada ou na camada escondida: o mesmo fio da mesa sem ela, e não segura o passo.
    const soLa = comCasas(casa(3, LA))
    const zona = { id: 'z', name: 'Depósito', points: quadrado(PERTO, 3), revealed: false }
    const secreta: MapData['regions'][number] = { id: 'r', points: quadrado(PERTO, 3), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }
    const escondidas: [string, Partial<MapData>][] = [['zona', { concealZones: [zona] }], ['secreta', { regions: [secreta] }]]
    const passo = { playerId: 'p1', tokenId: 'ana', x: 19 * G, y: 9 * G }
    const anda = (map: MapData): boolean => validateTokenMove(comAna(map, AQUI), passo, { p1: ['ana'] }).ok
    expect(anda(inteira)).toBe(false)
    expect(anda(soLa)).toBe(true)
    for (const [qual, extra] of escondidas) {
      const com = { ...comCasas(casa(1, PERTO), casa(3, LA)), ...extra }
      expect(fioDaAna([comAna(com, AQUI)]), qual).toEqual(fioDaAna([comAna({ ...soLa, ...extra }, AQUI)]))
      expect(anda(com), qual).toBe(true)
    }
    const semTelhados: MapData = { ...inteira, versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }
    expect(fioDaAna([comAna(semTelhados, AQUI)])).toEqual(fioDaAna([comAna({ ...semTelhados, cidade: undefined }, AQUI)]))
    expect(anda(semTelhados)).toBe(true)
    // A zona ligada depois esconde a lembrança; desligada, ela volta.
    const comZona: MapData = { ...inteira, concealZones: [zona] }
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI), comAna(comZona, LONGE)]))).toEqual(nomes(LA))
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI), comAna(comZona, LONGE), comAna(inteira, LONGE)]))).toEqual(nomes(PERTO, LA))
    // A que só encosta na zona vai inteira, e segura.
    const encosta: MapData = { ...inteira, concealZones: [{ ...zona, points: quadrado([18.5, 9], 4) }] }
    expect(casasNaTela(telaDaAna([comAna(encosta, AQUI)]))).toEqual(nomes(PERTO))
    expect(anda(encosta)).toBe(false)

    // Dentro da casa ela não fica cega; no andar de cima não há casa leve; a planta revelada traz todas.
    expect(casasNaTela(telaDaAna([comAna(inteira, PERTO)]))).toEqual(nomes(PERTO, ATRAS))
    expect(casasNaTela(telaDaAna([comAna(inteira, AQUI, 1)]))).toEqual([])
    expect([...(planOfWholeMap(inteira).casas?.keys() ?? [])].sort()).toEqual(nomes(PERTO, ATRAS, LA))
  })

  it('a zona oculta por cima da roça: o campo chega inteiro, como se ela não existisse, e o fundo da casa de lá não', () => {
    const roca = (x: number, metade: -1 | 1): PecaDoQuintal => ({ tipo: 'roca', x, y: 9 + metade * 2, giro: 0, frente: 3, fundo: 4, planta: 1, metade })
    const campo: PecaDoQuintal[] = [...[11, 13.8, 16.6].flatMap((x) => [roca(x, -1), roca(x, 1)]), { tipo: 'objeto', peca: 'copa1', x: 13, y: 13, giro: 0, tam: 1 }]
    const horta: PecaDoQuintal = { tipo: 'objeto', peca: 'horta0', x: 7, y: 9, giro: 0, tam: 1 }
    const bairros = cidadeCom([]).bairros.map((b) => ({ ...b, contorno: [[0, 0], [8, 0], [8, 20], [0, 20]] as const })) // as const: o ponto do contorno é um par
    const mapa: MapData = { ...vazio, cidade: cidadeCom([], { bairros, quintal: gravarQuintal([...campo, horta]) }) }
    const semHorta: MapData = { ...vazio, cidade: cidadeCom([], { bairros, quintal: gravarQuintal(campo) }) }
    const zona = { id: 'z', name: 'Depósito', points: quadrado([14, 9], 2.6), revealed: false }
    expect(telaDaAna([comAna(mapa, AQUI)]).quintalVisto).toEqual(mapa.cidade?.quintal)
    expect(fioDaAna([comAna({ ...mapa, concealZones: [zona] }, AQUI)])).toEqual(fioDaAna([comAna(mapa, AQUI)]))
    // A zona posta depois, com ela longe, também não corta a lembrança.
    expect(telaDaAna([comAna(mapa, AQUI), comAna({ ...mapa, concealZones: [zona] }, LONGE)]).quintalVisto).toEqual(mapa.cidade?.quintal)
    const naHorta = { ...zona, points: quadrado([6, 9], 1.5) }
    expect(telaDaAna([comAna({ ...mapa, concealZones: [naHorta] }, AQUI)]).quintalVisto).toEqual(semHorta.cidade?.quintal)
  })

  it('a rua do bairro vai só até onde ela conhece, e em nenhuma situação da névoa sai com o id do mestre', () => {
    const rua = caminho('rua_do_porto', [[2, 12], [30, 11], [66, 12]], 2, G)
    const map: MapData = { ...comCasas(casa(1, PERTO), casa(2, LA)), floor: [rua, caminho('rua_dos_fundos', [[2, 18], [66, 18]], 2, G)] }
    const trechos = (m: MapData) => m.floor.flatMap((f) => (f.shape.kind === 'corridor' ? f.shape.points : []))
    const ate = (m: MapData): number => Math.max(...trechos(m).map((p) => p.x / G))
    const semIdDoMestre = (qual: string, mensagens: readonly HostMessage[], dele: MapData = map): void => {
      const texto = JSON.stringify(mensagens)
      expect(dele.floor.filter((f) => texto.includes(`"${f.id}`)).map((f) => f.id), qual).toEqual([])
    }
    const aqui = telaDaAna([comAna(map, AQUI)])
    expect(trechos(aqui).length).toBeGreaterThan(1)
    // O alcance dela, mais um trecho de 8 casas.
    expect(ate(aqui)).toBeLessThan(AQUI[0] + RAIO / G + 9)
    // De longe ela lembra do que viu, e a planta guardada devolve a rua, não o pedaço.
    expect(Math.min(...trechos(telaDaAna([comAna(map, AQUI), comAna(map, LONGE)])).map((p) => p.x))).toBeLessThan(AQUI[0] * G)
    expect([...planOfWholeMap(map).floor.keys()].sort()).toEqual(['rua_do_porto', 'rua_dos_fundos'])

    // Só pelo mapa: a zona, a sala secreta e a camada escondida.
    const zona = { id: 'z', name: 'Cais', points: [[12, 6], [69, 6], [69, 15], [12, 15]].map(([x, y]) => ({ x: x * G, y: y * G })), revealed: false }
    const comZona: MapData = { ...map, concealZones: [zona] }
    const secreta: MapData['regions'][number] = { id: 'r', points: quadrado([15, 10], 5), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }
    const semTelhados: MapData = { ...map, versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }
    for (const [qual, m] of [['zona', comZona], ['secreta', { ...map, regions: [secreta] }], ['camada', semTelhados]] satisfies [string, MapData][]) {
      semIdDoMestre(qual, fioDaAna([comAna(m, AQUI), comAna(m, LONGE), comAna(m, AQUI)]))
      expect(trechos(telaDaAna([comAna(m, AQUI)])).length, qual).toBeGreaterThan(1)
    }
    expect(ate(telaDaAna([comAna(semTelhados, AQUI)]))).toBe(ate(aqui))
    // A rua que acaba na zona oculta para na entrada dela.
    expect(ate(telaDaAna([comAna(comZona, AQUI)]))).toBeLessThanOrEqual(12)

    // O pincel mostra a casa pintada, e o resto da zona continua escondido.
    const pintada = paintRevealBrush(comZona, [{ x: 12.2 * G, y: 9 * G }, { x: 16 * G, y: 9 * G }], 3.5 * G, 'revelar', 0).map
    semIdDoMestre('pincel', fioDaAna([comAna(pintada, AQUI), comAna(pintada, LONGE)]))
    expect(casasNaTela(telaDaAna([comAna(comZona, AQUI)]))).toEqual([])
    expect(casasNaTela(telaDaAna([comAna(pintada, AQUI), comAna(pintada, LONGE)]))).toEqual(nomes(PERTO))

    // A zona aberta só para a Ana: a Bia, ao lado dela, segue sem a casa.
    const lado = comAsDuas(comZona, AQUI, [9, 9])
    const deDuas = abrirMesa()
    const ana = entrar(deDuas, 'ana', lado)
    entrar(deDuas, 'bia', lado)
    deDuas.setSecretReveal('z', [ana.id])
    const revelou = deDuas.broadcast(lado)
    expect([casasNaTela(telaDe(para('ana', revelou))), casasNaTela(telaDe(para('bia', revelou)))]).toEqual([nomes(PERTO), []])
    semIdDoMestre('zona aberta a uma', revelou.outbound.map((o) => o.msg))

    // Cena escura: a luz atrás da casa não mostra o que a casa tapa; sem a casa, mostra.
    const escura: MapData = { ...map, dark: true, lights: [{ id: 'poste', x: 17.5 * G, y: 9 * G, radius: 1.5 * G, color: '#ffcc66', intensity: 1 }] }
    const semACasa: MapData = { ...escura, cidade: cidadeCom([casa(2, LA)]) }
    const muitoPerto = (m: MapData): boolean => trechos(telaDaAna([comAna(m, [11, 9])])).some((p) => p.x > 16 * G)
    semIdDoMestre('escura', fioDaAna([comAna(escura, [11, 9])]))
    expect([muitoPerto(escura), muitoPerto(semACasa)]).toEqual([false, true])

    // Dar o que o grupo viu, a névoa do grupo para quem faltou, a mesa retomada, a ida a outra cena e quem chega no meio.
    const separadas = comAsDuas(map, AQUI, LONGE)
    const grupo = abrirMesa()
    const daAna = entrar(grupo, 'ana', separadas)
    entrar(grupo, 'bia', separadas)
    expect(casasNaTela(telaDe(para('ana', grupo.broadcast(separadas))))).toEqual(nomes(PERTO))
    grupo.giveGroupView(daAna.id, separadas)
    const deu = para('ana', grupo.broadcast(separadas))
    expect(casasNaTela(telaDe(deu))).toEqual(nomes(PERTO, LA))
    semIdDoMestre('dar o que o grupo viu', deu)

    let relogio = HORA
    const faltou = abrirMesa({ now: () => relogio, getNevoaDoGrupo: () => ({ quemFaltouRecebe: true }) })
    const antes = entrar(faltou, 'ana', comAsDuas(map, AQUI, AQUI))
    entrar(faltou, 'bia', comAsDuas(map, AQUI, AQUI))
    faltou.broadcast(comAsDuas(map, AQUI, AQUI))
    faltou.savedGroupFog()
    faltou.disconnect('ana')
    relogio += 1_000
    faltou.broadcast(separadas)
    faltou.savedGroupFog()
    relogio += HORA
    const voltou = entrar(faltou, 'ana', separadas, antes.volta).mensagens
    expect(casasNaTela(telaDe(voltou))).toEqual(nomes(PERTO, LA))
    semIdDoMestre('névoa do grupo', voltou)

    const ontem = abrirMesa()
    entrar(ontem, 'ana', comAna(map, LONGE))
    ontem.broadcast(comAna(map, LONGE))
    ontem.broadcast(comAna(map, AQUI))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    const retomou = hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(map, AQUI)).outbound.map((o) => o.msg)
    expect(casasNaTela(telaDe(retomou))).toEqual(nomes(PERTO, LA))
    semIdDoMestre('mesa retomada', retomou)

    const mundo = (naCidade: MapData, naTaverna: MapData, aberta: 'cidade' | 'taverna'): HostWorld => {
      const cenas = [{ sceneId: 'cidade', name: 'Cidade', map: naCidade }, { sceneId: 'taverna', name: 'Taverna', map: naTaverna }]
      return { open: cenas[aberta === 'cidade' ? 0 : 1], background: [cenas[aberta === 'cidade' ? 1 : 0]] }
    }
    const taverna: MapData = createEmptyMap('t', 'Taverna', 20, 20, G)
    const viagem = [mundo(comAna(map, LONGE), taverna, 'cidade'), mundo(map, comAna(taverna, AQUI), 'taverna'), mundo(comAna(map, AQUI), taverna, 'cidade')]
    const viajante = abrirMesa()
    entrar(viajante, 'ana', viagem[0])
    const naViagem = viagem.map((w) => para('ana', viajante.broadcast(w)))
    expect(naViagem.map((m) => casasNaTela(telaDe(m)))).toEqual([nomes(LA), [], nomes(PERTO, LA)])
    semIdDoMestre('ida e volta', naViagem.flat())

    const juntas = comAsDuas(map, AQUI, AQUI)
    const aberta = abrirMesa()
    entrar(aberta, 'ana', juntas)
    const daPrimeira = telaDe(para('ana', aberta.broadcast(juntas)))
    entrar(aberta, 'bia', juntas)
    const daQueChegou = para('bia', aberta.broadcast(juntas))
    const oQueSeVe = ({ casasVistas, quintalVisto, gradeDasCasas, floor }: MapData) => ({ casasVistas, quintalVisto, gradeDasCasas, floor })
    expect(oQueSeVe(telaDe(daQueChegou))).toEqual(oQueSeVe(daPrimeira))
    semIdDoMestre('quem chega no meio', daQueChegou)

    // A rua que a visão só raspa não vai: em 30 bairros, de vários lugares, nenhum id do mestre.
    for (let semente = 1; semente <= 30; semente += 1) {
      const bairro: MapData = { ...mapaDeUmBairro(semente, {}, G), offFloor: 'free' }
      semIdDoMestre(`semente ${semente}`, fioDaAna([[12, 16], [30, 14], [46, 40], [20, 44]].map(([x, y]) => comAna(bairro, [x + (semente % 5), y - (semente % 3)]))), bairro)
    }
  }, 60_000)

  it('duas mesas que só diferem no segredo mandam as mesmas mensagens em 60 passos, e cada passo cabe em 5 KB de casas', () => {
    const bairro = mapaDeUmBairro(5, {}, G)
    const { cidade } = bairro
    if (cidade === undefined) throw new Error('esperava a cidade')
    const rota = Array.from({ length: 60 }, (_, i): Lugar => [4 + i * 0.25, 30 + Math.sin(i / 5)])
    const alcance = RAIO / G + 14
    const longe = (c: CasaLeve): boolean => rota.every(([x, y]) => Math.hypot(c[1] - x, c[2] - y) > alcance)
    expect(cidade.casas.filter(longe).length).toBeGreaterThan(0)
    // Sem as casas que ela nunca alcança, em outra ordem, com marcas do mestre, outro número, outro nome, outra semente e lotes vazios.
    const outra: CidadeDoMapa = {
      ...cidade,
      proximo: cidade.proximo + 500,
      casas: cidade.casas.filter((c) => !longe(c)).map((c): CasaLeve => [c[0] + 400, c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[0] % 4]).reverse(),
      bairros: cidade.bairros.map((b) => ({ ...b, nome: 'Bairro dos ladrões', semente: b.semente + 9, vazios: [[20, 20, 0, 3, 3], [30, 20, 0, 3, 3]] })),
    }
    const mesa = (c: CidadeDoMapa): HostMessage[] => fioDaAna(rota.map((lugar) => comAna({ ...bairro, offFloor: 'free', cidade: c }, lugar)))
    const fio = mesa(cidade)
    expect(mesa(outra)).toEqual(fio)
    const texto = JSON.stringify(fio)
    expect(texto).not.toMatch(PROIBIDAS)
    const recebidas = new Set(fio.flatMap((m) => (m.type === 'patch' ? JSON.stringify(m).match(/"id":"[0-9a-z]+_[0-9a-z]+"/g) ?? [] : [])))
    expect(recebidas.size).toBeGreaterThan(5)
    const pesos = fio.flatMap((m) => (m.type === 'patch' ? [JSON.stringify([m.map?.items?.casasVistas, m.map?.items?.quintalVisto]).length] : []))
    expect(pesos.length).toBeGreaterThan(40)
    expect(Math.max(...pesos)).toBeLessThan(5 * 1024)
    // Sem memória da planta (mesa retomada, página aberta no meio): nada do mestre vem pelo mapa inteiro.
    expect(JSON.stringify(filterMapForPlayer(comAna(bairro, rota[30]), 'p1', { p1: ['ana'] }, RAIO).map)).not.toMatch(PROIBIDAS)
  })
})

/**
 * A CAVERNA EDITÁVEL NO FIO: mexer numa parte, na rocha de sobra ou nas plantas e pedras longe da jogadora não muda um byte do que ela recebe, e
 * nada diz que a caverna tem partes. Perto dela, muda só a célula que ela vê; o resto fica como ela lembra.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { DO_SORTEIO, ENFEITES, TIRADO, pintarEnfeites } from '../regras/caverna/enfeites'
import { cavar, encherOResto, type CenaDaCaverna, type GestoFeito } from '../regras/caverna/gestos'
import { ALTO, CELULAS, CHAO, DESCONHECIDA, celulaEm, lerBlocos, malhaInteira, medidaDaMalha } from '../regras/caverna/malha'
import { cavernaDoPiso, cenaDaCaverna, comARocha, comEnfeites, comOGesto } from '../regras/caverna/noMapa'
import { parteNoPonto } from '../regras/caverna/partes/achar'
import { andarNaMao, mudarParte, type MudaNaParte } from '../regras/caverna/partes/editar'
import type { MapData } from '../types/map'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
type Lugar = readonly [x: number, y: number]
const JEITO = { casca: 3, irregular: 0 }

const com = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito): MapData => comOGesto(map, 0, gesto(cenaDaCaverna(map, 0, JEITO)), { grao: 3, aparencia: APARENCIA_PADRAO })
const salao = (map: MapData, [x, y]: Lugar): MapData => com(map, (c) => cavar(c, [[x - 4, y], [x + 4, y]], 5))
const AQUI: Lugar = [10, 9]
const LONGE: Lugar = [42, 9]
/** O salão dela e outro, sem ligação, com a rocha no mapa todo. */
const mina = salao(salao(com({ ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' }, encherOResto), AQUI), LONGE)

/** A parte deste lugar com estas mudanças, uma atrás da outra, como o mestre faz. */
function mexe(map: MapData, onde: Lugar, mudancas: readonly MudaNaParte[]): MapData {
  const caverna = cavernaDoPiso(map, 0)
  let parte = caverna === undefined ? null : parteNoPonto(caverna, onde)
  let agora = map
  for (const muda of mudancas) {
    const andar = andarNaMao(agora, 0, JEITO)
    if (andar === null || parte === null || parte === 'grande') throw new Error('não há parte aqui')
    const feita = mudarParte(andar, parte, muda)
    ;[agora, parte] = [feita.map, feita.parte]
  }
  return agora
}
const semPlantas = (map: MapData, pontos: readonly Lugar[]): MapData =>
  comEnfeites(map, 0, pintarEnfeites(undefined, medidaDaMalha(map, G), pontos.map(([x, y]) => [x, y]), 6, ENFEITES, TIRADO))

/** Tudo o que o cliente dela recebe enquanto a mesa passa por estes mapas, com ela em cada lugar. */
function fio(passos: readonly (readonly [MapData, Lugar])[]): HostMessage[] {
  let n = 0
  const mesa = createHostSession({ code: 'CD12AB', visionRadius: 400, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const mapas = passos.map(([map, [x, y]]): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null }] }))
  const entrada = mesa.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrada
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  mesa.assignToken(welcome.playerId, 'ana')
  return [...entrada, ...mapas.flatMap((m) => mesa.broadcast(m).outbound.map((o) => o.msg))]
}
function tela(mensagens: readonly HostMessage[]): MapData {
  const telas = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  return telas[telas.length - 1]
}
const celula = (map: MapData, [x, y]: Lugar): number => celulaEm(lerBlocos(map.cavernaVista ?? [], DESCONHECIDA), Math.floor(x * CELULAS), Math.floor(y * CELULAS))

it('mexer longe dela, guardar partes e trancar não muda nada no que ela recebe', () => {
  const passeio: readonly Lugar[] = [AQUI, [7, 9], [13, 10]]
  const dela = (map: MapData): HostMessage[] => fio(passeio.map((p) => [map, p]))
  const antes = dela(mina)
  const longe: readonly (readonly MudaNaParte[])[] = [
    [{ como: 'mover', dx: 5, dy: 2 }],
    [{ como: 'transformar', leva: ([x, y]) => [LONGE[0] - (y - LONGE[1]), LONGE[1] + (x - LONGE[0])] }, { como: 'trancar', trancada: true }],
    [{ como: 'copiar', dx: 0, dy: -6 }, { como: 'apagar' }],
    [{ como: 'nivel', nivel: ALTO }],
  ]
  for (const mudancas of longe) expect(dela(mexe(mina, LONGE, mudancas))).toEqual(antes)
  // O salão dela, trancado: a marca é do mestre.
  const trancado = dela(mexe(mina, AQUI, [{ como: 'trancar', trancada: true }]))
  expect(trancado).toEqual(antes)
  expect(JSON.stringify(trancado)).not.toMatch(/"(partes|embaixo|trancada|casca|linha|cavernas)":/)
  // A rocha que sobra em volta sai: a dos 3 quadrados encostados nela é tudo o que ela via.
  expect(dela(comARocha(mina, 0, 3, 0).map)).toEqual(antes)
  expect(dela(semPlantas(mina, [[38, 9], [46, 9]]))).toEqual(antes)
})

it('perto dela muda só o que ela vê: o salão que anda fica como ela lembra, e a planta tirada só se conta onde ela conhece', () => {
  // Ela vê o salão crescer; o que ela não vê do outro continua escondido.
  const maior = mexe(mina, AQUI, [{ como: 'somar', area: { tipo: 'pincel', traco: [[10, 12.5]], tamanho: 3 } }])
  const vendo = tela(fio([[mina, AQUI], [maior, AQUI]]))
  expect([celula(vendo, [10, 13]), celula(vendo, LONGE)]).toEqual([CHAO, DESCONHECIDA])
  // Longe de lá, o salão dela muda de lugar: a lembrança não anda com ele, e o lugar novo ela não conhece.
  const foi = mexe(mina, AQUI, [{ como: 'mover', dx: 14, dy: 0 }])
  const lembrando = tela(fio([[mina, AQUI], [mina, LONGE], [foi, LONGE]]))
  expect([celula(lembrando, [8, 9]), celula(lembrando, [26, 9])]).toEqual([CHAO, DESCONHECIDA])
  // Tudo sem planta no mapa inteiro: a marca vai só nas células dela.
  const limpo = tela(fio([[semPlantas(mina, [[0, 9], [69, 9]]), AQUI]]))
  const medida = medidaDaMalha(mina, G)
  const conhece = malhaInteira(limpo.cavernaVista, medida, DESCONHECIDA)
  const marcas = malhaInteira(limpo.caraDaCaverna?.enfeites?.plantas, medida, DO_SORTEIO)
  const noQueConhece = [...marcas].flatMap((marca, q) => (marca === TIRADO ? [conhece[q] !== DESCONHECIDA] : []))
  expect([noQueConhece.length > 50, noQueConhece.includes(false)]).toEqual([true, false])
})

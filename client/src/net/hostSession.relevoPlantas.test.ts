/**
 * AS PLANTAS E AS PEDRAS DO RELEVO NO FIO: a árvore que o mestre tira ou põe só muda na tela da jogadora quando ela vê o lugar, o que está em zona oculta
 * não muda nada do que ela recebe, e o que a mão do mestre guardou no relevo nunca viaja.
 */
import { expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { limparEmVolta, passarPlantas } from '../regras/relevo/aMao/plantasNoMapa'
import { trancar } from '../regras/relevo/aMao/editar'
import { andarEmCima } from '../regras/relevo/aMao/andares'
import { celula } from '../regras/relevo/celulas'
import { relevosDoMapa } from '../regras/relevo/dePe'
import { porMontanha, porPenhasco, type CenaDoRelevo, type FeitoNoRelevo } from '../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../regras/relevo/noMapa'
import { PLANTAS } from '../regras/relevo/plantasNaMalha'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco, type Enfeite } from '../texturas/relevo/enfeites'
import { materialDoChaoPintado, relevoParaPintar } from '../texturas/relevo/daMalha'
import type { MapData } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
type Lugar = readonly [x: number, y: number]
const comAna = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null }] })
const faz = (map: MapData, conta: (c: CenaDoRelevo) => FeitoNoRelevo): MapData => comOGestoNoRelevo(map, 0, conta(cenaDoRelevo(map, 0))).map
const montanha = faz({ ...createEmptyMap('m', 'Mapa', 90, 40, G), offFloor: 'free' }, (c) => porMontanha(c, { x: 24, y: 20, raio: 9, altura: 4, andares: 1, irregular: 0.2, escadas: false, semente: 4 }))
const [AO_LADO, LONGE]: readonly [Lugar, Lugar] = [[10, 20], [80, 20]]
const pincel = (map: MapData, tira: boolean, ...quadrados: readonly Lugar[]): MapData =>
  passarPlantas(map, 0, { quadrados: new Set(quadrados.map(([x, y]) => celula(x, y))), quais: tira ? PLANTAS : ['arvores'], tira, tamanho: 1, carimbos: new Set() }, () => true).map

function mesaDaAna(primeiro: MapData): { readonly s: HostSession; readonly fio: HostMessage[]; readonly passa: (m: MapData) => void } {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: 500, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const fio = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, primeiro).outbound.map((o) => o.msg)
  const [welcome] = fio
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const passa = (m: MapData): void => void fio.push(...s.broadcast(m).outbound.map((o) => o.msg))
  passa(primeiro)
  return { s, fio, passa }
}
const telaDe = (fio: readonly HostMessage[]): MapData => {
  const tela = fio.flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (tela === undefined) throw new Error('esperava snapshot')
  return tela
}
/** As plantas que a tela dela pinta, pela mesma conta do pintor. */
function plantasDela(tela: MapData): Enfeite[] {
  const [r, cara] = [relevosDoMapa(tela).at(0), tela.caraDasAlturas]
  if (r === undefined || cara === undefined) return []
  const cena = relevoParaPintar(r.malha, { ...cara, base: cara.base, reservas: new Uint8Array(r.malha.H.length), chaoPintado: materialDoChaoPintado(tela), trechos: cara.passagens })
  const o: Enfeite[] = []
  for (let j = 0; j * BLOCO_DE_ENFEITES < cena.A / 2; j += 1) for (let i = 0; i * BLOCO_DE_ENFEITES < cena.L / 2; i += 1) o.push(...enfeitesDoBloco(cena, i, j))
  return o
}

it('longe dela nada muda até ela voltar; a planta em zona oculta não muda o que ela recebe; e o que é da mão do mestre não viaja', () => {
  const { fio, passa } = mesaDaAna(comAna(montanha, AO_LADO))
  const lembra = plantasDela(telaDe(fio))
  expect(lembra.length).toBeGreaterThan(8)
  passa(comAna(montanha, LONGE))
  const limpa = limparEmVolta(montanha, 0, '1').map
  passa(comAna(limpa, LONGE))
  expect(plantasDela(telaDe(fio))).toEqual(lembra)
  // Ela volta ao mesmo lugar: a árvore que ela vê agora saiu.
  passa(comAna(limpa, AO_LADO))
  expect(plantasDela(telaDe(fio)).length).toBeLessThan(lembra.length / 4)

  // Uma árvore posta no chão liso aparece para quem está ao lado, e só ela.
  const comArvore = pincel(montanha, false, [6, 30], [70, 10])
  const perto = mesaDaAna(comAna(comArvore, [8, 28]))
  const novas = plantasDela(telaDe(perto.fio)).filter((e) => e.x < 7 && e.y > 29)
  expect(novas).toHaveLength(1)

  // Na zona oculta, pôr e tirar dão o mesmo fio que não ter mexido.
  const [x0, y0, x1, y1] = [14, 14, 19, 26].map((v) => v * G)
  const zona = { id: 'z', name: 'Clareira', points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], revealed: false }
  const comZona = (m: MapData): MapData => ({ ...comAna(m, AO_LADO), concealZones: [zona] })
  const recebe = (m: MapData): unknown => mesaDaAna(comZona(m)).fio
  const dentro: Lugar[] = [[15, 16], [16, 20], [17, 22]]
  for (const tira of [true, false]) {
    expect(recebe(pincel(montanha, tira, ...dentro))).toEqual(recebe(montanha))
    expect(mesaDaAna(comAna(pincel(montanha, tira, ...dentro), AO_LADO)).fio).not.toEqual(mesaDaAna(comAna(montanha, AO_LADO)).fio)
  }

  // As receitas do mestre ficam com ele, mesmo com tudo mexido à mão.
  const mexido = [(c: CenaDoRelevo) => andarEmCima(c, '1'), (c: CenaDoRelevo) => porPenhasco(c, [[4, 34], [16, 35]], { altura: 3 }), (c: CenaDoRelevo) => trancar(c, ['1'], true)].reduce(faz, pincel(limpa, true, [8, 20]))
  const texto = JSON.stringify(mesaDaAna(comAna(mexido, AO_LADO)).fio)
  for (const chave of ['andaresDaMao', 'plantasDaMao', 'bocaDaMao', 'partesDaMao', 'trancada', '"area"', '"formas"', '"plantas"']) expect(texto, chave).not.toContain(chave)
  expect(filterMapForPlayer(comAna(mexido, AO_LADO), 'ana', { ana: ['ana'] }, 500)).not.toHaveProperty('alturas')
})

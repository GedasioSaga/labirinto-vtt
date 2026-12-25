import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'
import * as mapFactory from '../lib/mapFactory'
import { cloneRegion } from '../lib/entityClone'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../regras/interior/salasDeProva.fixture'
import { casaPlanejada, type PortaDaRua } from '../regras/interior/planta/casaPlanejada.fixture'
import type { PlantaGerada } from '../regras/interior/planta/gerador'
import { quantasMudancas } from '../regras/interior/planta/oQueOMestreMudou'
import { gerarNaCasa } from '../components/interior/geracaoDasPlantas'
import { reconhecerAPlanta } from '../components/interior/plantaReconhecida'
import { casaDaPlanta, motivoDaCasa, type EscolhaDaPlanta } from '../components/interior/plantasDaCasa'
import { textoDoQueSePerde } from '../components/interior/rotulosDaPlanta'
import { comAsPortasDaPlanta, oQueATrocaDesfaz, type PedidoDaPlantaNaCasa } from './mapa/plantaNaCasa'
import type { PinceladaDeTextura, MapData, Wall } from '../types/map'

/**
 * A PLANTA DA CASA NA STORE (PARTE-5, P6, §7 "A store"): cada planta aplicada é um passo próprio do Ctrl+Z, "Outros
 * móveis" emenda no passo da planta, "Tirar a planta" de outro dia tira só o que a planta pôs (a parede mudada e o
 * móvel posto à mão ficam) e a camada Paredes travada recusa. A casa é a de `casaPlanejada.fixture.ts` (18x12, porta
 * embaixo, Casa de família medieval média).
 */

const s = () => useMapStore.getState()
const NOME = 'Casa de prova'
/** O teste que reabre a ficha gera três conjuntos de plantas: menos de 1 s com a máquina livre, 12 s com ela cheia (24/12/2026). */
const ESPERA_MS = 60_000
const W = 18
const H = 12
const PORTA: PortaDaRua = { aresta: 2, casa: 8 }
const SALA = 'sala'

let conjunto: readonly PlantaGerada[] = []

const pedido = (k: number): PedidoDaPlantaNaCasa => {
  const planta = conjunto[k]
  if (planta === undefined) throw new Error(`a casa de prova não tem a planta ${k + 1}`)
  return { salaId: SALA, planta, epoca: 'medieval', padrao: 'medio' }
}
const paredesDaPlanta = (map: MapData): Wall[] => map.walls.filter((w) => w.planta?.casa === SALA)
const deDentro = (map: MapData): Wall[] => paredesDaPlanta(map).filter((w) => w.planta?.deFora !== true)
const idsDosMoveisDaPlanta = (map: MapData): string[] => map.props.filter((p) => p.planta?.casa === SALA).map((p) => p.id)
const pontas = (w: Wall): string => [w.x1, w.y1, w.x2, w.y2].map((v) => v.toFixed(1)).join(',')

beforeAll(() => {
  const casa = casaPlanejada(NOME, W, H, PORTA, 'medieval', 'medio', 1)
  conjunto = casa?.conjunto ?? []
})

beforeEach(() => {
  const sala = salaDeProva({ nome: NOME, pontos: retangulo(W, H), portas: [PORTA] })
  const base = mapFactory.createEmptyMap('m', 'M', 40, 30, GRADE_DE_PROVA)
  s().loadMap({ ...base, regions: sala.mapa.regions, walls: sala.mapa.walls })
  useToastStore.setState({ toasts: [] })
})

describe('planta da casa na store', () => {
  it('planta 2, planta 4 e Outros móveis; o Ctrl+Z volta à planta 2 e depois à casa vazia', () => {
    expect(conjunto.length, 'a casa de prova precisa de 4 plantas').toBeGreaterThanOrEqual(4)
    const vazia = s().map

    const p2 = s().porPlanta(pedido(1), 'planta:sala:1')
    expect(p2?.recusa).toBeUndefined()
    const depoisDa2 = s().map
    expect(paredesDaPlanta(depoisDa2).length).toBeGreaterThan(0)
    expect(idsDosMoveisDaPlanta(depoisDa2).sort()).toEqual([...(p2?.moveis ?? [])].sort())
    expect(depoisDa2.regions.find((r) => r.id === SALA)?.planta).toEqual({ ...conjunto[1]?.marca, epoca: 'medieval', padrao: 'medio', semente: conjunto[1]?.semente })
    expect(s().past.length).toBe(1)

    // Clicar noutra miniatura troca as paredes num passo novo: nada da planta 2 fica.
    const p4 = s().porPlanta(pedido(3), 'planta:sala:2')
    expect(s().past.length).toBe(2)
    const paredesDa4 = paredesDaPlanta(s().map)
    expect(paredesDa4.map(pontas).sort()).not.toEqual(paredesDaPlanta(depoisDa2).map(pontas).sort())
    expect(paredesDa4.map((w) => w.id).sort()).toEqual([...(p4?.paredes ?? [])].sort())
    expect(idsDosMoveisDaPlanta(s().map).sort()).toEqual([...(p4?.moveis ?? [])].sort())
    expect(s().map.regions.find((r) => r.id === SALA)?.planta).toMatchObject({ ...conjunto[3]?.marca })

    // "Outros móveis" mantém as paredes (os mesmos ids) e emenda no passo da planta 4.
    const outros = s().outrosMoveis({ ...pedido(3), vez: 2 }, 'planta:sala:2')
    expect(s().past.length).toBe(2)
    expect(paredesDaPlanta(s().map)).toEqual(paredesDa4)
    expect(outros?.moveis.length).toBeGreaterThan(0)
    expect(idsDosMoveisDaPlanta(s().map).sort()).toEqual([...(outros?.moveis ?? [])].sort())
    expect(outros?.moveis.some((id) => p4?.moveis.includes(id) === true)).toBe(false)

    s().undo()
    expect(s().map).toEqual(depoisDa2)
    s().undo()
    expect(s().map).toEqual(vazia)
    expect(s().past.length).toBe(0)
  })

  it('Mobiliar na casa dividida recusa e não mexe em nada: para o mapa ela é uma sala só', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    const antes = s().map
    const pedidoDaCozinha = { salaId: SALA, modeloId: 'cozinha', modo: 'trocar', vez: 1 } as const
    expect(s().mobiliarSala(pedidoDaCozinha, 'interior:sala:1')?.recusa).toBe('dividida')
    expect(s().mobiliarComodos([pedidoDaCozinha], 'varios:sala:1')?.map((r) => r.recusa)).toEqual(['dividida'])
    expect(s().map).toBe(antes)
  })

  it('Tirar a planta num outro dia tira as paredes e os móveis marcados e deixa a parede mudada e o móvel posto à mão', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    // Outro dia: o mapa vai ao arquivo e volta (a escolha fechou; só as marcas sabem o que é da planta).
    s().loadMap(deserializeMap(serializeMap(s().map)))
    const portas = deDentro(s().map).filter((w) => w.door !== null)
    const trancada = portas[0]
    const aberta = portas[1]
    if (trancada === undefined || aberta === undefined || aberta.door === null) throw new Error('a planta precisa de 2 portas')
    s().setDoorLocked(trancada.id, true)
    // Abrir a porta no jogo não tira a parede da planta (o `door.open` não entra na assinatura).
    s().setWallDoor(aberta.id, { ...aberta.door, open: !aberta.door.open })
    s().addProp(criarMovel('caixa', { x: 1000, y: 1000 }, GRADE_DE_PROVA, 'posto-a-mao'))
    const passos = s().past.length
    const daCasa = s().map.walls.filter((w) => w.planta === undefined).map((w) => w.id)

    const tirada = s().tirarAPlanta(SALA)

    expect(s().past.length).toBe(passos + 1)
    expect(tirada?.paredesQueFicaram).toEqual([trancada.id])
    expect(paredesDaPlanta(s().map).map((w) => w.id)).toEqual([trancada.id])
    expect(s().map.walls.filter((w) => w.planta === undefined).map((w) => w.id)).toEqual(daCasa)
    expect(idsDosMoveisDaPlanta(s().map)).toEqual([])
    expect(s().map.props.map((p) => p.id)).toEqual(['posto-a-mao'])
    expect(s().map.regions.find((r) => r.id === SALA)?.planta).toBeUndefined()
  })

  it('Fechar as paredes num passo só, sem mexer na planta; só a passagem e o convívio nascem de porta aberta', () => {
    // A casa cresceu 0,66 casa depois de dividida: as paredes de dentro ficam para trás, como na casa quebrada de antes.
    const direita = Math.max(...s().map.regions[0].points.map((p) => p.x))
    // A planta em que uma parede de dentro encosta na da direita; a do quintal desse lado não tem nenhuma para fechar.
    const planta = conjunto.find((_, k) => {
      s().porPlanta(pedido(k), 'planta:sala:1')
      return deDentro(s().map).some((w) => Math.max(w.x1, w.x2) > direita - 1)
    })
    if (planta === undefined) throw new Error('nenhuma planta encosta na parede da direita')
    const vai = (x: number): number => (Math.abs(x - direita) < 0.01 ? x + 0.66 * GRADE_DE_PROVA : x)
    const mapa = s().map
    s().loadMap({
      ...mapa,
      regions: mapa.regions.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p, x: vai(p.x) })) })),
      walls: mapa.walls.map((w) => (w.planta === undefined ? { ...w, x1: vai(w.x1), x2: vai(w.x2) } : w)),
    })
    const aberta = s().map

    expect(s().fecharAsParedesDaCasa(SALA)).toBe(true)
    expect(s().past.length).toBe(1)
    const fechada = s().map
    expect(fechada.props).toBe(aberta.props)
    const mexidas = fechada.walls.filter((w, i) => w !== aberta.walls[i])
    expect(mexidas.length).toBeGreaterThan(0)
    expect(mexidas.every((w) => w.planta?.casa === SALA && Math.max(w.x1, w.x2) === direita + 0.66 * GRADE_DE_PROVA)).toBe(true)
    // Já fechada: nem passo, nem mapa novo. O Ctrl+Z devolve a de antes.
    expect(s().fecharAsParedesDaCasa(SALA)).toBe(false)
    expect(s().map).toBe(fechada)

    // As portas: a planta abre só as do convívio; fechar todas é um passo, e a chave não conta como parede mexida.
    const convivio = new Set(['hall', 'corredor', 'salaDeEstar', 'jantar', 'cozinha'])
    const abertas = planta.portas.filter((p) => p.comodos.every((k) => convivio.has(planta.comodos[k].comodo.uso)))
    const portasAbertas = (): number => paredesDaPlanta(s().map).filter((w) => w.door?.open === true).length
    expect(abertas.length).toBeGreaterThan(0)
    expect(portasAbertas()).toBe(abertas.length)
    // A trancada e a secreta que estão abertas ficam abertas: são escolha do mestre.
    const comSegredo = { ...fechada, walls: fechada.walls.map((w, i) => (w.planta === undefined || w.door === null ? w : { ...w, door: { ...w.door, open: true, locked: i % 2 === 0, secret: i % 2 === 1 } })) }
    expect(comAsPortasDaPlanta(comSegredo, SALA, 'todas', false)).toBe(comSegredo)
    expect(s().abrirPortasDaPlanta(SALA, 'todas', false)).toBe(true)
    expect(portasAbertas()).toBe(0)
    // Fechar as paredes e as portas não vira "parede que você mudou": o Tirar leva a planta inteira.
    expect(s().tirarAPlanta(SALA)?.paredesQueFicaram).toEqual([])
    s().undo()
    s().undo()
    s().undo()
    expect(s().map).toEqual(aberta)

    // A casa que andou inteira: nenhuma assinatura confere, e o Tirar leva a planta mesmo assim, menos a porta com chave.
    const andou = aberta.walls.map((w) => ({ ...w, x1: w.x1 + 40, x2: w.x2 + 40 }))
    const chave = andou.find((w) => w.planta !== undefined && w.planta.deFora !== true && w.door !== null)
    if (chave === undefined || chave.door === null) throw new Error('a planta precisa de uma porta')
    chave.door = { ...chave.door, locked: true }
    s().loadMap({ ...aberta, regions: aberta.regions.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p, x: p.x + 40 })) })), walls: andou })
    expect(s().tirarAPlanta(SALA)?.paredesQueFicaram).toEqual([chave.id])
    expect(paredesDaPlanta(s().map).map((w) => w.id)).toEqual([chave.id])
  })

  it('Antes de trocar, a conta diz o que se perde; o que o mestre pôs por conta própria fica, e o Tirar guarda o que ele mudou', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    const nada = oQueATrocaDesfaz(s().map, SALA)
    expect(quantasMudancas(nada), 'a planta recém-posta não tem mudança').toBe(0)
    const lisas = deDentro(s().map).filter((w) => w.door === null && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) > 3 * GRADE_DE_PROVA)
    const porta = deDentro(s().map).find((w) => w.door !== null)
    const [movida, partida] = lisas
    const cama = s().map.props.find((p) => p.planta?.casa === SALA && p.emCima !== true)
    if (movida === undefined || partida === undefined || porta === undefined || cama === undefined) throw new Error('a planta precisa de 2 paredes compridas, 1 porta e 1 móvel')
    const dele: Wall = { id: 'dele', x1: 300, y1: 300, x2: 400, y2: 300, blocksLight: true, blocksMove: true, door: null }
    const mexido = mapFactory.addDoorOnWall(s().map, partida.id, { x: (partida.x1 + partida.x2) / 2, y: (partida.y1 + partida.y2) / 2 }, GRADE_DE_PROVA, 'normal')
    s().loadMap(deserializeMap(serializeMap({
      ...mexido,
      walls: [...mexido.walls.map((w) => (w.id === movida.id ? { ...w, x1: w.x1 + 10, x2: w.x2 + 10 } : w.id === porta.id && w.door !== null ? { ...w, door: { ...w.door, secret: true } } : w)), dele],
      props: mexido.props.map((p) => (p.id === cama.id ? { ...p, x: p.x + 20 } : p)),
    })))
    const perde = oQueATrocaDesfaz(s().map, SALA)
    expect(perde).toEqual({ paredes: 1, portasSecretas: 1, portasTrancadas: 0, portas: 1, moveis: 1 })
    expect(textoDoQueSePerde(perde)).toMatch(/^Você mudou 4 coisas: 1 parede, 1 porta secreta, 1 porta e 1 móvel\./)
    // Na casa arrastada ou girada inteira a conta é a mesma: nem uma mudança por peça, nem a parede mexida some dela.
    const arrastada = mapFactory.moveRegion(s().map, SALA, 64, 128)
    expect(oQueATrocaDesfaz(arrastada, SALA)).toEqual(perde)
    expect(oQueATrocaDesfaz(mapFactory.rotateRegion(s().map, SALA, 90), SALA)).toEqual(perde)
    // E segue a mesma depois de o canto dela andar, e com outros móveis.
    const daqui = s().map
    s().loadMap({ ...arrastada, regions: arrastada.regions.map((r) => (r.id === SALA && r.room !== undefined ? { ...r, room: { ...r.room, shape: 'rect' as const } } : r)) })
    s().resizeRoomDimensions(SALA, (W + 2) * GRADE_DE_PROVA, (H + 1) * GRADE_DE_PROVA)
    expect(oQueATrocaDesfaz(s().map, SALA)).toEqual(perde)
    s().outrosMoveis({ ...pedido(0), vez: 2 }, 'planta:sala:1')
    expect(oQueATrocaDesfaz(s().map, SALA)).toEqual({ ...perde, moveis: 0 })
    s().loadMap(daqui)

    const mexidoInteiro = s().map
    expect(s().tirarAPlanta(SALA)?.moveisQueFicaram).toEqual([cama.id])
    s().loadMap(mexidoInteiro)
    s().porPlanta(pedido(1), 'planta:sala:2')
    expect(s().map.walls.filter((w) => w.planta === undefined).map((w) => w.id)).toContain('dele')
    expect(quantasMudancas(oQueATrocaDesfaz(s().map, SALA))).toBe(0)
  })

  it('Reabrir a ficha acha a planta da casa pela marca, com a parede do mestre dentro, a porta trancada e a casa arrastada', () => {
    const escolha: EscolhaDaPlanta = { tipo: 'familia', epoca: 'medieval', padrao: 'medio' }
    const abrirAFicha = () => {
      const casa = casaDaPlanta(s().map, SALA)
      const marca = s().map.regions.find((r) => r.id === SALA)?.planta
      if (casa === null || casa.entrada === null || marca === undefined) throw new Error('a casa de prova sumiu')
      const { colunas, linhas, dentro } = casa.grade
      const { plantas } = gerarNaCasa({ colunas, linhas, dentro, entrada: casa.entrada, casas: casa.casas, vez: marca.vez, ...escolha }, () => 0)
      return { casa, plantas, achada: reconhecerAPlanta(s().map, SALA, casa.grade, { plantas, escolha }) }
    }
    s().porPlanta(pedido(1), 'planta:sala:1')
    s().outrosMoveis({ ...pedido(1), vez: 3 }, 'planta:sala:1')
    const porta = deDentro(s().map).find((w) => w.door !== null)
    const lisa = deDentro(s().map).find((w) => w.door === null)
    const dele: Wall = { id: 'dele', x1: 5 * GRADE_DE_PROVA, y1: 5 * GRADE_DE_PROVA, x2: 8 * GRADE_DE_PROVA, y2: 5 * GRADE_DE_PROVA, blocksLight: true, blocksMove: true, door: null }
    s().loadMap(deserializeMap(serializeMap({
      ...s().map,
      walls: [...s().map.walls.map((w) => (w.id === lisa?.id ? { ...w, x1: w.x1 + 9, x2: w.x2 + 9 } : (w.id === porta?.id || w.planta?.deFora === true) && w.door !== null ? { ...w, door: { ...w.door, locked: true } } : w)), dele],
    })))
    const { casa, plantas, achada } = abrirAFicha()
    expect(achada).toMatchObject({ indice: 1, vezDosMoveis: 3 })
    expect(achada?.portas, 'cada porta da planta acha a parede dela').toHaveLength(plantas[1].portas.length)
    expect(achada?.portas).not.toContain('')
    const sala = s().map.regions.find((r) => r.id === SALA)
    if (sala === undefined) throw new Error('a casa de prova sumiu')
    expect(motivoDaCasa(s().map, sala, casa, escolha), 'a parede dele não esconde as opções').toBeNull()

    // A casa arrastada inteira é a mesma; a de outro tamanho pede uma planta nova. Sem planta, nada a achar.
    s().loadMap(mapFactory.moveRegion(s().map, SALA, 2 * GRADE_DE_PROVA, 3 * GRADE_DE_PROVA))
    expect(abrirAFicha().achada?.indice).toBe(1)
    s().loadMap({ ...s().map, regions: s().map.regions.map((r) => (r.room === undefined ? r : { ...r, room: { ...r.room, shape: 'rect' } })) })
    s().resizeRoomDimensions(SALA, 22 * GRADE_DE_PROVA, 15 * GRADE_DE_PROVA)
    expect(abrirAFicha().achada).toBeNull()
    s().loadMap({ ...s().map, regions: s().map.regions.map(({ planta: _planta, ...r }) => r) })
    expect(reconhecerAPlanta(s().map, SALA, casa.grade, { plantas, escolha })).toBeNull()
  }, ESPERA_MS)

  it('o portão do quintal nasce com a planta, sai e volta num passo só, e o Tirar devolve o muro do mestre como era', () => {
    const muro = s().map.walls
    const k = conjunto.findIndex((p) => p.comodos.some((c) => c.comodo.uso === 'quintal'))
    const { planta } = pedido(k)
    const portoes = (): Wall[] => s().map.walls.filter((w) => w.door?.kind === 'gate')
    s().porPlanta(pedido(k), 'planta:sala:1')
    expect(portoes()).toHaveLength(1)
    const passos = s().past.length
    expect(s().porPortaoDaPlanta(SALA, planta, false)).toBe(true)
    expect(portoes()).toHaveLength(0)
    expect(s().map.walls.filter((w) => w.planta === undefined)).toEqual(muro)
    expect(s().porPortaoDaPlanta(SALA, planta, true)).toBe(true)
    expect(portoes()).toHaveLength(1)
    expect(s().past.length).toBe(passos + 2)
    // O arquivo guarda a marca do portão: noutro dia, o Tirar ainda junta o muro.
    s().loadMap(deserializeMap(serializeMap(s().map)))
    s().tirarAPlanta(SALA)
    expect(s().map.walls.map(pontas)).toEqual(muro.map(pontas))
  })

  it('a cozinha e o banheiro ganham o chão deles no passo da planta; a chave tira e devolve, e o Tirar leva', () => {
    const k = conjunto.findIndex((p) => ['cozinha', 'quintal'].every((uso) => p.comodos.some((c) => c.comodo.uso === uso)))
    const { planta, padrao } = pedido(k)
    const doMestre: PinceladaDeTextura = { id: 'do-mestre', tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }] } }
    s().loadMap({ ...s().map, texturas: [doMestre] })
    const passos = s().past.length
    s().porPlanta(pedido(k), 'planta:sala:1')
    const chaos = (): string[] => (s().map.texturas ?? []).flatMap((t) => ('textura' in t ? [t.textura] : [])).sort()
    const comTudo = chaos()
    expect(comTudo.filter((t) => t === 'lajotas').length, 'a do mestre e a da cozinha').toBeGreaterThanOrEqual(2)
    expect(s().past.length, 'o chão vai no mesmo passo do Ctrl+Z').toBe(passos + 1)

    expect(s().porChaoDosComodos(SALA, planta, padrao, false)).toBe(true)
    expect(s().map.texturas?.filter((t) => 'textura' in t && t.textura === 'lajotas')).toEqual([doMestre])
    expect(chaos().length, 'o chão do quintal fica').toBeGreaterThan(1)
    expect(s().porChaoDosComodos(SALA, planta, padrao, true)).toBe(true)
    expect(chaos()).toEqual(comTudo)

    s().loadMap(deserializeMap(serializeMap(s().map)))
    expect(chaos(), 'o arquivo guarda').toEqual(comTudo)
    s().tirarAPlanta(SALA)
    expect(s().map.texturas).toEqual([doMestre])
  })

  it('camada Paredes travada recusa a planta e o Tirar, com o aviso', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    s().toggleLayerLock('paredes')
    const antes = s().map
    const passos = s().past.length

    expect(s().porPlanta(pedido(1), 'planta:sala:2')).toBeNull()
    expect(s().tirarAPlanta(SALA)).toBeNull()

    expect(s().map).toBe(antes)
    expect(s().past.length).toBe(passos)
    expect(useToastStore.getState().toasts.map((t) => t.text)).toContain('A camada Paredes está travada')
  })
})

/** O que há dentro da casa `casa`, medido do canto dela: as paredes com as portas e os móveis marcados. */
function dentroDaCasa(map: MapData, casa: string): string[] {
  const canto = map.regions.find((r) => r.id === casa)?.points[0]
  if (canto === undefined) throw new Error('a casa sumiu')
  const m = (v: number): string => v.toFixed(1)
  return [
    ...map.walls.filter((w) => w.planta?.casa === casa).map((w) => `parede ${[w.x1 - canto.x, w.y1 - canto.y, w.x2 - canto.x, w.y2 - canto.y].map(m).join(',')} ${w.door === null ? '' : 'porta'}`),
    ...map.props.filter((p) => p.planta?.casa === casa).map((p) => `movel ${p.mobilia} ${m(p.x - canto.x)},${m(p.y - canto.y)} ${p.rotation ?? 0}`),
  ].sort()
}

describe('a casa dividida em cômodos na cópia', () => {
  // A leitura do arquivo prende o contorno à Sala, como a ferramenta Sala faz.
  beforeEach(() => s().loadMap(deserializeMap(serializeMap(s().map))))

  const daCasa = () => s().setSelection([{ kind: 'region', id: SALA }])
  /** A outra casa do mapa, a que nasceu da cópia. */
  const nova = (): string => s().map.regions.find((r) => r.id !== SALA && r.parentId === undefined)?.id ?? 'nenhuma'

  it('Ctrl+X e Ctrl+V trazem de volta as paredes de dentro, as portas e os móveis, com a planta na casa colada', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    const antes = dentroDaCasa(s().map, SALA)
    const planta = s().map.regions[0]?.planta
    expect(antes.length).toBeGreaterThan(5)

    daCasa()
    expect(s().cutSelected()).toBe(true)
    expect(s().map.props).toEqual([])
    expect(s().pasteClipboardAt({ x: 1200, y: 900 })).toBe(true)

    expect(dentroDaCasa(s().map, nova())).toEqual(antes)
    expect(s().map.regions.find((r) => r.id === nova())?.planta).toEqual(planta)
    // Nada em dobro nem solto: só o contorno da casa fica fora da planta.
    expect(s().map.walls.filter((w) => w.planta === undefined).every((w) => w.regionId === nova())).toBe(true)
    expect(s().map.props.every((p) => p.planta?.casa === nova())).toBe(true)
  })

  it('Ctrl+D (com os móveis no laço) e Alt+arrastar dão a casa inteira, uma vez só, e o interior anda com a cópia', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    const antes = dentroDaCasa(s().map, SALA)
    const { walls, props } = s().map
    const inteira = s().map

    s().setSelection([{ kind: 'region', id: SALA }, ...props.map((p) => ({ kind: 'prop' as const, id: p.id }))])
    s().duplicateSelected()
    expect(dentroDaCasa(s().map, nova())).toEqual(antes)
    expect([s().map.walls.length, s().map.props.length]).toEqual([walls.length * 2, props.length * 2])
    s().moveRegion(nova(), 100, 50)
    expect(dentroDaCasa(s().map, nova())).toEqual(antes)
    expect(dentroDaCasa(s().map, SALA)).toEqual(antes)

    // Alt+arrastar: a cópia nasce por cima da original, e cada passo do arrasto é um `moveRegionLive`.
    s().loadMap(inteira)
    const original = inteira.regions[0]
    if (original === undefined) throw new Error('a casa sumiu')
    s().insertClonedEntityLive({ kind: 'region', entity: cloneRegion(original, { dx: 0, dy: 0 }) }, SALA)
    s().moveRegionLive(nova(), 100, 50)
    expect(dentroDaCasa(s().map, nova())).toEqual(antes)
    expect(dentroDaCasa(s().map, SALA)).toEqual(antes)
  })
})

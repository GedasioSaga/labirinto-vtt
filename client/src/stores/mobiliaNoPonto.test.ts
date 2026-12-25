import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { encostarTochaNaParede, porMovelNoPonto, porObjetoTracado } from './mobiliaNoPonto'
import { criarMovel } from '../lib/mobilia'
import { travessaDoPoste } from '../lib/mobilia/fio'
import { TOCHA_DE_PAREDE } from '../lib/mobilia/fogoDeCasa'
import { useToastStore } from './toastStore'
import type { Prop, Region, Wall } from '../types/map'

/**
 * MOBÍLIA NA BARRA: o clique da ferramenta Objetos põe o móvel no ponto, no
 * giro da Sala em que caiu, sem selecionar (a ficha fica em "Colocar"), num
 * passo só do desfazer — e respeita a camada Objetos travada ou oculta.
 */

const GRADE = 50

/** Sala 200 x 100 de (100, 100) a (300, 200), já girada 90°. */
function sala(extra: Partial<Region> = {}): Region {
  return {
    id: 'dormitorio',
    points: [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
      { x: 300, y: 200 },
      { x: 100, y: 200 },
    ],
    tag: '',
    fillColor: '#a8776a',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Dormitório', rotation: 90 },
    ...extra,
  }
}

function prepararMapa(regions: Region[] = [sala()]): void {
  const { map } = useMapStore.getState()
  useMapStore.setState({
    map: { ...map, grid: GRADE, props: [], regions, hiddenLayers: [], lockedLayers: [] },
    selection: [],
    past: [],
    future: [],
    pisoAtivo: 0,
  })
}

beforeEach(() => {
  useToastStore.setState({ toasts: [] })
  prepararMapa()
})

const ID_FIXO = () => 'movel-1'

describe('Objetos: o clique no mapa põe o móvel', () => {
  it('a peça-canhão convida a ligar o canhão: o "Ligar" liga com os números dela e abre a ficha; o móvel comum não convida', () => {
    const avisos = () => useToastStore.getState().toasts
    porMovelNoPonto('catre', { x: 200, y: 150 }, () => 'catre-1')
    expect(avisos()).toEqual([])
    porMovelNoPonto('morteiroDeCerco', { x: 200, y: 150 }, ID_FIXO)
    porMovelNoPonto('morteiroDeCerco', { x: 260, y: 150 }, () => 'movel-2')
    expect(avisos(), 'um convite só, da última peça').toHaveLength(1)
    const [ligar] = avisos()[0].actions ?? []
    expect(ligar.label).toBe('Ligar')
    ligar.run()
    const { map, selection } = useMapStore.getState()
    expect(map.props.map((p) => p.canhao?.modelo)).toEqual([undefined, undefined, 'morteiro'])
    expect(selection).toEqual([{ kind: 'prop', id: 'movel-2' }])
  })

  it('dentro da sala girada, a cama nasce no ponto, no giro da sala, e não fica selecionada', () => {
    const resultado = porMovelNoPonto('catre', { x: 200, y: 150 }, ID_FIXO)

    expect(resultado).toEqual({ kind: 'posto', id: 'movel-1' })
    const { map, selection } = useMapStore.getState()
    expect(map.props).toEqual([
      {
        id: 'movel-1',
        src: '',
        x: 200,
        y: 150,
        width: GRADE,
        height: 2 * GRADE,
        linkedMapPath: null,
        mobilia: 'catre',
        rotation: 90,
      },
    ])
    expect(selection).toEqual([])
  })

  it('fora de qualquer sala, o móvel nasce sem campo de giro (igual a objeto comum)', () => {
    porMovelNoPonto('mesa', { x: 500, y: 450 }, ID_FIXO)

    const [mesa] = useMapStore.getState().map.props
    expect(mesa).toEqual({
      id: 'movel-1',
      src: '',
      x: 500,
      y: 450,
      width: 2 * GRADE,
      height: GRADE,
      linkedMapPath: null,
      mobilia: 'mesa',
    })
  })

  it('sala que nunca foi girada (sem o campo) também não dá giro', () => {
    prepararMapa([sala({ room: { shape: 'rect', name: 'Dormitório' } })])
    porMovelNoPonto('bau', { x: 200, y: 150 }, ID_FIXO)

    const [bau] = useMapStore.getState().map.props
    expect(bau?.mobilia).toBe('bau')
    expect(bau !== undefined && 'rotation' in bau).toBe(false)
  })

  it('mapa sem sala nenhuma: o móvel nasce', () => {
    prepararMapa([])
    expect(porMovelNoPonto('barril', { x: 0, y: 0 }, ID_FIXO)).toEqual({ kind: 'posto', id: 'movel-1' })
    expect(useMapStore.getState().map.props).toHaveLength(1)
  })

  it('um passo só no desfazer: o Ctrl+Z tira o móvel inteiro', () => {
    porMovelNoPonto('mesa', { x: 200, y: 150 }, ID_FIXO)
    expect(useMapStore.getState().map.props).toHaveLength(1)
    expect(useMapStore.getState().past).toHaveLength(1)

    useMapStore.getState().undo()
    expect(useMapStore.getState().map.props).toEqual([])
  })

  it('dois cliques põem dois móveis e a ficha fica em "Colocar": a seleção de antes (objeto clicado, pino, zona) é largada e o móvel novo não é selecionado', () => {
    let proximo = 0
    const ids = () => `movel-${(proximo += 1)}`
    useMapStore.setState({ selection: [{ kind: 'prop', id: 'outro' }], selectedPinId: 'pino', selectedConcealZoneId: 'zona' })
    porMovelNoPonto('cadeira', { x: 150, y: 150 }, ids)
    porMovelNoPonto('cadeira', { x: 250, y: 150 }, ids)

    expect(useMapStore.getState().map.props.map((p) => p.id)).toEqual(['movel-1', 'movel-2'])
    const { selection, selectedPinId, selectedConcealZoneId } = useMapStore.getState()
    expect({ selection, selectedPinId, selectedConcealZoneId }).toEqual({ selection: [], selectedPinId: null, selectedConcealZoneId: null })
  })
})

describe('Objetos: pisos', () => {
  it('sala girada de OUTRO piso não doa giro ao móvel posto no térreo', () => {
    prepararMapa([sala({ piso: 1 })])
    porMovelNoPonto('catre', { x: 200, y: 150 }, ID_FIXO)

    const [cama] = useMapStore.getState().map.props
    expect(cama !== undefined && 'rotation' in cama).toBe(false)
    expect(cama !== undefined && 'piso' in cama).toBe(false)
  })

  it('editando o 1º piso, o móvel nasce nele e no giro da sala de lá', () => {
    prepararMapa([sala({ piso: 1 })])
    useMapStore.setState({ pisoAtivo: 1 })
    porMovelNoPonto('catre', { x: 200, y: 150 }, ID_FIXO)

    const [cama] = useMapStore.getState().map.props
    expect(cama?.rotation).toBe(90)
    expect(cama?.piso).toBe(1)
  })
})

describe('Objetos: camada travada ou oculta', () => {
  it('camada Objetos travada: nada nasce, a seleção fica, e o aviso oferece "Destravar"', () => {
    const { map } = useMapStore.getState()
    useMapStore.setState({ map: { ...map, lockedLayers: ['objetos'] } })

    expect(porMovelNoPonto('mesa', { x: 200, y: 150 }, ID_FIXO)).toEqual({ kind: 'camada-travada' })
    expect(useMapStore.getState().map.props).toEqual([])
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(useMapStore.getState().selection).toEqual([])
    const [aviso] = useToastStore.getState().toasts
    expect(aviso?.text).toBe('A camada Objetos está travada')
    expect(aviso?.actions?.map((acao) => acao.label)).toEqual(['Destravar'])
  })

  it('camada Objetos oculta: nada nasce e o aviso oferece "Mostrar"', () => {
    const { map } = useMapStore.getState()
    useMapStore.setState({ map: { ...map, hiddenLayers: ['objetos'] } })

    expect(porMovelNoPonto('mesa', { x: 200, y: 150 }, ID_FIXO)).toEqual({ kind: 'camada-oculta' })
    expect(useMapStore.getState().map.props).toEqual([])
    const [aviso] = useToastStore.getState().toasts
    expect(aviso?.text).toBe('A camada Objetos está oculta')
    expect(aviso?.actions?.map((acao) => acao.label)).toEqual(['Mostrar'])
  })

  it('outra camada oculta (Salas) não impede o móvel', () => {
    const { map } = useMapStore.getState()
    useMapStore.setState({ map: { ...map, hiddenLayers: ['salas'], lockedLayers: ['paredes'] } })

    expect(porMovelNoPonto('mesa', { x: 200, y: 150 }, ID_FIXO)).toEqual({ kind: 'posto', id: 'movel-1' })
    expect(useToastStore.getState().toasts).toEqual([])
  })
})

describe('Objetos: a escolha da setinha', () => {
  afterEach(() => useMapStore.setState({ mobiliaTipo: useMapStore.getInitialState().mobiliaTipo }))

  it('começa na Mesa e é preferência de sessão: trocar não mexe no mapa nem no desfazer', () => {
    expect(useMapStore.getInitialState().mobiliaTipo).toBe('mesa')
    const antes = useMapStore.getState().map
    useMapStore.getState().setMobiliaTipo('barril')
    expect(useMapStore.getState().mobiliaTipo).toBe('barril')
    expect(useMapStore.getState().map).toBe(antes)
    expect(useMapStore.getState().past).toHaveLength(0)
  })
})

describe('Tocha de parede: só prende onde a chapa cabe inteira (caça 12/11, P27 caso 10)', () => {
  function parede(id: string, x1: number, x2: number, door: Wall['door'] = null): Wall {
    return { id, x1, y1: 100, x2, y2: 100, blocksLight: true, blocksMove: true, door }
  }
  function tocha(x: number, y: number): Prop {
    return { id: 'tocha', src: '', x, y, width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'tochaDeParede' }
  }
  /** Meia largura da chapa, ao longo da parede: 0,28 do meio lado da pegada. */
  const MEIA_CHAPA = (TOCHA_DE_PAREDE.meiaLarguraDaChapa * GRADE) / 2

  it('solta em cima da porta, vai para a parede sólida ao lado com a chapa toda nela; trecho mais curto que a chapa não prende', () => {
    const porta: Wall['door'] = { open: false, locked: false, kind: 'normal' }
    const walls = [parede('esq', 0, 100), parede('porta', 100, 150, porta), parede('dir', 150, 300)]
    const presa = encostarTochaNaParede(tocha(108, 112), { walls, regions: [], floor: [], grid: GRADE })
    expect(presa).not.toBeNull()
    expect((presa?.x ?? Number.NaN) + MEIA_CHAPA).toBeLessThanOrEqual(100)

    const curta = [parede('toco', 0, 2 * MEIA_CHAPA - 1)]
    expect(encostarTochaNaParede(tocha(5, 112), { walls: curta, regions: [], floor: [], grid: GRADE })).toBeNull()
  })
})

describe('Fio esticado e os postes', () => {
  const perto = (x: number, y: number) => [expect.closeTo(x, 1), expect.closeTo(y, 1)]

  it('traçado no 2º piso, o fio não gira nem encaixa no poste do térreo que está embaixo, e encaixa no do 2º', () => {
    const [terreo, deCima] = [criarMovel('posteDeFio', { x: 400, y: 400 }, GRADE, 'terreo'), { ...criarMovel('posteDeFio', { x: 700, y: 400 }, GRADE, 'de-cima'), piso: 1 }]
    useMapStore.setState({ map: { ...useMapStore.getState().map, props: [terreo, deCima] }, pisoAtivo: 1 })

    porObjetoTracado('fioEsticado', [{ x: 400, y: 400 }, { x: 710, y: 410 }], ID_FIXO)

    const { props } = useMapStore.getState().map
    expect(props.map((p) => [p.id, p.rotation ?? 0, p.piso ?? 0])).toEqual([['terreo', 0, 0], ['de-cima', 90, 1], ['movel-1', 0, 1]])
    // A ponta do térreo fica no clique (sem encaixe); a do 2º piso, na travessa do poste, a 0,13 casa do meio dele.
    const [fio] = props.filter((p) => p.id === 'movel-1')
    const pontas = (fio?.tracado ?? []).map((q) => [fio.x + (q.x - 0.5) * fio.width, fio.y + (q.y - 0.5) * fio.height])
    expect(pontas).toEqual([perto(400, 400), perto(706.5, 400)])
  })

  it('o poste arrastado ou empurrado leva a ponta do fio, num Ctrl+Z só; a ponta solta e o fio travado ficam', () => {
    const ponta = (id: string, i: number) => {
      const fio = useMapStore.getState().map.props.find((p) => p.id === id)
      const q = fio?.tracado?.[i]
      return fio === undefined || q === undefined ? null : [fio.x + (q.x - 0.5) * fio.width, fio.y + (q.y - 0.5) * fio.height]
    }
    useMapStore.setState({ map: { ...useMapStore.getState().map, props: [criarMovel('posteDeFio', { x: 400, y: 400 }, GRADE, 'a')] }, pisoAtivo: 0 })
    porObjetoTracado('fioEsticado', [{ x: 400, y: 400 }, { x: 700, y: 400 }], () => 'solto')
    porObjetoTracado('fioEsticado', [{ x: 400, y: 400 }, { x: 400, y: 700 }], () => 'travado')
    useMapStore.getState().updateProp('travado', { locked: true })
    const loja = useMapStore.getState
    const antes = loja().map
    expect([ponta('solto', 0), ponta('solto', 1), ponta('travado', 0)]).toEqual([perto(406.5, 400), perto(700, 400), perto(406.5, 400)])

    loja().movePropLive('a', 420, 500)
    loja().movePropLive('a', 450, 600)
    loja().commitDragHistory(antes)
    // O poste vira com a direção nova do fio (51 graus; no passo seguinte, 56), e a ponta cai na travessa virada.
    expect([ponta('solto', 0), ponta('solto', 1), ponta('travado', 0)]).toEqual([perto(455.1, 595.9), perto(700, 400), perto(406.5, 400)])
    loja().setSelection([{ kind: 'prop', id: 'a' }])
    loja().moveSelectionBy(-50, 0)
    expect(ponta('solto', 0)).toEqual(perto(405.4, 596.4))

    loja().undo()
    loja().undo()
    expect(loja().map.props).toEqual(antes.props)
  })

  it('movido um poste, ele e os vizinhos viram de novo com o fio; o que o mestre girou à mão e o travado ficam, e as pontas seguem nas travessas', () => {
    const loja = useMapStore.getState
    const onde = { a: 400, b: 700, c: 1000, d: 1300, e: 1600 }
    useMapStore.setState({ map: { ...loja().map, props: Object.entries(onde).map(([id, x]) => criarMovel('posteDeFio', { x, y: 400 }, GRADE, id)) }, pisoAtivo: 0 })
    porObjetoTracado('fioEsticado', Object.values(onde).map((x) => ({ x, y: 400 })), () => 'fio')
    loja().updateProp('d', { rotation: 30 })
    loja().updateProp('e', { locked: true })
    const giros = () => loja().map.props.filter((p) => p.mobilia === 'posteDeFio').map((p) => p.rotation ?? 0)
    expect(giros()).toEqual([90, 90, 90, 30, 90])

    loja().setSelection([{ kind: 'prop', id: 'b' }])
    loja().moveSelectionBy(0, 300)
    // O fio desce até o B e volta à reta no C; o D foi girado à mão e o E está travado. O A vira para o lado mais perto
    // do que já tinha (135, não 315): do outro lado a base dele pulava.
    expect(giros()).toEqual([135, 90, 68, 30, 90])
    const fio = loja().map.props.find((p) => p.id === 'fio')
    const pontas = (fio?.tracado ?? []).map((q) => [(fio?.x ?? 0) + (q.x - 0.5) * (fio?.width ?? 0), (fio?.y ?? 0) + (q.y - 0.5) * (fio?.height ?? 0)])
    const travessas = loja().map.props.filter((p) => p.mobilia === 'posteDeFio').map((p) => travessaDoPoste(p))
    expect(pontas).toEqual(travessas.map(({ x, y }) => perto(x, y)))

    // Do lado de lá, o C que estava em 68 vai a 107, não a 287; e quem ficou de ponta-cabeça (o A) continua a seguir o fio.
    loja().moveSelectionBy(0, -500)
    expect(giros()).toEqual([56, 90, 107, 30, 90])
    loja().undo()
    loja().undo()
    expect(giros()).toEqual([90, 90, 90, 30, 90])
  })
})

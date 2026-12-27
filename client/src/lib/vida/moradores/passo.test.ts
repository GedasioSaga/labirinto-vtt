/**
 * O PASSO DOS MORADORES (População usa os cômodos): à noite cada um vai à sua cama, abrindo porta e subindo escada; o
 * lojista fica no balcão no horário dela e volta para casa; quem não chega guarda o motivo. E o lojista que vira ficha
 * segue a mesma vida: o mesmo balcão, a mesma cama, a mesma escada.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Periodo, Prop, Stair, TipoMobilia, Wall } from '../../../types/map'
import type { LinhaDoDia } from '../../../types/mapa/diaDaFicha'
import { comLojaMudada } from '../../../regras/moradia/mudancas'
import { comMoradiaSeguida } from '../../../regras/moradia/seguir'
import { censoDasCasas } from '../../../regras/populacao/quemE'
import { comPortasDoNpc, motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { parede, porta, sala } from '../../perigoPlanta.fixture'
import { comFichasMovidas, type FichasComVida, passoDasFichasComVida } from '../fichas'
import { comFichaNasHoras } from '../gente/horasDoLojista'
import { comFichaDoMorador } from '../gente/moradorViraFicha'
import { type Figurante, PASSO_DA_GENTE_MS, PASSO_DA_VIDA_MS } from '../tipos'
import { passoDosMoradores } from './passo'

const G = 50
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, x, y, width: G, height: 2 * G, src: '', linkedMapPath: null, mobilia, ...extra })
const casa = (id: string, x1: number, y1: number, x2: number, y2: number, trancada = false, piso?: number): Wall[] => {
  // A porta ocupa uma casa inteira da grade, como a ferramenta Porta a põe.
  const m = (x1 + x2) / 2 - 25
  return [
    parede(`${id}-n`, x1, y1, x2, y1),
    parede(`${id}-o`, x1, y1, x1, y2),
    parede(`${id}-l`, x2, y1, x2, y2),
    parede(`${id}-s1`, x1, y2, m - 25, y2),
    parede(`${id}-porta`, m - 25, y2, m + 25, y2, { ...porta(false), locked: trancada }),
    parede(`${id}-s2`, m + 25, y2, x2, y2),
  ].map((w) => (piso === undefined ? w : { ...w, piso }))
}
const ESCADA: Stair = { id: 'e', shape: 'straight', direction: 'up', segments: [{ x1: 150, y1: 150, x2: 150, y2: 200 }], stepWidth: G, levaAoPiso: 1 }

/** O sobrado (térreo sem cama, duas camas em cima, uma delas de casal) e o armazém do outro lado da rua. */
function vila(trancada = false, extra: Partial<MapData> = {}): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 40, 20, G),
    walls: [...casa('c', 100, 100, 500, 500, trancada), ...casa('c1', 100, 100, 500, 500, false, 1), ...casa('l', 1000, 100, 1400, 500)],
    regions: [sala('c', 'Sobrado', 100, 100, 500, 500), sala('c1', 'Quartos', 100, 100, 500, 500, { piso: 1 }), sala('l', 'Armazém', 1000, 100, 1400, 500)],
    stairs: [ESCADA],
    props: [movel('casal', 'camaDeCasal', 300, 200, { width: 100, height: 100, piso: 1 }), movel('catre', 'catre', 450, 200, { piso: 1 }), movel('balcao', 'balcao', 1200, 250, { width: 100, height: 50 })],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 3 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' } }] },
    ...extra,
  }
}

/** Uma cena que anda: o mapa muda com as portas que eles mexem, como na store. */
function cena(inicial: MapData, periodoInicial: Periodo) {
  let map = inicial
  let moradores: readonly Figurante[] = []
  let proximoId = 1
  let agora = 0
  const motor = motorImediato()
  const sorte = mulberry32(7)
  let portasMexidas = 0
  return {
    map: () => map,
    gente: () => moradores,
    portas: () => portasMexidas,
    trocar: (muda: (m: MapData) => MapData) => {
      map = muda(map)
    },
    andar: (segundos: number, periodo: Periodo) => {
      for (const fim = agora + segundos * 1000; agora < fim; agora += PASSO_DA_GENTE_MS) {
        const r = passoDosMoradores({ sceneId: 'v', map, moradores, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, periodo, sorte, motor })
        moradores = r.moradores
        proximoId = r.proximoId
        portasMexidas += r.portas.length
        map = comPortasDoNpc(map, r.portas)
      }
    },
    periodoInicial,
  }
}

/** O lojista já virou ficha: ela anda pelo dia dela, e devolve em que piso e onde parou. */
function lojistaAndando(inicial: MapData) {
  let map = inicial
  let fichas: FichasComVida = new Map()
  let agora = 0
  const motor = motorImediato()
  const sorte = mulberry32(3)
  return (segundos: number, periodo: Periodo): { piso: number; x: number; y: number } => {
    for (const fim = agora + segundos * 1000; agora < fim; agora += PASSO_DA_VIDA_MS) {
      const tique = passoDasFichasComVida({ sceneId: 'v', map, fichas, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor, paradas: new Set(), periodo })
      map = comPortasDoNpc(comFichasMovidas(map, tique.movimentos), tique.portas)
      fichas = tique.fichas
    }
    const [ela] = map.tokens
    if (ela === undefined) throw new Error('a ficha sumiu')
    return { piso: ela.piso ?? 0, x: Math.round(ela.x), y: Math.round(ela.y) }
  }
}

const fases = (gente: readonly Figurante[]): (string | undefined)[] => gente.map((f) => f.morador?.fase)

describe('o passo dos moradores', () => {
  it('o dia inteiro: o lojista atravessa a rua e fica no balcão; à noite os três sobem a escada e cada um dorme na sua cama; o lojista que vira ficha faz o mesmo', () => {
    const c = cena(vila(), 'noite')
    // Ao abrir já de noite, todos estão deitados, sem ninguém andar até a cama.
    c.andar(1, 'noite')
    expect(fases(c.gente())).toEqual(['dorme', 'dorme', 'dorme'])
    expect(new Set(c.gente().map((f) => f.morador?.cama)).size).toBe(3)
    c.andar(120, 'dia')
    const lojista = c.gente().find((f) => f.morador?.n === 0)
    expect(lojista?.morador).toMatchObject({ fase: 'atende', piso: 0 })
    expect([lojista?.x, lojista?.y]).toEqual([1200, 202.5])
    // Os outros dois estão na casa, em qualquer andar, e de pé.
    for (const f of c.gente().filter((g) => g.morador?.n !== 0)) {
      expect(f.morador?.fase).toBe('anda')
      expect(f.x > 100 && f.x < 500 && f.y > 100 && f.y < 500).toBe(true)
    }
    expect(c.portas()).toBeGreaterThan(0)
    c.andar(150, 'noite')
    expect(fases(c.gente())).toEqual(['dorme', 'dorme', 'dorme'])
    for (const f of c.gente()) expect(f.morador?.piso).toBe(1)
    expect(new Set(c.gente().map((f) => `${f.x},${f.y}`)).size).toBe(3)
    // Quem abriu a porta fechou: a casa não passa a noite aberta.
    expect(c.map().walls.filter((w) => w.door?.open === true)).toEqual([])

    // O lojista vira ficha numa casa só de paredes, com a cama do vizinho mais perto do balcão que a dele.
    const soParedes = vila(false, {
      walls: [...vila().walls, ...casa('v', 600, 100, 900, 500)],
      regions: [sala('l', 'Armazém', 1000, 100, 1400, 500)],
      props: [...vila().props, movel('doVizinho', 'catre', 800, 200)],
      moradia: {
        casas: [{ id: 'casa-1', lugar: { x: 300, y: 300 }, moradores: 3 }, { id: 'casa-2', lugar: { x: 750, y: 300 }, moradores: 1 }],
        lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, dono: { casa: 'casa-1', n: 0 } }],
      },
    })
    const { zona, numeros } = censoDasCasas(soParedes, 'v', undefined)
    const virou = comFichaDoMorador(soParedes, { morador: { casa: 'casa-1', n: 0 }, ponto: { x: 1200, y: 203, piso: 0 }, tokenId: 'lojista', cor: '#aa7744', nome: 'Lojista', censo: { semente: 'casas', zona: zona.id, n: numeros.get('casa-1#0') ?? -1 } })
    // À tarde o mestre a pôs a conversar, com a loja aberta de dia e de tarde.
    const conversa: LinhaDoDia = { faz: 'conversa', onde: { t: 'ponto', x: 1100, y: 400 } }
    const aMao: MapData = { ...virou, tokens: virou.tokens.map((t) => (t.vida?.dia === undefined ? t : { ...t, vida: { ...t.vida, dia: { ...t.vida.dia, tarde: conversa } } })) }
    const comHoras = (map: MapData, abre: Periodo[]): MapData => comFichaNasHoras(map, comLojaMudada(map, 'loja-1', { abre }), 'loja-1')
    const oDiaTodo = comHoras(aMao, ['dia', 'tarde', 'noite'])
    const noBalcao = { faz: 'atende', onde: { t: 'movel', id: 'balcao' } }
    expect(oDiaTodo.tokens[0]?.vida?.dia, 'a tarde já estava aberta: é do mestre').toMatchObject({ dia: noBalcao, tarde: conversa, noite: noBalcao })
    const tardeENoite = comHoras(oDiaTodo, ['tarde', 'noite'])
    expect(tardeENoite.tokens[0]?.vida?.dia, 'a cama de volta é a dela, e não a do vizinho').toMatchObject({ dia: { faz: 'dorme', onde: { t: 'movel', id: 'casal' } }, tarde: conversa, noite: noBalcao })
    const viver = lojistaAndando(tardeENoite)
    expect(viver(120, 'dia'), 'sobe a escada e dorme no quarto dela').toEqual({ piso: 1, x: 388, y: 200 })
    expect(viver(120, 'noite'), 'desce e atende no térreo').toEqual({ piso: 0, x: 1200, y: 203 })
  })

  it('a loja completa: a ajudante atrás do balcão e a fila na frente, que anda; fechou a loja, a fila volta para casa', () => {
    const c = cena(vila(false, { moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 6 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, equipe: { ajudantes: 1 }, fila: 2 }] } }), 'dia')
    c.andar(200, 'dia')
    const naLoja = (papel: string): Figurante[] => c.gente().filter((f) => f.morador?.naLoja?.papel === papel)
    expect([naLoja('atende').length, naLoja('ajuda').length, naLoja('fila').length]).toEqual([1, 1, 2])
    for (const f of [...naLoja('atende'), ...naLoja('ajuda')]) expect([f.morador?.fase, f.y < 250]).toEqual(['atende', true])
    // A fila é de quem chegou na frente do balcão, e daqui a pouco é outra gente.
    const vistos = new Set<number | undefined>()
    for (let i = 0; i < 10; i += 1) {
      c.andar(20, 'dia')
      for (const f of naLoja('fila')) if (f.morador?.fase === 'atende' && f.y > 275 && f.x > 1000) vistos.add(f.morador.n)
    }
    expect(vistos.size).toBeGreaterThan(2)
    c.andar(150, 'noite')
    expect(c.gente().filter((f) => f.morador?.naLoja?.papel === 'fila')).toEqual([])
    expect(c.gente().filter((f) => f.x > 1000)).toEqual([])
  })

  it('de dia ninguém para em cima de cama, mesa ou balcão; no tapete, pode', () => {
    const mesa = movel('mesa', 'mesa', 200, 400, { width: 150, height: 100, piso: 1 })
    const c = cena(vila(false, { props: [...vila().props, mesa], moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 6 }] } }), 'dia')
    const moveis = c.map().props
    let paradas = 0
    for (let i = 0; i < 1200; i += 1) {
      c.andar(PASSO_DA_GENTE_MS / 1000, 'dia')
      for (const f of c.gente()) {
        if (f.morador?.fase !== 'anda' || f.morador.trecho !== null) continue
        paradas += 1
        const em = moveis.find((m) => (m.piso ?? 0) === f.morador?.piso && Math.abs(f.x - m.x) < m.width / 2 && Math.abs(f.y - m.y) < m.height / 2)
        expect(em?.id, `morador ${f.morador.n} parou em cima do móvel`).toBeUndefined()
      }
    }
    expect(paradas).toBeGreaterThan(1000)
  })

  it('porta trancada: o lojista não chega e guarda a porta que barrou; destrancou, ele vai', () => {
    const c = cena(vila(true), 'noite')
    c.andar(1, 'noite')
    c.andar(60, 'dia')
    expect(c.gente()[0]?.morador?.preso).toEqual({ meta: 'balcao', motivo: 'porta-trancada', portas: ['c-porta'] })
    c.trocar((m) => ({ ...m, walls: m.walls.map((w) => (w.id === 'c-porta' && w.door !== null ? { ...w, door: { ...w.door, locked: false } } : w)) }))
    c.andar(120, 'dia')
    expect(c.gente()[0]?.morador?.fase).toBe('atende')
    expect(c.gente()[0]?.morador?.preso).toBeUndefined()
  })

  it('tirou uma cama no meio da noite: só quem dormia nela levanta, e fica sem cama; sem casa ligada, ninguém', () => {
    const c = cena(vila(), 'noite')
    c.andar(1, 'noite')
    const doCatre = c.gente().find((f) => f.morador?.cama === 'catre#0')?.id
    c.trocar((m) => ({ ...m, props: m.props.filter((p) => p.id !== 'catre') }))
    c.andar(30, 'noite')
    for (const f of c.gente()) expect(f.morador?.fase).toBe(f.id === doCatre ? 'anda' : 'dorme')
    expect(c.gente().find((f) => f.id === doCatre)?.morador?.cama).toBeNull()
    c.trocar(({ moradia: _fora, ...m }) => m)
    c.andar(1, 'noite')
    expect(c.gente()).toEqual([])
  })

  it('de noite uma parede divide a casa e depois sai: são as mesmas pessoas, nas mesmas camas, e ninguém levanta', () => {
    const base = vila(false, { stairs: [], props: [movel('beliche', 'beliche', 175, 200), movel('catre', 'catre', 425, 200)], moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 3 }] } })
    const c = cena({ ...base, walls: casa('c', 100, 100, 500, 500), regions: [], moradia: { casas: [{ id: 'casa-1', lugar: { x: 300, y: 300 }, moradores: 3 }] } }, 'noite')
    c.andar(2, 'noite')
    const antes = c.gente().map((f) => [f.id, f.morador?.cama, f.morador?.fase, f.x, f.y])
    expect(new Set(antes.map(([, , fase]) => fase))).toEqual(new Set(['dorme']))
    const quem = () => [...c.gente()].sort((a, b) => a.id - b.id).map((f) => [f.id, f.morador?.cama, f.morador?.fase, f.x, f.y])
    // A divisa passa pela porta da casa: a metade do catre fica com a parede inteira.
    c.trocar((m) => comMoradiaSeguida(m, { ...m, walls: [...m.walls, parede('meio', 350, 100, 350, 500)] }))
    c.andar(2, 'noite')
    expect(c.map().moradia?.casas).toHaveLength(2)
    expect(quem()).toEqual(antes)
    c.trocar((m) => comMoradiaSeguida(m, { ...m, walls: m.walls.filter((w) => w.id !== 'meio') }))
    c.andar(2, 'noite')
    expect(c.map().moradia?.casas).toHaveLength(1)
    expect(quem()).toEqual(antes)
  })
})

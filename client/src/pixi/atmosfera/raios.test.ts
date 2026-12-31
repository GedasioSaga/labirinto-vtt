import { Container, type Renderer, type Ticker } from 'pixi.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { lugarDoRaio } from '../../regras/atmosfera/altos'
import { RAIOS_POR_MINUTO_MAX } from '../../regras/atmosfera/limites'
import { raioDaJanela } from '../../regras/atmosfera/raios'
import { RECEITAS } from '../../regras/atmosfera/receitas'
import { emNumeros } from '../../regras/cidade/imperio/corpos'
import type { TopoDoCorpo } from '../../regras/cidade/imperio/tiposDasObras'
import type { MapData, Prop, RegionPoint, TipoMobilia } from '../../types/map'
import { criarAtmosferaNoPalco } from './atmosferaNoPalco'
import type { InstanteDoCeu } from './ceuEVeu'

/**
 * OS RAIOS DA ATMOSFERA (31/12/2026), no palco de verdade com a placa de vídeo trocada: a tela nunca pisca mais de 3 vezes num segundo, somando o
 * clarão do céu e o que clareia em volta do raio; o trovão segue a distância; e o raio procura o que é alto.
 */
const { visto } = vi.hoisted(() => ({ visto: { instante: null as InstanteDoCeu | null } }))

vi.mock('./ceuEVeu', () => ({
  aquecerOCeu: () => Promise.resolve(true),
  criarCeuEVeu: () => ({ ceu: new Container(), veu: new Container(), mostrar() {}, setSeco() {}, destruir() {}, desenhar: (instante: InstanteDoCeu) => { visto.instante = instante } }),
}))
vi.mock('./nevoaBaixa', () => ({ criarNevoaDaAtmosfera: () => ({ baixa: new Container(), definir() {}, setMascara() {}, setPeriodo() {}, destruir() {} }) }))
vi.mock('../erupcao/particulasDaErupcao', () => ({ criarCamadaDePinga: () => ({ no: new Container(), comecar() {}, pingar() {}, fechar() {} }) }))

const QUADROS_POR_SEGUNDO = 60
const CASA = 50
/** Um pisco é uma subida de pelo menos um décimo do brilho, depois de ter descido outro tanto. */
const PISCO = 0.1

type Passo = (t: Pick<Ticker, 'deltaMS'>) => void

/** A tela com a tempestade no máximo de raios. `quadro` anda um sessenta avos e devolve quanto ela brilha. */
function abrir(semMovimento = false) {
  vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000_000 })
  const passos = new Set<Passo>()
  const trovoes: { forca: number; atraso: number }[] = []
  const tela = document.createElement('canvas')
  const relogio = { add: (f: Passo) => passos.add(f), remove: (f: Passo) => passos.delete(f) } as unknown as Pick<Ticker, 'add' | 'remove'> // teste: só o que o palco usa do relógio
  const renderer = { screen: { width: 1600, height: 900 } } as unknown as Renderer // teste: a placa fica de fora, e o palco só lê o tamanho da tela
  const palco = criarAtmosferaNoPalco({ renderer, mundo: new Container(), relogio, semMovimento: () => semMovimento, tela, el: tela, alfaDaTinta: 1, casaProtege: 1 })
  palco.ligar({ aoTrovejar: (forca, atraso) => trovoes.push({ forca, atraso }) })
  palco.definir({ n: { ...RECEITAS.tempestadeRoxa.numeros, raiosPorMinuto: RAIOS_POR_MINUTO_MAX } }, { id: 'c', largura: 3000, altura: 3000, grid: CASA, vento: [0, 0], efeitos: true })
  const quadro = (): number => {
    vi.setSystemTime(Date.now() + 1000 / QUADROS_POR_SEGUNDO)
    for (const f of [...passos]) f({ deltaMS: 1000 / QUADROS_POR_SEGUNDO })
    // Quem a tela chama antes de desenhar é o Pixi; aqui, o teste.
    ;(palco.ceu.onRender as (() => void) | null)?.()
    const { clarao = 0, raio = null } = visto.instante ?? {}
    return clarao + (raio?.forca ?? 0)
  }
  return { palco, quadro, trovoes }
}

/** Os instantes de cada pisco, com o mestre clicando a cada `cliqueS` e o lugar de cada raio do relógio chegando depois de ele ter caído. */
function piscos(cliqueS: number, duraS: number, semMovimento: boolean): number[] {
  const { palco, quadro } = abrir(semMovimento)
  const subidas: number[] = []
  let [vale, pico, subindo, clique, atrasado] = [0, 0, false, 0, -1]
  for (let q = 0; q < duraS * QUADROS_POR_SEGUNDO; q += 1) {
    const t = q / QUADROS_POR_SEGUNDO
    if (t >= clique) {
      clique += cliqueS
      palco.raio({ forca: 1, atraso: 0.25, ponto: { x: 800 + 37 * (q % 11), y: 450 } })
    }
    const agora = Date.now() / 1000
    const doRelogio = raioDaJanela(agora, RAIOS_POR_MINUTO_MAX)
    if (doRelogio !== null && doRelogio.numero !== atrasado && agora - doRelogio.inicio > 0.35) {
      atrasado = doRelogio.numero
      palco.raio({ numero: atrasado, forca: 1, atraso: 0.25, ponto: { x: 300, y: 300 } })
    }
    const brilho = quadro()
    if (subindo) {
      pico = Math.max(pico, brilho)
      if (pico - brilho >= PISCO) [subindo, vale] = [false, brilho]
    } else {
      vale = Math.min(vale, brilho)
      if (brilho - vale >= PISCO) {
        ;[subindo, pico] = [true, brilho]
        subidas.push(t)
      }
    }
  }
  palco.destruir()
  return subidas
}

const noMesmoSegundo = (instantes: readonly number[]): number => Math.max(...instantes.map((t) => instantes.filter((u) => u >= t && u < t + 1).length))

const objeto = (id: string, x: number, mobilia: TipoMobilia, casas: number): Prop => ({ id, src: '', x, y: 400, width: casas * CASA, height: casas * CASA, linkedMapPath: null, mobilia })
const lugares = (map: MapData, onde: 'altos' | 'mestre') => new Set(Array.from({ length: 200 }, (_, numero) => lugarDoRaio(numero, onde, map)?.prop ?? 'nenhum'))

describe('os raios da atmosfera', () => {
  afterEach(() => vi.useRealTimers())

  it('com raios no máximo e o mestre clicando sem parar, a tela nunca pisca mais de 3 vezes num segundo', () => {
    for (const cliqueS of [0.1, 0.3, 0.7]) {
      const vistos = piscos(cliqueS, 40, false)
      expect(vistos.length, `clique a cada ${cliqueS} s`).toBeGreaterThan(40)
      expect(noMesmoSegundo(vistos), `clique a cada ${cliqueS} s`).toBeLessThanOrEqual(3)
      // Com "menos movimento", o céu clareia devagar: uma subida a cada três segundos, no máximo.
      expect(piscos(cliqueS, 40, true).length, `menos movimento, clique a cada ${cliqueS} s`).toBeLessThanOrEqual(14)
    }
  })

  it('quem sabe o lugar ouve o trovão pela distância até a ficha dela: perto, quase junto e forte; longe, tarde e baixo', () => {
    const ouvir = (casas: number): { forca: number; atraso: number } | undefined => {
      const { palco, quadro, trovoes } = abrir()
      const ficha: RegionPoint = { x: 200, y: 300 }
      palco.setOuvidos([{ x: 2900, y: 2900 }, ficha])
      // O sorteio dizia "fraco e atrasado": com o lugar à vista, vale a distância.
      palco.raio({ forca: 0.45, atraso: 2.1, ponto: { x: ficha.x + casas * CASA, y: ficha.y } })
      quadro()
      palco.destruir()
      return trovoes.at(-1)
    }
    const [perto, longe] = [ouvir(2), ouvir(40)]
    expect(perto?.atraso).toBeLessThan(0.4)
    expect(perto?.forca).toBeGreaterThan(0.9)
    expect(longe?.atraso).toBeGreaterThan(1.5)
    expect(longe?.forca).toBeLessThan(0.6)
  })

  it('"só no que é alto" cai na torre e nunca no barril; com um para-raios na cena, todos caem nele', () => {
    const campo: MapData = { ...createEmptyMap('m', 'Campo', 2000, 800, CASA), externa: true, props: [objeto('barril', 300, 'barril', 1), objeto('torre', 900, 'torreDeVigia', 3)] }
    expect(lugares(campo, 'altos')).toEqual(new Set(['torre']))
    expect(lugares({ ...campo, props: [...campo.props, objeto('haste', 1500, 'paraRaios', 1)] }, 'altos')).toEqual(new Set(['haste']))
    expect(lugares(campo, 'mestre')).toEqual(new Set(['nenhum']))
  })

  it('na capital, "só no que é alto" cai no topo do monumento alto, e nunca no baixo', () => {
    const corpo = (x: number, lado: number, z0: number, z1: number, topo: TopoDoCorpo) => emNumeros({ f: 0, x, y: 8, giro: 0, w: lado, d: lado, z0, z1, topo, tom: [200, 200, 200] })
    const obras = [[corpo(10, 6, 0, 6, 'telha'), corpo(11, 2, 6, 12, 'cupula')], [corpo(30, 6, 0, 3, 'telha')]]
    const capital: MapData = { ...createEmptyMap('m', 'Campo', 2000, 800, CASA), externa: true, cidade: { grade: CASA, proximo: 1, bairros: [], casas: [], quintal: [], obras } }
    const onde = Array.from({ length: 50 }, (_, numero) => lugarDoRaio(numero, 'altos', capital)).map((p) => (p === null ? 'nenhum' : `${p.x / CASA},${p.y / CASA}`))
    expect(new Set(onde)).toEqual(new Set(['11,8']))
  })
})

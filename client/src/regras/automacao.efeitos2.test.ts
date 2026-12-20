/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (c): os efeitos 7 a 12 no mundo de verdade (`regras/automacao/efeitos/`). O aceite
 * (`docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §3, a tabela): o vapor posto e tirado da sala, o gás
 * pintado desligado (não pergunta nem vai à jogadora), a esteira com N empurrões só na sala dela, o relógio andando e
 * voltando, o aviso saindo para quem tocou, a versão do objeto trocada; e cada um dos 6, mexido 2 vezes, deixa o
 * mundo como estava (o aviso e a esteira não têm volta: o mapa fica igual e só sai o evento).
 *
 * A torre de `lib/__fixtures__/hazardTower.ts`: grade 50, sala-a | sala-b | sala-c, cada uma de 500 x 400 px.
 */
import { describe, expect, it } from 'vitest'
import { ficha, torre, zona } from '../lib/__fixtures__/hazardTower'
import { advanceRoomConveyor } from '../lib/conveyors'
import { hazardOfRoom } from '../lib/hazards'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { gasParaJogador } from '../lib/nevoa/gasParaJogador'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, GasDaCena, MapData, Prop, Token } from '../types/map'
import { comecarPlano, novaAutomacao, planoDoToque, rodarPassos, type AplicadorDeEfeitos } from './automacao'
import { APLICADORES_DA_FATIA_C } from './automacao/efeitos/registroC'
import { novoMundo, type MundoDaAutomacao } from './automacao/mundo'
import { comecarCronometro, estaRodando, novoCronometro, restanteEm, type Cronometro } from './cronometro'
import { entrouNoGas, gravarBits } from './gas'

const GRADE = 50
const COLUNAS = 30
const LINHAS = 8

/** O gás verde: as casas (20, 1) a (24, 1), na sala-c. */
function gasVerde(): GasDaCena {
  const bits = new Uint8Array(Math.ceil((COLUNAS * LINHAS) / 8))
  for (let x = 20; x <= 24; x += 1) {
    const i = COLUNAS + x
    bits[i >> 3] = (bits[i >> 3] ?? 0) | (1 << (i & 7))
  }
  return { casa: GRADE, colunas: COLUNAS, linhas: LINHAS, gases: [{ id: 'gas-verde', cor: '#8fa27a', casas: [{ bits: gravarBits(bits) }] }] }
}

/** A roda de empurrar (versões Parada, Girando, Partida) e a comporta (a versão dela é do efeito 4, não deste). */
const RODA: Prop = { id: 'roda', src: '', x: 250, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'rodaDeEmpurrar' }
const COMPORTA: Prop = { id: 'comporta', src: '', x: 750, y: 200, width: 50, height: 100, linkedMapPath: null, mobilia: 'comporta' }

function mapa(tokens: Token[] = [], extra: Partial<MapData> = {}): MapData {
  return { ...torre({ tokens }), gas: gasVerde(), props: [RODA, COMPORTA], ...extra }
}

/** O Relógio da Cheia: 8 min, contando desde o instante 0. */
const CHEIA: Cronometro = comecarCronometro(novoCronometro({ id: 'cheia', rotulo: 'Relógio da Cheia', totalMs: 8 * 60_000, cena: null }), 0)

const mundoDe = (m: MapData): MundoDaAutomacao => novoMundo(m, 0, { cronometros: [CHEIA] })

/** O aplicador da fatia (c): cada efeito vai ao do seu tipo (a junção de verdade é da fatia e). */
const aplicador: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    const doTipo = APLICADORES_DA_FATIA_C[efeito.tipo]
    return doTipo === undefined ? null : doTipo.valorDeAgora(efeito, mundo)
  },
  aplicar(passo, mundo) {
    const doTipo = APLICADORES_DA_FATIA_C[passo.efeito.tipo]
    return doTipo === undefined ? mundo : doTipo.aplicar(passo, mundo)
  },
}

const acionavel = (...efeitos: EfeitoDaAutomacao[]): AutomacaoDoAcionavel => ({ ...novaAutomacao(), efeitos })

/** Um toque do jogador encostado, com a trava passada: o plano e os passos rodados na hora. */
function tocar(a: AutomacaoDoAcionavel, mundo: MundoDaAutomacao, agoraMs: number): { acionavel: AutomacaoDoAcionavel; mundo: MundoDaAutomacao } {
  const plano = planoDoToque(a, { origem: 'jogador', estados: mundo.estados, mochila: [], perto: true, agoraMs })
  if ('recusa' in plano) throw new Error(`o toque foi recusado: ${plano.recusa}`)
  return rodarPassos(comecarPlano(a, plano), plano.passos, { ...mundo, agoraMs }, aplicador)
}

describe('automação, fatia (c): os efeitos 7 a 12', () => {
  it('7. o vapor entra na sala-b e puxar de novo o tira; o mapa volta igual', () => {
    const valvula = acionavel({ tipo: 'perigo', ligado: true, alvo: 'sala-b', valor: 'por', perigo: 'vapor' })
    const antes = mundoDe(mapa())
    const ida = tocar(valvula, antes, 10_000)
    expect(hazardOfRoom(ida.mundo.mapa, 'sala-b')?.kind).toBe('vapor')
    expect(hazardOfRoom(ida.mundo.mapa, 'sala-a')).toBeNull()
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(volta.mundo.mapa).toEqual(antes.mapa)
  })

  it('7. tirar a fumaça devolve a fumaça na volta, e tirar o vapor não apaga o fogo de outra sala nem o da própria', () => {
    const comFumaca = mundoDe(mapa([], { hazards: [zona('z-fumaca', 'fumaca', ['sala-b']), zona('z-fogo', 'fogo', ['sala-c'])] }))
    const exaustor = acionavel({ tipo: 'perigo', ligado: true, alvo: 'sala-b', valor: 'tirar', perigo: 'fumaca' })
    const ida = tocar(exaustor, comFumaca, 10_000)
    expect(hazardOfRoom(ida.mundo.mapa, 'sala-b')).toBeNull()
    expect(hazardOfRoom(ida.mundo.mapa, 'sala-c')?.kind).toBe('fogo')
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(hazardOfRoom(volta.mundo.mapa, 'sala-b')?.kind).toBe('fumaca')

    const tirarVapor = acionavel({ tipo: 'perigo', ligado: true, alvo: 'sala-c', valor: 'tirar', perigo: 'vapor' })
    const nada = tocar(tirarVapor, comFumaca, 10_000)
    expect(nada.mundo.mapa.hazards).toEqual(comFumaca.mapa.hazards)
  })

  it('8. o gás desligado não pergunta na entrada nem vai à jogadora; ligar de novo devolve o gás igual', () => {
    const registro = acionavel({ tipo: 'gas', ligado: true, alvo: 'gas-verde', valor: 'desligar' })
    const antes = mundoDe(mapa())
    expect(entrouNoGas({ x: 975, y: 75 }, { x: 1125, y: 75 }, antes.mapa.gas, 0).map((g) => g.id)).toEqual(['gas-verde'])
    const ida = tocar(registro, antes, 10_000)
    expect(ida.mundo.mapa.gas?.gases[0]?.desligado).toBe(true)
    expect(entrouNoGas({ x: 975, y: 75 }, { x: 1125, y: 75 }, ida.mundo.mapa.gas, 0)).toEqual([])
    expect(gasParaJogador(ida.mundo.mapa.gas, 0, () => true)).toBeUndefined()
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(volta.mundo.mapa.gas).toEqual(antes.mapa.gas)
  })

  it('8. o gás desligado volta do arquivo desligado; o ligado volta sem o campo', () => {
    const desligado = tocar(acionavel({ tipo: 'gas', ligado: true, alvo: 'gas-verde', valor: 'desligar' }), mundoDe(mapa()), 10_000).mundo.mapa
    expect(deserializeMap(serializeMap(desligado)).gas?.gases[0]?.desligado).toBe(true)
    expect(deserializeMap(serializeMap(mapa())).gas?.gases[0]).not.toHaveProperty('desligado')
  })

  it('9. a esteira pede N empurrões (teto 20, um a cada 6 s de fábrica) e cada um anda só a esteira da sala dela', () => {
    const conveyors = [
      { id: 'e-a', roomId: 'sala-a', direction: 'sul' as const, stepCells: 1 },
      { id: 'e-c', roomId: 'sala-c', direction: 'sul' as const, stepCells: 1 },
    ]
    const antes = mundoDe(mapa([ficha('ana', 75, 75), ficha('bia', 1075, 75)], { conveyors }))
    const onda = acionavel({ tipo: 'esteira', ligado: true, alvo: 'sala-a', valor: 'avancar', rodadas: 25, cadaS: 6 })
    const ida = tocar(onda, antes, 10_000)
    expect(ida.mundo.mapa).toBe(antes.mapa)
    expect(ida.mundo.eventos).toEqual([{ tipo: 'esteira', salaId: 'sala-a', rodadas: 20, cadaS: 6 }])

    const doisEmpurroes = advanceRoomConveyor(advanceRoomConveyor(antes.mapa, 'sala-a'), 'sala-a')
    expect(doisEmpurroes.tokens.find((t) => t.id === 'ana')).toMatchObject({ x: 75, y: 175 })
    expect(doisEmpurroes.tokens.find((t) => t.id === 'bia')).toMatchObject({ x: 1075, y: 75 })
    expect(advanceRoomConveyor(antes.mapa, 'sala-b')).toBe(antes.mapa)
  })

  it('10. o relógio anda 1 segmento (−1 min) e puxar de novo o volta; pausar e a volta o põe a contar', () => {
    const valvula = acionavel({ tipo: 'relogio', ligado: true, alvo: 'cheia', valor: 'somar', segundos: -60 })
    const antes = mundoDe(mapa())
    const ida = tocar(valvula, antes, 10_000)
    const andou = ida.mundo.cronometros[0]
    if (andou === undefined) throw new Error('o relógio sumiu')
    expect(restanteEm(andou, 10_000)).toBe(8 * 60_000 - 10_000 - 60_000)
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    const voltou = volta.mundo.cronometros[0]
    if (voltou === undefined) throw new Error('o relógio sumiu')
    expect(restanteEm(voltou, 20_000)).toBe(8 * 60_000 - 20_000)

    const freio = acionavel({ tipo: 'relogio', ligado: true, alvo: 'cheia', valor: 'pausar' })
    const pausou = tocar(freio, antes, 10_000)
    expect(pausou.mundo.cronometros.map(estaRodando)).toEqual([false])
    expect(tocar(pausou.acionavel, pausou.mundo, 20_000).mundo.cronometros.map(estaRodando)).toEqual([true])
  })

  it('11. o aviso sai para quem tocou e para a sala, com o som de uma vez; sem frase nem som, nada sai', () => {
    const valvula = acionavel(
      { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: 'O manômetro da cisterna sobe.' },
      { tipo: 'avisar', ligado: true, alvo: 'sala-b', valor: 'sala', frase: 'Uma grade range.', som: 'som-chiado' },
      { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: '   ' },
    )
    const ida = tocar(valvula, mundoDe(mapa()), 10_000)
    expect(ida.mundo.eventos).toEqual([
      { tipo: 'avisar', para: 'quemTocou', frase: 'O manômetro da cisterna sobe.' },
      { tipo: 'avisar', para: 'sala', salaId: 'sala-b', frase: 'Uma grade range.', som: 'som-chiado' },
    ])
  })

  it('12. a roda passa a Girando; a versão que o tipo não tem e a da comporta (efeito 4) não mexem em nada', () => {
    const alavanca = acionavel({ tipo: 'versao', ligado: true, alvo: 'roda', valor: 'girando' })
    const antes = mundoDe(mapa())
    const ida = tocar(alavanca, antes, 10_000)
    expect(ida.mundo.mapa.props.find((p) => p.id === 'roda')?.mobiliaVersao).toBe('girando')
    expect(tocar(acionavel({ tipo: 'versao', ligado: true, alvo: 'roda', valor: 'aberta' }), antes, 10_000).mundo.mapa).toBe(antes.mapa)
    expect(tocar(acionavel({ tipo: 'versao', ligado: true, alvo: 'comporta', valor: 'aberta' }), antes, 10_000).mundo.mapa).toBe(antes.mapa)
  })

  const IDA_E_VOLTA: readonly [string, EfeitoDaAutomacao, (m: MundoDaAutomacao) => unknown][] = [
    ['7. vapor (pôr)', { tipo: 'perigo', ligado: true, alvo: 'sala-a', valor: 'por', perigo: 'vapor' }, (m) => m.mapa.hazards],
    ['8. gás (desligar)', { tipo: 'gas', ligado: true, alvo: 'gas-verde', valor: 'desligar' }, (m) => m.mapa.gas],
    ['10. relógio (+2 min)', { tipo: 'relogio', ligado: true, alvo: 'cheia', valor: 'somar', segundos: 120 }, (m) =>
      m.cronometros.map((c) => ({ restante: restanteEm(c, 30_000), rodando: estaRodando(c) }))],
    ['12. versão (Partida)', { tipo: 'versao', ligado: true, alvo: 'roda', valor: 'partida' }, (m) => m.mapa.props],
  ]

  it.each(IDA_E_VOLTA)('%s: a ida muda o alvo e a volta deixa o mundo como estava', (_nome, efeito, retrato) => {
    const a = acionavel(efeito)
    const antes = mundoDe(mapa())
    const ida = tocar(a, antes, 10_000)
    expect(retrato(ida.mundo)).not.toEqual(retrato(antes))
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(retrato(volta.mundo)).toEqual(retrato(antes))
    expect(volta.acionavel).toEqual(a)
  })

  const SEM_VOLTA: readonly [string, EfeitoDaAutomacao][] = [
    ['9. esteira', { tipo: 'esteira', ligado: true, alvo: 'sala-a', valor: 'avancar', rodadas: 3, cadaS: 6 }],
    ['11. aviso', { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: 'Range.' }],
  ]

  it.each(SEM_VOLTA)('%s: sem volta, mexido 2 vezes o mundo fica igual e o evento sai 2 vezes', (_nome, efeito) => {
    const antes = mundoDe(mapa([], { conveyors: [{ id: 'e-a', roomId: 'sala-a', direction: 'sul', stepCells: 1 }] }))
    const ida = tocar(acionavel(efeito), antes, 10_000)
    const deNovo = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(deNovo.mundo.mapa).toBe(antes.mapa)
    expect(deNovo.mundo.cronometros).toBe(antes.cronometros)
    expect(deNovo.mundo.eventos).toHaveLength(2)
    expect(deNovo.mundo.eventos[0]).toEqual(deNovo.mundo.eventos[1])
  })
})

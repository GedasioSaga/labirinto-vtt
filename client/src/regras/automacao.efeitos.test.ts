/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (b): os efeitos 1 a 6 no mundo de verdade (`regras/automacao/efeitos/`). O aceite
 * do plano (`docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §5): o exemplo (i) baixa o Coletor e sobe o
 * Tanque e a volta devolve os dois; a comporta que abre empurra a ficha do leito; a enchente esvazia; e cada um dos 6
 * efeitos, mexido 2 vezes (a ida e a volta), deixa o mundo como estava.
 *
 * Grade 40. O rio deitado de (40, 400) a (840, 400), 2 casas de largura, correndo para a direita; a comporta em
 * (440, 400): fechada, o rio abaixo dela (x > 440) fica seco.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { nivelDaEnchente } from '../lib/agua/enchente'
import { pontoNaAgua } from '../lib/agua/forma'
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import type { Agua, AutomacaoDoAcionavel, EfeitoDaAutomacao, Light, MapData, Prop, Token, Wall } from '../types/map'
import { comecarPlano, novaAutomacao, planoDoToque, rodarPassos, type AplicadorDeEfeitos } from './automacao'
import { APLICADORES_DA_FATIA_B } from './automacao/efeitos/registroB'
import { novoMundo, type MundoDaAutomacao } from './automacao/mundo'

const GRADE = 40
const RIO: Agua = { id: 'rio', tipo: 'rio', pontos: [{ x: 40, y: 400 }, { x: 440, y: 400 }, { x: 840, y: 400 }], cor: '#2f7f8f', largura: 2, barra: true }
const COLETOR: Agua = { id: 'coletorB', tipo: 'lago', pontos: [{ x: 40, y: 40 }, { x: 200, y: 40 }, { x: 200, y: 200 }], cor: '#2f7f8f', nivel: 'alta' }
const TANQUE: Agua = { id: 'tanque', tipo: 'lago', pontos: [{ x: 600, y: 40 }, { x: 760, y: 40 }, { x: 760, y: 200 }], cor: '#2f7f8f' }
/** O bolsão: a sala que inunda, subindo desde o instante 0, de 0 a 100 em 100 s. */
const BOLSAO: Agua = {
  id: 'bolsao',
  tipo: 'lago',
  pontos: [{ x: 40, y: 600 }, { x: 240, y: 600 }, { x: 240, y: 800 }, { x: 40, y: 800 }],
  reto: true,
  parada: true,
  cor: '#2f7f8f',
  enchente: { sala: 'sala-bolsao', de: 0, ate: 100, segundos: 100, desde: 0 },
}
const COMPORTA: Prop = { id: 'comporta', src: '', x: 440, y: 400, width: 40, height: 80, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 } }
const porta = (id: string, open: boolean, locked: boolean, extra: Partial<Wall> = {}): Wall => ({
  id,
  x1: 0,
  y1: 0,
  x2: 40,
  y2: 0,
  blocksLight: true,
  blocksMove: true,
  door: { open, locked, kind: 'normal' },
  ...extra,
})
/** A porta d2 segue o estado Esgoto: Parado fecha, Rodando abre. */
const PORTA_DO_ESTADO: Wall = {
  ...porta('d2', false, false),
  door: { open: false, locked: false, kind: 'normal', porEstado: { estadoId: 'esgoto', efeitos: [{ valor: 'Parado', efeito: 'fechada' }, { valor: 'Rodando', efeito: 'aberta' }] } },
}
const LUZ: Light = { id: 'luz-verde', x: 100, y: 100, radius: 120, color: '#4f4', intensity: 1 }
const ESTADOS: EstadoDoMundo[] = [{ id: 'esgoto', nome: 'Esgoto', valores: ['Parado', 'Rodando'], atual: 'Parado' }]
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

function mapa(tokens: Token[] = []): MapData {
  return {
    ...createEmptyMap('m', 'Esgoto', 25, 25, GRADE),
    aguas: [RIO, COLETOR, TANQUE, BOLSAO],
    props: [COMPORTA],
    walls: [porta('d1', false, true), PORTA_DO_ESTADO],
    lights: [LUZ],
    tokens,
  }
}

/** O aplicador inteiro da fatia (b): cada efeito vai ao do seu tipo (a junção de verdade é da fatia e). */
const aplicador: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    const doTipo = APLICADORES_DA_FATIA_B[efeito.tipo]
    return doTipo === undefined ? null : doTipo.valorDeAgora(efeito, mundo)
  },
  aplicar(passo, mundo) {
    const doTipo = APLICADORES_DA_FATIA_B[passo.efeito.tipo]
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

const aguaDe = (m: MundoDaAutomacao, id: string): Agua | undefined => (m.mapa.aguas ?? []).find((a) => a.id === id)

describe('automação, fatia (b): os efeitos 1 a 6 no mapa', () => {
  it('exemplo (i): a Válvula de B baixa o Coletor e sobe o Tanque; puxar de novo devolve os dois', () => {
    const valvula = acionavel(
      { tipo: 'nivel', ligado: true, alvo: 'coletorB', valor: 'baixa' },
      { tipo: 'nivel', ligado: true, alvo: 'tanque', valor: 'alta' },
    )
    const antes = novoMundo(mapa(), 0, { estados: ESTADOS })
    const ida = tocar(valvula, antes, 10_000)
    expect(aguaDe(ida.mundo, 'coletorB')?.nivel).toBeUndefined()
    expect(aguaDe(ida.mundo, 'tanque')?.nivel).toBe('alta')
    expect(ida.acionavel.puxada).toBe(true)
    expect(ida.acionavel.efeitos.map((e) => e.antes)).toEqual(['alta', 'baixa'])

    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(aguaDe(volta.mundo, 'coletorB')?.nivel).toBe('alta')
    expect(aguaDe(volta.mundo, 'tanque')?.nivel).toBeUndefined()
    expect(volta.mundo.mapa.aguas).toEqual(antes.mapa.aguas)
    expect(volta.acionavel).toEqual(valvula)
  })

  it('a comporta que abre empurra a ficha do leito seco para a margem; a volta fecha e a ficha fica na margem', () => {
    const roda = acionavel({ tipo: 'comporta', ligado: true, alvo: 'comporta', valor: 'abrir' })
    const antes = novoMundo(mapa([ficha('bia', 600, 400)]), 0)
    const ida = tocar(roda, antes, 1_000)
    expect(ida.mundo.mapa.props[0]?.mobiliaVersao).toBe('aberta')
    const bia = ida.mundo.mapa.tokens.find((t) => t.id === 'bia')
    if (bia === undefined) throw new Error('a ficha sumiu')
    expect(bia.x).toBe(600)
    expect(Math.abs(bia.y - 400)).toBe(60)
    expect(pontoNaAgua(RIO, GRADE, bia.x, bia.y)).toBe(false)

    const volta = tocar(ida.acionavel, ida.mundo, 5_000)
    expect(volta.mundo.mapa.props).toEqual(antes.mapa.props)
    expect(volta.mundo.mapa.tokens.find((t) => t.id === 'bia')).toMatchObject({ x: bia.x, y: bia.y })
  })

  it('a enchente esvazia: o bolsão a meio desce até 0; a volta o põe a subir de onde estiver', () => {
    const registro = acionavel({ tipo: 'enchente', ligado: true, alvo: 'bolsao', valor: 'esvaziar' })
    const antes = novoMundo(mapa(), 0)
    const ida = tocar(registro, antes, 50_000)
    const enchente = aguaDe(ida.mundo, 'bolsao')?.enchente
    if (enchente === undefined) throw new Error('a enchente sumiu')
    expect(nivelDaEnchente(enchente, 50_000)).toBeCloseTo(50)
    expect(nivelDaEnchente(enchente, 70_000)).toBeCloseTo(30)
    expect(nivelDaEnchente(enchente, 200_000)).toBe(0)

    const volta = tocar(ida.acionavel, ida.mundo, 70_000)
    const subindo = aguaDe(volta.mundo, 'bolsao')?.enchente
    if (subindo === undefined) throw new Error('a enchente sumiu')
    expect(subindo.esvaziando).toBeUndefined()
    expect(nivelDaEnchente(subindo, 70_000)).toBeCloseTo(30)
    expect(nivelDaEnchente(subindo, 90_000)).toBeCloseTo(50)
  })

  const IDA_E_VOLTA: readonly [string, EfeitoDaAutomacao, (m: MundoDaAutomacao) => unknown][] = [
    ['1. estado', { tipo: 'estado', ligado: true, alvo: 'esgoto', valor: 'Rodando' }, (m) => ({ estados: m.estados, walls: m.mapa.walls })],
    ['2. nível (inverter)', { tipo: 'nivel', ligado: true, alvo: 'coletorB', valor: 'inverter' }, (m) => m.mapa.aguas],
    ['3. enchente (começar até 60)', { tipo: 'enchente', ligado: true, alvo: 'bolsao', valor: 'comecar', ate: 60 }, (m) => {
      const e = aguaDe(m, 'bolsao')?.enchente
      return e === undefined ? null : { ate: e.ate, esvaziando: e.esvaziando, anda: e.desde !== undefined }
    }],
    ['4. comporta (abrir)', { tipo: 'comporta', ligado: true, alvo: 'comporta', valor: 'abrir' }, (m) => m.mapa.props],
    ['5. porta (abrir a trancada)', { tipo: 'porta', ligado: true, alvo: 'd1', valor: 'abrir' }, (m) => m.mapa.walls],
    ['6. luz (apagar)', { tipo: 'luz', ligado: true, alvo: 'luz-verde', valor: 'apagar' }, (m) => m.mapa.lights],
  ]

  it.each(IDA_E_VOLTA)('%s: a ida muda o alvo e a volta deixa o mundo como estava', (_nome, efeito, retrato) => {
    const a = acionavel(efeito)
    const antes = novoMundo(mapa(), 0, { estados: ESTADOS })
    const ida = tocar(a, antes, 10_000)
    expect(retrato(ida.mundo)).not.toEqual(retrato(antes))
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(retrato(volta.mundo)).toEqual(retrato(antes))
    expect(volta.acionavel).toEqual(a)
  })

  it('o estado também chega a quem roda o mundo (as outras cenas e a rotina), na ordem, ida e volta', () => {
    const a = acionavel({ tipo: 'estado', ligado: true, alvo: 'esgoto', valor: 'Rodando' })
    const ida = tocar(a, novoMundo(mapa(), 0, { estados: ESTADOS }), 10_000)
    expect(ida.mundo.mapa.walls.find((w) => w.id === 'd2')?.door?.open).toBe(true)
    const volta = tocar(ida.acionavel, ida.mundo, 20_000)
    expect(volta.mundo.eventos).toEqual([
      { tipo: 'estado', estadoId: 'esgoto', valor: 'Rodando' },
      { tipo: 'estado', estadoId: 'esgoto', valor: 'Parado' },
    ])
  })
})

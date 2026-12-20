import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, Pin, Prop } from '../types/map'
import { acionaveisDaCena, quemMove, temAlvoApagado } from './automacao/alavancasDoMapa'
import { fraseDoAcionarAgora } from './automacao/fraseDoFeito'
import { nomeDoAlvo } from './automacao/nomes'

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia d2: a lista do Livro (todas as alavancas da cena), o "Movida por" no alvo (quem
 * aponta para ele) e a frase do "Acionar agora" ("Fechou a Grande Comporta").
 */

const GRADE = 50
const lista = (...efeitos: EfeitoDaAutomacao[]): AutomacaoDoAcionavel => ({ quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos })
const objeto = (id: string, mobilia: NonNullable<Prop['mobilia']>, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: 100, y: 100, width: GRADE, height: GRADE, linkedMapPath: null, mobilia, ...extra })
const pino = (id: string, extra: Partial<Pin>): Pin => ({ id, x: 300, y: 300, kind: 'alavanca', description: '', image: null, ...extra }) as Pin

function mapa(): MapData {
  const base = createEmptyMap('m', 'M', 20, 12, GRADE)
  return {
    ...base,
    aguas: [{ id: 'canal', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, nome: 'Canal do coletor', pontos: [{ x: 800, y: 20 }, { x: 800, y: 580 }] }],
    props: [
      objeto('comporta', 'comporta', { playerLabel: 'Grande Comporta', mobiliaVersao: 'aberta' }),
      objeto('roda', 'alavancaDeParede', { playerLabel: 'Alavanca da roda', automacao: lista({ ligado: true, alvo: 'comporta', tipo: 'comporta', valor: 'fechar' }) }),
      objeto('canal-sem', 'alavancaDeChao', { playerLabel: 'Alavanca do canal' }),
      objeto('cadeira', 'cadeira'),
      objeto('registro', 'manivelaDeValvula', { automacao: lista({ ligado: false, alvo: 'comporta', tipo: 'comporta', valor: 'abrir' }, { ligado: true, alvo: 'canal', tipo: 'nivel', valor: 'baixa' }) }),
    ],
    pins: [pino('p-alavanca', { nome: 'Registro da descarga', automacao: lista({ ligado: true, alvo: 'sumiu', tipo: 'porta', valor: 'abrir' }) }), pino('p-nota', { kind: 'nota' as Pin['kind'] })],
  }
}

describe('alavancas do mapa (Livro) e "Movida por"', () => {
  it('lista todos os acionáveis da cena, com nome e gesto; o alvo apagado é marcado', () => {
    const m = mapa()
    const todas = acionaveisDaCena(m)
    expect(todas.map((a) => [a.acionavel.tipo, a.acionavel.id, a.nome, a.gesto])).toEqual([
      ['objeto', 'roda', 'Alavanca da roda', 'puxar'],
      ['objeto', 'canal-sem', 'Alavanca do canal', 'puxar'],
      ['objeto', 'registro', 'Manivela de válvula', 'girar'],
      ['pino', 'p-alavanca', 'Registro da descarga', 'puxar'],
    ])
    const apagado = (id: string) => temAlvoApagado(m, todas.find((a) => a.acionavel.id === id)?.automacao, {})
    expect([apagado('roda'), apagado('canal-sem'), apagado('p-alavanca')]).toEqual([false, false, true])
  })

  it('quem aponta para o alvo: a comporta é movida pela roda e pelo registro (o evento desligado também conta)', () => {
    const m = mapa()
    expect(quemMove(m, { tipo: 'objeto', id: 'comporta' }).map((a) => a.nome)).toEqual(['Alavanca da roda', 'Manivela de válvula'])
    expect(quemMove(m, { tipo: 'agua', id: 'canal' }).map((a) => a.acionavel.id)).toEqual(['registro'])
    // A porta com o mesmo id da água não confunde: o tipo do alvo conta.
    expect(quemMove(m, { tipo: 'porta', id: 'canal' })).toEqual([])
  })
})

describe('a frase do "Acionar agora"', () => {
  it('a ida no passado, e a volta com o contrário', () => {
    const m = mapa()
    const nomeDe = (efeito: EfeitoDaAutomacao) => nomeDoAlvo(m, efeito)
    const duas = lista({ ligado: true, alvo: 'comporta', tipo: 'comporta', valor: 'fechar' }, { ligado: true, alvo: 'canal', tipo: 'nivel', valor: 'baixa' })
    expect(fraseDoAcionarAgora(duas, [], nomeDe)).toEqual({ frase: 'Fechou a Grande Comporta e baixou o Canal do coletor.' })
    const puxada: AutomacaoDoAcionavel = { ...duas, puxada: true, efeitos: duas.efeitos.map((e) => ({ ...e, antes: e.tipo === 'comporta' ? 'aberta' : 'alta' })) }
    expect(fraseDoAcionarAgora(puxada, [], nomeDe)).toEqual({ frase: 'Subiu o Canal do coletor e abriu a Grande Comporta.' })
  })

  it('sem nada a rodar, diz por quê', () => {
    expect(fraseDoAcionarAgora(undefined, [], () => null)).toEqual({ recusa: 'Nada a rodar: ligue um evento antes.' })
    const gasta: AutomacaoDoAcionavel = { ...lista({ ligado: true, alvo: 'comporta', tipo: 'comporta', valor: 'fechar', antes: 'aberta' }), deNovo: 'nada', puxada: true }
    expect(fraseDoAcionarAgora(gasta, [], () => null)).toEqual({ recusa: 'Já foi acionada, e "de novo" está em Nada.' })
  })
})

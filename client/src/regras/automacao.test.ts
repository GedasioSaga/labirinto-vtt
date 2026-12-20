/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (a) do plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md`: a ordem
 * da ida e da volta, o "uma vez só", o "emperrada quando", a trava, o "puxar de novo" e o arquivo (mapa antigo grava
 * igual; o campo torto sai e o resto fica). Os efeitos rodam num aplicador em memória: a aplicação de verdade (água,
 * porta, luz...) é das fatias (b) e (c).
 */
import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { lerAutomacaoDoArquivo } from '../lib/doMapFile/automacaoDoArquivo'
import { isRecord } from '../lib/fio/validar'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, Prop } from '../types/map'
import { comecarPlano, novaAutomacao, planoDoToque, rodarPassos, type ToqueNoAcionavel } from './automacao'
import { aplicadorEmMemoria, mundoEmMemoria, type MundoEmMemoria } from './automacao/aplicadorEmMemoria.fixture'

const TOQUE: ToqueNoAcionavel = { origem: 'jogador', estados: [], mochila: [], perto: true, agoraMs: 0 }

function acionavel(efeitos: EfeitoDaAutomacao[], extra: Partial<AutomacaoDoAcionavel> = {}): AutomacaoDoAcionavel {
  return { ...novaAutomacao(), efeitos, ...extra }
}

/** Um toque inteiro: o plano e, se valeu, todos os passos (o atraso aqui não espera). */
function puxar(a: AutomacaoDoAcionavel, mundo: MundoEmMemoria, toque: Partial<ToqueNoAcionavel> = {}) {
  const resultado = planoDoToque(a, { ...TOQUE, ...toque })
  if ('recusa' in resultado) return { resultado, a, mundo }
  const rodado = rodarPassos(comecarPlano(a, resultado), resultado.passos, mundo, aplicadorEmMemoria)
  return { resultado, a: rodado.acionavel, mundo: rodado.mundo }
}

function sentidoDe(r: ReturnType<typeof planoDoToque>): string {
  return 'recusa' in r ? `recusa:${r.recusa}` : r.sentido
}

/** O exemplo (i) do plano, a Válvula de B: 5 efeitos. */
function valvulaDeB(): AutomacaoDoAcionavel {
  return acionavel(
    [
      { ligado: true, tipo: 'nivel', alvo: 'coletorB', valor: 'baixa' },
      { ligado: true, tipo: 'nivel', alvo: 'tanque', valor: 'alta' },
      { ligado: true, tipo: 'relogio', alvo: 'cheia', valor: 'somar', segundos: -60 },
      { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O manômetro da cisterna sobe.' },
      { ligado: true, tipo: 'versao', alvo: 'valvula', valor: 'aberta' },
    ],
    { emperrada: { ligada: true, quando: { tipo: 'estado', estadoId: 'esgoto', valor: 'Parado' }, frase: 'A válvula não gira: o eixo-mestre está parado.', fraseAoJogador: true } },
  )
}

const MUNDO_DO_COLETOR = mundoEmMemoria({ coletorB: 'alta', tanque: 'baixa', cheia: '600', valvula: 'fechada' })

describe('a ida', () => {
  it('a lista de 5 roda de cima para baixo e guarda o antes de cada um', () => {
    const { resultado, a, mundo } = puxar(valvulaDeB(), MUNDO_DO_COLETOR)
    expect(sentidoDe(resultado)).toBe('ida')
    expect(mundo.registro).toEqual(['ida:nivel:coletorB', 'ida:nivel:tanque', 'ida:relogio:cheia', 'ida:avisar:', 'ida:versao:valvula'])
    expect(Object.fromEntries(mundo.valores)).toEqual({ coletorB: 'baixa', tanque: 'alta', cheia: '540', valvula: 'aberta' })
    expect(a.efeitos.map((e) => e.antes)).toEqual(['alta', 'baixa', '600', '', 'fechada'])
    expect(a.puxada).toBe(true)
  })

  it('o desligado e o "só se" que não vale ficam de fora; nada ligado = nada a fazer', () => {
    const a = acionavel([
      { ligado: false, tipo: 'luz', alvo: 'luzA', valor: 'acender' },
      { ligado: true, tipo: 'porta', alvo: 'portaB', valor: 'abrir', soSe: { estadoId: 'esgoto', valor: 'Ligado' } },
      { ligado: true, tipo: 'gas', alvo: 'gasC', valor: 'desligar' },
    ])
    const parado = planoDoToque(a, { ...TOQUE, estados: [{ id: 'esgoto', atual: 'Parado' }] })
    const ligado = planoDoToque(a, { ...TOQUE, estados: [{ id: 'esgoto', atual: 'Ligado' }] })
    expect('recusa' in parado ? [] : parado.passos.map((p) => p.efeito.alvo)).toEqual(['gasC'])
    expect('recusa' in ligado ? [] : ligado.passos.map((p) => p.efeito.alvo)).toEqual(['portaB', 'gasC'])
    const tudoDesligado = acionavel([{ ligado: false, tipo: 'luz', alvo: 'luzA', valor: 'acender' }])
    expect(sentidoDe(planoDoToque(tudoDesligado, TOQUE))).toBe('recusa:semEfeitos')
  })
})

describe('a volta', () => {
  it('roda de baixo para cima com o contrário de cada efeito e devolve o mundo de antes', () => {
    const ida = puxar(valvulaDeB(), MUNDO_DO_COLETOR)
    const volta = puxar(ida.a, mundoEmMemoria(Object.fromEntries(ida.mundo.valores)), { agoraMs: 5_000, ultimoToqueMs: 0 })
    expect(sentidoDe(volta.resultado)).toBe('volta')
    // O aviso não tem contrário: não volta.
    expect(volta.mundo.registro).toEqual(['volta:versao:valvula', 'volta:relogio:cheia', 'volta:nivel:tanque', 'volta:nivel:coletorB'])
    expect(Object.fromEntries(volta.mundo.valores)).toEqual(Object.fromEntries(MUNDO_DO_COLETOR.valores))
    expect(volta.a.puxada).toBeUndefined()
    expect(volta.a.efeitos.every((e) => e.antes === undefined)).toBe(true)
  })

  it('usa o antes guardado, não o verbo ao contrário, e espelha o atraso', () => {
    const a = acionavel([
      { ligado: true, tipo: 'porta', alvo: 'grade', valor: 'abrir' },
      { ligado: true, tipo: 'luz', alvo: 'verde', valor: 'acender', atrasoS: 5 },
    ])
    const ida = puxar(a, mundoEmMemoria({ grade: 'aberta', verde: 'apagada' }))
    expect('recusa' in ida.resultado ? [] : ida.resultado.passos.map((p) => p.atrasoS)).toEqual([0, 5])
    const volta = puxar(ida.a, mundoEmMemoria(Object.fromEntries(ida.mundo.valores)), { agoraMs: 9_000, ultimoToqueMs: 0 })
    if ('recusa' in volta.resultado) throw new Error('esperava a volta')
    expect(volta.resultado.passos.map((p) => [p.efeito.alvo, p.atrasoS])).toEqual([['verde', 0], ['grade', 5]])
    // A grade já estava aberta antes da ida: a volta a deixa aberta (não "fecha").
    expect(Object.fromEntries(volta.mundo.valores)).toEqual({ grade: 'aberta', verde: 'apagada' })
  })
})

describe('uma vez só', () => {
  it('roda na primeira ida, não volta e não repete', () => {
    const a = acionavel([
      { ligado: true, tipo: 'nivel', alvo: 'vertedouro', valor: 'alta' },
      { ligado: true, tipo: 'relogio', alvo: 'cheia', valor: 'somar', segundos: -120, umaVezSo: true },
    ])
    const ida1 = puxar(a, mundoEmMemoria({ vertedouro: 'baixa', cheia: '600' }))
    expect(ida1.mundo.valores.get('cheia')).toBe('480')
    expect(ida1.a.efeitos[1]?.usado).toBe(true)
    const volta = puxar(ida1.a, ida1.mundo, { agoraMs: 5_000, ultimoToqueMs: 0 })
    expect(volta.mundo.valores.get('vertedouro')).toBe('baixa')
    expect(volta.mundo.valores.get('cheia')).toBe('480')
    const ida2 = puxar(volta.a, volta.mundo, { agoraMs: 10_000, ultimoToqueMs: 5_000 })
    expect('recusa' in ida2.resultado ? [] : ida2.resultado.passos.map((p) => p.efeito.tipo)).toEqual(['nivel'])
    expect(ida2.mundo.valores.get('cheia')).toBe('480')
  })
})

describe('emperrada quando', () => {
  it('o estado no valor emperra, com a frase que o jogador lê; fora dele, roda', () => {
    const parado = planoDoToque(valvulaDeB(), { ...TOQUE, estados: [{ id: 'esgoto', atual: 'Parado' }] })
    expect(parado).toEqual({ recusa: 'emperrada', frase: 'A válvula não gira: o eixo-mestre está parado.' })
    expect(sentidoDe(planoDoToque(valvulaDeB(), { ...TOQUE, estados: [{ id: 'esgoto', atual: 'Ligado' }] }))).toBe('ida')
    const desligada = valvulaDeB()
    const semTrava = { ...desligada, emperrada: desligada.emperrada === undefined ? undefined : { ...desligada.emperrada, ligada: false } }
    expect(sentidoDe(planoDoToque(semTrava, { ...TOQUE, estados: [{ id: 'esgoto', atual: 'Parado' }] }))).toBe('ida')
  })

  it('falta o item na mochila: emperra sem frase (desligada); com o item, roda; o mestre força', () => {
    const alavanca = acionavel([{ ligado: true, tipo: 'comporta', alvo: 'grandeComporta', valor: 'fechar' }], {
      emperrada: { ligada: true, quando: { tipo: 'semItem', item: 'Roda da Grande Comporta' }, frase: 'A alavanca não tem onde engatar: falta a roda.', fraseAoJogador: false },
    })
    expect(planoDoToque(alavanca, { ...TOQUE, mochila: ['Corda'] })).toEqual({ recusa: 'emperrada' })
    expect(sentidoDe(planoDoToque(alavanca, { ...TOQUE, mochila: ['Corda', '  roda da grande comporta '] }))).toBe('ida')
    expect(sentidoDe(planoDoToque(alavanca, { ...TOQUE, origem: 'mestre' }))).toBe('ida')
  })
})

describe('a trava', () => {
  it('padrão 2 s: o toque dentro dela não faz nada; trava 0 deixa na hora', () => {
    const puxada = puxar(valvulaDeB(), MUNDO_DO_COLETOR).a
    expect(sentidoDe(planoDoToque(puxada, { ...TOQUE, agoraMs: 1_999, ultimoToqueMs: 0 }))).toBe('recusa:trava')
    expect(sentidoDe(planoDoToque(puxada, { ...TOQUE, agoraMs: 2_000, ultimoToqueMs: 0 }))).toBe('volta')
    expect(sentidoDe(planoDoToque({ ...puxada, travaS: 0 }, { ...TOQUE, agoraMs: 0, ultimoToqueMs: 0 }))).toBe('volta')
  })

  it('fica de 0 a 10 s no arquivo; torta volta aos 2', () => {
    const trava = (travaS: unknown) => lerAutomacaoDoArquivo({ ...novaAutomacao(), travaS })?.travaS
    expect(novaAutomacao().travaS).toBe(2)
    expect([trava(15), trava(-3), trava('x'), trava(2.4), trava(7)]).toEqual([10, 0, 2, 2, 7])
  })
})

describe('puxar de novo', () => {
  it('volta tudo alterna ida e volta; nada deixa a lista gasta', () => {
    const efeitos: EfeitoDaAutomacao[] = [{ ligado: true, tipo: 'luz', alvo: 'azul', valor: 'acender' }]
    let agora = { a: acionavel(efeitos), mundo: mundoEmMemoria({ azul: 'apagada' }) }
    const sentidos: string[] = []
    for (let i = 0; i < 3; i += 1) {
      const r = puxar(agora.a, agora.mundo, { agoraMs: i * 5_000, ultimoToqueMs: i === 0 ? undefined : (i - 1) * 5_000 })
      sentidos.push(sentidoDe(r.resultado))
      agora = r
    }
    expect(sentidos).toEqual(['ida', 'volta', 'ida'])
    const nada = puxar(acionavel(efeitos, { deNovo: 'nada' }), mundoEmMemoria({ azul: 'apagada' }))
    expect(sentidoDe(planoDoToque(nada.a, { ...TOQUE, agoraMs: 60_000, ultimoToqueMs: 0 }))).toBe('recusa:gasta')
  })

  it('faz de novo repete a ida e guarda o antes da vez', () => {
    const a = acionavel([{ ligado: true, tipo: 'nivel', alvo: 'canal', valor: 'inverter' }], { deNovo: 'repete' })
    const ida1 = puxar(a, mundoEmMemoria({ canal: 'alta' }))
    const ida2 = puxar(ida1.a, ida1.mundo, { agoraMs: 5_000, ultimoToqueMs: 0 })
    expect([sentidoDe(ida1.resultado), sentidoDe(ida2.resultado)]).toEqual(['ida', 'ida'])
    expect([ida1.a.efeitos[0]?.antes, ida2.a.efeitos[0]?.antes, ida2.mundo.valores.get('canal')]).toEqual(['alta', 'baixa', 'alta'])
  })
})

describe('quem aciona e só de perto', () => {
  it('só o mestre recusa o jogador; aprova pede o mestre; longe recusa só com "só de perto"', () => {
    const efeitos: EfeitoDaAutomacao[] = [{ ligado: true, tipo: 'porta', alvo: 'p', valor: 'abrir' }]
    expect(sentidoDe(planoDoToque(acionavel(efeitos, { quem: 'mestre' }), TOQUE))).toBe('recusa:soOMestre')
    expect(sentidoDe(planoDoToque(acionavel(efeitos, { quem: 'mestre' }), { ...TOQUE, origem: 'mestre' }))).toBe('ida')
    const aprova = planoDoToque(acionavel(efeitos, { quem: 'aprova' }), TOQUE)
    const sozinho = planoDoToque(acionavel(efeitos), TOQUE)
    expect(['recusa' in aprova ? null : aprova.aprovar, 'recusa' in sozinho ? null : sozinho.aprovar]).toEqual([true, false])
    expect(sentidoDe(planoDoToque(acionavel(efeitos), { ...TOQUE, perto: false }))).toBe('recusa:longe')
    expect(sentidoDe(planoDoToque(acionavel(efeitos, { soDePerto: false }), { ...TOQUE, perto: false }))).toBe('ida')
  })
})

// ------------------------------------------------------------------------------------------------- o arquivo

function cenaAntiga(): MapData {
  const manivela: Prop = { id: 'valvula', src: '', x: 220, y: 200, width: 40, height: 40, linkedMapPath: null, mobilia: 'manivelaDeValvula' }
  return { ...createEmptyMap('m', 'M', 1000, 1000, 40), pins: [{ ...buildPin('alav', { x: 200, y: 200 }, 'alavanca'), description: 'Alavanca' }], props: [manivela] }
}

describe('o arquivo', () => {
  it('mapa antigo, sem o campo, abre e grava igual byte a byte; o novo vai e volta igual', () => {
    const antigo = serializeMap(cenaAntiga())
    const reaberto = deserializeMap(antigo)
    expect(serializeMap(reaberto)).toBe(antigo)
    expect(reaberto.pins.some((p) => 'automacao' in p) || reaberto.props.some((p) => 'automacao' in p)).toBe(false)

    const comLista = valvulaDeB()
    const cena = cenaAntiga()
    const novo = { ...cena, pins: cena.pins.map((p) => ({ ...p, automacao: comLista })), props: cena.props.map((p) => ({ ...p, automacao: comLista })) }
    const lido = deserializeMap(serializeMap(novo))
    expect(lido.props[0]?.automacao).toEqual(comLista)
    expect(lido.pins[0]?.automacao).toEqual(comLista)
    // Depois de lido uma vez (a ordem das chaves é a do leitor), abrir e gravar não muda um byte.
    const regravado = serializeMap(lido)
    expect(serializeMap(deserializeMap(regravado))).toBe(regravado)
  })

  it('o campo torto sai e o resto fica', () => {
    const base: unknown = JSON.parse(serializeMap(cenaAntiga()))
    if (!isRecord(base)) throw new Error('mapa sem forma')
    const torta = {
      quem: 'todo mundo',
      soDePerto: 'sim',
      deNovo: 3,
      travaS: 'abc',
      emperrada: { ligada: true, quando: 'nada' },
      puxada: 'sim',
      efeitos: [
        { ligado: true, tipo: 'porta', alvo: 'grade', valor: 'abrir', atrasoS: 90, umaVezSo: 'sim', antes: 'aberta' },
        { ligado: true, tipo: 'foguete', alvo: 'lua', valor: 'subir' },
        { ligado: true, tipo: 'porta', alvo: 5, valor: 'abrir' },
        { ligado: 'sim', tipo: 'luz', alvo: 'azul', valor: 'acender' },
        { ligado: true, tipo: 'luz', alvo: 'azul', valor: 'piscar' },
        { ligado: true, tipo: 'gas', alvo: 'gasC', valor: 'ligar', soSe: { estadoId: '' } },
        { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'Ouve-se um estalo.' },
      ],
    }
    const texto = JSON.stringify({
      ...base,
      props: [
        { id: 'valvula', src: '', x: 220, y: 200, width: 40, height: 40, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: torta },
        { id: 'roda', src: '', x: 300, y: 200, width: 40, height: 40, linkedMapPath: null, mobilia: 'rodaDeEmpurrar', automacao: 'quebrada' },
      ],
      pins: [{ ...buildPin('nota', { x: 10, y: 10 }, 'exclamacao'), description: 'Nota', automacao: novaAutomacao() }],
    })
    const lido = deserializeMap(texto)
    expect(lido.props[0]?.automacao).toEqual({
      quem: 'sozinho',
      soDePerto: true,
      deNovo: 'volta',
      travaS: 2,
      efeitos: [
        { ligado: true, tipo: 'porta', alvo: 'grade', valor: 'abrir', atrasoS: 60, antes: 'aberta' },
        { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'Ouve-se um estalo.' },
      ],
    })
    expect(lido.props.map((p) => [p.id, p.mobilia])).toEqual([['valvula', 'manivelaDeValvula'], ['roda', 'rodaDeEmpurrar']])
    expect('automacao' in (lido.props[1] ?? {})).toBe(false)
    // Só a alavanca leva a lista: no "!" o campo sai e o pino fica.
    expect(lido.pins.map((p) => [p.id, 'automacao' in p])).toEqual([['nota', false]])
  })
})

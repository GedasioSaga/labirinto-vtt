import { describe, expect, it } from 'vitest'
import { criarExemploDaAlavanca } from '../alavanca/mao'
import { CONTAGEM } from '../alavanca/som'
import { notasDaMusica } from '../danca/coreografia'
import { DANCA_DO_EXEMPLO_S, gestosDaDanca } from '../danca/mao'
import { apertarTrilha, avancarPartida, novaPartida, soltarTrilha } from '../danca/partida'
import { DURACAO_DEMO } from '../danca/som'
import { criarMaoDaPesca, lanceCabeNoExemplo } from '../pesca/mao'
import { MotorDaPesca, type AmbienteDaPesca } from '../pesca/tela/motor'
import { criarMaoDoTiro, RODADA_DO_EXEMPLO_S, rodadaServeDeExemplo } from '../tiro/mao'
import { MotorDoTiro, type AmbienteDoTiro } from '../tiro/tela/motor'
import { sementeQueCabe } from './sementeQueCabe'

/** Sem navegador: o teste anda o motor na mão, no quadro de 60 por segundo. */
const PARADO: AmbienteDaPesca & AmbienteDoTiro = { agora: () => 0, quadro: () => 0, cancelarQuadro: () => undefined, controles: () => [] }
const QUADRO_S = 1 / 60
const NUMEROS = Array.from({ length: 100 }, (_, i) => i * 7_919 + 1)
const SEMENTES = NUMEROS.map((n) => `exemplo-${n}`)
const TETO_S = 15

describe('"Ver como é" dos minigames: a mão joga o motor de verdade', () => {
  it('pesca: pega o peixe em 100 de 100 sementes, dentro de 15 s', () => {
    const daPescaria = (n: number) => `exemplo|exemplo-${n}|exemplo`
    const lances = NUMEROS.map((n) => {
      const semente = daPescaria(sementeQueCabe(n, (s) => lanceCabeNoExemplo(daPescaria(s))))
      const motor = new MotorDaPesca(PARADO)
      const mao = criarMaoDaPesca()
      motor.comecar('normal', 1, semente)
      let t = 0
      while (motor.lerInstantaneo().resultados.length === 0 && t < TETO_S * 4) {
        mao(motor)
        motor.rodar(QUADRO_S)
        t += QUADRO_S
      }
      return { pegou: motor.lerInstantaneo().resultados[0]?.tipo === 'pegou', t }
    })
    expect(lances.filter((l) => l.pegou)).toHaveLength(100)
    expect(Math.max(...lances.map((l) => l.t))).toBeLessThanOrEqual(TETO_S)
  })

  it('tiro: em 100 de 100 sementes derruba alvos, sem proibido e sem clique seco, no pedaço de rodada que mostra', () => {
    const rodadas = NUMEROS.map((n) => {
      const semente = `exemplo-${sementeQueCabe(n, (s) => rodadaServeDeExemplo(`exemplo-${s}`))}`
      const motor = new MotorDoTiro(PARADO)
      const mao = criarMaoDoTiro(semente)
      motor.comecar('normal', semente, 1)
      let t = 0
      while ((motor.rodada?.t ?? 0) < RODADA_DO_EXEMPLO_S && t < TETO_S * 4) {
        mao(motor)
        motor.avancar(QUADRO_S)
        t += QUADRO_S
      }
      const { acertos = 0, tiros = 0, proibidos = 0, secos = 0, pontos = 0 } = motor.rodada ?? {}
      return { acertos, tiros, proibidos, secos, pontos, t }
    })
    const menor = Math.min(...rodadas.map((r) => r.acertos))
    const precisao = Math.min(...rodadas.map((r) => r.acertos / r.tiros))
    expect({ proibidos: Math.max(...rodadas.map((r) => r.proibidos)), secos: Math.max(...rodadas.map((r) => r.secos)) }).toEqual({ proibidos: 0, secos: 0 })
    expect(menor, `menos acertos: ${menor}; pior precisão ${precisao.toFixed(2)}; pontos de ${Math.min(...rodadas.map((r) => r.pontos))} a ${Math.max(...rodadas.map((r) => r.pontos))}`).toBeGreaterThanOrEqual(8)
    expect(precisao).toBeGreaterThanOrEqual(0.8)
    expect(Math.max(...rodadas.map((r) => r.t))).toBeLessThanOrEqual(TETO_S)
  })

  it('alavanca: chega ao fim em 100 de 100 sementes, sem a catraca soltar, dentro de 15 s', () => {
    const rodadas = SEMENTES.map((semente) => {
      const { partida, andarAte } = criarExemploDaAlavanca('normal', semente)
      let t = 0
      while (partida.fase === 'rodada' && t < TETO_S * 4) andarAte((t += QUADRO_S))
      return { fase: partida.fase, soltou: partida.soltou, t }
    })
    expect(rodadas.filter((r) => r.fase === 'baixou' && r.soltou === 0)).toHaveLength(100)
    expect(Math.max(...rodadas.map((r) => r.t))).toBeLessThanOrEqual(TETO_S)
    expect(Math.min(...rodadas.map((r) => r.t))).toBeGreaterThan(CONTAGEM + 4)
  })

  it('dança: em 100 de 100 coreografias nenhuma seta passa, no pedaço de música que mostra', () => {
    const errosPorSemente = SEMENTES.map((semente) => {
      const notas = notasDaMusica({ tipo: 'demo' }, 'diversao', semente)
      const partida = novaPartida(notas, 'diversao', DURACAO_DEMO)
      const julgados = gestosDaDanca(notas).flatMap(({ t, lane, aperta }) => [...avancarPartida(partida, t), ...(aperta ? apertarTrilha(partida, lane, t) : soltarTrilha(partida, lane, t))])
      const acertos = julgados.filter((e) => e.tipo === 'julgou' && e.julg !== 'errou')
      const setas = notas.filter((nota) => nota.t < DANCA_DO_EXEMPLO_S)
      expect(setas.length).toBeGreaterThan(5)
      return setas.length - acertos.length
    })
    expect(errosPorSemente.filter((erros) => erros === 0)).toHaveLength(100)
    expect(DANCA_DO_EXEMPLO_S).toBeLessThanOrEqual(TETO_S)
  })
})

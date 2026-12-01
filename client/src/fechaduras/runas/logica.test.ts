import { describe, expect, it } from 'vitest'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import {
  acharSolucao,
  alinhado,
  avancar,
  CONFIG_DAS_RUNAS,
  criarPartida,
  distanciaDaSolucao,
  girar,
  METAS,
  quantosAlinhados,
  RUNAS_POR_ANEL,
  terminou,
  type PartidaDasRunas,
} from './logica'
import { amostrarPartida, jogarRunas, ROBO } from './robo'

/**
 * SELO RÚNICO (docs/design/fechaduras/PLANO.md, tipo 5): a regra pura e o robô
 * que joga como gente (regra global de teste de jogos, camadas 1 e 2).
 */

const SEMENTE = 3011
const runas = (dificuldade: DificuldadeDaFechadura = 'normal'): Fechadura => ({ tipo: 'runas', dificuldade })

/** Quanto cada anel andou de `antes` para `depois`. */
const andou = (antes: PartidaDasRunas, depois: PartidaDasRunas): number[] => depois.posicoes.map((p, i) => p - antes.posicoes[i])

describe('selo rúnico: a regra', () => {
  it('a mesma semente dá o mesmo selo; outra semente, outro', () => {
    const a = criarPartida(runas(), SEMENTE)
    expect(criarPartida(runas(), SEMENTE).posicoes).toEqual(a.posicoes)
    const outros = [1, 2, 3, 4, 5].map((k) => criarPartida(runas(), SEMENTE + k).posicoes.join(','))
    expect(outros.some((o) => o !== a.posicoes.join(','))).toBe(true)
  })

  it('3 anéis no Fácil, 4 no Normal e 5 no Difícil, cada um com 8 runas', () => {
    expect(DIFICULDADES_DA_FECHADURA.map((d) => criarPartida(runas(d), SEMENTE).posicoes.length)).toEqual([3, 4, 5])
    expect(RUNAS_POR_ANEL).toBe(8)
  })

  it('Fácil: girar um anel arrasta o de fora junto, e só ele', () => {
    const p = criarPartida(runas('facil'), SEMENTE)
    expect(andou(p, girar(p, 0, 1).partida)).toEqual([1, 1, 0])
    expect(andou(p, girar(p, 1, -1).partida)).toEqual([0, -1, -1])
    expect(andou(p, girar(p, 2, 1).partida)).toEqual([0, 0, 1])
  })

  it('Normal: arrasta o de fora junto e o de dentro ao contrário', () => {
    const p = criarPartida(runas('normal'), SEMENTE)
    expect(andou(p, girar(p, 1, 1).partida)).toEqual([-1, 1, 1, 0])
    expect(andou(p, girar(p, 3, 1).partida)).toEqual([0, 0, -1, 1])
  })

  it('Difícil: além disso, o anel de fora arrasta o de dentro de todos (a pedra fecha o círculo)', () => {
    const p = criarPartida(runas('dificil'), SEMENTE)
    expect(andou(p, girar(p, 4, 1).partida)).toEqual([1, 0, 0, -1, 1])
    expect(andou(p, girar(p, 0, -1).partida)).toEqual([-1, -1, 0, 0, 0])
  })

  it('sempre há solução: 300 selos por dificuldade, todos na faixa de giros, sem ᛟ na marca, e o caminho mais curto abre', () => {
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      const config = CONFIG_DAS_RUNAS[dificuldade]
      for (let k = 0; k < 300; k++) {
        const p = criarPartida(runas(dificuldade), SEMENTE + k)
        const d = distanciaDaSolucao(p)
        expect(d).toBeGreaterThanOrEqual(config.distanciaMin)
        expect(d).toBeLessThanOrEqual(config.distanciaMax)
        expect(quantosAlinhados(p.posicoes)).toBe(0)
        const caminho = acharSolucao(config, p.posicoes)
        expect(caminho).toHaveLength(d)
        const fim = caminho.reduce((q, g) => girar(q, g.anel, g.sentido).partida, p)
        expect(fim.fase).toBe('aberta')
      }
    }
  })

  it('o relógio só começa no primeiro giro e o tempo esgotado falha', () => {
    const parada = avancar(criarPartida(runas('facil'), SEMENTE), 10_000).partida
    expect(parada.tempoMs).toBe(0)
    expect(parada.fase).toBe('parado')
    const girou = girar(parada, 0, 1).partida
    expect(girou.fase).toBe('jogando')
    const quase = avancar(girou, 44_000)
    expect(quase.partida.fase).toBe('jogando')
    const esgotou = avancar(quase.partida, 1_500)
    expect(esgotou.eventos).toEqual(['falhou'])
    expect(esgotou.partida.fase).toBe('falhou')
    expect(esgotou.partida.tempoMs).toBe(45_000)
    // Depois do fim, nada mexe.
    expect(girar(esgotou.partida, 0, 1).partida).toBe(esgotou.partida)
  })

  it('os eventos dizem o que aconteceu: arrastou, alinhou, desalinhou e abriu', () => {
    const p = criarPartida(runas('normal'), SEMENTE)
    const caminho = acharSolucao(p.config, p.posicoes)
    let q = p
    const vistos = new Set<string>()
    for (const g of caminho) {
      const passo = girar(q, g.anel, g.sentido)
      for (const e of passo.eventos) vistos.add(e)
      expect(passo.movidos[0]).toBe(g.anel)
      expect(passo.eventos.includes('arrastou')).toBe(passo.movidos.length > 1)
      q = passo.partida
    }
    expect(vistos.has('abriu')).toBe(true)
    expect(vistos.has('alinhou')).toBe(true)
    // Tirar uma ᛟ da marca é "desalinhou".
    const desfeito = girar(q, 0, 1)
    expect(desfeito.eventos).toEqual([])
    const aberto = criarPartida(runas('facil'), SEMENTE)
    const alinhar = { ...aberto, posicoes: [0, 3, 5] }
    expect(girar(alinhar, 0, 1).eventos).toContain('desalinhou')
  })
})

describe('selo rúnico: o robô que joga como gente (camada 1)', () => {
  it('o robô está registrado e as metas são as do plano, com relógio', () => {
    expect(ROBO).toBe(jogarRunas)
    expect(METAS).not.toBeNull()
  })

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: bate a meta em ${PARTIDAS_DA_PROVA} partidas (semente ${SEMENTE})`, () => {
      const resumo = resumirPartidas(
        jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarRunas(runas(dificuldade), gente)),
        METAS![dificuldade].ateS,
      )
      const conferido = confereMeta(resumo, dificuldade)
      expect(conferido.ok, conferido.texto).toBe(true)
    })
  }
})

describe('selo rúnico: o gráfico do estado a cada 0,1 s (camada 2)', () => {
  const PARTIDAS_DO_GRAFICO = 30
  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: as propriedades valem em ${PARTIDAS_DO_GRAFICO} partidas`, () => {
      const config = CONFIG_DAS_RUNAS[dificuldade]
      for (let k = 0; k < PARTIDAS_DO_GRAFICO; k++) {
        const { amostras, partida, resultado } = amostrarPartida(runas(dificuldade), SEMENTE + k)
        expect(amostras.length).toBeGreaterThan(0)
        for (let i = 0; i < amostras.length; i++) {
          const a = amostras[i]
          // 1. Uma amostra a cada 0,1 s, sem buraco.
          expect(a.t).toBeCloseTo(i * 0.1, 6)
          // 2. O relógio nunca passa do limite.
          expect(a.t * 1000).toBeLessThanOrEqual(config.limiteMs + 1e-6)
          // 3. A contagem de alinhados é a das ᛟ na marca.
          expect(a.alinhados).toBe(a.posicoes.filter(alinhado).length)
          // 4. Aberto quer dizer todas na marca.
          if (a.fase === 'aberta') expect(a.alinhados).toBe(config.aneis)
          if (i === 0) continue
          const b = amostras[i - 1]
          // 5. Giros nunca voltam.
          expect(a.giros).toBeGreaterThanOrEqual(b.giros)
          // 6. Cada giro anda cada anel no máximo um passo.
          for (let j = 0; j < config.aneis; j++) expect(Math.abs(a.posicoes[j] - b.posicoes[j])).toBeLessThanOrEqual(a.giros - b.giros)
          // 7. Depois do fim, nada muda.
          if (b.fase === 'aberta' || b.fase === 'falhou') expect(a).toEqual({ ...b, t: a.t })
        }
        // 8. O fim do gráfico bate com o resultado, e falhar só acontece no limite.
        expect(terminou(partida)).toBe(true)
        expect(amostras[amostras.length - 1].fase, 'a última amostra é o fim (o giro que abre não anda o relógio)').toBe(partida.fase)
        expect(resultado.venceu).toBe(partida.fase === 'aberta')
        if (partida.fase === 'falhou') expect(partida.tempoMs).toBe(config.limiteMs)
      }
    })
  }
})

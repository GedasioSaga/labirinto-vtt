import { describe, expect, it } from 'vitest'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import {
  ACELERA_POR_GOLPE,
  ALARGAR_MAX,
  PASSO_DO_RANGIDO_MS,
  avancar,
  CONFIG_DO_ARROMBAR,
  criarPartida,
  dentroDaZona,
  empurrar,
  METAS,
  msAteOCentro,
  posicaoDoMarcador,
  RECUO_MS,
  terminou,
  zonaDaVez,
  type PartidaDoArrombar,
} from './logica'
import { amostrarPartida, jogarArrombar, jogarArrombarDeOuvido, ROBO } from './robo'

/**
 * ARROMBAR (docs/design/fechaduras/PLANO.md, tipo 6): a regra pura e o robô que
 * joga como gente (regra global de teste de jogos, camadas 1 e 2).
 */

const SEMENTE = 3011
const arrombar = (dificuldade: DificuldadeDaFechadura = 'normal'): Fechadura => ({ tipo: 'arrombar', dificuldade })

/** Anda em passos de 5 ms até `pare` dizer sim (ou o teto). */
function andarAte(partida: PartidaDoArrombar, pare: (p: PartidaDoArrombar) => boolean, tetoMs = 20_000): PartidaDoArrombar {
  let p = partida
  for (let ms = 0; ms < tetoMs && !pare(p); ms += 5) p = avancar(p, 5).partida
  return p
}

/** Espera o recuo e leva o marcador ao centro da zona da vez. */
const noCentro = (p: PartidaDoArrombar): PartidaDoArrombar => avancar(p, msAteOCentro(p, p.recuoMs)).partida
/** Espera o recuo e leva o marcador para longe da zona (o lado oposto da barra). */
const foraDaZona = (p: PartidaDoArrombar): PartidaDoArrombar => andarAte(avancar(p, p.recuoMs).partida, (q) => Math.abs(posicaoDoMarcador(q) - zonaDaVez(q).centro) > 0.3)

describe('arrombar: a regra', () => {
  it('a mesma semente dá as mesmas zonas; outra semente, outras', () => {
    const a = criarPartida(arrombar(), SEMENTE)
    expect(criarPartida(arrombar(), SEMENTE).centros).toEqual(a.centros)
    expect(criarPartida(arrombar(), SEMENTE + 1).centros).not.toEqual(a.centros)
    // A zona nunca encosta na ponta da barra (lá o marcador vira e ficaria o dobro do tempo dentro).
    for (const c of a.centros) {
      expect(c - a.largura / 2).toBeGreaterThan(0.05)
      expect(c + a.largura / 2).toBeLessThan(0.95)
    }
  })

  it('a dificuldade pede mais golpes seguidos e encolhe o instante dentro da zona', () => {
    const [f, n, d] = DIFICULDADES_DA_FECHADURA.map((dif) => CONFIG_DO_ARROMBAR[dif])
    expect(f.golpes).toBe(3)
    expect(n.golpes).toBe(3)
    expect(d.golpes).toBe(4)
    const janela = (c: typeof f) => c.zona / c.velocidade
    expect(janela(f)).toBeGreaterThan(janela(n))
    expect(janela(n)).toBeGreaterThan(janela(d))
    expect(f.folegoMax).toBeGreaterThanOrEqual(n.folegoMax)
  })

  it('o marcador anda desde o começo, mas o relógio só no primeiro empurrão', () => {
    const inicio = criarPartida(arrombar(), SEMENTE)
    const parada = avancar(inicio, 400).partida
    expect(parada.tempoMs).toBe(0)
    expect(posicaoDoMarcador(parada)).not.toBe(posicaoDoMarcador(inicio))
    const empurrou = avancar(empurrar(parada).partida, 100).partida
    expect(empurrou.tempoMs).toBe(100)
  })

  it('o marcador vai e volta: nunca sai da barra', () => {
    let p = criarPartida(arrombar('dificil'), SEMENTE)
    for (let i = 0; i < 400; i++) {
      p = avancar(p, 17).partida
      expect(posicaoDoMarcador(p)).toBeGreaterThanOrEqual(0)
      expect(posicaoDoMarcador(p)).toBeLessThanOrEqual(1)
    }
  })

  it('msAteOCentro leva o marcador ao centro da zona, e não antes do prazo pedido', () => {
    const p = avancar(criarPartida(arrombar(), SEMENTE), 123).partida
    const ms = msAteOCentro(p, 300)
    expect(ms).toBeGreaterThanOrEqual(300)
    expect(posicaoDoMarcador(avancar(p, ms).partida)).toBeCloseTo(zonaDaVez(p).centro, 6)
  })

  it('empurrar dentro da zona conta um golpe, acelera o marcador e muda a zona de lugar; no recuo, empurrar não faz nada', () => {
    const p = noCentro(criarPartida(arrombar(), SEMENTE))
    expect(dentroDaZona(p)).toBe(true)
    const zonaAntes = zonaDaVez(p).centro
    const golpe = empurrar(p)
    expect(golpe.eventos).toEqual(['empurrou', 'acertou'])
    expect(golpe.partida.seguidos).toBe(1)
    expect(golpe.partida.velocidade).toBeCloseTo(CONFIG_DO_ARROMBAR.normal.velocidade * ACELERA_POR_GOLPE, 9)
    expect(zonaDaVez(golpe.partida).centro).not.toBe(zonaAntes)
    expect(golpe.partida.recuoMs).toBe(RECUO_MS)
    const noRecuo = empurrar(avancar(golpe.partida, 50).partida)
    expect(noRecuo.eventos).toEqual([])
    expect(noRecuo.partida.empurroes).toBe(1)
  })

  it('empurrar fora da zona gasta fôlego, zera os golpes seguidos e o marcador volta à velocidade de antes', () => {
    const umGolpe = empurrar(noCentro(criarPartida(arrombar(), SEMENTE))).partida
    const erro = empurrar(foraDaZona(umGolpe))
    expect(erro.eventos).toEqual(['empurrou', 'errou'])
    expect(erro.partida.seguidos).toBe(0)
    expect(erro.partida.folegoGasto).toBe(1)
    expect(erro.partida.velocidade).toBe(CONFIG_DO_ARROMBAR.normal.velocidade)
  })

  it('os golpes certos SEGUIDOS abrem a porta', () => {
    let p = criarPartida(arrombar('dificil'), SEMENTE)
    for (let i = 1; i <= CONFIG_DO_ARROMBAR.dificil.golpes; i++) {
      const passo = empurrar(noCentro(p))
      p = passo.partida
      if (i < CONFIG_DO_ARROMBAR.dificil.golpes) expect(p.fase).toBe('recuo')
      else expect(passo.eventos).toContain('abriu')
    }
    expect(p.fase).toBe('aberta')
    expect(terminou(p)).toBe(true)
  })

  it('sem fôlego, a tentativa falha', () => {
    const { folegoMax } = CONFIG_DO_ARROMBAR.normal
    let p = criarPartida(arrombar(), SEMENTE)
    for (let i = 1; i <= folegoMax; i++) {
      const passo = empurrar(foraDaZona(p))
      p = passo.partida
      expect(p.folegoGasto).toBe(i)
      if (i === folegoMax) expect(passo.eventos).toContain('falhou')
    }
    expect(p.fase).toBe('falhou')
    expect(p.motivo).toBe('folego')
  })

  it('acabou o tempo: falha pelo relógio', () => {
    const { limiteMs } = CONFIG_DO_ARROMBAR.facil
    const p = empurrar(noCentro(criarPartida(arrombar('facil'), SEMENTE))).partida
    const parada = avancar(p, limiteMs).partida
    expect(parada.fase).toBe('falhou')
    expect(parada.motivo).toBe('tempo')
    expect(parada.tempoMs).toBe(limiteMs)
  })

  it('a Força (alargar) alarga a zona, até o teto', () => {
    const sem = criarPartida(arrombar(), SEMENTE)
    const com = criarPartida(arrombar(), SEMENTE, { alargar: 0.2 })
    expect(com.largura).toBeCloseTo(sem.largura * 1.2, 9)
    expect(criarPartida(arrombar(), SEMENTE, { alargar: 9 }).largura).toBeCloseTo(sem.largura * (1 + ALARGAR_MAX), 9)
  })

  it('as metas são as do plano, com relógio', () => {
    expect(METAS?.facil.ateS).toBe(45)
    expect(METAS?.normal.taxaMin).toBe(0.6)
    expect(METAS?.dificil.taxaMax).toBe(0.45)
  })
})

describe('arrombar: o robô que joga como gente (camada 1)', () => {
  it('o robô está registrado', () => {
    expect(ROBO).not.toBeNull()
  })

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: bate a meta do plano`, () => {
      const fechadura = arrombar(dificuldade)
      const partidas = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarArrombar(fechadura, gente))
      const resumo = resumirPartidas(partidas, METAS![dificuldade].ateS)
      const conferido = confereMeta(resumo, dificuldade)
      expect(conferido.ok, `${conferido.texto}; ${resumo.segundosMedios.toFixed(1)} s, ${resumo.passosMedios.toFixed(1)} empurrões, ${resumo.errosMedios.toFixed(2)} erros`).toBe(true)
    })
  }

  it('a mesma semente joga a mesma partida', () => {
    const a = jogarPartidas(20, SEMENTE, (gente) => jogarArrombar(arrombar(), gente))
    const b = jogarPartidas(20, SEMENTE, (gente) => jogarArrombar(arrombar(), gente))
    expect(b).toEqual(a)
  })
})

describe('arrombar: o gráfico do estado a cada 0,1 s (camada 2)', () => {
  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: as propriedades valem em 30 partidas`, () => {
      const config = CONFIG_DO_ARROMBAR[dificuldade]
      for (let i = 0; i < 30; i++) {
        const { amostras, partida } = amostrarPartida(arrombar(dificuldade), SEMENTE + i)
        expect(amostras.length).toBeGreaterThan(0)
        for (let k = 0; k < amostras.length; k++) {
          const a = amostras[k]
          // De 0,1 em 0,1 s no relógio do jogo.
          expect(a.t).toBeCloseTo(k * 0.1, 6)
          // O marcador nunca sai da barra, e a zona nunca encosta na ponta.
          expect(a.marcador).toBeGreaterThanOrEqual(0)
          expect(a.marcador).toBeLessThanOrEqual(1)
          expect(a.zonaIni).toBeGreaterThan(0.05)
          expect(a.zonaFim).toBeLessThan(0.95)
          // A velocidade é a da dificuldade acelerada pelos golpes seguidos, nada mais.
          expect(a.velocidade).toBeCloseTo(config.velocidade * ACELERA_POR_GOLPE ** a.seguidos, 9)
          expect(a.seguidos).toBeLessThanOrEqual(config.golpes)
          expect(a.folegoGasto).toBeLessThanOrEqual(config.folegoMax)
          expect(a.t).toBeLessThanOrEqual(config.limiteMs / 1000 + 1e-9)
          if (k > 0) {
            const antes = amostras[k - 1]
            // Fôlego gasto não volta; os golpes seguidos só zeram junto com um fôlego gasto.
            expect(a.folegoGasto).toBeGreaterThanOrEqual(antes.folegoGasto)
            if (a.seguidos < antes.seguidos) {
              expect(a.seguidos).toBe(0)
              expect(a.folegoGasto).toBeGreaterThan(antes.folegoGasto)
            }
            // O marcador anda contínuo: entre duas amostras, no máximo a velocidade mais rápida que houve
            // (a amostra é o primeiro quadro de 5 ms em ou depois de cada 0,1 s: até 0,105 s entre elas).
            expect(Math.abs(a.marcador - antes.marcador)).toBeLessThanOrEqual(Math.max(a.velocidade, antes.velocidade) * 0.105 + 1e-9)
          }
        }
        // Abriu = os golpes todos seguidos; falhou por fôlego = gastou todos.
        if (partida.fase === 'aberta') expect(partida.seguidos).toBe(config.golpes)
        if (partida.fase === 'falhou' && partida.motivo === 'folego') expect(partida.folegoGasto).toBe(config.folegoMax)
      }
    })
  }
})

/**
 * G3b das fechaduras: QUEM NÃO VÊ TAMBÉM JOGA. A madeira conta o tempo: range ('aviso') 2 passos do rangido antes de o
 * marcador passar no meio da zona e de novo ('quase') 1 passo antes; quem ouve empurra no terceiro tempo. O robô de
 * ouvido não olha a barra nem o marcador: só ouve os rangidos. A barra dele é a mesma faixa das metas do plano: nem
 * abaixo (quem não vê joga), nem acima (o som não pode virar atalho de quem vê).
 */
describe('arrombar: o rangido da zona e o robô de ouvido (G3b)', () => {
  it('a madeira range duas vezes por passada, 2 e 1 passos antes do meio da zona, também antes do primeiro empurrão', () => {
    let p = criarPartida(arrombar(), SEMENTE)
    const faltas: Record<string, number[]> = { aviso: [], quase: [] }
    for (let ms = 0; ms < 4000; ms += 5) {
      const passo = avancar(p, 5)
      p = passo.partida
      for (const e of passo.eventos) faltas[e]?.push(msAteOCentro(p))
    }
    // No Normal o marcador passa 2 vezes a cada 2 s no meio da zona (ida e volta). Com a zona perto da ponta, as duas passadas
    // ficam a menos de 2 passos uma da outra: a 2ª só tem o "quase" (o "aviso" cairia antes da 1ª passar).
    expect(faltas.aviso.length).toBeGreaterThanOrEqual(2)
    expect(faltas.quase.length).toBeGreaterThanOrEqual(3)
    for (const [evento, passos] of [['aviso', 2], ['quase', 1]] as const) {
      for (const falta of faltas[evento]) {
        expect(falta, evento).toBeLessThanOrEqual(passos * PASSO_DO_RANGIDO_MS)
        expect(falta, evento).toBeGreaterThan(passos * PASSO_DO_RANGIDO_MS - 6)
      }
    }
  })

  it('no recuo que não acaba antes do meio da zona, a madeira não range (o empurrão não contaria)', () => {
    let p = noCentro(criarPartida(arrombar(), SEMENTE))
    p = empurrar(p).partida
    expect(p.fase).toBe('recuo')
    let rangeu = 0
    for (let ms = 0; ms < 2000; ms += 5) {
      const passo = avancar(p, 5)
      p = passo.partida
      if (passo.eventos.includes('aviso') || passo.eventos.includes('quase')) {
        rangeu += 1
        expect(p.recuoMs).toBeLessThan(msAteOCentro(p))
      }
    }
    expect(rangeu).toBeGreaterThan(0)
  })

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: o robô de ouvido fica na faixa da meta do plano`, () => {
      const fechadura = arrombar(dificuldade)
      const partidas = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarArrombarDeOuvido(fechadura, gente))
      const resumo = resumirPartidas(partidas, METAS![dificuldade].ateS)
      const conferido = confereMeta(resumo, dificuldade)
      expect(conferido.ok, `de ouvido: ${conferido.texto}; ${resumo.segundosMedios.toFixed(1)} s, ${resumo.passosMedios.toFixed(1)} empurrões`).toBe(true)
    })
  }
})

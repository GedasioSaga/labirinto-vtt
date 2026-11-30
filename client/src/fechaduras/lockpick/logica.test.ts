import { describe, expect, it } from 'vitest'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import { apertar, avancar, CONFIG_DO_LOCK_PICK, criarPartida, METAS, soltar, terminou, type PartidaDoLockPick } from './logica'
import { amostrarPartida, jogarLockPick, ROBO } from './robo'

/**
 * LOCK PICK (docs/design/fechaduras/PLANO.md, tipo 1): a regra pura e o robô que
 * joga como gente (regra global de teste de jogos, camadas 1 e 2).
 */

const SEMENTE = 3011
const lockPick = (dificuldade: DificuldadeDaFechadura = 'normal'): Fechadura => ({ tipo: 'lockpick', dificuldade })

/** Anda em passos de 5 ms até `pare` dizer sim (ou o teto). */
function andarAte(partida: PartidaDoLockPick, pare: (p: PartidaDoLockPick) => boolean, tetoMs = 20_000): PartidaDoLockPick {
  let p = partida
  for (let ms = 0; ms < tetoMs && !pare(p); ms += 5) p = avancar(p, 5).partida
  return p
}

describe('lock pick: a regra', () => {
  it('a mesma semente dá os mesmos pinos; outra semente, outros', () => {
    const a = criarPartida(lockPick(), SEMENTE)
    expect(criarPartida(lockPick(), SEMENTE).pinos).toEqual(a.pinos)
    expect(criarPartida(lockPick(), SEMENTE + 1).pinos).not.toEqual(a.pinos)
    expect(a.pinos).toHaveLength(CONFIG_DO_LOCK_PICK.normal.pinos)
  })

  it('a dificuldade põe mais pinos e encolhe a janela do ponto', () => {
    const [f, n, d] = DIFICULDADES_DA_FECHADURA.map((dif) => CONFIG_DO_LOCK_PICK[dif])
    expect(f.pinos).toBeLessThan(n.pinos)
    expect(n.pinos).toBeLessThan(d.pinos)
    expect(f.janelaMs).toBeGreaterThan(n.janelaMs)
    expect(n.janelaMs).toBeGreaterThan(d.janelaMs)
  })

  it('o relógio só começa no primeiro toque', () => {
    const parada = avancar(criarPartida(lockPick(), SEMENTE), 5_000).partida
    expect(parada.tempoMs).toBe(0)
    const tocou = avancar(apertar(parada).partida, 100).partida
    expect(tocou.tempoMs).toBe(100)
  })

  it('soltar dentro do ponto trava o pino e passa para o próximo', () => {
    const inicio = apertar(criarPartida(lockPick(), SEMENTE))
    expect(inicio.eventos).toContain('subiu')
    const noPonto = andarAte(inicio.partida, (p) => p.noPonto)
    expect(noPonto.fase).toBe('subindo')
    const solta = soltar(noPonto)
    expect(solta.eventos).toContain('travou')
    expect(solta.partida.atual).toBe(1)
    expect(solta.partida.escorregoes).toBe(0)
  })

  it('soltar antes do ponto devolve o pino sem castigo', () => {
    const subindo = avancar(apertar(criarPartida(lockPick(), SEMENTE)).partida, 50).partida
    expect(subindo.noPonto).toBe(false)
    const solta = soltar(subindo)
    expect(solta.eventos).toContain('voltou')
    expect(solta.partida.atual).toBe(0)
    expect(solta.partida.escorregoes).toBe(0)
  })

  it('passar do ponto derruba o pino e gasta uma folga; sem folga, a tentativa falha', () => {
    const { escorregoesMax } = CONFIG_DO_LOCK_PICK.normal
    let p = criarPartida(lockPick(), SEMENTE)
    for (let i = 1; i <= escorregoesMax; i++) {
      p = andarAte(apertar(p).partida, (q) => q.fase !== 'subindo')
      expect(p.escorregoes).toBe(i)
      expect(p.atual).toBe(0)
      if (i < escorregoesMax) p = andarAte(p, (q) => q.fase === 'parado')
    }
    expect(p.fase).toBe('falhou')
    expect(p.motivo).toBe('escorregoes')
    expect(terminou(p)).toBe(true)
  })

  it('acabou o tempo: falha pelo relógio', () => {
    const { limiteMs } = CONFIG_DO_LOCK_PICK.facil
    const p = avancar(apertar(criarPartida(lockPick('facil'), SEMENTE)).partida, 1).partida
    // Solta antes do ponto e espera o relógio todo.
    const parada = avancar(soltar(p).partida, limiteMs).partida
    expect(parada.fase).toBe('falhou')
    expect(parada.motivo).toBe('tempo')
    expect(parada.tempoMs).toBe(limiteMs)
  })

  it('travar todos os pinos abre a fechadura', () => {
    let p = criarPartida(lockPick('facil'), SEMENTE)
    while (!terminou(p)) {
      p = andarAte(p, (q) => q.fase === 'parado' || terminou(q))
      if (terminou(p)) break
      p = soltar(andarAte(apertar(p).partida, (q) => q.noPonto)).partida
    }
    expect(p.fase).toBe('aberta')
    expect(p.atual).toBe(CONFIG_DO_LOCK_PICK.facil.pinos)
  })

  it('a ficha ágil (alargar) deixa o pino mais tempo no ponto', () => {
    const sem = criarPartida(lockPick(), SEMENTE)
    const com = criarPartida(lockPick(), SEMENTE, { alargar: 0.2 })
    expect(com.pinos[0].janela).toBeCloseTo(sem.pinos[0].janela * 1.2, 6)
    // O teto: alargar mais que o teto não passa do teto.
    expect(criarPartida(lockPick(), SEMENTE, { alargar: 9 }).pinos[0].janela).toBeCloseTo(com.pinos[0].janela * (1.25 / 1.2), 6)
  })

  it('as metas são as do plano, com relógio', () => {
    expect(METAS?.facil.ateS).toBe(45)
    expect(METAS?.dificil.taxaMax).toBe(0.45)
  })
})

describe('lock pick: o robô que joga como gente (camada 1)', () => {
  it('o robô está registrado', () => {
    expect(ROBO).not.toBeNull()
  })

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: bate a meta do plano`, () => {
      const fechadura = lockPick(dificuldade)
      const partidas = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarLockPick(fechadura, gente))
      const resumo = resumirPartidas(partidas, METAS![dificuldade].ateS)
      const conferido = confereMeta(resumo, dificuldade)
      expect(conferido.ok, `${conferido.texto}; ${resumo.segundosMedios.toFixed(1)} s, ${resumo.passosMedios.toFixed(1)} toques, ${resumo.errosMedios.toFixed(2)} erros`).toBe(true)
    })
  }

  it('a mesma semente joga a mesma partida', () => {
    const a = jogarPartidas(20, SEMENTE, (gente) => jogarLockPick(lockPick(), gente))
    const b = jogarPartidas(20, SEMENTE, (gente) => jogarLockPick(lockPick(), gente))
    expect(b).toEqual(a)
  })
})

describe('lock pick: o gráfico do estado a cada 0,1 s (camada 2)', () => {
  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: as propriedades valem em 30 partidas`, () => {
      const config = CONFIG_DO_LOCK_PICK[dificuldade]
      for (let i = 0; i < 30; i++) {
        const { amostras, partida } = amostrarPartida(lockPick(dificuldade), SEMENTE + i)
        expect(amostras.length).toBeGreaterThan(0)
        for (let k = 0; k < amostras.length; k++) {
          const a = amostras[k]
          // De 0,1 em 0,1 s no relógio do jogo.
          expect(a.t).toBeCloseTo(k * 0.1, 6)
          // Subindo, o pino nunca passa do fim do ponto: passar derruba na hora.
          if (a.fase === 'subindo') expect(a.altura).toBeLessThanOrEqual(partida.pinos[a.atual].alvo + partida.pinos[a.atual].janela + 1e-9)
          expect(a.altura).toBeGreaterThanOrEqual(0)
          expect(a.altura).toBeLessThanOrEqual(1)
          expect(a.escorregoes).toBeLessThanOrEqual(config.escorregoesMax)
          expect(a.t).toBeLessThanOrEqual(config.limiteMs / 1000 + 1e-9)
          if (k > 0) {
            const antes = amostras[k - 1]
            // Pino travado não destrava, e a folga gasta não volta.
            expect(a.atual).toBeGreaterThanOrEqual(antes.atual)
            expect(a.escorregoes).toBeGreaterThanOrEqual(antes.escorregoes)
            // Subindo o mesmo pino, a altura só cresce.
            if (a.fase === 'subindo' && antes.fase === 'subindo' && a.atual === antes.atual && a.toques === antes.toques) expect(a.altura).toBeGreaterThanOrEqual(antes.altura)
          }
        }
        // Falhou por folga = gastou todas; abriu = todos os pinos travados.
        if (partida.fase === 'falhou' && partida.motivo === 'escorregoes') expect(partida.escorregoes).toBe(config.escorregoesMax)
        if (partida.fase === 'aberta') expect(partida.atual).toBe(config.pinos)
      }
    })
  }
})

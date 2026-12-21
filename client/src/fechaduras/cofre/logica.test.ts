import { describe, expect, it } from 'vitest'
import { confereMeta, geradorDaSemente, jogarPartidas, METAS_COM_RELOGIO, PARTIDAS_DA_PROVA, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import {
  avancar,
  CONFIG_DO_COFRE,
  criarPartida,
  EMBALO,
  girar,
  METAS,
  msAteOClique,
  NUMEROS_NO_DISCO,
  segurar,
  sentidoDaVez,
  soltar,
  terminou,
  VELOCIDADE,
  type PartidaDoCofre,
} from './logica'
import { amostrarPartida, jogarCofre, ROBO } from './robo'

/**
 * COFRE DE DISCO (docs/design/fechaduras/PLANO.md, tipo 4): a regra pura e o
 * robô que joga como gente (regra global de teste de jogos, camadas 1 e 2).
 */

const SEMENTE = 3011
const cofre = (dificuldade: DificuldadeDaFechadura = 'normal'): Fechadura => ({ tipo: 'cofre', dificuldade })

/** Anda em passos de 5 ms até `pare` dizer sim (ou o teto). */
function andarAte(partida: PartidaDoCofre, pare: (p: PartidaDoCofre) => boolean, tetoMs = 20_000): PartidaDoCofre {
  let p = partida
  for (let ms = 0; ms < tetoMs && !pare(p) && !terminou(p); ms += 5) p = avancar(p, 5).partida
  return p
}

/** Segura no sentido da vez e anda até o clique. */
function ateOClique(p: PartidaDoCofre): PartidaDoCofre {
  return andarAte(segurar(p, sentidoDaVez(p)).partida, (q) => q.janelaMs !== null)
}

describe('cofre de disco: a regra', () => {
  it('a mesma semente dá a mesma combinação; outra semente, outra', () => {
    const a = criarPartida(cofre(), SEMENTE)
    expect(criarPartida(cofre(), SEMENTE).combinacao).toEqual(a.combinacao)
    expect(criarPartida(cofre(), SEMENTE + 1).combinacao).not.toEqual(a.combinacao)
    expect(a.combinacao).toHaveLength(CONFIG_DO_COFRE.normal.numeros)
    for (const n of a.combinacao) expect(n >= 0 && n < NUMEROS_NO_DISCO && Number.isInteger(n)).toBe(true)
  })

  it('3 números no Fácil e no Normal, 4 no Difícil; a dificuldade estreita a janela do clique', () => {
    const [f, n, d] = DIFICULDADES_DA_FECHADURA.map((dif) => CONFIG_DO_COFRE[dif])
    expect([f.numeros, n.numeros, d.numeros]).toEqual([3, 3, 4])
    expect(f.janelaMs).toBeGreaterThan(n.janelaMs)
    expect(n.janelaMs).toBeGreaterThan(d.janelaMs)
  })

  it('o sentido alterna como num cofre de verdade: direita, esquerda, direita', () => {
    let p = criarPartida(cofre(), SEMENTE)
    const sentidos = [sentidoDaVez(p)]
    for (let i = 0; i < 2; i++) {
      p = soltar(ateOClique(p)).partida
      sentidos.push(sentidoDaVez(p))
    }
    expect(sentidos).toEqual(['horario', 'anti', 'horario'])
  })

  it('girar na contramão não mexe o disco nem liga o relógio', () => {
    const p = criarPartida(cofre(), SEMENTE)
    const contra = segurar(p, 'anti')
    expect(contra.eventos).toEqual(['contramao'])
    const depois = avancar(contra.partida, 1_000).partida
    expect(depois.posicao).toBe(p.posicao)
    expect(depois.tempoMs).toBe(0)
  })

  it('o relógio só começa no primeiro giro', () => {
    const parada = avancar(criarPartida(cofre(), SEMENTE), 5_000).partida
    expect(parada.tempoMs).toBe(0)
    const girou = avancar(segurar(parada, 'horario').partida, 100).partida
    expect(girou.tempoMs).toBe(100)
    expect(girou.posicao).toBeCloseTo(parada.posicao + VELOCIDADE * 0.1, 6)
  })

  it('a roda só pega depois de meia volta: antes disso o número passa calado', () => {
    const p = criarPartida(cofre(), SEMENTE)
    const segurando = segurar(p, 'horario').partida
    const meiaVoltaMs = (EMBALO / VELOCIDADE) * 1000
    let q = segurando
    const eventos: string[] = []
    for (let ms = 0; ms < meiaVoltaMs - 5; ms += 5) {
      const passo = avancar(q, 5)
      q = passo.partida
      eventos.push(...passo.eventos)
    }
    expect(eventos).not.toContain('clique')
    const pegou = andarAte(q, (r) => r.embalo >= EMBALO, 50)
    expect(pegou.embalo).toBeGreaterThanOrEqual(EMBALO)
  })

  it('soltar dentro da janela encaixa o número e o próximo gira para o outro lado', () => {
    const noClique = ateOClique(criarPartida(cofre(), SEMENTE))
    expect(noClique.janelaMs).toBe(CONFIG_DO_COFRE.normal.janelaMs)
    expect(Math.round(noClique.posicao) % NUMEROS_NO_DISCO).toBe(noClique.combinacao[0])
    const solta = soltar(avancar(noClique, 100).partida)
    expect(solta.eventos).toContain('encaixou')
    expect(solta.partida.atual).toBe(1)
    expect(solta.partida.escapadas).toBe(0)
    expect(sentidoDaVez(solta.partida)).toBe('anti')
    // O encaixe assenta o disco no número: o que fica sob a marca é o que a combinação escreve.
    expect(solta.partida.posicao).toBe(noClique.combinacao[0])
    const continuo = (q: PartidaDoCofre) => (((q.inicio + q.giroTotal) % NUMEROS_NO_DISCO) + NUMEROS_NO_DISCO) % NUMEROS_NO_DISCO
    expect(continuo(solta.partida)).toBeCloseTo(noClique.combinacao[0], 6)
  })

  it('soltar antes do clique não custa folga, mas a roda solta: precisa de meia volta de novo', () => {
    const p = andarAte(segurar(criarPartida(cofre(), SEMENTE), 'horario').partida, (q) => q.embalo >= EMBALO)
    const solta = soltar(p)
    expect(solta.eventos).toContain('soltou')
    expect(solta.partida.atual).toBe(0)
    expect(solta.partida.escapadas).toBe(0)
    expect(solta.partida.embalo).toBe(0)
  })

  it('segurar além da janela deixa o número escapar e gasta uma folga; segurando, ele clica de novo na volta seguinte', () => {
    const noClique = ateOClique(criarPartida(cofre(), SEMENTE))
    const escapou = andarAte(noClique, (q) => q.janelaMs === null)
    expect(escapou.escapadas).toBe(1)
    expect(escapou.atual).toBe(0)
    expect(escapou.segurando).toBe('motor')
    const antes = escapou.tempoMs
    const deNovo = andarAte(escapou, (q) => q.janelaMs !== null)
    const voltaMs = (NUMEROS_NO_DISCO / VELOCIDADE) * 1000
    expect(deNovo.tempoMs - antes + CONFIG_DO_COFRE.normal.janelaMs).toBeCloseTo(voltaMs, -1)
  })

  it('sem folga, a tentativa falha; acabou o tempo, falha pelo relógio', () => {
    const { escapadasMax } = CONFIG_DO_COFRE.normal
    let p = segurar(criarPartida(cofre(), SEMENTE), 'horario').partida
    p = andarAte(p, (q) => q.escapadas >= escapadasMax, 60_000)
    expect(p.fase).toBe('falhou')
    expect(p.motivo).toBe('escapadas')
    expect(terminou(p)).toBe(true)

    const { limiteMs } = CONFIG_DO_COFRE.facil
    let t = segurar(criarPartida(cofre('facil'), SEMENTE), 'horario').partida
    t = soltar(avancar(t, 200).partida).partida
    t = avancar(t, limiteMs).partida
    expect(t.fase).toBe('falhou')
    expect(t.motivo).toBe('tempo')
    expect(t.tempoMs).toBe(limiteMs)
  })

  it('arrastando com a mão: o disco anda só o que a mão girou, e a janela corre no tempo mesmo parado', () => {
    let p = segurar(criarPartida(cofre(), SEMENTE), 'horario', 'mao').partida
    const inicio = p.posicao
    p = avancar(p, 500).partida
    expect(p.posicao).toBe(inicio)
    for (let i = 0; i < 400 && p.janelaMs === null; i++) p = girar(p, 0.25).partida
    expect(p.janelaMs).not.toBeNull()
    expect(Math.round(p.posicao) % NUMEROS_NO_DISCO).toBe(p.combinacao[0])
    const parado = avancar(p, CONFIG_DO_COFRE.normal.janelaMs + 10)
    expect(parado.eventos).toContain('escapou')
  })

  it('msAteOClique diz quanto falta, com o motor, até o próximo clique', () => {
    const p = segurar(criarPartida(cofre(), SEMENTE), 'horario').partida
    const falta = msAteOClique(p)
    expect(falta).not.toBeNull()
    const noClique = andarAte(p, (q) => q.janelaMs !== null)
    expect(noClique.tempoMs).toBeGreaterThanOrEqual((falta ?? 0) - 5)
    expect(noClique.tempoMs).toBeLessThanOrEqual((falta ?? 0) + 5)
  })

  it('depois de abrir nada mais muda', () => {
    let p = criarPartida(cofre('facil'), SEMENTE)
    for (let i = 0; i < 3; i++) p = soltar(ateOClique(p)).partida
    expect(p.fase).toBe('aberta')
    expect(avancar(p, 1_000).partida).toBe(p)
    expect(segurar(p, sentidoDaVez(p)).partida).toBe(p)
  })
})

/** Quantos números separam a marca do número `alvo`, pelo caminho mais curto. */
const distancia = (posicao: number, alvo: number): number => {
  const d = (((posicao - alvo) % NUMEROS_NO_DISCO) + NUMEROS_NO_DISCO) % NUMEROS_NO_DISCO
  return Math.min(d, NUMEROS_NO_DISCO - d)
}

describe('cofre de disco: quantos números e o clique opcional (pedido de 21/12/2026)', () => {
  it('sem o clique nada avisa o número: parar nele encaixa, parar longe gasta folga; o mestre escolhe 2 ou 3 números, e a combinação escrita manda', () => {
    const cego: Fechadura = { tipo: 'cofre', dificuldade: 'normal', clique: false, combinacao: [12, 31, 7] }
    const p0 = criarPartida(cego, SEMENTE)
    expect(p0.clica).toBe(false)
    expect(p0.combinacao).toEqual([12, 31, 7])

    // 1. Segurando uma volta e meia: a roda pega, mas nada clica, nada abre janela, nada escapa.
    let girando = segurar(p0, 'horario').partida
    const eventos: string[] = []
    while (girando.giroTotal < EMBALO + NUMEROS_NO_DISCO + 1 && !terminou(girando)) {
      const passo = avancar(girando, 5)
      girando = passo.partida
      eventos.push(...passo.eventos)
    }
    expect(eventos).toContain('pegou')
    expect(eventos).not.toContain('clique')
    expect(eventos).not.toContain('escapou')
    expect(girando.janelaMs).toBeNull()
    expect(girando.escapadas).toBe(0)
    // O motor anda mais devagar sem o clique.
    const cemMs = avancar(segurar(p0, 'horario').partida, 100).partida
    expect(cemMs.giroTotal).toBeCloseTo(CONFIG_DO_COFRE.normal.velocidadeSemClique * 0.1, 6)

    // 2. Soltar antes de a roda pegar não custa nada.
    const cedo = soltar(cemMs)
    expect(cedo.eventos).toEqual(['soltou'])
    expect(cedo.partida.escapadas).toBe(0)

    // 3. Soltar com a roda pega longe do número: errou, gasta uma folga, não encaixa e a roda solta.
    const longe = andarAte(segurar(p0, 'horario').partida, (q) => q.embalo >= EMBALO && distancia(q.posicao, 12) > 3)
    const errou = soltar(longe)
    expect(errou.eventos).toEqual(['errou'])
    expect(errou.partida.escapadas).toBe(1)
    expect(errou.partida.atual).toBe(0)
    expect(errou.partida.embalo).toBe(0)

    // 4. Parar no número encaixa e assenta o disco nele.
    const noNumero = andarAte(segurar(errou.partida, 'horario').partida, (q) => q.embalo >= EMBALO && distancia(q.posicao, 12) <= 0.2)
    const encaixou = soltar(noNumero)
    expect(encaixou.eventos).toEqual(['encaixou'])
    expect(encaixou.partida.atual).toBe(1)
    expect(encaixou.partida.posicao).toBe(12)
    const continuo = (q: PartidaDoCofre) => (((q.inicio + q.giroTotal) % NUMEROS_NO_DISCO) + NUMEROS_NO_DISCO) % NUMEROS_NO_DISCO
    expect(continuo(encaixou.partida)).toBeCloseTo(12, 6)

    // 5. O segundo erro no Normal (2 folgas) trava.
    const longeDe31 = andarAte(segurar(encaixou.partida, 'anti').partida, (q) => q.embalo >= EMBALO && distancia(q.posicao, 31) > 3)
    const travou = soltar(longeDe31)
    expect(travou.eventos).toEqual(['errou', 'falhou'])
    expect(travou.partida.fase).toBe('falhou')
    expect(travou.partida.motivo).toBe('escapadas')

    // 6. A ficha atenta alarga a margem no número, não a janela.
    expect(criarPartida(cego, SEMENTE, { alargar: 0.25 }).config.tolerancia).toBeCloseTo(CONFIG_DO_COFRE.normal.tolerancia * 1.25, 9)

    // 7. Quantos números: o sorteio corta para 2 ou 3, e o disco começa no mesmo lugar; a combinação escrita manda no tamanho.
    const dificil = criarPartida(cofre('dificil'), SEMENTE)
    const dois = criarPartida({ tipo: 'cofre', dificuldade: 'dificil', numerosDoCofre: 2 }, SEMENTE)
    expect(dois.combinacao).toEqual(dificil.combinacao.slice(0, 2))
    expect(dois.config.numeros).toBe(2)
    expect(dois.posicao).toBe(dificil.posicao)
    expect(criarPartida({ tipo: 'cofre', dificuldade: 'normal', numerosDoCofre: 3 }, SEMENTE).combinacao).toHaveLength(3)
    expect(criarPartida({ tipo: 'cofre', dificuldade: 'normal', numerosDoCofre: 2, combinacao: [5, 17, 30, 2] }, SEMENTE).combinacao).toEqual([5, 17, 30, 2])
    // Sem a combinação do mestre o "sem clique" não vale: a sorteada muda a cada tentativa e ninguém pode dar a dica.
    expect(criarPartida({ tipo: 'cofre', dificuldade: 'normal', clique: false }, SEMENTE).clica).toBe(true)
  })

  /**
   * As metas sem o clique, escritas antes de codar o robô (docs/planos/fechadura-cofre-cego/PLANO.md, "(d)"):
   * com a dica, as mesmas do jogo de hoje (Fácil 90-100% em 45 s, Normal 60-80% em 60 s, Difícil 25-45% em
   * 90 s); sem a dica (às cegas), no máximo 2%. 200 partidas, semente 3011. Com o clique, as metas de sempre
   * continuam no bloco do robô abaixo.
   */
  const METAS_SEM_CLIQUE_COM_A_DICA = METAS_COM_RELOGIO
  const TETO_SEM_CLIQUE_SEM_A_DICA = 0.02
  /** A porta sem clique de cada partida: a combinação do mestre muda com a semente, no tamanho da dificuldade. */
  const cofreSemClique = (dificuldade: DificuldadeDaFechadura, semente: number): Fechadura => {
    const sortear = geradorDaSemente(semente * 7919 + 17)
    const combinacao = Array.from({ length: CONFIG_DO_COFRE[dificuldade].numeros }, () => Math.floor(sortear() * NUMEROS_NO_DISCO))
    return { tipo: 'cofre', dificuldade, clique: false, combinacao }
  }

  it('sem o clique, o robô que leu a dica bate a meta de cada dificuldade, e o que joga às cegas quase nunca abre', () => {
    const fora: string[] = []
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      const { ateS, taxaMin, taxaMax } = METAS_SEM_CLIQUE_COM_A_DICA[dificuldade]
      const comADica = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente, semente) => jogarCofre(cofreSemClique(dificuldade, semente), gente)), ateS)
      if (comADica.taxa < taxaMin || comADica.taxa > taxaMax) fora.push(`com a dica, ${dificuldade}: abriu ${Math.round(comADica.taxa * 100)}% (meta ${taxaMin * 100}% a ${taxaMax * 100}% em ${ateS} s)`)
      const asCegas = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente, semente) => jogarCofre(cofreSemClique(dificuldade, semente), gente, { semDica: true })), ateS)
      if (asCegas.taxa > TETO_SEM_CLIQUE_SEM_A_DICA) fora.push(`às cegas, ${dificuldade}: abriu ${Math.round(asCegas.taxa * 100)}% (teto ${TETO_SEM_CLIQUE_SEM_A_DICA * 100}%)`)
    }
    expect(fora).toEqual([])
  })
})

describe('cofre de disco: o robô que joga como gente (camada 1)', () => {
  it('é o robô do registro', () => {
    expect(ROBO).toBe(jogarCofre)
  })

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: bate a meta do plano`, () => {
      const metas = METAS
      if (metas === null) throw new Error('o Cofre tem relógio: as metas não podem ser null')
      const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarCofre(cofre(dificuldade), gente)), metas[dificuldade].ateS)
      const conferido = confereMeta(resumo, dificuldade)
      expect(conferido.ok, conferido.texto).toBe(true)
    })
  }

  it('a mesma semente dá a mesma partida', () => {
    const a = amostrarPartida(cofre(), SEMENTE)
    const b = amostrarPartida(cofre(), SEMENTE)
    expect(b.resultado).toEqual(a.resultado)
    expect(b.amostras).toEqual(a.amostras)
  })
})

describe('cofre de disco: o gráfico do estado a cada 0,1 s (camada 2)', () => {
  const PARTIDAS = 30
  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: as propriedades valem em ${PARTIDAS} partidas`, () => {
      const config = CONFIG_DO_COFRE[dificuldade]
      for (let i = 0; i < PARTIDAS; i++) {
        const { amostras, partida } = amostrarPartida(cofre(dificuldade), SEMENTE + i)
        expect(amostras.length).toBeGreaterThan(0)
        amostras.forEach((a, k) => {
          // 1. o tempo anda de 0,1 em 0,1 s e nunca passa do relógio
          expect(a.t).toBeCloseTo(k * 0.1, 6)
          expect(a.t * 1000).toBeLessThanOrEqual(config.limiteMs)
          // 2. o disco mora entre 0 e 40
          expect(a.posicao >= 0 && a.posicao < NUMEROS_NO_DISCO).toBe(true)
          // 3. a janela aberta nunca dura mais que a da dificuldade, e só abre com a roda pega
          if (a.janelaMs !== null) {
            expect(a.janelaMs).toBeLessThanOrEqual(config.janelaMs)
            expect(a.embalo).toBeGreaterThanOrEqual(EMBALO)
          }
          // 4. folga gasta não volta e não passa do máximo
          expect(a.escapadas).toBeLessThanOrEqual(config.escapadasMax)
          if (k === 0) return
          const antes = amostras[k - 1]
          expect(a.escapadas).toBeGreaterThanOrEqual(antes.escapadas)
          // 5. número encaixado não desencaixa
          expect(a.atual).toBeGreaterThanOrEqual(antes.atual)
          // 6. o disco só gira no sentido da vez (a catraca), e nunca mais rápido que o motor
          if (a.atual === antes.atual) {
            const delta = a.giroTotal - antes.giroTotal
            const sinal = a.sentido === 'horario' ? 1 : -1
            expect(delta * sinal).toBeGreaterThanOrEqual(-1e-9)
            expect(Math.abs(delta)).toBeLessThanOrEqual(VELOCIDADE * 0.1 + 1e-9)
          }
          // 7. sem segurar, o disco fica parado
          if (antes.segurando === null && a.segurando === null && a.toques === antes.toques) expect(a.giroTotal).toBe(antes.giroTotal)
        })
        // 8. o fim bate com o placar: abriu = todos os números; falhou = sem folga ou sem tempo
        if (partida.fase === 'aberta') expect(partida.atual).toBe(config.numeros)
        if (partida.fase === 'falhou') expect(partida.escapadas >= config.escapadasMax || partida.tempoMs >= config.limiteMs).toBe(true)
      }
    })
  }
})

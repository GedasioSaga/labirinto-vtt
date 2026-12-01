import { describe, expect, it } from 'vitest'
import { fechaduraPadrao } from '../../lib/fechaduras/fechadura'
import { jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, SENHA_MAX, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import {
  apagar,
  avancar,
  CONFIG_DA_SENHA,
  confirmar,
  criarPartida,
  limpar,
  METAS_COM_TRAVA,
  METAS_DA_SENHA,
  META_DAS_LETRAS,
  NEGADO_MS,
  responder,
  simularOHost,
  teclar,
  trocarModo,
  TRAVA_DA_PROVA,
  visorDe,
  type PartidaDaSenha,
} from './logica'
import { amostrarPartida, jogarSenha } from './robo'

/**
 * SENHA, A PORTA DE TECNOLOGIA (docs/design/fechaduras/PLANO.md, tipo 3).
 * As metas (logica.ts) foram escritas antes do código; o robô joga como gente
 * (reação ~250 ms, erro de digitação, semente fixa 3011).
 */
const SEMENTE = 3011

function porta(dificuldade: DificuldadeDaFechadura, extra: Partial<Fechadura> = {}): Fechadura {
  return { ...fechaduraPadrao('senha'), dificuldade, ...extra }
}

function digitar(p: PartidaDaSenha, texto: string): PartidaDaSenha {
  return [...texto].reduce((q, c) => teclar(q, c).partida, p)
}

function entradaDe(p: PartidaDaSenha): string {
  return p.entrada
}

describe('Senha: a regra', () => {
  it('a senha certa sempre abre e a errada nunca, sem diferença de maiúscula', () => {
    const f = porta('normal', { senha: 'AB12' })
    expect(simularOHost(f, 'ab12').resposta).toBe('aberta')
    expect(simularOHost(f, 'AB12').resposta).toBe('aberta')
    expect(simularOHost(f, 'AB13').resposta).toBe('negado')
    expect(simularOHost(f, 'AB12X').resposta).toBe('negado')
    expect(simularOHost(f, 'AB1').resposta).toBe('negado')
    const { senha: _semSenha, ...semSenha } = f
    expect(simularOHost(semSenha, 'AB12').resposta, 'porta sem senha gravada nunca abre').toBe('negado')
  })

  it('o visor aceita só letras e números, em maiúscula, até SENHA_MAX', () => {
    let p = digitar(criarPartida(porta('normal')), 'a1-é ?')
    expect(entradaDe(p)).toBe('A1')
    p = digitar(p, '1234567890123')
    expect(entradaDe(p)).toHaveLength(SENHA_MAX)
    const cheio = teclar(p, '9')
    expect(cheio.partida.entrada).toHaveLength(SENHA_MAX)
    expect(cheio.eventos).toContain('cheio')
  })

  it('confirmar manda a entrada e esvazia o visor; o negado conta um erro, mostra NEGADO e volta a digitar', () => {
    const p = digitar(criarPartida(porta('normal')), '12')
    const enviado = confirmar(p)
    expect(enviado.tentativa).toBe('12')
    expect(enviado.partida.fase).toBe('conferindo')
    expect(enviado.partida.entrada).toBe('')
    expect(visorDe(enviado.partida)).toEqual({ tipo: 'mensagem', mensagem: 'conferindo' })
    // Enquanto confere, nada entra no visor.
    expect(teclar(enviado.partida, '3').partida.entrada).toBe('')
    const negado = responder(enviado.partida, 'negado').partida
    expect(negado.fase).toBe('negado')
    expect(negado.erros).toBe(1)
    expect(visorDe(negado)).toEqual({ tipo: 'mensagem', mensagem: 'negado' })
    expect(avancar(negado, NEGADO_MS - 1).partida.fase).toBe('negado')
    expect(avancar(negado, NEGADO_MS).partida.fase).toBe('digitando')
    // Digitar durante o NEGADO começa uma entrada nova na hora.
    const novo = teclar(negado, '5').partida
    expect(novo.fase).toBe('digitando')
    expect(novo.entrada).toBe('5')
  })

  it('confirmar sem nada digitado não manda nada', () => {
    const vazio = confirmar(criarPartida(porta('normal')))
    expect(vazio.tentativa).toBeNull()
    expect(vazio.partida.fase).toBe('digitando')
    expect(vazio.partida.passos).toBe(0)
  })

  it('Fácil mostra a tecla por um instante e depois só o ponto; Normal e Difícil, só pontos', () => {
    const revela = CONFIG_DA_SENHA.facil.revelaMs
    expect(revela).toBeGreaterThan(0)
    const facil = digitar(criarPartida(porta('facil')), '47')
    expect(visorDe(facil)).toEqual({ tipo: 'entrada', simbolos: ['•', '7'] })
    expect(visorDe(avancar(facil, revela).partida)).toEqual({ tipo: 'entrada', simbolos: ['•', '•'] })
    expect(avancar(facil, revela).eventos).toContain('escondeu')
    for (const dificuldade of ['normal', 'dificil'] as const) {
      expect(CONFIG_DA_SENHA[dificuldade].revelaMs).toBe(0)
      expect(visorDe(digitar(criarPartida(porta(dificuldade)), '47'))).toEqual({ tipo: 'entrada', simbolos: ['•', '•'] })
    }
  })

  it('Fácil e Normal apagam uma tecla; Difícil não tem a tecla de apagar: só Limpar apaga tudo', () => {
    for (const dificuldade of ['facil', 'normal'] as const) {
      const p = apagar(digitar(criarPartida(porta(dificuldade)), '123'))
      expect(p.partida.entrada).toBe('12')
      expect(p.eventos).toContain('apagou')
    }
    const dificil = digitar(criarPartida(porta('dificil')), '123')
    expect(CONFIG_DA_SENHA.dificil.apagaUm).toBe(false)
    expect(apagar(dificil).partida.entrada).toBe('123')
    const limpo = limpar(dificil)
    expect(limpo.partida.entrada).toBe('')
    expect(limpo.eventos).toContain('limpou')
  })

  it('Difícil: o teclado esquece a entrada depois de um tempo parado; Fácil e Normal nunca', () => {
    const esquece = CONFIG_DA_SENHA.dificil.esqueceMs
    expect(esquece).not.toBeNull()
    const dificil = digitar(criarPartida(porta('dificil')), '12')
    expect(avancar(dificil, (esquece ?? 0) - 1).partida.entrada).toBe('12')
    const esqueceu = avancar(dificil, esquece ?? 0)
    expect(esqueceu.partida.entrada).toBe('')
    expect(esqueceu.eventos).toContain('esqueceu')
    for (const dificuldade of ['facil', 'normal'] as const) {
      expect(CONFIG_DA_SENHA[dificuldade].esqueceMs).toBeNull()
      expect(avancar(digitar(criarPartida(porta(dificuldade)), '12'), 60_000).partida.entrada).toBe('12')
    }
  })

  it('trocar o teclado (123/ABC) conta um passo e não mexe na entrada nem conta como tecla', () => {
    const p = digitar(criarPartida(porta('normal')), '1')
    const letras = trocarModo(p, 'letras').partida
    expect(letras.modo).toBe('letras')
    expect(letras.entrada).toBe('1')
    expect(letras.passos).toBe(p.passos + 1)
    expect(trocarModo(letras, 'letras').partida).toBe(letras)
  })

  it('a trava: depois de N erros o host trava, e a partida acaba sem abrir', () => {
    let f = porta('normal', { senha: '1234', travaApos: 2 })
    const primeira = simularOHost(f, '0000')
    expect(primeira.resposta).toBe('negado')
    f = primeira.fechadura
    const segunda = simularOHost(f, '0000')
    expect(segunda.resposta).toBe('travada')
    const p = responder(confirmar(digitar(criarPartida(f), '0000')).partida, 'travada').partida
    expect(p.fase).toBe('travada')
    expect(visorDe(p)).toEqual({ tipo: 'mensagem', mensagem: 'travada' })
    expect(teclar(p, '1').partida).toBe(p)
  })
})

describe('Senha: o robô que joga como gente (camada 1)', () => {
  const resumos = Object.fromEntries(
    DIFICULDADES_DA_FECHADURA.map((dificuldade) => [dificuldade, resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(porta(dificuldade), gente)), Infinity)]),
  ) as Record<DificuldadeDaFechadura, ReturnType<typeof resumirPartidas>>

  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: a senha certa abre, com erros e passos dentro da meta`, () => {
      const resumo = resumos[dificuldade]
      const meta = METAS_DA_SENHA[dificuldade]
      const texto = JSON.stringify({ dificuldade, resumo, meta })
      expect(resumo.taxa, texto).toBeGreaterThanOrEqual(meta.abreMin)
      expect(resumo.errosMedios, texto).toBeGreaterThanOrEqual(meta.errosMin)
      expect(resumo.errosMedios, texto).toBeLessThanOrEqual(meta.errosMax)
      expect(resumo.passosMedios, texto).toBeLessThanOrEqual(meta.passosMax)
    })
  }

  it('Difícil custa mais passos que Normal, e Normal mais erros que Fácil', () => {
    expect(resumos.dificil.passosMedios).toBeGreaterThan(resumos.normal.passosMedios)
    expect(resumos.normal.errosMedios).toBeGreaterThan(resumos.facil.errosMedios)
  })

  it(`com a trava de ${TRAVA_DA_PROVA} erros, o robô ainda abre quase sempre`, () => {
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(porta(dificuldade, { travaApos: TRAVA_DA_PROVA }), gente)), Infinity)
      expect(resumo.taxa, `${dificuldade}: ${JSON.stringify(resumo)}`).toBeGreaterThanOrEqual(METAS_COM_TRAVA[dificuldade])
    }
  })

  it('a senha errada nunca abre: sem trava a pessoa desiste; com trava, trava no erro N', () => {
    for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
      const semTrava = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(porta(dificuldade), gente, { lembra: '9999' }))
      expect(semTrava.every((p) => !p.venceu)).toBe(true)
      const comTrava = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(porta(dificuldade, { travaApos: TRAVA_DA_PROVA }), gente, { lembra: '9999' }))
      expect(comTrava.every((p) => !p.venceu && p.erros === TRAVA_DA_PROVA)).toBe(true)
    }
  })

  it('senha com letras: troca o teclado para ABC e abre', () => {
    const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(porta('normal', { senha: 'PORTA7' }), gente)), Infinity)
    expect(resumo.taxa).toBeGreaterThanOrEqual(META_DAS_LETRAS.abreMin)
    expect(resumo.passosMedios, JSON.stringify(resumo)).toBeLessThanOrEqual(META_DAS_LETRAS.passosMax)
  })
})

describe('Senha: o gráfico do estado a cada 0,1 s, sem tela (camada 2)', () => {
  for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
    it(`${dificuldade}: as propriedades valem em 30 partidas`, () => {
      const config = CONFIG_DA_SENHA[dificuldade]
      for (let s = 0; s < 30; s++) {
        const { amostras, resultado } = amostrarPartida(porta(dificuldade), SEMENTE + s)
        expect(amostras.length).toBeGreaterThan(5)
        let abriu = false
        for (let k = 0; k < amostras.length; k++) {
          const a = amostras[k]
          expect(a.t).toBeCloseTo(k * 0.1, 6)
          expect(a.tamanho).toBeLessThanOrEqual(SENHA_MAX)
          if (k > 0) {
            expect(a.erros, 'o erro contado não volta').toBeGreaterThanOrEqual(amostras[k - 1].erros)
            expect(a.passos, 'o passo dado não volta').toBeGreaterThanOrEqual(amostras[k - 1].passos)
          }
          if (abriu) expect(a.fase, 'a porta aberta não fecha').toBe('aberta')
          if (a.fase === 'aberta') abriu = true
          if (a.fase === 'negado' || a.fase === 'conferindo') expect(a.tamanho, 'NEGADO e conferindo esvaziam o visor').toBe(0)
          if (a.revelado) expect(a.ociosoMs, 'só o Fácil mostra a tecla, e só por um instante').toBeLessThan(config.revelaMs)
          if (config.esqueceMs !== null && a.fase === 'digitando') expect(a.tamanho === 0 || a.ociosoMs < config.esqueceMs + 100, 'o Difícil esquece depois de parado').toBe(true)
        }
        expect(abriu).toBe(resultado.venceu)
      }
    })
  }
})

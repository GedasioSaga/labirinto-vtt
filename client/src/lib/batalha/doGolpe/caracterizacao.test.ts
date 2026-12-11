// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `golpe.ts` (Fase 3 do plano de arrumação). Prende, antes de mover código
 * para esta pasta, o que a fachada exporta e o que o golpe faz com as fichas REAIS dos testkits das
 * fatias B a F: cada técnica e o Atacar de cada ficha contra a seguinte passam por `podeAgir`,
 * `lancarGolpe`, a mira, a reação no alvo e o texto do registro. Mudou a digital = mudou regra, texto
 * ou export: o corte não pode mudar nada.
 */
import { describe, expect, it, vi } from 'vitest'

// Ids de carta, selo e ficha saem do randomUUID: com o contador, a mesma rodada dá a mesma digital.
vi.hoisted(() => {
  let contador = 0
  vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(() => `00000000-0000-4000-8000-${String(contador++).padStart(12, '0')}`)
})

import type { CartaoDaFicha, Personagem } from '../../personagem'
import type { PedidoDeAcao } from '../combate'
import { jimboy, may, sistema } from '../fichasDaFatiaB.testkit'
import { aira, alexei } from '../fichasDaFatiaC.testkit'
import { guilherme, vagnCom } from '../fichasDaFatiaD.testkit'
import { outroOgro, ryokoCom, vincentArmado, vincentCom } from '../fichasDaFatiaE.testkit'
import { harveyCom, siegCom } from '../fichasDaFatiaF.testkit'
import * as G from '../golpe'
import { novaCarta, type TurnosDaCena } from '../turnos'

const IDS = { golpe: 'golpe_1', linha: 'linha_1' }

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function seguro(f: () => unknown): string {
  try {
    return JSON.stringify(f()) ?? 'undefined'
  } catch (e) {
    return 'lançou: ' + String(e)
  }
}

/** `quem` na vez dele, contra `alvo` (o mesmo contexto dos testes da fatia E). */
function contexto(quem: Personagem, alvo: Personagem): G.ContextoDoGolpe {
  const carta = novaCarta('tok_quem', quem.id, quem.nome)
  const outra = novaCarta('tok_alvo', alvo.id, alvo.nome)
  const turnos: TurnosDaCena = { cartas: [carta, outra], vez: carta.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }
  return {
    turnos,
    carta,
    personagem: quem,
    sistema,
    regras: null,
    autor: { tipo: 'mestre' },
    personagens: [quem, alvo],
    personagemDoToken: (tokenId) => (tokenId === 'tok_quem' ? quem.id : tokenId === 'tok_alvo' ? alvo.id : undefined),
  }
}

const nomeDoToken = (tokenId: string): string => (tokenId === 'tok_quem' ? 'Quem' : 'Alvo')

function cartoesDe(personagem: Personagem): CartaoDaFicha[] {
  const todos: CartaoDaFicha[] = []
  const juntar = (cartao: CartaoDaFicha): void => {
    todos.push(cartao)
    cartao.subcartoes.forEach(juntar)
  }
  Object.values(personagem.abas).flat().forEach(juntar)
  return todos
}

/** Tudo o que o golpe devolve para um pedido: o portão, o lançado e o que vem depois no alvo. */
function linhaDoPedido(ctx: G.ContextoDoGolpe, pedido: PedidoDeAcao): string {
  const partes = [seguro(() => G.podeAgir(ctx, pedido)), seguro(() => G.portaoDoPedido(ctx, pedido))]
  let lancado: G.GolpeLancado | null = null
  try {
    lancado = G.lancarGolpe(ctx, pedido, IDS)
    partes.push(JSON.stringify(lancado))
  } catch (e) {
    partes.push('lançou: ' + String(e))
  }
  if (lancado !== null && lancado.golpe !== null) {
    const golpe = lancado.golpe
    const doLancado = lancado
    partes.push(seguro(() => G.textoDoGolpe(golpe, nomeDoToken)), seguro(() => G.golpePendente(golpe)), seguro(() => G.partesSeguintes(doLancado)))
    const alvo = golpe.alvos[0]
    if (alvo !== undefined) {
      const rolado = G.rolarReacao(golpe, alvo.tokenId, 3, 12)
      partes.push(seguro(() => rolado), seguro(() => G.textoDoGolpe(rolado, nomeDoToken)))
      for (const saida of ['cheio', 'metade', 'esquiva', 'contra', 'critico'] as const) {
        const resolvido = G.resolverAlvo(rolado, alvo.tokenId, saida)
        const doAlvo = resolvido.alvos[0]
        partes.push(seguro(() => G.textoDoGolpe(resolvido, nomeDoToken)), seguro(() => (doAlvo === undefined ? null : G.textoDaReacaoComTecnica(doAlvo, nomeDoToken))))
      }
      partes.push(seguro(() => G.textoDoGolpe(G.passarSemDano(golpe, alvo.tokenId), nomeDoToken)))
    }
  }
  return partes.join('|')
}

describe('corte de golpe.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo', () => {
    const superficie = Object.entries(G)
      .map(([k, v]) => `${k}:${typeof v}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "2c0374f5",
        "quantos": 32,
      }
    `)
  })

  it('cada técnica e o Atacar das fichas reais dão o mesmo golpe, a mesma mira e o mesmo texto', () => {
    const fichas = [jimboy, may, aira, alexei, vagnCom(), guilherme, ryokoCom(), outroOgro(), vincentCom(), vincentArmado(), harveyCom(), siegCom()]
    const linhas: string[] = []
    fichas.forEach((quem, i) => {
      const ctx = contexto(quem, fichas[(i + 1) % fichas.length])
      linhas.push(seguro(() => G.acoesDaCarta(ctx)), seguro(() => G.danoSugeridoDoAtaque(quem, sistema, null)))
      linhas.push(seguro(() => G.alcanceDaMira(ctx, { tipo: 'atacar', armaId: null })))
      linhas.push(linhaDoPedido(ctx, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: 'tok_alvo', dano: 50 }], surpresa: false, perfurante: false }))
      for (const cartao of cartoesDe(quem)) {
        linhas.push(cartao.id, seguro(() => G.alcanceDaMira(ctx, { tipo: 'habilidade', cartaoId: cartao.id })), seguro(() => G.tiposDaCausaDoCartao(cartao)))
        linhas.push(linhaDoPedido(ctx, { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: [{ tokenId: 'tok_alvo', dano: 50 }], surpresa: false, perfurante: false, custo: null, acao: null }))
      }
    })
    const soltas = [G.textoDaRolagem(12, 3, 15), G.textoDaRolagem(1, -2, -1, { modo: 'vantagem', outro: 9 }), G.motivoDoAlvoDePe('Alvo'), G.motivoDoTetoDaArma({ nome: 'Pá', alvos: 1 }, 2)]
    expect({ linhas: linhas.length, digital: digital([...linhas, ...soltas].join('\n')) }).toMatchInlineSnapshot(`
      {
        "digital": "009ad07f",
        "linhas": 320,
      }
    `)
  })
})

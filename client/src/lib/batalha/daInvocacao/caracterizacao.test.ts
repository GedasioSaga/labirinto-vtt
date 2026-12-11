// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `invocacao.ts` (Fase 3 do plano de arrumação). Prende, antes de mover
 * código para esta pasta, o que a fachada exporta em tempo de execução (nome, tipo e valor de cada
 * constante) e o que "quem está em campo" (contas, Ultra, nome numerado, temporários) e a carta do
 * bando (bandos em dia, erguidos, bandos vazios, ações do invocado) devolvem, com e sem os campos
 * opcionais dos turnos. Mudou a digital = mudou constante, função ou export: o corte não pode mudar nada.
 */
import { describe, expect, it } from 'vitest'
import { novoPersonagem, type Personagem } from '../../personagem'
import { SISTEMA_ONE_PIECE } from '../../sistemaOnePiece'
import type { InvocacaoPendente, InvocadoNaBatalha, SeloDaBatalha } from '../combate'
import * as I from '../invocacao'
import { turnosVazios, type CartaDaOrdem, type TurnosDaCena } from '../turnos'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function invocado(tokenId: string, dono: string, nome: string, extra: Partial<InvocadoNaBatalha> = {}): InvocadoNaBatalha {
  return { tokenId, personagemId: `p_${tokenId}`, donoTokenId: `tok_${dono}`, donoPersonagemId: dono, cartaoId: 'cart_lobo', opcao: 'comuns', ultra: false, nome, blocos: 3, dano: 30, pedidoId: `ped_${tokenId}`, linhaDoPedido: 'l1', linhaId: 'l2', ...extra }
}

function pendente(id: string, dono: string, extra: Partial<InvocacaoPendente> = {}): InvocacaoPendente {
  return { id, linhaId: `linha_${id}`, rodada: 1, autor: { tipo: 'mestre' }, donoTokenId: `tok_${dono}`, donoPersonagemId: dono, cartaoId: 'cart_lobo', opcao: 'comuns', rotulo: 'Lobos', ultra: false, nome: 'Lobo', numeros: null, sugeridos: true, imagem: null, ...extra }
}

const carta = (id: string, dono: string): CartaDaOrdem => ({ id, tokenId: `tok_${dono}`, personagemId: dono })

const INVOCADOS: InvocadoNaBatalha[] = [
  invocado('lobo1', 'ryoko', 'Lobo 1'),
  invocado('lobo3', 'ryoko', 'Lobo 3'),
  invocado('ultra', 'ryoko', 'Ultra Lobo', { ultra: true, opcao: 'ultra' }),
  invocado('lobo_k', 'kaito', 'Lobo', { cartaoId: 'cart_outro' }),
  invocado('ultra_k', 'kaito', 'Ultra Lobo', { ultra: true, tiraComuns: false, cartaoId: 'cart_outro' }),
]
const PENDENTES: InvocacaoPendente[] = [pendente('pend1', 'ryoko'), pendente('pend2', 'ryoko', { ultra: true, opcao: 'ultra' }), pendente('pend3', 'kaito', { tiraComuns: false, ultra: true })]

const CHEIO: TurnosDaCena = { ...turnosVazios(), cartas: [carta('c_ryoko', 'ryoko'), carta('c_kaito', 'kaito')], vez: 'c_ryoko', invocados: INVOCADOS, invocacoes: PENDENTES }
const VAZIO: TurnosDaCena = turnosVazios()

describe('corte de invocacao.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo e com o mesmo valor', () => {
    const superficie = Object.entries(I)
      .map(([k, v]) => `${k}:${typeof v}:${typeof v === 'function' ? v.length : JSON.stringify(v)}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "be06aa90",
        "quantos": 36,
      }
    `)
  })

  it('quem está em campo devolve o mesmo (com e sem invocados e pendentes)', () => {
    const temporario: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Lobo'), id: 'p_tmp', combate: { forca: 1, invocadoPor: 'ryoko', invocadoNaCena: 'cena_1' } }
    const outro: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Outro'), id: 'p_outro', combate: { forca: 1, invocadoNaCena: 'cena_2' } }
    const comum: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Comum'), id: 'p_comum' }
    const saidas = [CHEIO, VAZIO].map((turnos) => ({
      doToken: [I.invocadoDoToken(turnos, 'lobo3'), I.invocadoDoToken(turnos, 'nada')],
      eh: [I.ehInvocado(turnos, 'ultra'), I.ehInvocado(turnos, 'tok_ryoko')],
      pendencia: [I.pendenciaPorId(turnos, 'pend2')?.id ?? null, I.pendenciaPorId(turnos, 'nada')],
      quantos: [I.quantosNoCampo(turnos, 'ryoko', 'cart_lobo', 'comuns'), I.quantosNoCampo(turnos, 'ryoko', 'cart_lobo', 'ultra'), I.quantosNoCampo(turnos, 'kaito', 'cart_outro', 'comuns')],
      saem: PENDENTES.map((p) => I.comunsQueSaem(turnos, p).map((i) => i.tokenId)),
      ultra: [...PENDENTES, pendente('pend4', 'kaito', { cartaoId: 'cart_outro' })].map((p) => I.ultraEmCampo(turnos, p)),
      nomes: [
        I.nomeNumerado(turnos, { ultra: false, donoTokenId: 'tok_ryoko' }, 'Lobo'),
        I.nomeNumerado(turnos, { ultra: true, donoTokenId: 'tok_ryoko' }, 'Ultra Lobo'),
        I.nomeNumerado(turnos, { ultra: true, donoTokenId: 'tok_ryoko' }, 'Rei Lobo'),
        I.nomeNumerado(turnos, { ultra: false, donoTokenId: 'tok_kaito' }, 'Lobo'),
        I.nomeNumerado(turnos, { ultra: false, donoTokenId: 'tok_ryoko' }, 'Um nome comprido demais para caber no teto do invocado'),
      ],
    }))
    const temporarios = I.temporariosDaCena([temporario, outro, comum], 'cena_1').map((p) => p.id)
    const texto = JSON.stringify({ saidas, temporarios, motivo: I.MOTIVO_DO_COMUM_COM_O_ULTRA })
    expect({ tamanho: texto.length, digital: digital(texto) }).toMatchInlineSnapshot(`
      {
        "digital": "9bfa76e8",
        "tamanho": 811,
      }
    `)
    expect(saidas[0]?.nomes).toMatchInlineSnapshot(`
      [
        "Lobo 2",
        "Ultra Lobo 1",
        "Rei Lobo",
        "Lobo 1",
        "Um nome comprido demais para caber n 1",
      ]
    `)
  })

  it('a carta do bando devolve o mesmo (bandos em dia, erguidos, bandos vazios, ações do invocado)', () => {
    const velho: CartaDaOrdem = { id: I.idDoBando('tok_sumiu'), tokenId: I.idDoBando('tok_sumiu'), personagemId: null, nome: 'Bando de Sumiu', bando: { donoTokenId: 'tok_sumiu' } }
    const comVez: CartaDaOrdem = { id: I.idDoBando('tok_davez'), tokenId: I.idDoBando('tok_davez'), personagemId: null, bando: { donoTokenId: 'tok_davez' } }
    const semDono = invocado('orfao', 'semcarta', 'Órfão')
    const antes: TurnosDaCena = { ...CHEIO, cartas: [carta('c_ryoko', 'ryoko'), velho, comVez, carta('c_kaito', 'kaito'), carta('c_kaito2', 'kaito')], vez: comVez.id, invocados: [...INVOCADOS, semDono] }
    const emDia = I.comBandosEmDia(antes, (dono) => `Bando de ${dono}`)
    const andou = { ...emDia, vez: 'c_kaito' }
    const vazios = I.semBandosVazios(andou, antes.cartas)
    const erguido: SeloDaBatalha = { id: 'selo_erguido', tokenId: 'tok_kaito', nome: 'Erguido', turnos: null, total: null, posPor: 'ryoko', erguido: { blocos: 4 } }
    const comErguido = I.comBandosEmDia({ ...turnosVazios(), cartas: [carta('c_ryoko', 'ryoko'), carta('c_kaito', 'kaito')], vez: 'c_ryoko', selos: [erguido] }, () => 'Bando')
    const semSelo = I.comErguidosEmDia({ ...comErguido, selos: [] })
    const bando = emDia.cartas.find((c) => c.bando?.donoTokenId === 'tok_ryoko')
    const gastos = { ...emDia.gastos, [I.chaveDoGastoDoInvocado(bando?.id ?? '', 'lobo1')]: { simples: 1, movimento: 0, bonus: 0, blocos: 2 } }
    const saidas = {
      emDia: emDia.cartas,
      mesmo: I.comBandosEmDia(VAZIO, () => 'x') === VAZIO,
      vazios: { cartas: vazios.turnos.cartas.map((c) => c.id), removidas: vazios.removidas },
      nadaAVazio: I.semBandosVazios(VAZIO, []).turnos === VAZIO,
      comErguido: { cartas: comErguido.cartas, invocados: comErguido.invocados },
      semSelo: { cartas: semSelo.cartas, invocados: semSelo.invocados },
      membros: [bando === undefined ? [] : I.membrosDoBando(emDia, bando).map((i) => i.tokenId), I.membrosDoBando(emDia, carta('c_ryoko', 'ryoko')), I.membrosDoBando(VAZIO, { bando: { donoTokenId: 'tok_ryoko' } })],
      acoes: [I.acoesDoInvocado({ gastos }, bando?.id ?? '', { tokenId: 'lobo1', blocos: 3 }), I.acoesDoInvocado({ gastos }, bando?.id ?? '', { tokenId: 'lobo3', blocos: 5 })],
    }
    const texto = JSON.stringify(saidas)
    expect({ tamanho: texto.length, digital: digital(texto) }).toMatchInlineSnapshot(`
      {
        "digital": "3658ea7d",
        "tamanho": 2213,
      }
    `)
    expect(emDia.cartas.map((c) => c.id)).toMatchInlineSnapshot(`
      [
        "c_ryoko",
        "bando_tok_ryoko",
        "bando_tok_davez",
        "c_kaito",
        "c_kaito2",
        "bando_tok_kaito",
        "bando_tok_semcarta",
      ]
    `)
  })
})

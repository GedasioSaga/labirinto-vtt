// @vitest-environment node
/**
 * PEDIDOS DO DONO DE 30/11/2026 (o "Agarrão completo", parte 1, e o "Dano e cura" em número): a peça Efeito na vez pelo
 * atributo de QUEM PÔS (Força de quem agarrou x N) e cada linha do Dano e cura em % ou em número. Lê, traduz, diz e o
 * motor conta; a condição gravada antes segue igual. No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from '../batalha/combate'
import { curaComOsSelos, curaFixaDoDanoDosSelos, notaDosSelosNaCura, vezEmNumeros } from '../batalha/condicoes'
import { acrescimosDoDanoCausado, acrescimosDosSelos, danoComAsReducoes, danoComOsAcrescimos, notaDosAcrescimos, reducoesDosSelos } from '../batalha/reducaoDoDano'
import { frasePeca, textoDaFrase } from './frasesDaCondicao'
import { lerPecaDaCondicao } from './leitura'
import { PRAZO_PADRAO, type CondicaoMontada, type PecaDaCondicao } from './modelo'
import { traduzirCondicao } from './traducao'

const TOKEN = 'tok_goblin'

function condicaoCom(pecas: readonly PecaDaCondicao[], pilhas?: number): CondicaoMontada {
  return { id: 'cond_agarrado', nome: 'Agarrado', tipo: 'negativa', pecas, prazo: pilhas === undefined ? PRAZO_PADRAO : { ...PRAZO_PADRAO, deNovo: 'pilha', pilhasMultiplicam: ['vez', 'danoCura'] }, saidas: [] }
}

/** O selo da condição traduzida, no Goblin. */
function seloNoGoblin(pecas: readonly PecaDaCondicao[]): SeloDaBatalha {
  const { nome, regra, regras } = traduzirCondicao(condicaoCom(pecas))
  return { id: 'selo_1', tokenId: TOKEN, nome, total: null, turnos: null, ...(regra === undefined ? {} : { regra }), ...(regras === undefined ? {} : { regras }) }
}

describe('o Dano e cura em número', () => {
  it('a linha em número lê, traduz para os campos em número e diz "+10 de dano por golpe"; a gravada antes segue em %', () => {
    const antiga = lerPecaDaCondicao({ tipo: 'danoCura', recV: 25, curaV: -50 })
    expect(antiga).toEqual({ tipo: 'danoCura', recV: 25, curaV: -50 })
    expect(traduzirCondicao(condicaoCom(antiga === null ? [] : [antiga])).regra).toEqual({ danoRecebido: 25, curaRecebida: -50 })

    const nova = lerPecaDaCondicao({ tipo: 'danoCura', recV: 10, cauV: -5, curaV: 8, cddV: 6, emNumero: { recV: true, cauV: true, curaV: true, cddV: true } })
    expect(nova).not.toBeNull()
    const selo = traduzirCondicao(condicaoCom(nova === null ? [] : [nova]))
    expect(selo.regra).toBeUndefined()
    expect(selo.regras).toMatchObject({ danoFixo: [{ valor: 10 }], danoCausadoFixo: -5, curaRecebidaFixa: 8, curaDoDanoFixa: 6 })
    expect(textoDaFrase(frasePeca(nova ?? { tipo: 'nota', texto: '' }, condicaoCom([])))).toBe('Toma +10 de dano por golpe, causa −5 de dano por golpe, recebe +8 de vida em cada cura e recupera 6 de vida por golpe que acerta.')
    // 1000 em número passa do teto (999): a peça não lê.
    expect(lerPecaDaCondicao({ tipo: 'danoCura', recV: 1000, emNumero: { recV: true } })).toBeNull()
  })

  it('o motor soma o número depois das %: o golpe de 100 com +25% e +10 dá 135; a cura de 20 com −50% e +8 dá 18', () => {
    const selos = [seloNoGoblin([{ tipo: 'danoCura', recV: 25, curaV: -50 }]), seloNoGoblin([{ tipo: 'danoCura', recV: 10, curaV: 8, cauV: -5, cddV: 6, emNumero: { recV: true, curaV: true, cauV: true, cddV: true } }])]
    const acrescimos = acrescimosDosSelos(selos, TOKEN)
    expect(danoComOsAcrescimos(danoComAsReducoes(100, reducoesDosSelos(selos, TOKEN)), acrescimos)).toBe(135)
    expect(notaDosAcrescimos(acrescimos)).toBe('Agarrado +10')
    expect(curaComOsSelos(20, selos, TOKEN)).toBe(18)
    expect(notaDosSelosNaCura(selos, TOKEN)).toBe(' (Agarrado −50%, Agarrado +8)')
    // A cura de 0 segue 0; quem bate com o selo causa 5 a menos e recupera 6 por golpe.
    expect(curaComOsSelos(0, selos, TOKEN)).toBe(0)
    expect(acrescimosDoDanoCausado(selos, TOKEN)).toEqual([{ nome: 'Agarrado (de quem bate)', valor: -5 }])
    expect(curaFixaDoDanoDosSelos(selos, TOKEN)).toBe(6)
  })
})

describe('o Efeito na vez pelo atributo de quem pôs (agarrão completo, parte 1)', () => {
  it('lê, diz "vida igual à Força de quem pôs ×2" e vira número quando pega: Força 40 x2 com 2 pilhas = 160', () => {
    const peca = lerPecaDaCondicao({ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 2, conta: 'atributo', atr: 'forca', recurso: 'vida' })
    expect(peca).toEqual({ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 2, conta: 'atributo', atr: 'forca', recurso: 'vida' })
    // Sem o atributo, ou o atributo fora da conta dele, a peça não lê.
    expect(lerPecaDaCondicao({ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 2, conta: 'atributo', recurso: 'vida' })).toBeNull()
    expect(lerPecaDaCondicao({ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 2, conta: 'fixo', atr: 'forca', recurso: 'vida' })).toBeNull()
    if (peca === null) return
    expect(textoDaFrase(frasePeca(peca, condicaoCom([])))).toBe('No começo de cada vez dele, perde vida igual à Força de quem pôs ×2.')
    const pedido = traduzirCondicao(condicaoCom([peca], 2), { pilhas: 2 })
    expect(pedido.porVez).toBeUndefined()
    expect(vezEmNumeros(pedido, null)).toBe(pedido)
    const pego = vezEmNumeros(pedido, (atributo) => (atributo === 'forca' ? 40 : 0))
    expect(pego.regras?.vez).toEqual([{ quando: 'comeco', faz: 'tira', v: 160, conta: 'fixo', recurso: 'vida' }])
  })
})

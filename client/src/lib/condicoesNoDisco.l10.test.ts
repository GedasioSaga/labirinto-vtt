// @vitest-environment node
/**
 * L10 DO LABORATÓRIO, "Ficou da L10" (f) (docs/design/laboratorio-de-mecanicas/PLANO.md §6): a condição com o crítico de
 * peça (o "crita com 1 a N" e o "crítico x M" da Marca e do Ataca com) faz o `condicoes.json` subir para a versão 3. O app
 * de antes do crítico lê até a 2 e recusa a 3 com "versão mais nova" (o aviso "atualize"), em vez de ler a condição sem as
 * peças; a lista sem o crítico segue na 2 (o app de antes segue lendo).
 */
import { describe, expect, it } from 'vitest'
import type { PecaDaCondicao } from './condicoes/modelo'
import { condicoesDoTexto, serializarCondicoes } from './condicoesNoDisco'
import { SIMBOLO_ORDEM } from './condicoesProprias'
import type { CondicaoPropria } from '../types/map'

const MARCA: PecaDaCondicao = { tipo: 'marca', mult: 2, quem: 'todos', sai: true, desvDesv: false }

function condicao(peca: PecaDaCondicao): CondicaoPropria {
  return { id: 'cond_olho', nome: 'Olho da Garganta', cor: '#aa3344', simbolo: SIMBOLO_ORDEM[0], pecas: [peca] }
}

describe('L10 (f): a versão do condicoes.json com o crítico de peça', () => {
  it('a Marca com o crítico grava a versão 3 e volta igual; sem o crítico, segue na 2', () => {
    const comCritico = serializarCondicoes([condicao({ ...MARCA, critaAte: 3, critico: 2 })])
    const semCritico = serializarCondicoes([condicao(MARCA)])
    const lida = condicoesDoTexto(comCritico)
    expect([JSON.parse(comCritico).versao, JSON.parse(semCritico).versao, lida.ok ? lida.condicoes[0]?.pecas : lida.motivo]).toEqual([3, 2, [{ ...MARCA, critaAte: 3, critico: 2 }]])
  })

  it('este app lê a versão 3 e recusa a de depois com "versão mais nova", sem lê-la torta', () => {
    const lista = (versao: number) => JSON.stringify({ versao, condicoes: [condicao(MARCA)] })
    expect([condicoesDoTexto(lista(3)).ok, condicoesDoTexto(lista(4))]).toEqual([true, { ok: false, motivo: 'versao-mais-nova' }])
  })
})

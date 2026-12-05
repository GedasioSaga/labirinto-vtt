// @vitest-environment node
/**
 * LINHA 6 DA FILA DO LABORATÓRIO (bloco 19): o leitor de `condicoes.criadas`, a mensagem do catálogo que leva ao jogador,
 * fora da batalha, as criadas que as fichas dele nomeiam. Tolerante como a lista da batalha (a torta sai calada) e de
 * novo no recorte do jogador (sem o "Confira" e sem a origem, nunca do fio).
 */
import { describe, expect, it } from 'vitest'
import { parseCondicoesCriadasMessage } from './protocol'

describe('parseCondicoesCriadasMessage', () => {
  it('aceita a lista, deixa a torta de fora e tira o que é só do mestre', () => {
    const lida = parseCondicoesCriadasMessage({
      type: 'condicoes.criadas',
      condicoes: [
        { id: 'cond_nevoa', nome: 'Névoa', cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 5, confira: 'anotação do mestre', origem: { jogador: 'Dora', personagemId: 'p_dora' } },
        { id: 'cond_torta', nome: 7 },
      ],
    })
    expect(lida?.condicoes.map((condicao) => condicao.nome)).toEqual(['Névoa'])
    expect(JSON.stringify(lida)).not.toMatch(/anotação do mestre|p_dora|Dora/)
    expect(parseCondicoesCriadasMessage({ type: 'condicoes.criadas', condicoes: [] })).toEqual({ type: 'condicoes.criadas', condicoes: [] })
  })

  it('recusa outro tipo e a lista que não é lista', () => {
    expect(parseCondicoesCriadasMessage({ type: 'colecoes', condicoes: [] })).toBeNull()
    expect(parseCondicoesCriadasMessage({ type: 'condicoes.criadas', condicoes: 'Névoa' })).toBeNull()
    expect(parseCondicoesCriadasMessage({ type: 'condicoes.criadas' })).toBeNull()
    expect(parseCondicoesCriadasMessage(null)).toBeNull()
  })
})

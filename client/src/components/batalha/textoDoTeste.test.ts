/**
 * Dados 3D, E4 (docs/design/dados-3d/PLANO.md): o teste contra CD na tela. Antes a Marca, o "Tentar sair" do selo e o
 * teste do fim da vez chegavam como 'reacao' e o selo do d20 dizia "Esquivou" (a palavra da reação). Agora a conta mostra
 * a CD (ou quem resiste) e a palavra do teste; o 20 e o 1 natural só são ditos, quem decide é o total.
 */
import { describe, expect, it } from 'vitest'
import type { ContraDoTeste, EfeitoDaBatalha, TesteNaTela } from '../../lib/batalha/combate'
import { anuncioDoEfeito, textoDoTeste } from './dadosDoMenu'

const NOMES: Readonly<Record<string, string>> = { tok_vincent: 'Vincent', tok_juggernaut: 'Juggernaut', tok_goblin: 'Goblin' }
const nomeDe = (tokenId: string) => NOMES[tokenId] ?? tokenId

const marca = (d20: number, modificador: number, cd: number): TesteNaTela => ({
  tokenId: 'tok_vincent',
  lado: 'quemUsa',
  atributo: 'Percepção',
  d20,
  modificador,
  total: d20 + modificador,
  contra: { tipo: 'cd', cd },
  passou: d20 + modificador >= cd,
})

describe('E4 dos dados 3D: o texto do teste contra CD', () => {
  it('mostra a conta, a CD ou quem resiste e a palavra do teste, nunca a da reação', () => {
    const forca = { tipo: 'rolagem', tokenId: 'tok_juggernaut', atributo: 'Força', d20: 11, modificador: 1, total: 12 } satisfies ContraDoTeste
    const resistido: TesteNaTela = {
      tokenId: 'tok_goblin',
      lado: 'alvo',
      atributo: 'Espírito',
      d20: 9,
      modificador: 0,
      total: 9,
      contra: forca,
      passou: false,
    }
    const foraDaTela: TesteNaTela = { ...resistido, modificador: -2, total: 7, contra: { ...forca, tokenId: null } }
    const textos = [
      textoDoTeste(marca(13, 2, 15), 'marca', nomeDe),
      textoDoTeste(resistido, 'sairDoSelo', nomeDe),
      textoDoTeste(foraDaTela, 'fimDaVez', nomeDe),
    ]
    expect(textos).toEqual(['13 + 2 = 15 · CD 15 · Marcado', '9 · contra Força de Juggernaut 12 · Não saiu', '9 − 2 = 7 · contra Força 12 · Não saiu'])
    for (const texto of textos) expect(texto).not.toContain('Esquivou')
  })

  it('o anúncio diz o 20 natural e a palavra que o total decidiu (20 − 2 = 18 contra CD 19 não marca)', () => {
    const efeito: EfeitoDaBatalha = { seq: 40, tipo: 'teste', origem: 'marca', testes: [marca(20, -2, 19)] }
    const dois: EfeitoDaBatalha = { seq: 41, tipo: 'teste', origem: 'marca', testes: [marca(20, -2, 19), marca(1, 0, 12)] }
    expect(anuncioDoEfeito(efeito, nomeDe)).toBe('Vincent, Percepção: 20 natural, 20 − 2 = 18 · CD 19 · Não marcou')
    expect(anuncioDoEfeito(dois, nomeDe)).toBe('Vincent, Percepção: 20 natural, 20 − 2 = 18 · CD 19 · Não marcou; Vincent, Percepção: 1 natural, 1 · CD 12 · Não marcou')
  })
})

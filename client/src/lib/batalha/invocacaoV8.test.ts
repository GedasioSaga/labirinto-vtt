/**
 * L2 (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §3 e §6 L2), teste 1: leitura e
 * colocação da Invocação completa. A Armadura Viva da peça v8 (2x2, anda 3, imagem própria, desvia sozinho com
 * d20 + 5, vida "Espírito x 5", 2 por uso, Ultra "3x o comum" com a imagem do Colosso) lê os números da ficha de
 * quem invoca; o Cavaleiro de antes (v5, sem nenhuma chave nova) lê igual ao que sempre leu. Dados inventados.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from './fichasDaFatiaB.testkit'
import { lerInvocacao, OPCAO_PRINCIPAL } from './invocacao'
import { tipoDasPecas } from './mecanica/categoria'
import { lerMecanica, type MecanicaV2 } from './mecanica/modelo'
import { guardarMecanica } from './mecanica/modelos'
import { resumoDaMecanica } from './mecanica/resumo'
import { camposComTextoGerado } from './mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'

const IMAGEM_DA_ARMADURA = 'data:image/png;base64,iVBORw0KGgo='
const IMAGEM_DO_COLOSSO = 'data:image/png;base64,QUJDRA=='

const ARMADURA_V8: MecanicaGuardada = {
  versao: 8,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [
    {
      tipo: 'invocacao',
      nome: 'Armadura Viva',
      vida: { formula: 'Espírito x 5' },
      dano: 50,
      casas: 3,
      max: 2,
      concentracao: 0,
      ultra: true,
      carga: 3,
      imagem: IMAGEM_DA_ARMADURA,
      tamanho: 2,
      porUso: 2,
      reage: { mod: 5 },
      ultraForca: { vezes: 3 },
      ultraNome: 'Colosso',
      ultraImagem: IMAGEM_DO_COLOSSO,
    },
  ],
}

const CAVALEIRO_V5: MecanicaGuardada = {
  versao: 5,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Cavaleiro', vida: 150, dano: 50, casas: 2, max: 3, concentracao: 0, ultra: true, carga: 3 }],
}

function lida(valor: MecanicaGuardada): MecanicaV2 {
  const resultado = lerMecanica(valor)
  if (resultado.tipo !== 'pecas') throw new Error(`não leu: ${JSON.stringify(resultado)}`)
  return resultado.mecanica
}

function cartao(id: string, nome: string, mecanica: MecanicaGuardada): CartaoDaFicha {
  return { id, nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_ONE_PIECE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

const KAEL = ficha('Kael de Teste', { espirito: 30 }, { hp: 500, sp: 100, escudo: 50 }, {})

describe('a Invocação completa (L2), lida da peça', () => {
  it('a Armadura Viva v8 lê a vida pela ficha de quem invoca, o tamanho, o desvio, o "2 por uso" e o Ultra "3x" com a imagem dele', () => {
    const mecanica = lida(ARMADURA_V8)
    expect(mecanica.versao).toBe(8)
    expect(tipoDasPecas(mecanica)).toBe('invocacao')
    expect(guardarMecanica(mecanica).versao).toBe(8)
    // A mesma peça marcada como 7 é recusada (o app de antes não sabe nascer 2x2 nem desviar).
    expect(lerMecanica({ ...ARMADURA_V8, versao: 7 }).tipo).toBe('invalida')

    const tecnica = cartao('cart_armadura_viva_de_teste', 'Armadura Viva', ARMADURA_V8)
    const leitura = lerInvocacao(tecnica, { personagem: KAEL, sistema: SISTEMA_ONE_PIECE, carga: 3 })
    if (leitura === null) throw new Error('não leu a invocação')
    const [comum, ultra] = leitura.opcoes
    expect(comum).toMatchObject({ chave: OPCAO_PRINCIPAL, nome: 'Armadura Viva', numeros: { hp: 150, dano: 50, blocos: 3 }, maximo: 2, porUso: 2, tamanho: 2, imagem: IMAGEM_DA_ARMADURA, reage: { mod: 5 } })
    expect(ultra).toMatchObject({ nome: 'Colosso', rotulo: 'Colosso', ultra: true, numeros: { hp: 450, dano: 150, blocos: 3 }, sugeridos: false, maximo: 1, carga: 3, tamanho: 2, imagem: IMAGEM_DO_COLOSSO })

    // Sem a ficha (a fórmula não fecha), o número fica para o mestre digitar, como no texto que não se lê.
    expect(lerInvocacao(tecnica)?.opcoes[0]?.numeros).toBeNull()
    // A frase diz tudo o que a peça diz.
    expect(resumoDaMecanica(mecanica).join(' ')).toContain('Chama Armadura Viva: Espírito x 5 de vida, 50 de dano, anda 3 casas, ocupa 2x2; no máximo 2 ao mesmo tempo; nascem 2 por uso; desvia sozinho com d20 + 5')
  })

  it('o Cavaleiro de antes (v5, sem chave nova) lê igual: 1x1, anda 2, não reage, Ultra dos comuns juntos + 1 e a imagem do cartão', () => {
    const mecanica = lida(CAVALEIRO_V5)
    expect(tipoDasPecas(mecanica)).toBe('invocacao')
    // Regrava na versão de antes: nada da v8 entrou.
    expect(guardarMecanica(mecanica).versao).toBe(5)

    const leitura = lerInvocacao(cartao('cart_cavaleiro_de_teste', 'Chamado de Teste', CAVALEIRO_V5), { personagem: KAEL, sistema: SISTEMA_ONE_PIECE, carga: 0 })
    if (leitura === null) throw new Error('não leu a invocação')
    const [comum, ultra] = leitura.opcoes
    expect(comum).toEqual({ chave: OPCAO_PRINCIPAL, rotulo: 'Chamado de Teste', nome: 'Cavaleiro', ultra: false, numeros: { hp: 150, dano: 50, blocos: 2 }, sugeridos: false, maximo: 3, carga: 0, texto: comum?.texto })
    expect(ultra).toMatchObject({ rotulo: 'Ultra Cavaleiro', nome: 'Ultra Cavaleiro', numeros: { hp: 451, dano: 151, blocos: 2 }, sugeridos: true, maximo: 1, carga: 3 })
    expect(ultra).not.toHaveProperty('imagem')
    expect(ultra).not.toHaveProperty('tamanho')
    expect(leitura.imagem).toBeNull()
    expect(resumoDaMecanica(mecanica).join(' ')).toContain('anda 2 casas; no máximo 3 ao mesmo tempo; não reage')
  })
})

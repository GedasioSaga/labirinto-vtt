/**
 * Dados 3D, E2 (D-2): o efeito 'teste' que o motor empurra quando alguém rola contra uma CD (ou resistido). Só monta o
 * efeito com o d20 JÁ rolado: nada aqui rola dado nem mexe no texto do registro (é isso que mantém o hash do guarda).
 * Nunca importa o motor 3D da tela: a luta automática e o DO não pagam a mesa 3D.
 */
import { TESTES_POR_EFEITO_MAX, type ContraDoTeste, type EfeitoDaBatalha, type OrigemDoTeste, type TesteNaTela } from './combate'
import type { RolagemDeQuemPos } from './condicoesNaVez'

/** O efeito 'teste' antes de ganhar o `seq` (quem o põe na cena é o `comEfeitos` do store). */
export type EfeitoDoTesteNovo = Omit<Extract<EfeitoDaBatalha, { tipo: 'teste' }>, 'seq'>

/** Os testes de uma origem num lote, em efeitos de até `TESTES_POR_EFEITO_MAX`, na ordem em que rolaram; sem teste, nada. */
export function efeitosDosTestes(origem: OrigemDoTeste, testes: readonly TesteNaTela[]): EfeitoDoTesteNovo[] {
  const efeitos: EfeitoDoTesteNovo[] = []
  for (let inicio = 0; inicio < testes.length; inicio += TESTES_POR_EFEITO_MAX) {
    efeitos.push({ tipo: 'teste', origem, testes: testes.slice(inicio, inicio + TESTES_POR_EFEITO_MAX) })
  }
  return efeitos
}

/**
 * O teste de quem tenta sair do selo (o "Tentar sair" e o teste do fim da vez): quem rola é quem está preso (o lado do
 * alvo), contra a CD ou, no resistido do Agarrão completo, contra o d20 de quem pôs (`resistido`).
 */
export function testeDeSair(
  quem: { tokenId: string; atributo: string },
  rolagem: { d20: number; modificador: number; total: number; passou: boolean },
  cd: number,
  resistido: { tokenId: string | null; rolagem: RolagemDeQuemPos } | null,
): TesteNaTela {
  const contra: ContraDoTeste =
    resistido === null
      ? { tipo: 'cd', cd }
      : {
          tipo: 'rolagem',
          tokenId: resistido.tokenId,
          atributo: resistido.rolagem.atributo,
          d20: resistido.rolagem.d20,
          modificador: resistido.rolagem.modificador,
          total: resistido.rolagem.d20 + resistido.rolagem.modificador,
        }
  const { d20, modificador, total, passou } = rolagem
  return { tokenId: quem.tokenId, lado: 'alvo', atributo: quem.atributo, d20, modificador, total, contra, passou }
}

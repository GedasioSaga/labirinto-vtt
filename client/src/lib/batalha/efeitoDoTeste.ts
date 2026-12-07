/**
 * Dados 3D, E2 (D-2): o efeito 'teste' que o motor empurra quando alguém rola contra uma CD (ou resistido). Só monta o
 * efeito com o d20 JÁ rolado: nada aqui rola dado nem mexe no texto do registro (é isso que mantém o hash do guarda).
 * Nunca importa o motor 3D da tela: a luta automática e o DO não pagam a mesa 3D.
 */
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { ATRIBUTO_DO_TESTE_MAX, TESTES_POR_EFEITO_MAX, type ContraDoTeste, type EfeitoDaBatalha, type LadoDoTeste, type OrigemDoTeste, type RolagemDoTeste, type TesteNaTela } from './combate'
import type { RolagemDeQuemPos } from './condicoesNaVez'
import type { ContraDaDisputa, QuemRola, ResultadoDaDisputa, RolagemDaDisputa } from './disputa'

/** O efeito 'teste' antes de ganhar o `seq` (quem o põe na cena é o `comEfeitos` do store). */
export type EfeitoDoTesteNovo = Omit<Extract<EfeitoDaBatalha, { tipo: 'teste' }>, 'seq'>

/** Dados 3D, E3: um teste rolado num lote, com a origem (o lote junta várias: o selo, o Mover, a zona...). */
export interface TesteDaOrigem {
  origem: OrigemDoTeste
  teste: TesteNaTela
}

/** Dados 3D, E3: quem rolou um teste o anota aqui; quem fecha o lote faz os efeitos (`efeitosDoLote`). */
export type AnotarTeste = (origem: OrigemDoTeste, teste: TesteNaTela) => void

/**
 * Dados 3D, E3 (D-2): os testes de um lote, um efeito por origem (até `TESTES_POR_EFEITO_MAX` testes cada), na ordem em
 * que cada origem rolou pela primeira vez; dentro da origem, na ordem em que rolaram. Sem teste, nada.
 */
export function efeitosDoLote(testes: readonly TesteDaOrigem[]): EfeitoDoTesteNovo[] {
  const porOrigem = new Map<OrigemDoTeste, TesteNaTela[]>()
  for (const { origem, teste } of testes) {
    const daOrigem = porOrigem.get(origem)
    if (daOrigem === undefined) porOrigem.set(origem, [teste])
    else daOrigem.push(teste)
  }
  return [...porOrigem].flatMap(([origem, daOrigem]) => efeitosDosTestes(origem, daOrigem))
}

/** O nome do atributo do teste na tela ("Percepção"); `null` = d20 puro (''). Fora do sistema, o próprio id. */
export function nomeDoAtributoNoTeste(sistema: SistemaDeRpg, atributoId: string | null): string {
  if (atributoId === null) return ''
  const nome = sistema.atributos.find((atributo) => atributo.id === atributoId)?.nome.trim()
  return (nome === undefined || nome === '' ? atributoId : nome).slice(0, ATRIBUTO_DO_TESTE_MAX)
}

/** A rolagem da disputa como vai à tela: o d20 que ficou e, com vantagem ou desvantagem, o outro (nunca rolado de novo). */
function rolagemNaTela(rolagem: RolagemDaDisputa): RolagemDoTeste {
  const { d20, modificador, total, vantagem } = rolagem
  return vantagem === undefined ? { d20, modificador, total } : { d20, modificador, total, outro: vantagem.outro }
}

/**
 * Dados 3D, E3: o teste da tela de uma disputa JÁ rolada (`rolarDisputa`): quem rola (`quem.tokenId`, do lado `quem.lado`)
 * contra a CD ou contra o d20 de `quem.contraTokenId`. Os nomes dos atributos saem da própria disputa. `null` = ninguém
 * rolou (o "acerta" da concentração, a CD que não fecha).
 */
export function testeDaDisputa(
  resultado: ResultadoDaDisputa,
  disputa: { rola: QuemRola; contra: ContraDaDisputa },
  quem: { tokenId: string; lado: LadoDoTeste; contraTokenId: string | null },
  sistema: SistemaDeRpg,
): TesteNaTela | null {
  if (resultado.tipo === 'automatico' || resultado.tipo === 'semCd') return null
  const atributo = nomeDoAtributoNoTeste(sistema, disputa.rola.atributoId)
  const contra: ContraDoTeste =
    resultado.tipo === 'cd'
      ? { tipo: 'cd', cd: resultado.cd }
      : { tipo: 'rolagem', tokenId: quem.contraTokenId, atributo: disputa.contra.tipo === 'rolagem' ? nomeDoAtributoNoTeste(sistema, disputa.contra.quem.atributoId) : '', ...rolagemNaTela(resultado.contra) }
  return { tokenId: quem.tokenId, lado: quem.lado, atributo, ...rolagemNaTela(resultado.rolagem), contra, passou: resultado.passou }
}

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

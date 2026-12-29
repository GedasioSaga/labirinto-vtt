import { ATRIBUTO_DO_TESTE_MAX, type ContraDoTeste, type EfeitoDaBatalha, EFEITOS_POR_MENSAGEM, NOME_DA_FORMA_MAX, NOME_DO_GOLPE_MAX, NOME_DO_SELO_MAX, NUMERO_DA_FORMA_MAX, type NumeroDaForma, NUMEROS_DA_FORMA_MAX, ROTULO_DO_NUMERO_MAX, type TesteNaTela } from '../combate'
import type { EfeitoParaJogador } from './tipos'
import { ehNomeDeSelo } from '../selos'
import { ehImagemDaMesa } from '../../midia'
import type { VisualNaTela } from '../../../regras/visualDoGolpe'

/**
 * Os efeitos no recorte (corte de `vistaDoJogador.ts`, Fase 3): `efeitosParaJogador` e o corte do
 * teste e da transformação. Importe de `vistaDoJogador.ts`, como sempre.
 */

/**
 * Os efeitos novos (`seq` > `depoisDoSeq`) que a tela dele pode tocar, os
 * `EFEITOS_POR_MENSAGEM` mais novos, do mais velho ao mais novo. Golpe: o
 * atacante tem de estar na tela e os alvos fora dela saem; sem alvo visível,
 * o efeito inteiro sai (o corte diria que há alguém escondido). O número do
 * dano vai a quem vê a ficha (Q5). O gesto do Judge (F3) não tem ficha: vai
 * a todos, só com o tipo e o gesto.
 *
 * F3 (fatia T): "transformacao", "forma" e "selo" só com a ficha no recorte,
 * campo a campo. Os `numeros` da forma saem SÓ se o token está em
 * `numerosVisiveis` (fichas dele e dos aliados: a mesma regra da vida);
 * ausente = nenhum número sai (NPC nunca entra no conjunto).
 */
export function efeitosParaJogador(
  efeitos: readonly EfeitoDaBatalha[],
  depoisDoSeq: number,
  tokensNoRecorte: ReadonlySet<string>,
  numerosVisiveis?: ReadonlySet<string>,
): EfeitoParaJogador[] {
  const saem: EfeitoParaJogador[] = []
  for (const efeito of efeitos) {
    if (efeito.seq <= depoisDoSeq) continue
    if (efeito.tipo === 'judge') {
      saem.push({ seq: efeito.seq, tipo: 'judge', gesto: efeito.gesto })
      continue
    }
    if (efeito.tipo === 'transformacao') {
      if (tokensNoRecorte.has(efeito.tokenId)) saem.push(transformacaoParaJogador(efeito, numerosVisiveis?.has(efeito.tokenId) === true))
      continue
    }
    if (efeito.tipo === 'forma') {
      if (tokensNoRecorte.has(efeito.tokenId)) saem.push({ seq: efeito.seq, tipo: 'forma', tokenId: efeito.tokenId, forma: efeito.forma.slice(0, NOME_DA_FORMA_MAX), ligou: false })
      continue
    }
    if (efeito.tipo === 'selo') {
      const nome = efeito.nome.slice(0, NOME_DO_SELO_MAX)
      if (tokensNoRecorte.has(efeito.tokenId) && ehNomeDeSelo(nome)) saem.push({ seq: efeito.seq, tipo: 'selo', tokenId: efeito.tokenId, nome, acabou: true })
      continue
    }
    if (efeito.tipo === 'golpe') {
      const alvos = efeito.alvos.filter((tokenId) => tokensNoRecorte.has(tokenId))
      if (!tokensNoRecorte.has(efeito.atacanteTokenId) || alvos.length === 0) continue
      const { visual, ...semVisual } = efeito
      saem.push({ ...semVisual, nome: efeito.nome.slice(0, NOME_DO_GOLPE_MAX), alvos, ...(visual === undefined ? {} : { visual: visualParaJogador(visual) }) })
      continue
    }
    if (efeito.tipo === 'teste') {
      // Dados 3D, E2: só o teste de quem o jogador vê; sem nenhum, o efeito some (o corte diria que há alguém escondido).
      const testes = efeito.testes.filter((teste) => tokensNoRecorte.has(teste.tokenId)).map((teste) => testeParaJogador(teste, tokensNoRecorte))
      if (testes.length > 0) saem.push({ seq: efeito.seq, tipo: 'teste', origem: efeito.origem, testes })
      continue
    }
    if (tokensNoRecorte.has(efeito.tokenId)) saem.push({ ...efeito })
  }
  return saem.slice(-EFEITOS_POR_MENSAGEM)
}

/** O visual do golpe campo a campo: só a aparência, nunca o que mais a mecânica tiver. */
function visualParaJogador({ tipo, cor, tamanho, velocidade, emCadeia }: VisualNaTela): VisualNaTela {
  return { tipo, cor, tamanho, velocidade, ...(emCadeia === true ? { emCadeia } : {}) }
}

/** Dados 3D, E2: o teste campo a campo; quem resiste fora do recorte vai sem ficha (`null`); os nomes no teto do fio. */
function testeParaJogador(teste: TesteNaTela, tokensNoRecorte: ReadonlySet<string>): TesteNaTela {
  const { contra } = teste
  const contraNoRecorte: ContraDoTeste =
    contra.tipo === 'cd'
      ? { tipo: 'cd', cd: contra.cd }
      : { ...contra, tokenId: contra.tokenId !== null && tokensNoRecorte.has(contra.tokenId) ? contra.tokenId : null, atributo: contra.atributo.slice(0, ATRIBUTO_DO_TESTE_MAX) }
  return { ...teste, atributo: teste.atributo.slice(0, ATRIBUTO_DO_TESTE_MAX), contra: contraNoRecorte }
}

type EfeitoDaTransformacao = Extract<EfeitoDaBatalha, { tipo: 'transformacao' }>

/** A transformação campo a campo; os números (no teto) só com `comNumeros`. */
function transformacaoParaJogador(efeito: EfeitoDaTransformacao, comNumeros: boolean): EfeitoDaTransformacao {
  const saida: EfeitoDaTransformacao = {
    seq: efeito.seq,
    tipo: 'transformacao',
    tokenId: efeito.tokenId,
    forma: efeito.forma.slice(0, NOME_DA_FORMA_MAX),
    imagem: ehImagemDaMesa(efeito.imagem) ? efeito.imagem : null,
    ...(efeito.dePe === true ? { dePe: true } : {}),
  }
  if (comNumeros && efeito.numeros !== undefined && efeito.numeros.length > 0) {
    saida.numeros = efeito.numeros.slice(0, NUMEROS_DA_FORMA_MAX).map((numero): NumeroDaForma => {
      const visto: NumeroDaForma = { rotulo: numero.rotulo.slice(0, ROTULO_DO_NUMERO_MAX), de: numeroNoFio(numero.de), para: numeroNoFio(numero.para) }
      if (numero.nota !== undefined) visto.nota = numero.nota.slice(0, ROTULO_DO_NUMERO_MAX)
      return visto
    })
  }
  return saida
}

/** Inteiro no teto do fio (o fio recusa fração e número fora do teto, e derrubaria o efeito). Não finito = 0. */
function numeroNoFio(valor: number): number {
  if (!Number.isFinite(valor)) return 0
  return Math.max(-NUMERO_DA_FORMA_MAX, Math.min(NUMERO_DA_FORMA_MAX, Math.round(valor)))
}

import { ACOES_DA_CONDICAO_MAX, ACOES_DA_VEZ_DA_CONDICAO, type AcaoDaVezDaCondicao, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { NOMES_DAS_ACOES_DA_VEZ } from '../../../../lib/condicoes/frasesDaCondicao'
import { Frase, Nota, Numero, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

type Acoes = PecaDaCondicaoDa<'acoes'>

/** A peça com uma linha trocada; o 0 sai (só o que muda fica gravado). */
function comAcao(peca: Acoes, acao: AcaoDaVezDaCondicao, n: number): Acoes {
  const { [acao]: _antes, ...outras } = peca
  return n === 0 ? outras : { ...outras, [acao]: n }
}

/**
 * AÇÕES NA VEZ (L6 do laboratório, ACO; docs/design/laboratorio-de-mecanicas/PLANO.md §4 linha 10): enquanto a condição
 * durar, a vez de quem tem ganha (+N) ou perde (−N) ações Simples, Bônus e de Movimento. Uma linha por ação, de −3 a +3;
 * o 0 = não muda. A regra é `acoesDosSelos` (lib/batalha/condicoes.ts), lida nas ações da vez (`acoesDaVez`).
 */
export function PecaAcoes({ peca, aoMudar }: PropsDaPecaDaCondicao<'acoes'>) {
  return (
    <>
      {ACOES_DA_VEZ_DA_CONDICAO.map((acao) => (
        <Frase key={acao}>
          <Texto forte>{NOMES_DAS_ACOES_DA_VEZ[acao]}</Texto>
          <Numero rotulo={`Ações ${NOMES_DAS_ACOES_DA_VEZ[acao]} a mais (negativo = a menos)`} valor={peca[acao] ?? 0} minimo={-ACOES_DA_CONDICAO_MAX} maximo={ACOES_DA_CONDICAO_MAX} onChange={(n) => aoMudar(comAcao(peca, acao, n))} />
          <Texto>na vez</Texto>
        </Frase>
      ))}
      <Nota>Vale em toda vez de quem tem, enquanto durar: +1 Simples dá um 2º golpe; −1 Bônus tira a Bônus que ele teria. Nunca fica abaixo de 0.</Nota>
    </>
  )
}

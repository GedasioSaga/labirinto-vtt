import { MULT_DA_MARCA_COM_VANTAGEM_MIN, MULT_DA_MARCA_MAX, MULT_DA_MARCA_MIN, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import type { ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { Caixa, Frase, Numero, Segmentos, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import { FiltroDoGolpe } from '../../../batalha/editor/pecas/ValeEmDoMedidor'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'
import { QUEM_DA_MARCA_NA_TELA } from './vocabulario'

type Marca = PecaDaCondicaoDa<'marca'>

/** Kit magnético (lacuna 6): liga ou tira o "com vantagem"; sem ele, o x1 volta a x2 (o x1 sozinho não faz nada). */
function comVantagem(peca: Marca, com: boolean): Marca {
  const { vantagem: _vantagem, ...sem } = peca
  return com ? { ...sem, vantagem: true } : { ...sem, mult: Math.max(MULT_DA_MARCA_MIN, peca.mult) }
}

/** O "só em" da marca; todo golpe = sem o campo. */
function comSo(peca: Marca, so: ValeEmDoGolpe | undefined): Marca {
  const { so: _so, ...sem } = peca
  return so === undefined ? sem : { ...sem, so }
}

/**
 * MARCA (`corpoMarca` do protótipo): o próximo golpe em quem tem dá N vezes o dano (x1 só com a vantagem), de
 * qualquer um ou só de quem pôs a condição, e pode sair com vantagem (o marcado reage com desvantagem) só no
 * golpe do "só em"; a marca pode sair com esse golpe, e quem tem pode desviar com desvantagem. Cada efeito é
 * uma opção da peça, nada embutido (o Puxado do kit magnético: x1, com vantagem, de quem pôs, só corpo a corpo).
 */
export function PecaMarca({ peca, aoMudar }: PropsDaPecaDaCondicao<'marca'>) {
  const minimo = peca.vantagem === true ? MULT_DA_MARCA_COM_VANTAGEM_MIN : MULT_DA_MARCA_MIN
  return (
    <>
      <Frase>
        <Texto>O próximo golpe nele dá</Texto>
        <Numero rotulo="Vezes o dano" valor={peca.mult} minimo={minimo} maximo={MULT_DA_MARCA_MAX} onChange={(mult) => aoMudar({ ...peca, mult })} />
        <Texto>vezes o dano; aproveita</Texto>
        <Segmentos rotulo="Quem aproveita" valor={peca.quem} opcoes={QUEM_DA_MARCA_NA_TELA} onChange={(quem) => aoMudar({ ...peca, quem })} />
      </Frase>
      <Frase>
        <Caixa rotulo="E sai com vantagem (o marcado reage com desvantagem)" marcado={peca.vantagem === true} onChange={(com) => aoMudar(comVantagem(peca, com))} />
      </Frase>
      <FiltroDoGolpe rotulo="Só em" frase="Aproveita a marca o golpe" vale={peca.so} tecnicas={[]} aoMudar={(so) => aoMudar(comSo(peca, so))} />
      <Frase>
        <Caixa rotulo="A marca sai com esse golpe" marcado={peca.sai} onChange={(sai) => aoMudar({ ...peca, sai })} />
        <Caixa rotulo="Desvia com desvantagem" marcado={peca.desvDesv} onChange={(desvDesv) => aoMudar({ ...peca, desvDesv })} />
      </Frase>
    </>
  )
}

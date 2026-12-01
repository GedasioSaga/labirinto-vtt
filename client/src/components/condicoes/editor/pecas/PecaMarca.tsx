import { useRef } from 'react'
import { MULT_DA_MARCA_COM_VANTAGEM_MIN, MULT_DA_MARCA_MAX, MULT_DA_MARCA_MIN, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import type { ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { Caixa, Frase, Numero, Segmentos, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import { FiltroDoGolpe } from '../../../batalha/editor/pecas/ValeEmDoMedidor'
import type { PropsDaPecaDaCondicao } from '../registro'
import { CriticoDaPeca } from './CriticoDaPeca'
import './estilo'
import { QUEM_DA_MARCA_NA_TELA } from './vocabulario'

type Marca = PecaDaCondicaoDa<'marca'>

/** O x1 da Marca: o golpe dá o dano normal (o "Multiplica o dano" desligado). */
const SEM_MULTIPLICAR = MULT_DA_MARCA_COM_VANTAGEM_MIN

/** O "só em" da marca; todo golpe = sem o campo. */
function comSo(peca: Marca, so: ValeEmDoGolpe | undefined): Marca {
  const { so: _so, ...sem } = peca
  return so === undefined ? sem : { ...sem, so }
}

/** Liga ou tira o "com vantagem"; o multiplicador não muda (desde as condições personalizáveis, §1 linha 4). */
function comVantagem(peca: Marca, com: boolean): Marca {
  const { vantagem: _vantagem, ...sem } = peca
  return com ? { ...sem, vantagem: true } : sem
}

/**
 * MARCA (`corpoMarca` do protótipo): o próximo golpe em quem tem pode multiplicar o dano (×2 a ×5), sair com vantagem
 * (o marcado reage com desvantagem) e tirar a marca; quem tem pode desviar com desvantagem. Aproveita qualquer um ou só
 * quem pôs, só no golpe do "só em". Cada efeito é uma opção da peça, nada embutido (o Puxado do kit magnético: sem
 * multiplicar, com vantagem, de quem pôs, só corpo a corpo).
 *
 * Condições personalizáveis (§1 linha 4, E5): "Multiplica o dano" desligado grava ×1 (o dano normal), com ou sem a
 * vantagem; desligar a vantagem não força mais o ×2. Religar volta ao último multiplicador da peça. Marca sem nada ligado
 * ganha o aviso do cartão (`avisosDe`).
 */
export function PecaMarca({ peca, aoMudar }: PropsDaPecaDaCondicao<'marca'>) {
  const multiplica = peca.mult > SEM_MULTIPLICAR
  // O último ×N, para o "Multiplica o dano" religado voltar a ele (a peça gravada com ×1 não guarda outro).
  const ultimoMult = useRef(multiplica ? peca.mult : MULT_DA_MARCA_MIN)
  const ligarMultiplica = (liga: boolean) => {
    if (multiplica) ultimoMult.current = peca.mult
    aoMudar({ ...peca, mult: liga ? ultimoMult.current : SEM_MULTIPLICAR })
  }
  return (
    <>
      <Frase>
        <Caixa rotulo="O próximo golpe nele multiplica o dano" marcado={multiplica} onChange={ligarMultiplica} />
        {multiplica && (
          <>
            <Numero rotulo="Vezes o dano" valor={peca.mult} minimo={MULT_DA_MARCA_MIN} maximo={MULT_DA_MARCA_MAX} onChange={(mult) => aoMudar({ ...peca, mult })} />
            <Texto>vezes</Texto>
          </>
        )}
      </Frase>
      <Frase>
        <Caixa rotulo="E sai com vantagem (o marcado reage com desvantagem)" marcado={peca.vantagem === true} onChange={(com) => aoMudar(comVantagem(peca, com))} />
      </Frase>
      <Frase>
        <Texto>Aproveita a marca</Texto>
        <Segmentos rotulo="Quem aproveita" valor={peca.quem} opcoes={QUEM_DA_MARCA_NA_TELA} onChange={(quem) => aoMudar({ ...peca, quem })} />
      </Frase>
      <FiltroDoGolpe rotulo="Só em" frase="Aproveita a marca o golpe" vale={peca.so} tecnicas={[]} aoMudar={(so) => aoMudar(comSo(peca, so))} />
      <Frase>
        <Caixa rotulo="A marca sai com esse golpe" marcado={peca.sai} onChange={(sai) => aoMudar({ ...peca, sai })} />
        <Caixa rotulo="Quem tem desvia com desvantagem" marcado={peca.desvDesv} onChange={(desvDesv) => aoMudar({ ...peca, desvDesv })} />
      </Frase>
      {/* L10 do laboratório (CRI): no golpe que aproveita a marca. */}
      <CriticoDaPeca peca={peca} aoMudar={aoMudar} />
    </>
  )
}

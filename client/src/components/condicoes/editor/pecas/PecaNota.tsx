import { NOTA_DA_CONDICAO_MAX } from '../../../../lib/condicoes/modelo'
import { Frase, Nota, TextoCurto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

/**
 * NOTA (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md D7): o que a condição só LEMBRA ao
 * mestre, às claras (o app não aplica nada). Nasceu na E1 com o mínimo, porque o registro cobra uma entrada por família
 * e as 6 das fichas (`LISTA_DAS_FICHAS`, lib/condicoes/fabrica.ts) levam a Nota; o acabamento da tela é da E5.
 */
export function PecaNota({ peca, aoMudar }: PropsDaPecaDaCondicao<'nota'>) {
  return (
    <>
      <Frase>
        <TextoCurto rotulo="O que a nota lembra" valor={peca.texto} maximo={NOTA_DA_CONDICAO_MAX} largo onChange={(texto) => aoMudar({ ...peca, texto })} />
      </Frase>
      <Nota>Só lembra: aparece no cartão e na pílula, e o app não aplica nada.</Nota>
    </>
  )
}

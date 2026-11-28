import { ETIQUETA_MAX } from '../../../../lib/batalha/etiquetas'
import { PORCENTO_DO_DESLOCAMENTO_MAX, PORCENTO_DO_DESLOCAMENTO_MIN } from '../../../../lib/condicoes/modelo'
import { Caixa, Frase, Nota, Numero, Segmentos, Texto, TextoCurto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { OpcaoDaPeca } from '../../../batalha/editor/pecas/vocabulario'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

type Sentido = 'menos' | 'mais'

const SENTIDO_NA_TELA: readonly OpcaoDaPeca<Sentido>[] = [
  { valor: 'menos', rotulo: 'menos' },
  { valor: 'mais', rotulo: 'mais' },
]

/** A etiqueta de partida quando o mestre liga o "só com a etiqueta" (o kit magnético). */
const ETIQUETA_DE_PARTIDA = 'Metálico'

/**
 * DESLOCAMENTO (kit magnético, docs/design/kit-magnetico/PLANO.md E4): os blocos da vez de quem tem mudam em % (−50 =
 * metade, −100 = não anda, +100 = o dobro), sempre ou só se quem tem leva a etiqueta (na ficha ou num item equipado: a
 * armadura Metálico). O número guardado tem sinal; a tela mostra "menos / mais" e o tamanho. A regra é
 * `porcentoDoDeslocamento` (lib/batalha/condicoes.ts), lida no limite dos blocos da vez.
 */
export function PecaDeslocamento({ peca, aoMudar }: PropsDaPecaDaCondicao<'deslocamento'>) {
  const sentido: Sentido = peca.porcento > 0 ? 'mais' : 'menos'
  const tamanho = Math.abs(peca.porcento)
  const maximo = sentido === 'mais' ? PORCENTO_DO_DESLOCAMENTO_MAX : -PORCENTO_DO_DESLOCAMENTO_MIN
  const { se: _se, ...semEtiqueta } = peca
  return (
    <>
      <Frase>
        <Texto forte>Deslocamento</Texto>
        <Segmentos rotulo="Anda mais ou menos" valor={sentido} opcoes={SENTIDO_NA_TELA} onChange={(novo) => aoMudar({ ...peca, porcento: novo === 'mais' ? Math.min(tamanho, PORCENTO_DO_DESLOCAMENTO_MAX) : -tamanho })} />
        <Numero rotulo="Quanto, em %" valor={tamanho} minimo={1} maximo={maximo} onChange={(n) => aoMudar({ ...peca, porcento: sentido === 'mais' ? n : -n })} />
        <Texto>%</Texto>
      </Frase>
      <Frase>
        <Caixa rotulo="Só se tiver a etiqueta" marcado={peca.se !== undefined} onChange={(marcado) => aoMudar(marcado ? { ...semEtiqueta, se: { etiqueta: ETIQUETA_DE_PARTIDA } } : semEtiqueta)} />
        {peca.se !== undefined && <TextoCurto rotulo="Etiqueta" valor={peca.se.etiqueta} maximo={ETIQUETA_MAX} onChange={(etiqueta) => aoMudar({ ...semEtiqueta, se: { etiqueta } })} placeholder={ETIQUETA_DE_PARTIDA} />}
      </Frase>
      <Nota>{peca.se === undefined ? 'Vale nos blocos da vez de quem tem, para baixo (a casa inteira).' : 'A etiqueta conta na ficha ou num item equipado (a armadura, a arma).'}</Nota>
    </>
  )
}

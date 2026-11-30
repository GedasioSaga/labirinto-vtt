import type { PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { FiltroDoGolpe } from '../../../batalha/editor/pecas/ValeEmDoMedidor'
import { Caixa, Frase, Nota, Segmentos, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { OpcaoDaPeca } from '../../../batalha/editor/pecas/vocabulario'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

const FAZ_NA_TELA: readonly OpcaoDaPeca<PecaDaCondicaoDa<'ataque'>['faz']>[] = [
  { valor: 'desvantagem', rotulo: 'com desvantagem' },
  { valor: 'vantagem', rotulo: 'com vantagem' },
]

/**
 * ATACA COM (kit magnético, docs/design/kit-magnetico/PLANO.md E4): quem tem ataca com desvantagem (o alvo reage com
 * vantagem) ou com vantagem (o alvo reage com desvantagem), em todo golpe ou só no que passa no filtro de golpe (o mesmo
 * "Vale em" do acumulador, do Imbuir e da Marca: "com arma Metálico"). A regra é `atacaComNaReacao` (lib/batalha/condicoes.ts).
 */
export function PecaAtaque({ peca, aoMudar }: PropsDaPecaDaCondicao<'ataque'>) {
  const { se: _se, ...semFiltro } = peca
  const { naoQuemPos: _naoQuemPos, ...semNaoQuemPos } = peca
  return (
    <>
      <Frase>
        <Texto forte>Ataca</Texto>
        <Segmentos rotulo="Como ataca" valor={peca.faz} opcoes={FAZ_NA_TELA} onChange={(faz) => aoMudar({ ...peca, faz })} />
      </Frase>
      <FiltroDoGolpe rotulo="Em que golpes" frase="Só nos golpes" vale={peca.se} tecnicas={[]} aoMudar={(se) => aoMudar(se === undefined ? semFiltro : { ...semFiltro, se })} />
      {/* L6 do laboratório (PRO, o Provocar leve): contra quem pôs, o golpe sai normal. */}
      <Frase>
        <Caixa rotulo="Só contra quem não é quem pôs" marcado={peca.naoQuemPos === true} onChange={(marcado) => aoMudar(marcado ? { ...semNaoQuemPos, naoQuemPos: true } : semNaoQuemPos)} />
      </Frase>
      <Nota>{peca.faz === 'desvantagem' ? 'Quem ele ataca reage com vantagem.' : 'Quem ele ataca reage com desvantagem.'} Com a desvantagem do próprio alvo, as duas se anulam.</Nota>
    </>
  )
}

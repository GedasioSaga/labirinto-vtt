import type { PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { FiltroDoGolpe } from '../../../batalha/editor/pecas/ValeEmDoMedidor'
import { Caixa, Frase, Nota, Segmentos, Texto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { OpcaoDaPeca } from '../../../batalha/editor/pecas/vocabulario'
import type { PropsDaPecaDaCondicao } from '../registro'
import { CriticoDaPeca } from './CriticoDaPeca'
import './estilo'

const FAZ_NA_TELA: readonly OpcaoDaPeca<PecaDaCondicaoDa<'ataque'>['faz']>[] = [
  { valor: 'desvantagem', rotulo: 'com desvantagem' },
  { valor: 'vantagem', rotulo: 'com vantagem' },
  { valor: 'normal', rotulo: 'normal' },
]

/** O que a nota diz de cada jeito de atacar. */
const NOTA_DO_FAZ: Readonly<Record<PecaDaCondicaoDa<'ataque'>['faz'], string>> = {
  desvantagem: 'Quem ele ataca reage com vantagem. Com a desvantagem do próprio alvo, as duas se anulam.',
  vantagem: 'Quem ele ataca reage com desvantagem. Com a vantagem do próprio alvo, as duas se anulam.',
  normal: 'A reação de quem ele ataca não muda; use com o crítico abaixo.',
}

/**
 * ATACA COM (kit magnético, docs/design/kit-magnetico/PLANO.md E4): quem tem ataca com desvantagem (o alvo reage com
 * vantagem), com vantagem (o alvo reage com desvantagem) ou normal, em todo golpe ou só no que passa no filtro de golpe
 * (o mesmo "Vale em" do acumulador, do Imbuir e da Marca: "com arma Metálico"). A regra é `atacaComNaReacao`
 * (lib/batalha/condicoes.ts). L10 do laboratório (CRI): e o crítico (`criticoDaReacao`).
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
      <CriticoDaPeca peca={peca} aoMudar={aoMudar} />
      <Nota>{NOTA_DO_FAZ[peca.faz]}</Nota>
    </>
  )
}

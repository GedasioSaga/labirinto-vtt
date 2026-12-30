import { ARMAZENS, BEIRAS, COSTAS, COSTA_DE_FABRICA, LADOS_DO_MAR, MAR_DE_FABRICA, PIERES } from '../../regras/cidade/mar/escolhas'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { EscolhasDaCosta as Costa } from '../../types/mapa/cidadeDoMar'
import { CollapsibleSection } from '../CollapsibleSection'
import { EnfeitesDoMar } from './EnfeitesDoMar'
import { Chave, Escolha, ReguaOuAutomatica } from './Escolha'
import { MuralhaDoMar } from './MuralhaDoMar'

/** Nenhum lado escolhido: a semente decide. */
const SORTEADO = -1
const LADOS = [{ id: SORTEADO, nome: 'Sorteado' }, ...LADOS_DO_MAR]

/** O que muda na cidade costeira. Vale para a próxima que nascer. */
export function EscolhasDaCosta() {
  const costa = useObraDaCidade((s) => s.escolhas.costa) ?? COSTA_DE_FABRICA
  const mudarEscolhas = useObraDaCidade((s) => s.mudarEscolhas)
  const mudar = (muda: Partial<Costa>): void => mudarEscolhas({ costa: { ...costa, ...muda } })
  return (
    <>
      <Escolha rotulo="Forma da costa" opcoes={COSTAS} valor={costa.costa} aoEscolher={(forma) => mudar({ costa: forma })} />
      <Escolha rotulo="O mar fica" opcoes={LADOS} valor={costa.lado ?? SORTEADO} aoEscolher={(lado) => mudar({ lado: LADOS_DO_MAR.find((l) => l.id === lado)?.id ?? null })} />
      <MuralhaDoMar ajuda="Desce a encosta e acaba na água." />
      <CollapsibleSection id="cidade-costa-mais" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
        <Escolha rotulo="Beira do mar" opcoes={BEIRAS} valor={costa.beira} aoEscolher={(beira) => mudar({ beira })} />
        <ReguaOuAutomatica id="lb-cidade-pieres" rotulo="Píeres" minimo={PIERES.minimo} maximo={PIERES.maximo} valor={costa.pieres} aoMudar={(pieres) => mudar({ pieres })} />
        <ReguaOuAutomatica id="lb-cidade-armazens" rotulo="Armazéns atrás do cais" minimo={ARMAZENS.minimo} maximo={ARMAZENS.maximo} valor={costa.armazens} aoMudar={(armazens) => mudar({ armazens })} />
        <Chave nome="Píer em L" ajuda="Um píer comprido que dobra na ponta." valor={costa.pierEmL} aoMudar={(pierEmL) => mudar({ pierEmL })} />
        <Chave nome="Quebra-mar" ajuda="Fecha o porto, com um farol na ponta." valor={costa.quebraMar} aoMudar={(quebraMar) => mudar({ quebraMar })} />
        <Chave nome="Farol" ajuda="Na ponta de pedra. Acende à tarde e à noite." valor={costa.farol} aoMudar={(farol) => mudar({ farol })} />
        <Chave nome="Navio grande no cais" ajuda="O maior deles fica sempre encostado." valor={costa.navio} aoMudar={(navio) => mudar({ navio })} />
        <EnfeitesDoMar />
        <button type="button" className="lb-btn lb-btn--block" onClick={() => mudarEscolhas({ costa: COSTA_DE_FABRICA, noMar: MAR_DE_FABRICA })}>Voltar ao de fábrica</button>
      </CollapsibleSection>
    </>
  )
}

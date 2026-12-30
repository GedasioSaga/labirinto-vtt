import { ARRUMACOES, BEIRAS, FORMAS_DAS_ILHAS, ILHAS_DE_FABRICA, ILHAS_SEM_CASA, LIGACOES, MAR_DE_FABRICA, MAR_ENTRE_ELAS, QUANTAS_ILHAS, TAMANHO_DAS_OUTRAS, TAMANHO_DA_PRINCIPAL, marEntreElas, quantasIlhas } from '../../regras/cidade/mar/escolhas'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import type { EscolhasDasIlhas as Ilhas, LigacaoDasIlhas } from '../../types/mapa/cidadeDoMar'
import { CollapsibleSection } from '../CollapsibleSection'
import { EnfeitesDoMar } from './EnfeitesDoMar'
import { Chave, Escolha, ReguaOuAutomatica, emQuadrados } from './Escolha'
import { MuralhaDoMar } from './MuralhaDoMar'
import { PlantaDasIlhas } from './PlantaDasIlhas'
import { Regua } from './Regua'

const ilhasEmTexto = (n: number): string => (n === 1 ? '1 ilha' : `${n} ilhas`)

/** O que muda no arquipélago. A ligação muda na hora também na cidade que está no mapa; o resto vale para a próxima que nascer. */
export function EscolhasDasIlhas() {
  const ilhas = useObraDaCidade((s) => s.escolhas.ilhas) ?? ILHAS_DE_FABRICA
  const mudarEscolhas = useObraDaCidade((s) => s.mudarEscolhas)
  const noMapa = useMapStore((s) => s.map.cidade?.mar !== undefined && s.map.cidade.pronta?.escolhas.tipo === 'arquipelago')
  const mudar = (muda: Partial<Ilhas>): void => mudarEscolhas({ ilhas: { ...ilhas, ...muda } })
  const quantas = quantasIlhas(ilhas, false)
  function ligar(ligacao: LigacaoDasIlhas): void {
    mudar({ ligacao })
    if (noMapa) fazerNaCidade({ tipo: 'mudarLigacao', ligacao })
  }
  return (
    <>
      <PlantaDasIlhas />
      <Escolha rotulo="De uma ilha à outra" opcoes={LIGACOES} valor={ilhas.ligacao} aoEscolher={ligar} />
      {noMapa && <p className="lb-field__hint lb-field__hint--fixa">Muda também nas ilhas que já estão no mapa, sem tirar casa do lugar.</p>}
      <Regua id="lb-cidade-ilhas" rotulo="Quantas ilhas" limites={[QUANTAS_ILHAS.minimo, QUANTAS_ILHAS.maximo]} passo={1} dizer={ilhasEmTexto} valor={quantas} aoMudar={(v) => mudar({ quantas: v })} />
      <Escolha rotulo="Arrumação" opcoes={ARRUMACOES} valor={ilhas.arruma} aoEscolher={(arruma) => mudar({ arruma })} />
      <Escolha rotulo="Forma das ilhas" opcoes={FORMAS_DAS_ILHAS} valor={ilhas.forma} aoEscolher={(forma) => mudar({ forma })} />
      <CollapsibleSection id="cidade-ilhas-mais" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
        <Regua id="lb-cidade-ilha-principal" rotulo="Tamanho da principal" limites={[TAMANHO_DA_PRINCIPAL.minimo, TAMANHO_DA_PRINCIPAL.maximo]} passo={2} dizer={emQuadrados} valor={ilhas.principal} aoMudar={(principal) => mudar({ principal })} />
        <Regua id="lb-cidade-ilhas-outras" rotulo="Tamanho das outras" limites={[TAMANHO_DAS_OUTRAS.minimo, TAMANHO_DAS_OUTRAS.maximo]} passo={1} dizer={emQuadrados} valor={ilhas.outras} aoMudar={(outras) => mudar({ outras })} />
        <div className="lb-field"><p className="lb-label lb-cidade-titulo">Quanto variam</p></div>
        <Regua id="lb-cidade-ilhas-variam" rotulo="Quanto variam" comTitulo menos="Todas iguais" mais="Bem diferentes" valor={ilhas.varia} aoMudar={(varia) => mudar({ varia })} />
        <Regua id="lb-cidade-ilhas-mar" rotulo="Mar entre elas" limites={[MAR_ENTRE_ELAS.minimo, MAR_ENTRE_ELAS.maximo]} passo={1} dizer={emQuadrados} valor={marEntreElas(ilhas, false)} aoMudar={(distancia) => mudar({ distancia })} />
        <ReguaOuAutomatica id="lb-cidade-ilhas-sem-casa" rotulo="Ilhas sem casa" minimo={ILHAS_SEM_CASA.minimo} maximo={Math.max(ILHAS_SEM_CASA.minimo, quantas - 1)} dizer={ilhasEmTexto} valor={ilhas.semCasa} aoMudar={(semCasa) => mudar({ semCasa })} />
        <Escolha rotulo="Beira das ilhas" opcoes={BEIRAS} valor={ilhas.beira} aoEscolher={(beira) => mudar({ beira })} />
        <MuralhaDoMar ajuda="Fecha a cidade da ilha principal, com um portão em cada rua." />
        <Chave nome="Farol nas ilhas sem casa" ajuda="Uma sim, outra não: a outra tem uma ruína." valor={ilhas.farol} aoMudar={(farol) => mudar({ farol })} />
        <EnfeitesDoMar />
        <button type="button" className="lb-btn lb-btn--block" onClick={() => mudarEscolhas({ ilhas: ILHAS_DE_FABRICA, noMar: MAR_DE_FABRICA })}>Voltar ao de fábrica</button>
      </CollapsibleSection>
    </>
  )
}

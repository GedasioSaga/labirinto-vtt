import { ENTRADAS, MAIS_PONTES_NA_FORTALEZA, LIMITES_DO_FORMATO, MARGENS, PONTES, formatosDoTipo, quantosRios, riosDoFormato, valeNoFormato } from '../../regras/cidade/formatos/escolhas'
import { formatoNoCartao } from '../../regras/cidade/formatos/noCartao'
import { mudarFormato } from '../../stores/cidade/formato'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { EscolhasDoFormato } from '../../types/mapa/formatoDaCidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { Chave, Escolha, ReguaOuAutomatica } from './Escolha'
import { BlocoDoFormato, RefazerComEstas } from './EscolhasDoFormato'
import { Regua } from './Regua'

/** A ÁGUA POR DENTRO DA CIDADE (P66): rio, afluente, canal e lago, a margem e as pontes. O que não muda nada no formato escolhido não aparece. */
export function EscolhasDaAguaDentro({ ocupado }: { readonly ocupado: boolean }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const { tipo } = escolhas
  if (formatosDoTipo(tipo).length === 0) return null
  const f = formatoNoCartao(escolhas)
  const vale = (qual: keyof EscolhasDoFormato): boolean => valeNoFormato(qual, f, tipo)
  const [menosRios, maisRios] = riosDoFormato(f.qual)
  const { minimo, maximo } = LIMITES_DO_FORMATO.pontes
  return (
    <BlocoDoFormato titulo="Água na cidade" ocupado={ocupado}>
      {vale('rios') && <Regua id="lb-formato-rios" rotulo="Rios" limites={[menosRios, maisRios]} passo={1} dizer={(n) => (n === 0 ? 'Nenhum' : String(n))} valor={quantosRios(f)} aoMudar={(rios) => mudarFormato({ rios })} />}
      {vale('largRio') && <Regua id="lb-formato-largura" rotulo="Largura do rio" comTitulo menos="Estreito" mais="Largo" valor={f.largRio} aoMudar={(largRio) => mudarFormato({ largRio })} />}
      {vale('serpente') && <Regua id="lb-formato-curvas" rotulo="Curvas da água" comTitulo menos="Reta" mais="Sinuosa" valor={f.serpente} aoMudar={(serpente) => mudarFormato({ serpente })} />}
      <CollapsibleSection id="cidade-formato-agua" title="Mais escolhas da água" defaultOpen={false} headingLevel={3} lazy>
        {vale('entra') && <Escolha rotulo="De onde a água vem" opcoes={ENTRADAS} valor={f.entra ?? 'sorteado'} aoEscolher={(entra) => mudarFormato({ entra: entra === 'sorteado' ? null : entra })} />}
        {vale('afluente') && <Chave nome="Afluente" ajuda="Um rio menor que chega no maior." valor={f.afluente} aoMudar={(afluente) => mudarFormato({ afluente })} />}
        <Chave nome="Canal em volta do meio" ajuda="De pedra, em volta do meio da cidade." valor={f.anel ?? f.qual === 'circulos'} aoMudar={(anel) => mudarFormato({ anel })} />
        {vale('lago') && <Chave nome="Lago" ajuda="Num bairro, com casas em volta." valor={f.lago} aoMudar={(lago) => mudarFormato({ lago })} />}
        {vale('margem') && <Escolha rotulo="Margem" opcoes={MARGENS} valor={f.margem} aoEscolher={(margem) => mudarFormato({ margem })} />}
        {vale('pontes') && <ReguaOuAutomatica id="lb-formato-pontes" rotulo="Pontes" minimo={minimo} maximo={f.qual === 'fortaleza' ? MAIS_PONTES_NA_FORTALEZA : maximo} valor={f.pontes} aoMudar={(pontes) => mudarFormato({ pontes })} />}
        {vale('ponte') && <Escolha rotulo="Tipo das pontes" opcoes={PONTES} valor={f.ponte} aoEscolher={(ponte) => mudarFormato({ ponte })} />}
      </CollapsibleSection>
      <RefazerComEstas />
    </BlocoDoFormato>
  )
}

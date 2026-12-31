import type { ReactNode } from 'react'
import { LIMITES_DO_FORMATO, formatosDoTipo, porQueFaltam, valeNoFormato } from '../../regras/cidade/formatos/escolhas'
import { formatoNoCartao } from '../../regras/cidade/formatos/noCartao'
import { prontasDoTipo } from '../../regras/cidade/formatos/prontas'
import { sempreMurado, temCastelo } from '../../regras/cidade/formatos/qualFormato'
import { QUANTAS_RUAS_GRANDES, TRACADOS } from '../../regras/cidade/pronta/escolhas'
import { erguerACidade } from '../../stores/cidade/fazerACidade'
import { erguerAPronta, escolherFormato, mudarFormato, sortearACidade } from '../../stores/cidade/formato'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import type { EscolhasDaCidade } from '../../types/mapa/cidade'
import type { EscolhasDoFormato as Formato } from '../../types/mapa/formatoDaCidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { Chave, Escolha, ReguaOuAutomatica, emQuadrados } from './Escolha'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'
import { DesenhoDoFormato } from './desenhosDosFormatos'
import './formato.css'

const porCento = (v: number): string => `${v}%`
type ReguaInteira = 'circulos' | 'degraus' | 'pedacos' | 'bairros' | 'favela' | 'tamanho' | 'pracaTam' | 'torres' | 'folga'

/** Uma régua de número inteiro do formato, com os limites dela. A que não muda nada neste formato não aparece. */
export function ReguaDoFormato({ qual, rotulo, passo = 1, dizer = String }: { readonly qual: ReguaInteira; readonly rotulo: string; readonly passo?: number; readonly dizer?: (n: number) => string }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const f = formatoNoCartao(escolhas)
  if (!valeNoFormato(qual, f, escolhas.tipo)) return null
  const { minimo, maximo } = LIMITES_DO_FORMATO[qual]
  return <Regua id={`lb-formato-${qual}`} rotulo={rotulo} limites={[minimo, maximo]} passo={passo} dizer={dizer} valor={f[qual]} aoMudar={(v) => mudarFormato({ [qual]: v })} />
}

const soOQuePedeRefazer = ({ formato, muralhas, tracado, ruasGrandes }: EscolhasDaCidade): string => JSON.stringify([formato, muralhas, tracado, ruasGrandes])

/** As réguas mexidas ainda não estão na cidade do mapa: o botão que a refaz aparece junto delas. */
export function RefazerComEstas() {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const pronta = useMapStore((s) => s.map.cidade?.pronta)
  if (pronta === undefined || pronta.escolhas.tipo !== escolhas.tipo || soOQuePedeRefazer(pronta.escolhas) === soOQuePedeRefazer(escolhas)) return null
  return <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={() => erguerACidade(pronta.botao, false, pronta.semente)}>Refazer com estas escolhas</button>
}

/** Um grupo de escolhas do formato. Enquanto a cidade nasce, tudo fica no lugar e não responde. */
export function BlocoDoFormato({ titulo, ocupado, children }: { readonly titulo: string; readonly ocupado: boolean; readonly children: ReactNode }) {
  return (
    <fieldset className="lb-formato-bloco" disabled={ocupado}>
      <legend className="lb-label">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function SoDosDegraus({ f }: { readonly f: Formato }) {
  if (f.qual !== 'degraus') return null
  return (
    <>
      <Regua id="lb-formato-altura" rotulo="Altura de cada degrau" comTitulo menos="Baixa" mais="Alta" valor={f.alturaDegrau} aoMudar={(alturaDegrau) => mudarFormato({ alturaDegrau })} />
      <Chave nome="Muros entre os terraços" ajuda="Ligam uma muralha à outra." valor={f.divisas} aoMudar={(divisas) => mudarFormato({ divisas })} />
      <Chave nome="Abismo" ajuda="Morde a cidade, com a ponte comprida até a vila do outro lado." valor={f.abismo} aoMudar={(abismo) => mudarFormato({ abismo })} />
    </>
  )
}

/** OS OITO FORMATOS (P66): um clique no desenho refaz a cidade nele. No tipo que tem outra forma, só a frase do porquê. */
export function EscolhasDoFormato({ ocupado }: { readonly ocupado: boolean }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const { tipo } = escolhas
  const formatos = formatosDoTipo(tipo)
  const faltam = porQueFaltam(tipo)
  const porque = faltam !== null && <p className="lb-field__hint lb-field__hint--fixa">{faltam}</p>
  if (formatos.length === 0) return <>{porque}</>
  const f = formatoNoCartao(escolhas)
  const nomeDe = (qual: Formato['qual']): string => formatos.find((o) => o.id === qual)?.nome ?? ''
  const comMais = f.qual === 'degraus' || valeNoFormato('castelo', f, tipo)
  return (
    <BlocoDoFormato titulo="Formato da cidade" ocupado={ocupado}>
      <GrupoDeEscolha
        rotulo="Formato da cidade" className="lb-formatos" opcaoClassName="lb-formato" opcoes={formatos.map((o) => ({ valor: o.id, nome: o.nome }))} valor={f.qual} aoEscolher={escolherFormato}
        desenhar={(qual) => <><DesenhoDoFormato qual={qual} /><span>{nomeDe(qual)}</span></>}
      />
      {porque}
      <button type="button" className="lb-btn lb-btn--block" onClick={sortearACidade}>{ocupado ? 'Montando a cidade...' : 'Sortear tudo'}</button>
      <ReguaDoFormato qual="circulos" rotulo="Quantos círculos" />
      <ReguaDoFormato qual="degraus" rotulo="Quantos degraus" />
      <ReguaDoFormato qual="pedacos" rotulo="Quantos bairros no canal" />
      {comMais && (
        <CollapsibleSection id="cidade-formato-mais" title="Mais escolhas do formato" defaultOpen={false} headingLevel={3} lazy>
          <SoDosDegraus f={f} />
          {valeNoFormato('castelo', f, tipo) && <Chave nome="Castelo" ajuda="No meio da cidade, com muro e torres próprias." valor={temCastelo(f)} aoMudar={(castelo) => mudarFormato({ castelo })} />}
        </CollapsibleSection>
      )}
      <RefazerComEstas />
    </BlocoDoFormato>
  )
}

const MURALHAS = [{ id: 0, nome: 'Nenhuma' }, { id: 1, nome: 'Uma' }, { id: 2, nome: 'Duas' }] as const // as const: os valores são os do tipo das escolhas
const ouNenhuma = (n: number): string => (n === 0 ? 'Nenhuma' : String(n))
const AS_VILAS_DO_FORMATO = 3

/** O que fica fora dos muros, e as medidas da cidade que tem um formato. */
export function EmVoltaEPorDentro({ ocupado }: { readonly ocupado: boolean }) {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const mudar = useObraDaCidade((s) => s.mudarEscolhas)
  const { tipo, formato } = escolhas
  if (formatosDoTipo(tipo).length === 0) return null
  const f = formatoNoCartao(escolhas)
  const { minimo, maximo } = LIMITES_DO_FORMATO.aldeias
  return (
    <>
      <BlocoDoFormato titulo="Em volta da cidade" ocupado={ocupado}>
        <Regua id="lb-formato-aldeias" rotulo="Vilas em volta" limites={[minimo, maximo]} passo={1} dizer={ouNenhuma} valor={f.aldeias ?? (formato === undefined ? 0 : AS_VILAS_DO_FORMATO)} aoMudar={(aldeias) => mudarFormato({ aldeias })} />
        <ReguaDoFormato qual="favela" rotulo="Bairro pobre fora dos muros" dizer={ouNenhuma} />
        <RefazerComEstas />
      </BlocoDoFormato>
      {formato !== undefined && (
        <BlocoDoFormato titulo="Por dentro da cidade" ocupado={ocupado}>
          <ReguaDoFormato qual="tamanho" rotulo="Tamanho da cidade" passo={5} dizer={porCento} />
          {f.qual === 'centro' && (
            <>
              <Escolha rotulo="Traçado" opcoes={TRACADOS} valor={escolhas.tracado} aoEscolher={(tracado) => mudar({ tracado })} />
              <ReguaOuAutomatica id="lb-formato-ruas-grandes" rotulo="Ruas grandes" minimo={QUANTAS_RUAS_GRANDES.minimo} maximo={QUANTAS_RUAS_GRANDES.maximo} valor={escolhas.ruasGrandes} aoMudar={(ruasGrandes) => mudar({ ruasGrandes })} />
            </>
          )}
          {!sempreMurado(f.qual) && <Escolha rotulo="Muralhas" opcoes={MURALHAS} valor={escolhas.muralhas} aoEscolher={(muralhas) => mudar({ muralhas })} />}
          <CollapsibleSection id="cidade-formato-dentro" title="Mais medidas" defaultOpen={false} headingLevel={3} lazy>
            {(sempreMurado(f.qual) || escolhas.muralhas > 0) && <ReguaDoFormato qual="torres" rotulo="Torre a cada" dizer={emQuadrados} />}
            <ReguaDoFormato qual="pracaTam" rotulo="Tamanho das praças" passo={5} dizer={porCento} />
            <ReguaDoFormato qual="folga" rotulo="Mais campo em volta" passo={5} dizer={(n) => (n === 0 ? 'O de sempre' : `mais ${emQuadrados(n)}`)} />
          </CollapsibleSection>
          <RefazerComEstas />
        </BlocoDoFormato>
      )}
    </>
  )
}

/** Uma cidade pronta de cada formato que cabe no tipo: um clique a faz nascer, e as escolhas dela vão para os controles. */
export function CidadesProntas({ ocupado }: { readonly ocupado: boolean }) {
  const tipo = useObraDaCidade((s) => s.escolhas.tipo)
  const prontas = prontasDoTipo(tipo)
  if (prontas.length === 0) return null
  return (
    <BlocoDoFormato titulo="Cidades prontas" ocupado={ocupado}>
      <div className="lb-formato-prontas">
        {prontas.map((pronta) => (
          <button key={pronta.nome} type="button" className="lb-formato-pronta" onClick={() => erguerAPronta(pronta)}>
            <DesenhoDoFormato qual={pronta.formato.qual} />
            <span>{pronta.nome}</span>
          </button>
        ))}
      </div>
      <p className="lb-field__hint lb-field__hint--fixa">Cada uma nasce com as escolhas dela, que vão para os controles daqui. Um Ctrl+Z traz a cidade de antes.</p>
    </BlocoDoFormato>
  )
}

import { monumentosEmTexto } from '../../regras/cidade/emTexto'
import { ESTILOS_DO_IMPERIO, AVENIDAS, CORES_DA_BANDEIRA, FABRICA_DO_IMPERIO, MAIOR_TAMANHO, MAIS_MONUMENTOS, MENOR_TAMANHO, QUAIS_MONUMENTOS, corDaBandeira } from '../../regras/cidade/imperio/estilos'
import { MONUMENTOS } from '../../regras/cidade/imperio/monumentos'
import { IMPERIOS_PRONTOS } from '../../regras/cidade/pronta/imperiosProntos'
import { mudarImperio } from '../../stores/cidade/aparencia'
import { erguerOImperio } from '../../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { EscolhasDoImperio as Imperio, TipoDoMonumento } from '../../types/mapa/imperio'
import { CollapsibleSection } from '../CollapsibleSection'
import { Chave, Escolha } from './Escolha'
import { Regua } from './Regua'
import './imperio.css'

const MURALHAS: readonly { readonly id: Imperio['muralhas']; readonly nome: string }[] = [{ id: 0, nome: 'Nenhuma' }, { id: 1, nome: 'Uma' }, { id: 2, nome: 'Duas' }, { id: 3, nome: 'Três' }]
const MENOS_MONUMENTOS = 3
/** Um passo antes do menor: a cidade decide, e a cheia tem mais que a comum. */
const POR_CONTA_DELA = MENOS_MONUMENTOS - 1
const quantosEmTexto = (n: number): string => (n === POR_CONTA_DELA ? 'Automático' : monumentosEmTexto(n))

/** Os três botões. Cada um nasce pronto, e as escolhas dele vão para os controles do cartão. */
export function ImperiosProntos() {
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">Impérios prontos</p>
      <div className="lb-imperio-prontos">
        {IMPERIOS_PRONTOS.map(({ id, nome }, i) => (
          <button key={id} type="button" className={`lb-btn lb-btn--block${i === 0 ? ' lb-btn--primary' : ''}`} onClick={() => erguerOImperio(id)}>{nome}</button>
        ))}
      </div>
      <p className="lb-field__hint lb-field__hint--fixa">Nasce pronto, e as escolhas dele vão para os controles daqui. O da areia de ferro fica mais bonito com o Período em Tarde.</p>
    </div>
  )
}

/** Quais monumentos entram. O palácio está sempre na cidade. */
function QuaisMonumentos({ imperio, mudar, deSempre }: { readonly imperio: Imperio; readonly mudar: (muda: Partial<Imperio>) => void; readonly deSempre: boolean }) {
  const ligados = new Set(imperio.quais.split('+'))
  const trocar = (qual: TipoDoMonumento): void => mudar({ quais: QUAIS_MONUMENTOS.filter((m) => (m === qual ? !ligados.has(m) : ligados.has(m))).join('+') })
  return (
    <div className="lb-field" role="group" aria-labelledby="lb-imperio-quais">
      <p className="lb-label lb-cidade-titulo" id="lb-imperio-quais">
        Quais monumentos
        <output>{`${QUAIS_MONUMENTOS.filter((m) => ligados.has(m)).length + 1} de ${QUAIS_MONUMENTOS.length + 1}`}</output>
      </p>
      <div className="lb-imperio-quais">
        {QUAIS_MONUMENTOS.map((m) => (
          <button key={m} type="button" className="lb-cidade-opcao" aria-pressed={ligados.has(m) && (m !== 'porto' || imperio.canal)} disabled={m === 'porto' && !imperio.canal} onClick={() => trocar(m)}>{MONUMENTOS[m].nome}</button>
        ))}
      </div>
      <p className="lb-field__hint lb-field__hint--fixa">{`O palácio está sempre na cidade.${imperio.canal ? '' : deSempre ? ' O porto de rio precisa do Canal ligado.' : ' O porto de rio só cabe na capital de um centro, com o Canal ligado.'}`}</p>
    </div>
  )
}

function CorDaBandeira({ imperio }: { readonly imperio: Imperio }) {
  return (
    <div className="lb-field" role="group" aria-labelledby="lb-imperio-bandeira">
      <p className="lb-label lb-cidade-titulo" id="lb-imperio-bandeira">
        Cor da bandeira
        <output>{CORES_DA_BANDEIRA.find((c) => c.id === imperio.bandeira)?.nome ?? 'Sua cor'}</output>
      </p>
      <div className="lb-imperio-cores">
        {CORES_DA_BANDEIRA.map(({ id, nome, cor }) => (
          <button key={id} type="button" className="lb-imperio-cor" aria-pressed={imperio.bandeira === id} aria-label={nome} title={nome} style={{ background: cor }} onClick={() => mudarImperio({ bandeira: id })} />
        ))}
        <input type="color" className="lb-imperio-cor lb-imperio-cor--sua" aria-label="Outra cor" title="Outra cor" value={corDaBandeira(imperio.bandeira)} onChange={(e) => mudarImperio({ bandeira: `#${e.target.value.slice(1)}` }, 'cor-da-bandeira')} />
      </div>
    </div>
  )
}

/** O que muda na capital. O que move pedra vale para a próxima que nascer; o verde, a riqueza e as bandeiras, na hora. */
export function EscolhasDoImperio() {
  const imperio = useObraDaCidade((s) => s.escolhas.imperio) ?? FABRICA_DO_IMPERIO
  const mudarEscolhas = useObraDaCidade((s) => s.mudarEscolhas)
  // No formato, as muralhas e o tamanho são os dele, e a avenida, o canal e o aqueduto não existem.
  const deSempre = useObraDaCidade((s) => s.escolhas.formato === undefined)
  const mudar = (muda: Partial<Imperio>): void => mudarEscolhas({ imperio: { ...imperio, ...muda } })
  const { mata, riqueza, bandeiras, bandeira } = FABRICA_DO_IMPERIO
  return (
    <>
      <Escolha rotulo="Estilo" opcoes={ESTILOS_DO_IMPERIO} valor={imperio.estilo} aoEscolher={(estilo) => mudar({ estilo })} />
      {deSempre && <Escolha rotulo="Muralhas" opcoes={MURALHAS} valor={imperio.muralhas} aoEscolher={(muralhas) => mudar({ muralhas })} />}
      {deSempre && <Escolha rotulo="Avenida" opcoes={AVENIDAS} valor={imperio.avenida} aoEscolher={(avenida) => mudar({ avenida })} />}
      <Regua id="lb-imperio-monumentos" rotulo="Quantos monumentos" limites={[POR_CONTA_DELA, MAIS_MONUMENTOS]} passo={1} dizer={quantosEmTexto} valor={imperio.monumentos ?? POR_CONTA_DELA} aoMudar={(v) => mudar({ monumentos: v === POR_CONTA_DELA ? null : v })} />
      <CollapsibleSection id="cidade-imperio-mais" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
        <QuaisMonumentos imperio={deSempre ? imperio : { ...imperio, canal: false }} mudar={mudar} deSempre={deSempre} />
        {deSempre && (
          <>
            <Regua id="lb-imperio-tamanho" rotulo="Tamanho da cidade" limites={[MENOR_TAMANHO, MAIOR_TAMANHO]} passo={5} dizer={(v) => `${v}%`} valor={imperio.tamanho} aoMudar={(tamanho) => mudar({ tamanho })} />
            <Chave nome="Aqueduto" ajuda="Passa por cima das ruas e acaba nas termas." valor={imperio.aqueduto} aoMudar={(aqueduto) => mudar({ aqueduto })} />
            <Chave nome="Canal" ajuda="De pedra, com uma ponte em cada rua grande." valor={imperio.canal} aoMudar={(canal) => mudar({ canal })} />
          </>
        )}
        <Regua id="lb-imperio-mata" rotulo="Verde" comTitulo menos="Pouco" mais="Muito" valor={imperio.mata} aoMudar={(v, juntar) => mudarImperio({ mata: v }, juntar)} />
        <Regua id="lb-imperio-riqueza" rotulo="Riqueza" comTitulo menos="Decadente" mais="Reluzente" valor={imperio.riqueza} aoMudar={(v, juntar) => mudarImperio({ riqueza: v }, juntar)} />
        <Regua id="lb-imperio-bandeiras" rotulo="Bandeiras" comTitulo menos="Nenhuma" mais="Muitas" valor={imperio.bandeiras} aoMudar={(v, juntar) => mudarImperio({ bandeiras: v }, juntar)} />
        <CorDaBandeira imperio={imperio} />
        <button
          type="button"
          className="lb-btn lb-btn--block"
          onClick={() => {
            mudar({ ...FABRICA_DO_IMPERIO, estilo: imperio.estilo })
            mudarImperio({ mata, riqueza, bandeiras, bandeira })
          }}
        >
          Voltar ao de fábrica
        </button>
      </CollapsibleSection>
    </>
  )
}

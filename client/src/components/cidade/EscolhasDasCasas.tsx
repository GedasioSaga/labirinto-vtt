import { CORES_DO_DETALHE, ESTILOS, ESTILO_DE_FABRICA, PAREDES, PIERES_DO_ESTILO, corDoDetalhe } from '../../regras/cidade/estilo'
import { mudarEstilo } from '../../stores/cidade/aparencia'
import { temMar } from '../../regras/cidade/pronta/lugar'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import type { CorDoDetalhe, EstiloBranco } from '../../types/mapa/estiloDaCidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { escolhaDeCorDeAgora, umPassoPorEscolha } from '../umPassoPorEscolha'
import { Chave, Escolha } from './Escolha'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'

type Mudar = (muda: Partial<EstiloBranco>, juntar?: string) => void

const PRONTAS = CORES_DO_DETALHE.map(({ id, nome }) => ({ valor: id, nome }))
/** Nenhuma das prontas: o mestre escolheu a dele. */
const COR_LIVRE = 'livre'
const ehHex = (cor: string): cor is `#${string}` => cor.startsWith('#')

function CorDosDetalhes({ cor, aoMudar }: { readonly cor: CorDoDetalhe; readonly aoMudar: Mudar }) {
  const daVez = PRONTAS.find((p) => p.valor === cor)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">
        Cor dos detalhes
        <output>{daVez?.nome ?? 'A sua'}</output>
      </p>
      <div className="lb-cidade-detalhe">
        <GrupoDeEscolha<'azul' | 'agua' | 'terracota' | typeof COR_LIVRE>
          rotulo="Cor dos detalhes"
          className="lb-cidade-detalhe__prontas"
          opcaoClassName="lb-cidade-cor"
          opcoes={PRONTAS}
          valor={daVez?.valor ?? COR_LIVRE}
          aoEscolher={(v) => { if (v !== COR_LIVRE) aoMudar({ cor: v }) }}
          desenhar={(v) => <span className="lb-cidade-detalhe__amostra" style={{ background: v === COR_LIVRE ? undefined : corDoDetalhe(v) }} />}
        />
        <input
          ref={umPassoPorEscolha}
          type="color"
          className="lb-cidade-detalhe__livre"
          aria-label="Outra cor para os detalhes"
          title="Outra cor"
          value={corDoDetalhe(cor)}
          onChange={(evento) => {
            const { value } = evento.target
            if (ehHex(value)) aoMudar({ cor: value }, `cidade-cor-dos-detalhes-${escolhaDeCorDeAgora()}`)
          }}
        />
      </div>
    </div>
  )
}

/** As escolhas da cidade branca que não ficam à vista. */
function MaisDasCasas({ estilo, comMar, aoMudar }: { readonly estilo: EstiloBranco; readonly comMar: boolean; readonly aoMudar: Mudar }) {
  return (
    <CollapsibleSection id="cidade-casas-mais" title="Mais escolhas das casas" defaultOpen={false} headingLevel={3} lazy>
      <Regua id="lb-cidade-cones" rotulo="Telhados em cone" comTitulo menos="Nenhum" mais="Muitos" valor={estilo.cones} aoMudar={(cones, juntar) => aoMudar({ cones }, juntar)} />
      <Regua id="lb-cidade-abobadas" rotulo="Abóbadas" comTitulo menos="Nenhuma" mais="Muitas" valor={estilo.abobadas} aoMudar={(abobadas, juntar) => aoMudar({ abobadas }, juntar)} />
      <Regua id="lb-cidade-terracos" rotulo="Terraços com piscina e guarda-sol" comTitulo menos="Nenhum" mais="Muitos" valor={estilo.terracos} aoMudar={(terracos, juntar) => aoMudar({ terracos }, juntar)} />
      <Regua id="lb-cidade-flores" rotulo="Flores nos muros" comTitulo menos="Nenhuma" mais="Muitas" valor={estilo.flores} aoMudar={(flores, juntar) => aoMudar({ flores }, juntar)} />
      <Regua id="lb-cidade-palmeiras" rotulo="Palmeiras, oliveiras e pinheiros" comTitulo menos="Nenhum" mais="Muitos" valor={estilo.palmeiras} aoMudar={(palmeiras, juntar) => aoMudar({ palmeiras }, juntar)} />
      <Chave nome="Torre do sino" ajuda="Branca, com cúpula, num canto da praça." valor={estilo.sino} aoMudar={(sino) => aoMudar({ sino })} />
      {comMar && <Escolha rotulo="Píer e cais" opcoes={PIERES_DO_ESTILO} valor={estilo.pier} aoEscolher={(pier) => aoMudar({ pier })} />}
      <button type="button" className="lb-btn lb-btn--block" onClick={() => aoMudar(ESTILO_DE_FABRICA)}>Voltar ao de fábrica</button>
    </CollapsibleSection>
  )
}

/** De que jeito são as casas, em qualquer tipo de cidade. Muda na hora as que estão no mapa, sem tirar nenhuma do lugar, e vale para a próxima. */
export function EscolhasDasCasas() {
  const estilo = useObraDaCidade((s) => s.escolhas.estilo)
  const vaiTerMar = useObraDaCidade((s) => temMar(s.escolhas))
  const jaTemMar = useMapStore((s) => s.map.cidade?.mar !== undefined)
  const mudar: Mudar = (muda, juntar) => mudarEstilo({ ...(estilo ?? ESTILO_DE_FABRICA), ...muda }, juntar)
  return (
    <>
      <Escolha rotulo="Casas" opcoes={ESTILOS} valor={estilo === undefined ? 'telhas' : 'branca'} aoEscolher={(qual) => mudarEstilo(qual === 'branca' ? ESTILO_DE_FABRICA : null)} />
      {estilo !== undefined && (
        <>
          <Escolha rotulo="Cor da parede" opcoes={PAREDES} valor={estilo.parede} aoEscolher={(parede) => mudar({ parede })} />
          <CorDosDetalhes cor={estilo.cor} aoMudar={mudar} />
          <Regua id="lb-cidade-cupulas" rotulo="Cúpulas" comTitulo menos="Nenhuma" mais="Muitas" valor={estilo.cupulas} aoMudar={(cupulas, juntar) => mudar({ cupulas }, juntar)} />
          <MaisDasCasas estilo={estilo} comMar={vaiTerMar || jaTemMar} aoMudar={mudar} />
        </>
      )}
    </>
  )
}

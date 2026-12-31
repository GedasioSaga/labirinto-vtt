import { ventoDoMapa } from '../../lib/ambiente'
import { REGUAS_DOS_CAMPOS, REGUAS_DO_DESERTO, REGUAS_DO_FERRO, TERRENOS, ehCampo, terrenoDeFabrica, type ReguaDoTerreno } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { TEMPESTADE_DE_FABRICA, naAreiaDeFerro } from '../../regras/cidade/emVolta/tempestade'
import { mudarTempestade, mudarTerreno } from '../../stores/cidade/aparencia'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import type { CampoDaCidade, DesertoDaCidade, FerroDaCidade, TerrenoDaCidade } from '../../types/mapa/terrenoDaCidade'
import { CollapsibleSection } from '../CollapsibleSection'
import { RosaDoVento } from '../RosaDoVento'
import { Chave, Escolha } from './Escolha'
import { Regua } from './Regua'

/** As réguas de um terreno: as que ficam à vista, ou as de "Mais escolhas". */
function Reguas<K extends string>({ reguas, aVista, valorDe, mudar }: {
  readonly reguas: readonly ReguaDoTerreno<K>[]
  readonly aVista: boolean
  readonly valorDe: (id: K) => number
  readonly mudar: (id: K, valor: number, juntar: string) => void
}) {
  return reguas.filter((r) => (r.aVista === true) === aVista).map(({ id, nome, menos, mais }) => (
    <Regua key={id} id={`lb-terreno-${id}`} rotulo={nome} comTitulo menos={menos} mais={mais} valor={valorDe(id)} aoMudar={(v, juntar) => mudar(id, v, juntar)} />
  ))
}

/** De onde vêm as dunas e a tempestade: o vento é o da cena, o mesmo da chuva e da fumaça. */
function OVento() {
  const vento = useMapStore((s) => ventoDoMapa(s.map))
  const setAmbiente = useMapStore((s) => s.setAmbiente)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">O vento sopra</p>
      <RosaDoVento rotulo="Para onde o vento sopra" direcao={vento.direcao} onEscolher={(direcao) => setAmbiente({ vento: { direcao, forca: vento.forca } })} />
      <p className="lb-field__hint lb-field__hint--fixa">É o vento da cena: as dunas deitam para o lado dele, e a chuva e a fumaça também.</p>
    </div>
  )
}

function ATempestade() {
  // Com a areia de ferro no mapa, vale o que está caindo nele; senão, o que a próxima cidade vai trazer.
  const doMapa = useMapStore((s) => (naAreiaDeFerro(s.map) ? s.map.ambiente?.tempestadeDeFerro ?? null : undefined))
  const daProxima = useObraDaCidade((s) => s.tempestade)
  const { ligada, forca, velocidade, faiscas } = (doMapa === undefined ? daProxima : doMapa) ?? TEMPESTADE_DE_FABRICA
  return (
    <>
      <Chave nome="Tempestade de ferro" ajuda="Uma cortina de areia negra que passa devagar. Não tapa a visão de ninguém." valor={ligada} aoMudar={(v) => mudarTempestade({ ligada: v })} />
      {ligada && (
        <>
          <Regua id="lb-tempestade-forca" rotulo="Força da tempestade" comTitulo menos="Fraca" mais="Forte" valor={forca} aoMudar={(v, juntar) => mudarTempestade({ forca: v }, juntar)} />
          <Regua id="lb-tempestade-velocidade" rotulo="Velocidade da tempestade" comTitulo menos="Lenta" mais="Rápida" valor={velocidade} aoMudar={(v, juntar) => mudarTempestade({ velocidade: v }, juntar)} />
          <Regua id="lb-tempestade-faiscas" rotulo="Faíscas e raios" comTitulo menos="Nenhum" mais="Muitos" valor={faiscas} aoMudar={(v, juntar) => mudarTempestade({ faiscas: v }, juntar)} />
        </>
      )}
    </>
  )
}

function DoDeserto({ terreno, aVista }: { readonly terreno: DesertoDaCidade; readonly aVista: boolean }) {
  const mudar = (muda: Partial<DesertoDaCidade>, juntar?: string): void => mudarTerreno({ ...terreno, ...muda }, juntar)
  return (
    <>
      <Reguas reguas={REGUAS_DO_DESERTO} aVista={aVista} valorDe={(id) => terreno[id]} mudar={(id, v, juntar) => mudar({ [id]: v }, juntar)} />
      {!aVista && <Chave nome="Caravana na trilha" ajuda="Camelos, tendas e a trilha marcada por estacas." valor={terreno.caravana} aoMudar={(caravana) => mudar({ caravana })} />}
    </>
  )
}

const DoFerro = ({ terreno, aVista }: { readonly terreno: FerroDaCidade; readonly aVista: boolean }) => (
  <Reguas reguas={REGUAS_DO_FERRO} aVista={aVista} valorDe={(id) => terreno[id]} mudar={(id, v, juntar) => mudarTerreno({ ...terreno, [id]: v }, juntar)} />
)

const DoCampo = ({ terreno, aVista }: { readonly terreno: CampoDaCidade; readonly aVista: boolean }) => (
  <Reguas reguas={REGUAS_DOS_CAMPOS[terreno.qual]} aVista={aVista} valorDe={(id) => terreno[id] ?? 0} mudar={(id, v, juntar) => mudarTerreno({ ...terreno, [id]: v }, juntar)} />
)

function DoTerreno({ terreno, aVista }: { readonly terreno: TerrenoDaCidade; readonly aVista: boolean }) {
  if (ehCampo(terreno)) return <DoCampo terreno={terreno} aVista={aVista} />
  return terreno.qual === 'deserto' ? <DoDeserto terreno={terreno} aVista={aVista} /> : <DoFerro terreno={terreno} aVista={aVista} />
}

/** O chão em volta da cidade, em qualquer tipo dela. Muda na hora a que está no mapa, sem tirar nenhuma casa do lugar, e vale para a próxima. */
export function EscolhasDoTerreno() {
  const terreno = useObraDaCidade((s) => s.escolhas.terreno)
  return (
    <>
      <Escolha rotulo="Terreno em volta" opcoes={TERRENOS} valor={terreno?.qual ?? 'grama'} aoEscolher={(qual) => mudarTerreno(qual === 'grama' ? null : terrenoDeFabrica(qual))} />
      {terreno !== undefined && (
        <>
          <DoTerreno terreno={terreno} aVista />
          {terreno.qual === 'ferro' && <ATempestade />}
          <CollapsibleSection id="cidade-terreno-mais" title="Mais escolhas do terreno" defaultOpen={false} headingLevel={3} lazy>
            <DoTerreno terreno={terreno} aVista={false} />
            {!ehCampo(terreno) && <OVento />}
            <button type="button" className="lb-btn lb-btn--block" onClick={() => mudarTerreno(terrenoDeFabrica(terreno.qual))}>Voltar ao de fábrica</button>
          </CollapsibleSection>
        </>
      )}
    </>
  )
}

import { useId, useState } from 'react'
import { RAIO_QUE_FERE_PADRAO } from '../../regras/atmosfera/jogo'
import { LIMITES_DA_AREA, LIMITES_DO_JOGO } from '../../regras/atmosfera/limites'
import { useMapStore } from '../../stores/mapStore'
import { useRaiosNaAreaStore } from '../../stores/raiosNaAreaStore'
import type { AreaDeRaios, TipoDaForma } from '../../types/mapa/raiosNaArea'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import { IconeDeRaio } from './IconeDeRaio'
import './raiosNaArea.css'
import { Regua } from './Regua'

const T = {
  botao: 'Raios numa área',
  naMao: 'Arraste no mapa para marcar',
  dicaDaMao: 'Aperte no mapa, arraste e solte: a área nasce ali, já chovendo raio. Esc desiste.',
  pararTodas: 'Parar todas',
  porMinuto: 'Por minuto',
  forca: 'Força',
  tempo: 'Quanto tempo',
  segundos: 'Segundos',
  onde: 'Onde cai',
  dicaDosAltos: 'Cai nas torres, nas árvores grandes e nos prédios da área. Sem nenhum, cai num telhado ou em qualquer lugar dela.',
  dicaDeQualquer: 'Cai a céu aberto e em cima dos telhados da área. Dentro de casa, de sala fechada e de caverna, não. Um para-raios puxa todos.',
  fere: 'O raio machuca quem estiver perto',
  dicaDoDano: 'O dano aparece numa carta, e só sai da ficha quando você aplicar. Os raios seguidos somam na mesma carta.',
  dano: 'Dano',
  casas: 'Alcance',
  som: 'Som do trovão',
  apagar: 'Apagar a área',
} as const

const FORMAS: readonly OpcaoDoSeg<TipoDaForma>[] = [
  { valor: 'retangulo', rotulo: 'Retângulo' },
  { valor: 'circulo', rotulo: 'Círculo' },
  { valor: 'mao', rotulo: 'À mão' },
]
const NOME_DA_FORMA: Readonly<Record<TipoDaForma, string>> = { retangulo: 'retângulo', circulo: 'círculo', mao: 'à mão' }

type Tempo = 'sempre' | '30' | '60' | '300' | 'outro'
const TEMPOS: readonly OpcaoDoSeg<Tempo>[] = [
  { valor: 'sempre', rotulo: 'Até eu parar' },
  { valor: '30', rotulo: '30 s' },
  { valor: '60', rotulo: '1 min' },
  { valor: '300', rotulo: '5 min' },
  { valor: 'outro', rotulo: 'Outro' },
]
type Onde = 'qualquer' | 'altos'
const ONDES: readonly OpcaoDoSeg<Onde>[] = [
  { valor: 'qualquer', rotulo: 'Em qualquer lugar' },
  { valor: 'altos', rotulo: 'Só no que é alto' },
]
const SEM_AREAS: readonly AreaDeRaios[] = []

const comTempo = ({ duraS: _antes, ...area }: AreaDeRaios, duraS: number | undefined): AreaDeRaios => (duraS === undefined ? area : { ...area, duraS })
const comOnde = ({ soNosAltos: _antes, ...area }: AreaDeRaios, onde: Onde): AreaDeRaios => (onde === 'altos' ? { ...area, soNosAltos: true } : area)
const comDano = ({ fere: _antes, ...area }: AreaDeRaios, fere: AreaDeRaios['fere']): AreaDeRaios => (fere === undefined ? area : { ...area, fere })
const comSom = ({ semSom: _antes, ...area }: AreaDeRaios, som: boolean): AreaDeRaios => (som ? area : { ...area, semSom: true })

/** "Raios numa área", ao lado do "Cai um raio aqui". */
export function BotaoDosRaiosNumaArea({ descritoPor }: { descritoPor: string }) {
  const naMao = useRaiosNaAreaStore((s) => s.naMao !== null)
  return (
    <button type="button" className="lb-btn" aria-pressed={naMao} aria-describedby={descritoPor} onClick={() => useRaiosNaAreaStore.getState().pegar(naMao ? null : 'retangulo')}>
      <IconeDeRaio />
      {naMao ? T.naMao : T.botao}
    </button>
  )
}

/** Embaixo dos dois botões: a forma que está na mão, as áreas desta cena e o "Parar todas". */
export function RaiosNumaArea() {
  const naMao = useRaiosNaAreaStore((s) => s.naMao)
  const chovendo = useRaiosNaAreaStore((s) => s.chovendo)
  const mapId = useMapStore((s) => s.map.id)
  const areas = useMapStore((s) => s.map.areasDeRaios) ?? SEM_AREAS
  if (naMao === null && areas.length === 0 && chovendo.length === 0) return null
  const emOutraCena = chovendo.filter((c) => c.mapId !== mapId).length
  return (
    <div className="lb-raios">
      {naMao !== null && (
        <>
          <CampoSeg nomeAcessivel="Forma da área de raios" opcoes={FORMAS} valor={naMao} onChange={useRaiosNaAreaStore.getState().pegar} />
          <p className="lb-field__hint" role="status">{T.dicaDaMao}</p>
        </>
      )}
      {areas.length > 0 && <ul className="lb-raios__lista">{areas.map((area, i) => <AreaNoCartao key={area.id} area={area} nome={`Área ${i + 1}`} mapId={mapId} />)}</ul>}
      {emOutraCena > 0 && <p className="lb-field__hint">{emOutraCena === 1 ? 'Chove raio numa área de outra cena.' : `Chove raio em ${emOutraCena} áreas de outras cenas.`}</p>}
      {chovendo.length > 0 && (
        <button type="button" className="lb-btn lb-btn--compact" onClick={useRaiosNaAreaStore.getState().pararTodas}>{chovendo.length === 1 ? T.pararTodas : `${T.pararTodas} (${chovendo.length})`}</button>
      )}
    </div>
  )
}

function AreaNoCartao({ area, nome, mapId }: { area: AreaDeRaios; nome: string; mapId: string }) {
  const chovendo = useRaiosNaAreaStore((s) => s.chovendo.some((c) => c.mapId === mapId && c.areaId === area.id))
  const aberta = useRaiosNaAreaStore((s) => s.escolhida === area.id)
  const { escolher, comecar, parar } = useRaiosNaAreaStore.getState()
  const corpoId = useId()
  return (
    <li className="lb-raios__area" data-chovendo={chovendo || undefined}>
      <div className="lb-raios__cab">
        <button type="button" className="lb-raios__nome" aria-expanded={aberta} aria-controls={corpoId} onClick={() => escolher(aberta ? null : area.id)}>
          {nome}
          <small>{`${NOME_DA_FORMA[area.forma.tipo]}, ${area.porMinuto} por minuto${area.fere === undefined ? '' : `, dano ${area.fere.dano}`}`}</small>
        </button>
        <button type="button" className="lb-btn lb-btn--compact" aria-label={chovendo ? `Parar a ${nome}` : `Começar a ${nome}`} onClick={() => (chovendo ? parar(mapId, area.id) : comecar(mapId, area))}>{chovendo ? 'Parar' : 'Começar'}</button>
      </div>
      <div id={corpoId} hidden={!aberta}>{aberta && <Escolhas area={area} mapId={mapId} chovendo={chovendo} />}</div>
    </li>
  )
}

function Escolhas({ area, mapId, chovendo }: { area: AreaDeRaios; mapId: string; chovendo: boolean }) {
  const [ondeId, danoId] = [useId(), useId()]
  const { porMinuto, forca } = LIMITES_DA_AREA
  const { dano, casas } = LIMITES_DO_JOGO
  const mudar = (faz: (antes: AreaDeRaios) => AreaDeRaios, juntar?: string): void =>
    useMapStore.getState().mudarAreasDeRaios((antes) => antes.map((a) => (a.id === area.id ? faz(a) : a)), juntar === undefined ? undefined : `raios-${area.id}-${juntar}`)
  const apagar = (): void => {
    useRaiosNaAreaStore.getState().parar(mapId, area.id)
    useMapStore.getState().mudarAreasDeRaios((antes) => antes.filter((a) => a.id !== area.id))
  }
  const { fere } = area
  return (
    <div className="lb-raios__escolhas">
      <Regua rotulo={T.porMinuto} valor={area.porMinuto} minimo={porMinuto.minimo} maximo={porMinuto.maximo} passo={porMinuto.passo} leitura={area.porMinuto} onChange={(v) => mudar((a) => ({ ...a, porMinuto: v }), 'quantos')} />
      <Regua rotulo={T.forca} valor={Math.round(area.forca * 100)} minimo={forca.minimo * 100} maximo={forca.maximo * 100} passo={forca.passo * 100} onChange={(v) => mudar((a) => ({ ...a, forca: v / 100 }), 'forca')} />
      <QuantoTempo
        duraS={area.duraS}
        onChange={(duraS) => {
          mudar((a) => comTempo(a, duraS), 'tempo')
          // O tempo novo conta a partir de agora: quem mexe nele está vendo os raios.
          if (chovendo) useRaiosNaAreaStore.getState().comecar(mapId, { id: area.id, duraS })
        }}
      />
      <div aria-describedby={ondeId}><CampoSeg rotulo={T.onde} opcoes={ONDES} valor={area.soNosAltos === true ? 'altos' : 'qualquer'} onChange={(onde) => mudar((a) => comOnde(a, onde))} /></div>
      <p id={ondeId} className="lb-field__hint">{area.soNosAltos === true ? T.dicaDosAltos : T.dicaDeQualquer}</p>
      <Toggle label={T.fere} checked={fere !== undefined} describedBy={danoId} onChange={(liga) => mudar((a) => comDano(a, liga ? RAIO_QUE_FERE_PADRAO : undefined))} />
      {fere !== undefined && (
        <>
          <Regua rotulo={T.dano} valor={fere.dano} minimo={dano.minimo} maximo={dano.maximo} passo={dano.passo} leitura={fere.dano} onChange={(v) => mudar((a) => comDano(a, { ...fere, dano: v }), 'dano')} />
          <Regua rotulo={T.casas} valor={fere.casas} minimo={casas.minimo} maximo={casas.maximo} passo={casas.passo} leitura={fere.casas === 0 ? 'só ali' : fere.casas === 1 ? '1 casa' : `${fere.casas} casas`} onChange={(v) => mudar((a) => comDano(a, { ...fere, casas: v }), 'casas')} />
        </>
      )}
      <p id={danoId} className="lb-field__hint">{T.dicaDoDano}</p>
      <Toggle label={T.som} checked={area.semSom !== true} onChange={(som) => mudar((a) => comSom(a, som))} />
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={apagar}>{T.apagar}</button>
    </div>
  )
}

function QuantoTempo({ duraS, onChange }: { duraS: number | undefined; onChange: (duraS: number | undefined) => void }) {
  const [outro, setOutro] = useState(false)
  const campoId = useId()
  const pronto = duraS === undefined ? 'sempre' : TEMPOS.find(({ valor }) => valor === String(duraS))?.valor
  const valor: Tempo = outro ? 'outro' : (pronto ?? 'outro')
  const { minimo, maximo, padrao } = LIMITES_DA_AREA.duraS
  const escolher = (tempo: Tempo): void => {
    setOutro(tempo === 'outro')
    if (tempo === 'outro') onChange(duraS ?? padrao)
    else onChange(tempo === 'sempre' ? undefined : Number(tempo))
  }
  return (
    <div className="lb-atm__troca">
      <CampoSeg rotulo={T.tempo} opcoes={TEMPOS} valor={valor} onChange={escolher} />
      {valor === 'outro' && (
        <div className="lb-atm__segundos">
          <label htmlFor={campoId}>{T.segundos}</label>
          <input id={campoId} className="lb-input" type="number" min={minimo} max={maximo} step={5} value={duraS ?? padrao} onChange={(e) => onChange(Math.min(maximo, Math.max(minimo, Math.round(e.target.valueAsNumber) || minimo)))} />
        </div>
      )}
    </div>
  )
}

import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { ALCANCE_DO_BRILHO, ALCANCE_DO_SOM, BRILHO_PADRAO, brilhoAceso, FORCA_DO_BRILHO, INTERVALO_DO_SOM, SOM_DO_OBJETO_MAX_BYTES, SOM_PADRAO, somLigado, TINGE_DO_OBJETO } from '../../lib/brilhoESomDoObjeto'
import { carregarBytesDoMestre } from '../../lib/sons/aoVivo/carregadorDoMestre'
import type { BibliotecaDeSons, EfeitoDeSom, FonteDeArquivo } from '../../lib/sons/biblioteca'
import { pararAmostra, tocarAmostra } from '../../lib/sons/sonsDosObjetos/amostra'
import { PREFIXO_DO_SOM_PRONTO, SONS_PRONTOS, somProntoDaFonte } from '../../lib/sons/sonsDosObjetos/listaDosProntos'
import { assinarOuvirNoEditor, ouveOsObjetosNoEditor, ouvirOsObjetosNoEditor } from '../../lib/sons/sonsDosObjetos/ouvirNoEditor'
import { useBibliotecaDeSonsStore } from '../../stores/bibliotecaDeSonsStore'
import { useMapStore } from '../../stores/mapStore'
import type { BrilhoDoObjeto, Prop, SomDoObjeto } from '../../types/map'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { RitmoDaLuzControls } from '../RitmoDaLuzControls'
import { Toggle } from '../Toggle'

/**
 * BRILHO E SOM DO OBJETO (0.6.41, `lib/brilhoESomDoObjeto.ts`): cada efeito é uma chave com os ajustes dele embaixo, e
 * "Virar alarme" liga os dois já no compasso. Desligar guarda os ajustes. O mapa mostra e toca o resultado na hora.
 */

/** O "de vez em quando" de quem acabou de escolher, em segundos. */
const DE_VEZ_EM_QUANDO = { min: 8, max: 20 } as const
const FONTE_ATUAL = 'atual'
/** O tom de quem liga "Tinge o objeto" à mão: o mesmo do alarme. */
const TINGE_AO_LIGAR = BRILHO_PADRAO.tinge ?? 0.8

function nomeDoSom(som: SomDoObjeto): string {
  const pronto = somProntoDaFonte(som.fonte)
  return SONS_PRONTOS.find((s) => s.id === pronto)?.nome ?? som.nome ?? 'Som da biblioteca'
}

/** O resumo da ficha fechada: "Brilha · Alarme". */
export function resumoDoBrilhoESom(prop: Prop): string {
  const som = somLigado(prop)
  const partes = [...(brilhoAceso(prop) === undefined ? [] : ['Brilha']), ...(som === undefined ? [] : [nomeDoSom(som)])]
  return partes.length === 0 ? 'Nenhum' : partes.join(' · ')
}

/**
 * Os arquivos da biblioteca por categoria, na ordem da página dos Sons. O YouTube não toca num objeto. Também a escolha
 * do som do aviso da automação (`components/aoAcionar/SomDoAviso.tsx`).
 */
export function gruposDeArquivos(biblioteca: BibliotecaDeSons): { nome: string; sons: (EfeitoDeSom & { fonte: FonteDeArquivo })[] }[] {
  const arquivos = biblioteca.efeitos.filter((e): e is EfeitoDeSom & { fonte: FonteDeArquivo } => e.fonte.tipo === 'arquivo').sort((a, b) => a.ordem - b.ordem)
  const pastas = [...biblioteca.pastas].sort((a, b) => a.ordem - b.ordem)
  return [
    { nome: 'Da sua biblioteca', sons: arquivos.filter((e) => e.pastaId === null) },
    ...pastas.map((pasta) => ({ nome: pasta.nome, sons: arquivos.filter((e) => e.pastaId === pasta.id) })),
  ].filter((grupo) => grupo.sons.length > 0)
}

function ehEsteArquivo(som: SomDoObjeto, fonte: FonteDeArquivo): boolean {
  return som.fonte === fonte.ref && (som.corte?.inicioS ?? 0) === (fonte.inicioS ?? 0) && som.corte?.fimS === fonte.fimS
}

/**
 * Troca só de onde o som vem: volume, alcance e "desligado" ficam. O som curto já nasce "de vez em quando". O "Ouvir" do
 * som do aviso (`components/aoAcionar/SomDoAviso.tsx`) toca a amostra por aqui.
 */
export function comArquivo(som: SomDoObjeto, efeito: EfeitoDeSom & { fonte: FonteDeArquivo }): SomDoObjeto {
  const { corte: _corte, nome: _nome, aCada, ...resto } = som
  const { ref, inicioS, fimS } = efeito.fonte
  return {
    ...resto,
    fonte: ref,
    nome: efeito.nome,
    ...(inicioS === undefined && fimS === undefined ? {} : { corte: { inicioS: inicioS ?? 0, ...(fimS === undefined ? {} : { fimS }) } }),
    ...(efeito.loop ? {} : { aCada: aCada ?? { ...DE_VEZ_EM_QUANDO } }),
  }
}

function comPronto(som: SomDoObjeto, id: string): SomDoObjeto {
  const { corte: _corte, nome: _nome, ...resto } = som
  return { ...resto, fonte: `${PREFIXO_DO_SOM_PRONTO}${id}` }
}

interface DeslizanteProps {
  rotulo: string
  valor: number
  mostra: string
  min: number
  max: number
  passo: number
  onChange: (valor: number) => void
}

export function Deslizante({ rotulo, valor, mostra, min, max, passo, onChange }: DeslizanteProps) {
  const id = useId()
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{mostra}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={min} max={max} step={passo} value={valor} aria-valuetext={mostra} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  )
}

const casas = (n: number): string => `${String(n).replace('.', ',')} ${n === 1 ? 'casa' : 'casas'}`
const porcento = (n: number): string => `${Math.round(n * 100)}%`

function AjustesDoBrilho({ propId, brilho }: { propId: string; brilho: BrilhoDoObjeto }) {
  const setPropBrilho = useMapStore((state) => state.setPropBrilho)
  const corId = useId()
  const tingeId = useId()
  /** `arrasto`: o deslizante que mexeu; o arrasto inteiro vira um passo só do desfazer. */
  const mudar = (parte: Partial<BrilhoDoObjeto>, arrasto?: string) => setPropBrilho(propId, { ...brilho, ...parte }, arrasto)
  return (
    <>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={corId}>
          Cor do brilho
        </label>
        <CampoDeCorComPipeta id={corId} value={brilho.cor} rotuloDaPipeta="Pegar do mapa a cor do brilho" onChange={(cor) => mudar({ cor }, 'cor')} />
      </div>
      <Deslizante rotulo="Alcance do brilho" valor={brilho.alcance} mostra={casas(brilho.alcance)} {...ALCANCE_DO_BRILHO} passo={0.5} onChange={(alcance) => mudar({ alcance }, 'alcance')} />
      <Deslizante rotulo="Força" valor={brilho.forca} mostra={porcento(brilho.forca)} {...FORCA_DO_BRILHO} passo={0.05} onChange={(forca) => mudar({ forca }, 'forca')} />
      <RitmoDaLuzControls ritmo={brilho.ritmo} cor={brilho.cor} onChange={(ritmo, arrastando) => mudar({ ritmo }, arrastando ? 'ritmo' : undefined)} />
      <div className="lb-field">
        <Toggle
          label="Tinge o objeto"
          checked={brilho.tinge !== undefined}
          describedBy={tingeId}
          onChange={(liga) => mudar({ tinge: liga ? TINGE_AO_LIGAR : undefined })}
        />
        <p className="lb-field__hint" id={tingeId}>
          No pico do brilho, o próprio objeto fica da cor dele. De dia é o que faz o alarme se ver de longe.
        </p>
      </div>
      {brilho.tinge !== undefined && (
        <Deslizante rotulo="Quanto tinge" valor={brilho.tinge} mostra={porcento(brilho.tinge)} {...TINGE_DO_OBJETO} passo={0.05} onChange={(tinge) => mudar({ tinge }, 'tinge')} />
      )}
    </>
  )
}

/** O som e quem grava a mudança: o objeto (`setPropSom`) ou a sala (SOM PELA PORTA, `components/SomDaSalaControls.tsx`). */
interface AjustesDoSomProps {
  som: SomDoObjeto
  mudar: (som: SomDoObjeto, arrasto?: string) => void
}

function QualSom({ som, mudar }: AjustesDoSomProps) {
  const biblioteca = useBibliotecaDeSonsStore((state) => state.biblioteca)
  const id = useId()
  const [ouvindo, setOuvindo] = useState(false)
  const [mudo, setMudo] = useState(false)
  useEffect(() => pararAmostra, [])
  const grupos = gruposDeArquivos(biblioteca)
  const pronto = somProntoDaFonte(som.fonte)
  const arquivo = pronto !== null ? undefined : grupos.flatMap((g) => g.sons).find((e) => ehEsteArquivo(som, e.fonte))
  const valor = pronto !== null ? `${PREFIXO_DO_SOM_PRONTO}${pronto}` : (arquivo?.id ?? FONTE_ATUAL)
  const temYoutube = biblioteca.efeitos.some((e) => e.fonte.tipo === 'youtube')
  const temGrande = grupos.some((g) => g.sons.some((e) => e.fonte.bytes > SOM_DO_OBJETO_MAX_BYTES))
  const escolher = (escolhido: string) => {
    pararAmostra()
    const id = somProntoDaFonte(escolhido)
    if (id !== null) {
      mudar(comPronto(som, id))
      return
    }
    const efeito = grupos.flatMap((g) => g.sons).find((e) => e.id === escolhido)
    if (efeito !== undefined) mudar(comArquivo(som, efeito))
  }
  const ouvir = () => {
    if (ouvindo) {
      pararAmostra()
      return
    }
    const tocando = tocarAmostra(som, carregarBytesDoMestre, () => setOuvindo(false)) === 'tocando'
    setOuvindo(tocando)
    setMudo(!tocando)
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>
        Qual som
      </label>
      <div className="lb-brilho-e-som__qual">
        <select id={id} className="lb-input" value={valor} onChange={(event) => escolher(event.target.value)}>
          {valor === FONTE_ATUAL && <option value={FONTE_ATUAL}>{nomeDoSom(som)}</option>}
          <optgroup label="Prontos">
            {SONS_PRONTOS.map((s) => (
              <option key={s.id} value={`${PREFIXO_DO_SOM_PRONTO}${s.id}`}>
                {s.nome}
              </option>
            ))}
          </optgroup>
          {grupos.map((grupo) => (
            <optgroup key={grupo.nome} label={grupo.nome}>
              {grupo.sons.map((e) => (
                <option key={e.id} value={e.id} disabled={e.fonte.bytes > SOM_DO_OBJETO_MAX_BYTES}>
                  {e.nome}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="button" className="lb-btn lb-btn--compact" aria-pressed={ouvindo} onClick={ouvir}>
          {ouvindo ? 'Parar' : 'Ouvir'}
        </button>
      </div>
      {mudo && (
        <p className="lb-field__hint" role="status">
          O som deste computador está no mudo.
        </p>
      )}
      {(temGrande || temYoutube) && (
        <p className="lb-field__hint">
          {temGrande && 'Arquivo com mais de 3 MB não toca em objeto. '}
          {temYoutube && 'Som do YouTube também fica de fora.'}
        </p>
      )}
    </div>
  )
}

/** Um dos dois segundos do "de vez em quando": vazio ou torto não grava, e ao sair do campo volta o que vale. */
function Segundos({ rotulo, valor, onChange }: { rotulo: string; valor: number; onChange: (segundos: number) => void }) {
  const id = useId()
  const [digitado, setDigitado] = useState<string | null>(null)
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>
        {rotulo}
      </label>
      <input
        id={id}
        className="lb-input"
        type="number"
        inputMode="numeric"
        min={INTERVALO_DO_SOM.min}
        max={INTERVALO_DO_SOM.max}
        value={digitado ?? valor}
        onChange={(event) => {
          setDigitado(event.target.value)
          const segundos = Number(event.target.value)
          if (event.target.value.trim() !== '' && segundos >= INTERVALO_DO_SOM.min && segundos <= INTERVALO_DO_SOM.max) onChange(segundos)
        }}
        onBlur={() => setDigitado(null)}
      />
    </div>
  )
}

function QuandoToca({ som, mudar }: AjustesDoSomProps) {
  const rotuloId = useId()
  const { aCada, ...semParar } = som
  return (
    <div className="lb-field">
      <span className="lb-label" id={rotuloId}>
        Quando toca
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={rotuloId}>
        <button type="button" role="radio" aria-checked={aCada === undefined} className="lb-seg__option" onClick={() => mudar(semParar)}>
          Sem parar
        </button>
        <button type="button" role="radio" aria-checked={aCada !== undefined} className="lb-seg__option" onClick={() => mudar({ ...som, aCada: aCada ?? { ...DE_VEZ_EM_QUANDO } })}>
          De vez em quando
        </button>
      </div>
      {aCada !== undefined && (
        <div className="lb-brilho-e-som__intervalo">
          <Segundos rotulo="De (segundos)" valor={aCada.min} onChange={(min) => mudar({ ...som, aCada: { min, max: Math.max(min, aCada.max) } }, 'de')} />
          <Segundos rotulo="Até (segundos)" valor={aCada.max} onChange={(max) => mudar({ ...som, aCada: { min: Math.min(aCada.min, max), max } }, 'ate')} />
        </div>
      )}
    </div>
  )
}

export function AjustesDoSom({ som, mudar }: AjustesDoSomProps) {
  return (
    <>
      <QualSom som={som} mudar={mudar} />
      <Deslizante rotulo="Volume" valor={som.volume} mostra={porcento(som.volume)} min={0.05} max={1} passo={0.05} onChange={(volume) => mudar({ ...som, volume }, 'volume')} />
      <Deslizante rotulo="Ouve-se até" valor={som.alcance} mostra={casas(som.alcance)} {...ALCANCE_DO_SOM} passo={1} onChange={(alcance) => mudar({ ...som, alcance }, 'alcance')} />
      <QuandoToca som={som} mudar={mudar} />
    </>
  )
}

export function BrilhoESomDoObjetoFicha({ prop }: { prop: Prop }) {
  const setPropBrilho = useMapStore((state) => state.setPropBrilho)
  const setPropSom = useMapStore((state) => state.setPropSom)
  const setPropAlarme = useMapStore((state) => state.setPropAlarme)
  const ouveAqui = useSyncExternalStore(assinarOuvirNoEditor, ouveOsObjetosNoEditor)
  const ids = useId()
  const { brilho, som } = prop
  const brilha = brilho !== undefined && brilho.desligado !== true
  const faz = som !== undefined && som.desligado !== true
  const trocarBrilho = (ligado: boolean) => {
    const { desligado: _desligado, ...ajustes } = brilho ?? BRILHO_PADRAO
    setPropBrilho(prop.id, ligado ? ajustes : { ...ajustes, desligado: true })
  }
  const trocarSom = (ligado: boolean) => {
    const { desligado: _desligado, ...ajustes } = som ?? SOM_PADRAO
    setPropSom(prop.id, ligado ? ajustes : { ...ajustes, desligado: true })
  }
  return (
    <section className="lb-section lb-brilho-e-som">
      {brilho === undefined && som === undefined && (
        <div className="lb-field">
          <button type="button" className="lb-btn lb-btn--block" aria-describedby={`${ids}-alarme`} onClick={() => setPropAlarme(prop.id)}>
            Virar alarme
          </button>
          <p className="lb-field__hint" id={`${ids}-alarme`}>
            Pulsa em vermelho e toca o alarme no mesmo compasso.
          </p>
        </div>
      )}
      <Toggle label="Brilha" checked={brilha} onChange={trocarBrilho} />
      {brilha && <AjustesDoBrilho propId={prop.id} brilho={brilho} />}
      <Toggle label="Faz som" checked={faz} describedBy={`${ids}-som`} onChange={trocarSom} />
      <p className="lb-field__hint" id={`${ids}-som`}>
        O jogador ouve mais alto perto do objeto, e só enquanto o vê.
      </p>
      {faz && (
        <>
          <AjustesDoSom som={som} mudar={(novo, arrasto) => setPropSom(prop.id, novo, arrasto)} />
          <Toggle label="Ouvir neste computador" checked={ouveAqui} describedBy={`${ids}-aqui`} onChange={ouvirOsObjetosNoEditor} />
          <p className="lb-field__hint" id={`${ids}-aqui`}>
            Vale para todos os objetos, só aqui no seu editor. Os jogadores continuam ouvindo.
          </p>
        </>
      )}
    </section>
  )
}

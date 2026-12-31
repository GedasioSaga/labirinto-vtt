/**
 * A LISTA DE PINOS da página Cena: o desenho, o nome e o estado de cada um, só as linhas à vista. Clicar vai até ele; Shift ou Ctrl juntam vários.
 * Embaixo, as quatro camadas de pinos, cada uma com duas chaves.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { PinDirectoryEntry } from '../../lib/pinDirectory'
import { GRUPOS_DE_PINOS, IDS_DE_INTENCAO, INTENCOES } from '../../regras/pinos/intencoes'
import { mudarGrupo } from '../../regras/pinos/mudar'
import { IDS_DE_ESTADO, NOMES_DO_ESTADO, estadoDoMestre, grupoDoPino } from '../../regras/pinos/quemVe'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import type { Pin } from '../../types/map'
import { corDe } from './AparenciaDoPino'
import { MiniDoPino, caraDe } from './pecas'
import { usePessoasDaMesa } from './pessoas'

const LINHA_PX = 46
/** Linhas a mais em cima e embaixo do que se vê, e quantas pintar antes de a caixa ter altura. */
const SOBRA = 6
const DE_SAIDA = 24
const ALTURA_MAX_PX = 420

export interface FiltroDaLista {
  intencao: string
  estado: string
}
export const SEM_FILTRO: FiltroDaLista = { intencao: '', estado: '' }

export function filtrarEntradas(entradas: readonly PinDirectoryEntry[], { intencao, estado }: FiltroDaLista): readonly PinDirectoryEntry[] {
  if (intencao === '' && estado === '') return entradas
  return entradas.filter(({ pin }) => (intencao === '' || pin.estilo?.intencao === intencao) && (estado === '' || (pin.estilo !== undefined && estadoDoMestre(pin).palavra === estado)))
}

export function FiltrosDaLista({ filtro, aoMudar }: { filtro: FiltroDaLista; aoMudar: (filtro: FiltroDaLista) => void }) {
  return (
    <div className="pn pn-lista__filtros" style={{ gridTemplateColumns: '1fr 1fr' }}>
      <select className="pn-gr-texto" aria-label="Tipo de pino" value={filtro.intencao} onChange={(e) => aoMudar({ ...filtro, intencao: e.target.value })}>
        <option value="">Todo tipo</option>
        {IDS_DE_INTENCAO.map((id) => (
          <option key={id} value={id}>
            {INTENCOES[id].nome}
          </option>
        ))}
      </select>
      <select className="pn-gr-texto" aria-label="Estado do pino" value={filtro.estado} onChange={(e) => aoMudar({ ...filtro, estado: e.target.value })}>
        <option value="">Todo estado</option>
        {IDS_DE_ESTADO.map((id) => (
          <option key={id} value={id}>
            {NOMES_DO_ESTADO[id]}
          </option>
        ))}
      </select>
    </div>
  )
}

export function ListaDePinos({ entradas, onGo }: { entradas: readonly PinDirectoryEntry[]; onGo: (entrada: PinDirectoryEntry) => void }) {
  const rolo = useRef<HTMLDivElement>(null)
  const [janela, setJanela] = useState({ de: 0, ate: DE_SAIDA })
  const [aberto, escolhidos] = [useMapStore((s) => s.selectedPinId), useMaoDosPinos((s) => s.escolhidos)]
  const { pessoas } = usePessoasDaMesa()
  const cores = useMemo(() => new Map(pessoas.map(({ ficha, cor }) => [ficha, cor])), [pessoas])
  const medir = (): void => {
    const no = rolo.current
    if (no === null || no.clientHeight === 0) return
    const de = Math.max(0, Math.floor(no.scrollTop / LINHA_PX) - SOBRA)
    const ate = Math.ceil((no.scrollTop + no.clientHeight) / LINHA_PX) + SOBRA
    setJanela((antes) => (antes.de === de && antes.ate === ate ? antes : { de, ate }))
  }
  useEffect(medir, [entradas.length])
  const escolher = (entrada: PinDirectoryEntry, event: MouseEvent): void => {
    if (!event.shiftKey && !event.ctrlKey) {
      useMaoDosPinos.getState().escolher([])
      onGo(entrada)
      return
    }
    const juntos = new Set([...escolhidos, ...(aberto === null ? [] : [aberto])])
    if (juntos.has(entrada.pinId)) juntos.delete(entrada.pinId)
    else juntos.add(entrada.pinId)
    useMapStore.getState().setSelectedPin(null)
    useMaoDosPinos.getState().escolher([...juntos])
  }
  /** As setas andam de linha em linha, sem prender o Tab na lista inteira. */
  const andar = (event: KeyboardEvent<HTMLDivElement>): void => {
    const passo = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    const linhas = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button.pn-pino-linha')]
    const agora = linhas.findIndex((linha) => linha === document.activeElement)
    if (passo === 0 || agora < 0) return
    event.preventDefault()
    linhas[agora + passo]?.focus()
  }
  return (
    <div className="pn">
      <div ref={rolo} className="pn-lista__rolo pn-rola" style={{ maxHeight: ALTURA_MAX_PX }} onScroll={medir} onKeyDown={andar}>
        <ul className="pn-lista__cheio" aria-label="Pinos da aventura" style={{ height: entradas.length * LINHA_PX }}>
          {entradas.slice(janela.de, janela.ate).map((entrada, i) => (
            <li key={`${entrada.sceneId ?? ''}/${entrada.pinId}`}>
              <button
                type="button"
                className="pn-pino-linha"
                style={{ transform: `translateY(${(janela.de + i) * LINHA_PX}px)`, width: '100%', textAlign: 'left' }}
                title={entrada.description || undefined}
                aria-current={aberto === entrada.pinId || escolhidos.includes(entrada.pinId) ? 'true' : undefined}
                onClick={(event) => escolher(entrada, event)}
              >
                <Desenho pin={entrada.pin} />
                <span className="pn-pino-linha__nome">{entrada.label}</span>
                <span className="pn-pino-linha__sub">
                  {entrada.sceneName}
                  {entrada.pin.estilo !== undefined && `${entrada.sceneName === '' ? '' : ', '}${NOMES_DO_ESTADO[estadoDoMestre(entrada.pin).palavra].toLowerCase()}`}
                  {(entrada.pin.mesa?.abriram ?? []).map((ficha) => (
                    <i key={ficha} style={corDe(cores.get(ficha) ?? '#8a6a4a')} />
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <CamadasDePinos />
    </div>
  )
}

function Desenho({ pin }: { pin: Pin }) {
  const cara = caraDe(pin)
  return cara === null ? <span className="pn-mini" /> : <MiniDoPino {...cara} lado={38} margem={1} />
}

function CamadasDePinos() {
  const [pins, doMapa] = [useMapStore((s) => s.map.pins), useMapStore((s) => s.map.pinosDoMapa)]
  if (!pins.some(({ estilo }) => estilo !== undefined)) return null
  const chave = (nome: string, ligada: boolean, aoTocar: () => void) => (
    <button type="button" role="switch" className="pn-chavinha" aria-checked={ligada} aria-label={nome} onClick={aoTocar}>
      <span className="pn-gr-liga__trilho" />
    </button>
  )
  const { mudarPinosNoMapa: mudar } = useMapStore.getState()
  return (
    <div className="pn-camadas">
      <div className="pn-camadas__topo">
        <span className="pn-camadas__nome">Camadas de pinos</span>
        <span>eu vejo</span>
        <span>eles veem</span>
      </div>
      {GRUPOS_DE_PINOS.map(({ id, nome, cor }) => {
        const { oculto, semEles } = doMapa?.grupos?.[id] ?? {}
        return (
          <div key={id} className="pn-camada" data-ligada={oculto === true ? undefined : ''}>
            <i style={corDe(cor)} />
            <span className="pn-camada__nome">
              {nome}
              <small>{pins.filter((pin) => pin.estilo !== undefined && grupoDoPino(pin) === id).length}</small>
            </span>
            {chave(`${nome}: eu vejo`, oculto !== true, () => mudar((map) => mudarGrupo(map, id, { oculto: oculto === true ? undefined : true })))}
            {chave(`${nome}: eles veem`, semEles !== true, () => mudar((map) => mudarGrupo(map, id, { semEles: semEles === true ? undefined : true })))}
          </div>
        )
      })}
    </div>
  )
}

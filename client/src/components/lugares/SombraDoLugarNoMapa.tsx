import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isEditableTarget } from '../../lib/keymap'
import type { Ponto } from '../../regras/cidade/contas'
import { cantoDaSombra } from '../../regras/lugares/terrenoDaSombra'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { meioDaTela } from '../../stores/lugares/naTela'
import { useMapStore } from '../../stores/mapStore'
import { contaNaMao, DONO_DA_SOMBRA, type LugarNaMao, useSombraDoLugar } from '../../stores/sombraDoLugarStore'
import { noMundo, useCamera, useCanvasDoMapa } from '../sobreOMapa'
import { Toggle } from '../Toggle'
import './sombraDoLugar.css'

/**
 * A SOMBRA DO LUGAR QUE VAI NASCER: do tamanho de verdade, encaixada no quadriculado, ela anda com o mouse e fica vermelha onde não cabe, com o
 * motivo escrito. R gira, clique põe, Esc desiste. É tela por cima do mapa: não entra na imagem exportada nem em nada que a jogadora recebe.
 */
export function SombraDoLugarNoMapa() {
  const naMao = useSombraDoLugar((s) => s.naMao)
  return naMao === null ? null : <NaMao lugar={naMao} />
}

/** O ponto do mapa embaixo do ponteiro, uma leitura por quadro. Antes de o ponteiro entrar no mapa, a sombra espera no meio da tela. */
function useCantoDoPonteiro(alvo: HTMLElement | null, lados: Ponto): Ponto {
  const grade = useMapStore((s) => s.map.grid)
  const ponto = useRef<{ readonly x: number; readonly y: number } | null>(null)
  const canto = (): Ponto => {
    const { x, y } = ponto.current ?? meioDaTela()
    return cantoDaSombra([x / grade, y / grade], lados)
  }
  const [em, setEm] = useState<Ponto>(canto)
  const acertar = useRef<() => void>(() => undefined)
  useEffect(() => {
    acertar.current = () => {
      const novo = canto()
      setEm((antes) => (antes[0] === novo[0] && antes[1] === novo[1] ? antes : novo))
    }
    // Girou, ou mudou de tamanho: a sombra continua com o ponteiro no meio dela.
    acertar.current()
  })
  useEffect(() => {
    if (alvo === null) return undefined
    let quadro = 0
    let ultimo: PointerEvent | null = null
    const ler = (): void => {
      quadro = 0
      const aqui = ultimo === null ? null : noMundo(alvo, ultimo)
      if (aqui === null) return
      ponto.current = aqui
      acertar.current()
    }
    const mover = (evento: PointerEvent): void => {
      if (evento.target !== alvo) return
      ultimo = evento
      if (quadro === 0) quadro = requestAnimationFrame(ler)
    }
    window.addEventListener('pointermove', mover, { passive: true })
    return () => {
      window.removeEventListener('pointermove', mover)
      cancelAnimationFrame(quadro)
    }
  }, [alvo])
  return em
}

function digitando(alvo: EventTarget | null): boolean {
  return alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)
}

/** R gira e Esc desiste, antes dos atalhos do editor: o R dele é o Retângulo. */
function useTeclas(girar: (() => void) | undefined): void {
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      const gira = evento.key.toLowerCase() === 'r' && girar !== undefined && !evento.ctrlKey && !evento.altKey && !evento.metaKey && !digitando(evento.target)
      if (evento.key !== 'Escape' && !gira) return
      evento.preventDefault()
      evento.stopPropagation()
      if (gira) girar?.()
      else useSombraDoLugar.getState().largar()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [girar])
}

/** Trocou de cena, de ferramenta ou de andar, ou outra ferramenta tomou o clique: o lugar sai da mão. */
function useSaiDaMao({ piso }: LugarNaMao): void {
  const pegoEm = useSombraDoLugar((s) => s.pegoEm)
  const [cena, ferramenta, pisoAtivo] = [useMapStore((s) => s.map.id), useMapStore((s) => s.activeTool), useMapStore((s) => s.pisoAtivo)]
  const armada = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_SOMBRA)
  const fica = armada && pegoEm?.cena === cena && pegoEm.ferramenta === ferramenta && (piso === undefined || piso === pisoAtivo)
  useEffect(() => {
    if (!fica) useSombraDoLugar.getState().largar()
  }, [fica])
}

function NaMao({ lugar }: { readonly lugar: LugarNaMao }) {
  const { nome, lados, porta, girar } = lugar
  const { porCima, ligarPorCima, largar } = useSombraDoLugar()
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const em = useCantoDoPonteiro(alvo, lados)
  useTeclas(girar)
  useSaiDaMao(lugar)
  const { cabe, cresce, porque, semMapa } = useMemo(() => contaNaMao(lugar, map, piso, em), [lugar, map, piso, em])
  const estado = cabe ? 'cabe' : porCima && !semMapa ? 'porCima' : 'naoCabe'
  const casa = map.grid * (camera?.escala ?? 1)
  return (
    <>
      {alvo?.parentElement !== null && alvo !== null && camera !== null && createPortal(
        <div className="lb-sombra" aria-hidden="true">
          <div className="lb-sombra__terreno" data-estado={estado} style={{ width: lados[0] * casa, height: lados[1] * casa, transform: `translate(${camera.x + em[0] * casa}px, ${camera.y + em[1] * casa}px)` }}>
            {porta !== null && <span className="lb-sombra__porta" data-lado={porta.lado}>{porta.nome}</span>}
            <p className="lb-sombra__nome">
              <strong>{nome}</strong>
              {porque !== null && <span>{estado === 'porCima' ? `${porque} Vai por cima.` : porque}</span>}
              {cabe && cresce && <span>O mapa cresce para caber.</span>}
            </p>
          </div>
        </div>,
        alvo.parentElement,
      )}
      <div className="lb-sombra__barra" role="group" aria-label={`Pôr ${nome} no mapa`}>
        <p role="status">{estado === 'naoCabe' ? `Não cabe aqui. ${porque ?? ''}` : `Clique no mapa onde “${nome}” vai ficar.`}</p>
        {girar !== undefined && <button type="button" className="lb-btn lb-btn--ghost" onClick={girar}>Girar <kbd>R</kbd></button>}
        <Toggle label="Pôr por cima do que já existe" checked={porCima} onChange={ligarPorCima} />
        <button type="button" className="lb-btn lb-btn--ghost" onClick={largar}>Desistir <kbd>Esc</kbd></button>
      </div>
    </>
  )
}

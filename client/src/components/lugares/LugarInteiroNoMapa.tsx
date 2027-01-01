import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { isEditableTarget } from '../../lib/keymap'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { acharInteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import { estaTrancado } from '../../regras/lugares/trancar'
import { cantoDele, girarOInteiro, levarSeCouber, mudarOInteiro, pegarParaCopiar, porQueNaoCabe, porQueNaoGira, soltarAsPecas, sombraDoInteiro, tirarOInteiro, trancarOInteiro } from '../../stores/lugares/inteiroNaMao'
import { useLugarInteiro, type PerguntaDoLugar } from '../../stores/lugarInteiroStore'
import { useMapStore } from '../../stores/mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../../stores/sombraDoLugarStore'
import { BarrinhaNoMapa, Copiar, Largar, Mover, Mudar, SoltarAsPecas, Tirar, Trancar, Virar } from '../barrinhaNoMapa/BarrinhaNoMapa'
import { useCamera, useCanvasDoMapa } from '../sobreOMapa'
import './lugarInteiro.css'
import './sombraDoLugar.css'

/**
 * O LUGAR INTEIRO NO MAPA (01/01/2027): o contorno e a barrinha do que o mestre pegou de uma vez (`PegarInteiro.tsx`), e a pergunta do que é dele e está
 * em cima do lugar. No arrasto só o contorno anda; as peças mudam ao soltar. É tela por cima do mapa: não entra na imagem exportada nem em nada que a
 * jogadora recebe.
 */
export function LugarInteiroNoMapa() {
  const pego = useLugarInteiro((s) => s.pego)
  const pergunta = useLugarInteiro((s) => s.pergunta)
  const sombra = useSombraDoLugar((s) => s.naMao !== null)
  return (
    <>
      {pego !== null && !sombra && <Pego key={`${pego.qual}:${pego.id}`} qual={pego} />}
      {pergunta !== null && <Pergunta pergunta={pergunta} />}
    </>
  )
}

/** Esc larga, Delete tira e Ctrl+D copia: as mesmas teclas de qualquer peça escolhida. */
function useTeclasDoLugar(qual: RefDoInteiro, trancado: boolean): void {
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      const { target: alvo } = evento
      if (useLugarInteiro.getState().pergunta !== null || (alvo instanceof HTMLElement && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable))) return
      const copia = (evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'd'
      if (evento.key !== 'Escape' && evento.key !== 'Delete' && !copia) return
      evento.preventDefault()
      evento.stopPropagation()
      if (copia) pegarParaCopiar(qual)
      else if (evento.key === 'Escape') useLugarInteiro.getState().largar()
      else if (!trancado) tirarOInteiro(qual)
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [qual, trancado])
}

/** Um clique parado fora dele, no mapa, o larga. Arrastar o mapa não. */
const PARADO_PX = 4
function useLargaNoClique(alvo: HTMLElement | null): void {
  useEffect(() => {
    if (alvo === null) return undefined
    let de: Ponto | null = null
    const apertar = (evento: PointerEvent): void => {
      de = evento.target === alvo && evento.button === 0 ? [evento.clientX, evento.clientY] : null
    }
    const soltar = (evento: PointerEvent): void => {
      if (de !== null && Math.hypot(evento.clientX - de[0], evento.clientY - de[1]) <= PARADO_PX) useLugarInteiro.getState().largar()
      de = null
    }
    window.addEventListener('pointerdown', apertar, true)
    window.addEventListener('pointerup', soltar, true)
    return () => {
      window.removeEventListener('pointerdown', apertar, true)
      window.removeEventListener('pointerup', soltar, true)
    }
  }, [alvo])
}

function Pego({ qual }: { readonly qual: RefDoInteiro }) {
  const map = useMapStore((s) => s.map)
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const [andou, setAndou] = useState<Ponto | null>(null)
  // O relógio da vida troca o mapa a cada passo de NPC: só se refaz o que depende do que mudou.
  const inteiro = useMemo(() => acharInteiro(map, qual), [qual, map.lugares, map.basesDaMarinha, map.megaestruturas, map.props])
  const trancado = useMemo(() => inteiro !== null && estaTrancado(map, inteiro), [inteiro, map.walls, map.regions, map.props, map.floor, map.carimbos, map.stairs, map.tokens])
  const sombra = useMemo((): LugarNaMao | null => (inteiro === null ? null : { dono: 'levar', ...sombraDoInteiro(inteiro, qual), por: () => undefined }), [inteiro, qual])
  useTeclasDoLugar(qual, trancado)
  useLargaNoClique(alvo)
  useEffect(() => {
    // Ctrl+Z desfez o lugar, ou ele foi tirado pela lista.
    if (inteiro === null) useLugarInteiro.getState().largar()
  }, [inteiro])
  if (inteiro === null || sombra === null) return null

  const { nome, caixa } = inteiro
  const { grid } = map
  const de = cantoDele(inteiro, grid)
  const emCasas: Caixa = [caixa.minX / grid, caixa.minY / grid, caixa.maxX / grid, caixa.maxY / grid]
  const porque = andou === null ? null : porQueNaoCabe(sombra, de, { dx: andou[0], dy: andou[1] })
  const casa = grid * (camera?.escala ?? 1)
  return (
    <>
      {alvo?.parentElement !== null && alvo !== null && camera !== null && createPortal(
        <div className="lb-sombra" aria-hidden="true">
          <div
            className="lb-sombra__terreno lb-inteiro"
            data-estado={andou === null ? undefined : porque === null ? 'cabe' : 'naoCabe'}
            style={{ width: (emCasas[2] - emCasas[0]) * casa, height: (emCasas[3] - emCasas[1]) * casa, transform: `translate(${camera.x + (emCasas[0] + (andou?.[0] ?? 0)) * casa}px, ${camera.y + (emCasas[1] + (andou?.[1] ?? 0)) * casa}px)` }}
          >
            {porque !== null && <p className="lb-sombra__nome"><strong>{nome}</strong><span>{porque}</span></p>}
          </div>
        </div>,
        alvo.parentElement,
      )}
      <BarrinhaNoMapa rotulo={`${nome}, inteiro`} caixa={emCasas} grade={grid} andou={andou} some={false}>
        {(onde) => (
          <>
            <Mover
              onde={onde}
              parado={trancado}
              dica="Pegue e arraste o lugar inteiro. As setas andam um quadrado."
              largar={() => setAndou(null)}
              mover={([x, y]) => {
                const passo = { dx: Math.round(x), dy: Math.round(y) }
                setAndou((antes) => (antes !== null && antes[0] === passo.dx && antes[1] === passo.dy ? antes : [passo.dx, passo.dy]))
                return () => levarSeCouber(qual, sombra, de, passo)
              }}
              pelaSeta={([dx, dy]) => !trancado && levarSeCouber(qual, sombra, de, { dx, dy })}
            />
            {!trancado && <Virar nome="Girar" porqueNao={porQueNaoGira(inteiro)} aoClicar={() => void girarOInteiro(qual)} />}
            <Copiar dica="Põe outro igual, com o que você mexeu neste (Ctrl+D)" aoClicar={() => pegarParaCopiar(qual)} />
            <Trancar trancada={trancado} dica="Nenhuma peça dele sai do lugar até destrancar" aoClicar={() => trancarOInteiro(qual, !trancado)} />
            {!trancado && <Mudar aoClicar={() => mudarOInteiro(qual)} />}
            {!trancado && <SoltarAsPecas aoClicar={() => soltarAsPecas(qual)} />}
            {!trancado && <Tirar aoClicar={() => tirarOInteiro(qual)} />}
            <Largar aoClicar={() => useLugarInteiro.getState().largar()} />
          </>
        )}
      </BarrinhaNoMapa>
    </>
  )
}

/** O lugar continua onde está até a resposta; trocar de cena ou Esc desistem. */
function Pergunta({ pergunta: { frase, nome, responder } }: { readonly pergunta: PerguntaDoLugar }) {
  const { desistir } = useLugarInteiro.getState()
  const cena = useMapStore((s) => s.map.id)
  const [daqui] = useState(cena)
  useEffect(() => {
    if (cena !== daqui) desistir()
  }, [cena, daqui, desistir])
  useEffect(() => {
    const teclar = (evento: KeyboardEvent): void => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopPropagation()
      desistir()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [desistir])
  return (
    <div className="lb-sombra__barra" role="alertdialog" aria-label={`Levar ${nome}`}>
      <p>{frase}</p>
      <button type="button" className="lb-btn lb-btn--primary" autoFocus onClick={() => responder(true)}>Levar junto</button>
      <button type="button" className="lb-btn lb-btn--ghost" onClick={() => responder(false)}>Deixar onde estão</button>
      <button type="button" className="lb-btn lb-btn--ghost" onClick={desistir}>Desistir <kbd>Esc</kbd></button>
    </div>
  )
}

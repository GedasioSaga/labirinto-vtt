import { useEffect, useRef, useState } from 'react'
import { isEditableTarget } from '../../lib/keymap'
import type { Bounds } from '../../pixi/world'
import { outroNome } from '../../regras/mundo/nomes'
import { useMapStore } from '../../stores/mapStore'
import { type PalcoDoMundo, useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { BarraDaViagem } from './BarraDaViagem'
import { BarrinhaDoMundo } from './BarrinhaDoMundo'
import { NOME_MAXIMO } from './CampoDeNome'
import { Icone } from './Icone'
import { criarPalcoDoMestre } from './palcoDoMestre'
import { BotaoDeIcone } from './pecas'
import './mundo.css'

/** Um piscar de conta não merece aviso: ele só aparece quando demora. */
const ESPERA_MS = 350

function NomeNoMapa({ palco }: { palco: PalcoDoMundo }) {
  const editando = useTelaDoMundo((s) => s.editando), campo = useRef<HTMLInputElement>(null), vez = useRef(Math.floor(Math.random() * 1e6)), largado = useRef(false)
  const id = editando?.id
  useEffect(() => { largado.current = false; campo.current?.focus(); campo.current?.select() }, [id])
  if (!editando) return null
  const fechar = (nome: string | null): void => { if (!largado.current) { largado.current = true; palco.guardarNome(nome) } }
  return (
    <div className="lb-mundo-editor" style={{ left: editando.x, top: editando.y }}>
      <input key={editando.id} ref={campo} type="text" className="gr-entrada" aria-label="Nome no mapa" defaultValue={editando.nome} maxLength={NOME_MAXIMO} autoComplete="off"
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') fechar(e.currentTarget.value); else if (e.key === 'Escape') fechar(null) }}
        onBlur={(e) => fechar(e.currentTarget.value)} />
      {/* O botão não tira o foco do campo: sair do campo é gravar. */}
      <button type="button" title="Sortear outro nome" aria-label="Sortear outro nome" onPointerDown={(e) => e.preventDefault()}
        onClick={() => { const sotaque = useMapStore.getState().map.mundo?.escolhas.sotaque; vez.current += 1; if (campo.current && sotaque) campo.current.value = outroNome(sotaque, vez.current) }}>
        <Icone nome="dado" />
      </button>
    </div>
  )
}

/** O mapa do mundo por cima do canvas do editor: a folha, a viagem no alto e o nome que se troca no lugar. */
export default function MapaDoMundo({ obstaculos }: { obstaculos: () => Bounds[] }) {
  const tela = useRef<HTMLCanvasElement>(null), tapa = useRef(obstaculos)
  const palco = useTelaDoMundo((s) => s.palco), fazendo = useTelaDoMundo((s) => s.fazendo)
  const [demora, setDemora] = useState(false)
  tapa.current = obstaculos

  useEffect(() => {
    const canvas = tela.current
    if (!canvas) return
    const beirada = () => {
      const { clientWidth: L, clientHeight: A } = canvas, b = { esq: 0, dir: 0, cima: 0, baixo: 0 }
      // Só os livros, altos e dos lados, tiram lugar da folha; a barra do pé e a do alto passam por cima dela.
      for (const o of tapa.current()) if (o.maxY - o.minY > A / 2) { if (o.minX < L / 2) b.esq = Math.max(b.esq, o.maxX); else b.dir = Math.max(b.dir, L - o.minX) }
      return b
    }
    const doMapa = criarPalcoDoMestre(canvas, beirada)
    const ouvir = (e: KeyboardEvent): void => {
      const alvo = e.target instanceof HTMLElement ? e.target : null
      const copia = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd'
      if (((e.ctrlKey || e.metaKey) && !copia) || e.altKey || alvo?.closest('dialog, [role="dialog"], [role="menu"]')) return
      if (alvo && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      if (!doMapa.tecla(e, e.type === 'keyup')) return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', ouvir, true)
    window.addEventListener('keyup', ouvir, true)
    return () => { window.removeEventListener('keydown', ouvir, true); window.removeEventListener('keyup', ouvir, true); doMapa.fechar() }
  }, [])
  useEffect(() => {
    if (!fazendo) { setDemora(false); return }
    const relogio = setTimeout(() => setDemora(true), ESPERA_MS)
    return () => clearTimeout(relogio)
  }, [fazendo])

  return (
    <div className="lb-mundo-vidro">
      <canvas ref={tela} className="lb-mundo-mapa" tabIndex={0} data-pronto={!fazendo || undefined} aria-label="Mapa do mundo. As setas andam, mais e menos aproximam, zero mostra a folha inteira." />
      <div className="lb-mundo-espera" role="status" data-visivel={demora || undefined}><i aria-hidden="true" />{demora ? 'Refazendo o mundo' : ''}</div>
      <BarraDaViagem />
      {palco && <BarrinhaDoMundo palco={palco} />}
      {palco && <NomeNoMapa palco={palco} />}
    </div>
  )
}

/** Aproximar, folha inteira e afastar, no canto do zoom do editor. */
export function ZoomDoMundo() {
  const palco = useTelaDoMundo((s) => s.palco)
  if (!palco) return null
  return (
    <div className="lb-panel lb-mundo-perto" role="group" aria-label="Aproximar">
      <BotaoDeIcone icone="mais" nome="Aproximar" dica="Aproximar (+)" aoClicar={() => palco.aproximar(1.3)} />
      <BotaoDeIcone icone="inteira" nome="Folha inteira" dica="Folha inteira (0)" aoClicar={palco.folhaInteira} />
      <BotaoDeIcone icone="menos" nome="Afastar" dica="Afastar (-)" aoClicar={() => palco.aproximar(1 / 1.3)} />
    </div>
  )
}

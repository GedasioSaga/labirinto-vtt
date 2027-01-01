import { useEffect, useRef, useState } from 'react'
import { erguer } from '../../mundo/erguidos'
import { operarioDaConta } from '../../mundo/operarios'
import { type PalcoDeOlhar, criarPalcoDeOlhar } from '../../mundo/palcoDeOlhar'
import { grupoParaEla } from '../../regras/mundo/conhecido'
import { veiculoParaEles } from '../../stores/mundo/veiculosDaCampanha'
import { pedidoDaFolha } from '../../stores/mundo/pedidoDaFolha'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoSel } from '../grimorio/CampoTexto'
import './mundo.css'

export interface CenaComMundo { id: string; nome: string; mundo: MundoDaCena }
const ALTO = 64, DEGRAU = 1.3
const SETAS: Readonly<Record<string, readonly [number, number] | undefined>> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }
const PERTO: Readonly<Record<string, number | undefined>> = { '+': DEGRAU, '=': DEGRAU, '-': 1 / DEGRAU }

/** O mestre olha o mapa do mundo sem sair da cena: nada aqui muda o mundo. Para mexer, "Ir para este mapa". */
export default function MundoSemSair({ cenas, aoIr, aoFechar }: { cenas: readonly CenaComMundo[]; aoIr: (id: string) => void; aoFechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null), tela = useRef<HTMLCanvasElement>(null), palco = useRef<PalcoDeOlhar | null>(null)
  const [qual, setQual] = useState(cenas[0].id), [comoEla, setComoEla] = useState(false), [erro, setErro] = useState<string | null>(null), [pintou, setPintou] = useState(false)
  const { id, mundo } = cenas.find((c) => c.id === qual) ?? cenas[0]
  useEffect(() => {
    janela.current?.showModal()
    if (!tela.current) return
    const meu = criarPalcoDeOlhar({ canvas: tela.current, beirada: () => ({ esq: 0, dir: 0, cima: ALTO, baixo: 0 }), aoPintar: () => setPintou(true), aoFalhar: setErro })
    palco.current = meu
    return () => { palco.current = null; meu.fechar() }
  }, [])
  useEffect(() => {
    if (!comoEla) { palco.current?.mostrarTudo(mundo); return }
    let valendo = true
    // Pelo mesmo caminho da tela dela: a folha é cortada, e é o que veio nela que se pinta.
    Promise.all([operarioDaConta().pedir('folha', pedidoDaFolha(mundo)), erguer(mundo)])
      .then(([folha, erguido]) => { if (valendo) palco.current?.mostrar({ folha, ...veiculoParaEles(mundo), grupo: mundo.grupo ? { x: mundo.grupo.x, y: mundo.grupo.y } : grupoParaEla(erguido, mundo) }) })
      .catch(() => { if (valendo) setErro('O mapa não abriu. Feche e tente de novo.') })
    return () => { valendo = false }
  }, [mundo, comoEla])
  return (
    // Nenhuma tecla daqui chega ao editor de trás: o Delete apagaria o que está escolhido na cena.
    <dialog ref={janela} className="lb-mundo-semsair" aria-label="Mapa do mundo" onClose={aoFechar} onKeyDown={(e) => e.stopPropagation()}>
      <canvas
        ref={tela} className="lb-mundo-mapa" tabIndex={0} aria-label="Mapa do mundo. As setas andam, mais e menos aproximam, zero mostra a folha inteira."
        onKeyDown={(e) => {
          const seta = SETAS[e.key], perto = PERTO[e.key]
          if (seta) palco.current?.mover(...seta)
          else if (perto) palco.current?.aproximar(perto)
          else if (e.key === '0') palco.current?.folhaInteira()
          else return
          e.preventDefault()
        }}
      />
      <div className="lb-panel lb-mundo-semsair__alto">
        {cenas.length > 1 && <CampoSel rotulo="Qual mapa" opcoes={cenas.map((c) => ({ valor: c.id, rotulo: c.nome }))} valor={id} onChange={setQual} />}
        <CampoLiga rotulo="Ver como a jogadora" ligado={comoEla} onChange={setComoEla} />
        <Botao tamanho="p" title="Troca de cena: lá dá para mexer no mundo" onClick={() => aoIr(id)}>Ir para este mapa</Botao>
        <Botao tamanho="p" onClick={() => janela.current?.close()}>Fechar</Botao>
      </div>
      {!pintou && !erro && <div className="lb-mundo-espera" role="status" data-visivel><i aria-hidden="true" />Abrindo o mapa</div>}
      {erro && <p className="lb-mundo-falha" role="alert">{erro}</p>}
    </dialog>
  )
}

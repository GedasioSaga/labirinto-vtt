import { useEffect, useId, useRef, useState, type JSX } from 'react'
import { contaDoCaderno, misturaEscrita, type CadernoNaTela } from '../../../regras/alquimia/bancadaLivre'
import { PaginasDoCaderno } from './Caderno'
import './alquimia.css'
import './caderno.css'

/**
 * O CADERNO DO GRUPO LONGE DA MESA (Lugares › Minhas pistas): o mesmo papel da mesa Livre, largo, só para ler. Com o caderno cheio são
 * 93 páginas, e por isso a procura: por planta, por nome ou pelo que faz.
 */

const paraProcurar = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function CadernoParaLer({ caderno, aoFechar }: { caderno: CadernoNaTela; aoFechar(): void }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null)
  const idDoTitulo = useId()
  const [procura, setProcura] = useState('')
  useEffect(() => {
    if (ref.current?.open === false) ref.current.showModal()
  }, [])

  const quer = paraProcurar(procura)
  const paginas = quer === '' ? caderno.paginas : caderno.paginas.filter(({ nome, faz, receita, forte = '' }) => paraProcurar(`${nome} ${misturaEscrita(receita)} ${faz} ${forte}`).includes(quer))
  const { achadas, total } = contaDoCaderno(caderno)
  return (
    <dialog
      ref={ref}
      className="alquimia alq-leitura"
      aria-modal="true"
      aria-labelledby={idDoTitulo}
      onClose={aoFechar}
      // As teclas daqui não viram atalho do mapa atrás da janela.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close() }}
    >
      <header className="alq-topo">
        <div className="alq-nome">
          <h1 id={idDoTitulo}>Caderno de alquimia</h1>
          <p>{achadas} de {total} páginas</p>
        </div>
        <input type="search" className="alq-procura" aria-label="Procurar no caderno" placeholder="Planta, nome ou efeito" value={procura} onChange={(e) => setProcura(e.target.value)} />
        <button type="button" className="alq-botao" onClick={() => ref.current?.close()}>Fechar</button>
      </header>
      <div className="alq-folha" tabIndex={0} role="region" aria-label="Páginas">
        {paginas.length === 0 && <p role="status">Nada no caderno com “{procura.trim()}”.</p>}
        <PaginasDoCaderno caderno={{ paginas, faltam: quer === '' ? caderno.faltam : {} }} />
      </div>
    </dialog>
  )
}

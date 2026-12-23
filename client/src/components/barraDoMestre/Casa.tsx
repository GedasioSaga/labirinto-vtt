/** As duas caras de uma casa da barra de atalhos (22/12/2026, item 45): a que tem um atalho e a que espera um. */
import type { DragEvent, KeyboardEvent, MouseEvent } from 'react'
import { TIPO_NA_BARRA } from '../../lib/barraDoMestre/alvo'
import type { CasaDaBarra } from '../../lib/barraDoMestre/tipos'
import { ImagemOuIniciais } from '../FichaPecas'
import { Balao } from '../grimorio/Balao'
import { EyeOffIcon } from '../icons'
import { IconeDoLivro } from '../livro/icones'
import { IconeDaAcao } from './icones'
import type { AlvoNaTela } from './mundoDaBarra'
import { teclaDaCasa } from './porNaCasa'

interface ComumDaCasa {
  casa: number
  travada: boolean
  tabIndex: number
  aoFocar: () => void
}

export function CasaVazia({ casa, travada, tabIndex, aoFocar, onPor }: ComumDaCasa & { onPor: (de: HTMLElement) => void }) {
  return (
    <Balao texto={travada ? 'Casa vazia' : 'Pôr aqui'} grupo={travada ? 'destrave a barra para pôr algo' : 'clique, ou arraste'}>
      {({ onFocus, ...balao }) => (
        <button
          type="button"
          {...balao}
          className="bm-casa__botao bm-casa__botao--vazia"
          tabIndex={tabIndex}
          aria-label={`Casa ${teclaDaCasa(casa)}, vazia. Pôr um atalho`}
          aria-haspopup="dialog"
          aria-disabled={travada || undefined}
          onFocus={(evento) => {
            aoFocar()
            onFocus(evento)
          }}
          onClick={(evento) => {
            if (!travada) onPor(evento.currentTarget)
          }}
        >
          <span className="bm-casa__arte">
            <IconeDoLivro nome="mais" />
          </span>
          <span className="bm-casa__tecla" aria-hidden="true">
            {teclaDaCasa(casa)}
          </span>
        </button>
      )}
    </Balao>
  )
}

function legendaDoTipo({ acao }: CasaDaBarra, tocando: boolean): string {
  if (acao.tipo === 'som' && tocando) return 'Som, tocando'
  if (acao.tipo === 'rolagem') return `${acao.escondida === true ? 'Rolagem escondida' : 'Rolagem'}, ${acao.formula}`
  return TIPO_NA_BARRA[acao.tipo]
}

export interface CasaCheiaProps extends ComumDaCasa {
  atalho: CasaDaBarra
  alvo: AlvoNaTela
  tocando: boolean
  /** A cena que já está na tela. */
  aberta: boolean
  onUsar: () => void
  onContextMenu: (evento: MouseEvent<HTMLButtonElement>) => void
  onKeyDown: (evento: KeyboardEvent<HTMLButtonElement>) => void
  onDragStart: (evento: DragEvent<HTMLButtonElement>) => void
}

export function CasaCheia({ casa, travada, tabIndex, aoFocar, atalho, alvo, tocando, aberta, onUsar, onContextMenu, onKeyDown, onDragStart }: CasaCheiaProps) {
  const { acao } = atalho
  const legenda = alvo.motivo ?? legendaDoTipo(atalho, tocando)
  // A aberta e a escondida têm a mesma fórmula: sem a marca, um Shift+número errado mostra o segredo à mesa.
  const escondida = acao.tipo === 'rolagem' && acao.escondida === true
  return (
    <Balao texto={alvo.nome} atalho={`Shift ${teclaDaCasa(casa)}`} grupo={legenda}>
      {(balao) => (
        <button
          type="button"
          {...balao}
          className="bm-casa__botao"
          data-tipo={acao.tipo}
          data-tocando={tocando ? '' : undefined}
          data-aberta={aberta ? '' : undefined}
          data-sumiu={alvo.motivo === null ? undefined : ''}
          data-escondida={escondida ? '' : undefined}
          tabIndex={tabIndex}
          aria-label={`${alvo.nome}. ${legenda}`}
          aria-keyshortcuts={`Shift+${teclaDaCasa(casa)}`}
          aria-current={aberta || undefined}
          draggable={!travada}
          onFocus={(evento) => {
            aoFocar()
            balao.onFocus(evento)
          }}
          onKeyDown={(evento) => {
            balao.onKeyDown(evento)
            onKeyDown(evento)
          }}
          onClick={onUsar}
          onContextMenu={onContextMenu}
          onDragStart={onDragStart}
        >
          <span className="bm-casa__arte" data-retrato={alvo.retrato === undefined ? undefined : ''}>
            {alvo.retrato === undefined ? <IconeDaAcao acao={acao} musica={alvo.musica} /> : <ImagemOuIniciais imagem={alvo.retrato} nome={alvo.nome} />}
          </span>
          <span className="bm-casa__nome">
            <span dir="auto">{alvo.nome}</span>
          </span>
          <span className="bm-casa__tecla" aria-hidden="true">
            {teclaDaCasa(casa)}
          </span>
          {escondida && (
            <span className="bm-casa__escondida" aria-hidden="true">
              <EyeOffIcon size={12} />
            </span>
          )}
        </button>
      )}
    </Balao>
  )
}

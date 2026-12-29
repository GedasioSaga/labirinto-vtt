import { useMemo, useRef, useState, type RefObject } from 'react'
import { conjuntosDeFora, type ConjuntoDeFora } from '../../lib/foraDoMapa/conjuntos'
import type { DeForaDoMapa } from '../../lib/foraDoMapa/fora'
import { passoParaDentro } from '../../lib/foraDoMapa/passo'
import type { ItemDeFora } from '../../lib/foraDoMapa/semSelecao'
import { contaDasPecas, MAIOR_QUE_O_MAPA } from '../../lib/foraDoMapa/textos'
import { nomeDoPiso } from '../../lib/pisos'
import type { MapData } from '../../types/map'
import './foraDoMapa.css'

/** Quantas linhas de cada vez: a cidade inteira fora da borda não monta mil botões. */
const LINHAS_POR_VEZ = 50

export interface AcoesDaListaDeFora {
  /** "Ir até": a câmera do mestre vai ao conjunto, e ele fica escolhido. */
  onIr: (conjunto: ConjuntoDeFora) => void
  /** "Trazer" de uma linha, ou de todas: um Ctrl+Z só. */
  onTrazer: (itens: readonly ItemDeFora[]) => void
}

export interface ListaDeForaProps extends AcoesDaListaDeFora {
  mapa: MapData
  /** `pecasDeFora(mapa)`: quem chama já fez a conta, para saber se a lista existe. */
  deFora: DeForaDoMapa
  /** Para onde vai o foco quando a última linha some. Sem ele, na janela, o Tab cairia fora dela. */
  focoDeVolta?: RefObject<HTMLElement | null>
}

interface LinhaProps {
  conjunto: ConjuntoDeFora
  aviso?: string
  onIr: (conjunto: ConjuntoDeFora) => void
  onTrazer?: (conjunto: ConjuntoDeFora) => void
}

function Linha({ conjunto, aviso, onIr, onTrazer }: LinhaProps) {
  const { nome, piso } = conjunto
  // O térreo é o esperado: só o outro andar precisa ser dito.
  const detalhe = [conjunto.detalhe, piso === 0 ? '' : nomeDoPiso(piso), aviso ?? ''].filter((parte) => parte !== '').join(' · ')
  return (
    <li className="lb-de-fora__item">
      <span className="lb-de-fora__texto">
        <span className="lb-de-fora__nome">{nome}</span>
        {detalhe !== '' && <span className="lb-de-fora__detalhe">{detalhe}</span>}
      </span>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Ir até ${nome}`} onClick={() => onIr(conjunto)}>
        Ir até
      </button>
      {onTrazer && (
        <button
          type="button"
          className="lb-btn lb-btn--compact"
          data-trazer={conjunto.chave}
          aria-label={`Trazer ${nome} para dentro`}
          onClick={() => onTrazer(conjunto)}
        >
          Trazer
        </button>
      )}
    </li>
  )
}

function MostrarMais({ faltam, onClick }: { faltam: number; onClick: () => void }) {
  if (faltam <= 0) return null
  return (
    <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" onClick={onClick}>
      Mostrar mais ({faltam})
    </button>
  )
}

/**
 * O QUE FICOU FORA DO MAPA, para achar e trazer de volta: uma linha por conjunto de peças que se tocam (a casa inteira é
 * uma linha). Embaixo, o que a borda corta no meio: ali só o "Ir até", porque ele está no mapa e quem decide é o mestre.
 */
export function ListaDeFora({ mapa, deFora, onIr, onTrazer, focoDeVolta }: ListaDeForaProps) {
  const lista = useRef<HTMLUListElement>(null)
  const [quantas, setQuantas] = useState(LINHAS_POR_VEZ)
  const [quantasCortadas, setQuantasCortadas] = useState(LINHAS_POR_VEZ)
  const conjuntos = useMemo(() => conjuntosDeFora(mapa, deFora.fora), [mapa, deFora])
  const cortadas = useMemo(() => conjuntosDeFora(mapa, deFora.cortadas), [mapa, deFora])

  /** A linha some ao trazer: o foco passa para a vizinha de baixo (ou a de cima), não cai no nada. */
  const trazerUm = (conjunto: ConjuntoDeFora) => {
    const botoes = [...(lista.current?.querySelectorAll<HTMLButtonElement>('button[data-trazer]') ?? [])]
    const i = botoes.findIndex((botao) => botao.dataset.trazer === conjunto.chave)
    const vizinha = i < 0 ? undefined : (botoes[i + 1] ?? botoes[i - 1])
    onTrazer(conjunto.itens)
    // A vizinha continua na página depois de desenhar de novo (a `key` é a chave do conjunto): o foco pode ir já.
    ;(vizinha ?? focoDeVolta?.current)?.focus()
  }

  const trazerTodos = () => {
    onTrazer(deFora.fora.map((peca) => peca.item))
    focoDeVolta?.current?.focus()
  }

  return (
    <div className="lb-de-fora">
      {conjuntos.length > 0 && (
        <>
          <p className="lb-field__hint">Além da borda: {contaDasPecas(deFora.fora.map((peca) => peca.item.kind))}. Nada foi apagado, e os jogadores não recebem o que está aqui.</p>
          {conjuntos.length > 1 && (
            <button type="button" className="lb-btn lb-btn--block" onClick={trazerTodos}>
              Trazer todos
            </button>
          )}
          <ul ref={lista} className="lb-de-fora__lista" aria-label="Fora do mapa">
            {conjuntos.slice(0, quantas).map((conjunto) => (
              <Linha
                key={conjunto.chave}
                conjunto={conjunto}
                aviso={passoParaDentro(conjunto.caixa, mapa).maior ? MAIOR_QUE_O_MAPA : undefined}
                onIr={onIr}
                onTrazer={trazerUm}
              />
            ))}
          </ul>
          <MostrarMais faltam={conjuntos.length - quantas} onClick={() => setQuantas(quantas + LINHAS_POR_VEZ)} />
        </>
      )}
      {cortadas.length > 0 && (
        // Sem nada para trazer, a lista das cortadas é o assunto: já vem aberta.
        <details className="lb-de-fora__cortadas" open={conjuntos.length === 0}>
          <summary>Cortadas pela borda ({cortadas.length})</summary>
          <ul className="lb-de-fora__lista" aria-label="Cortadas pela borda">
            {cortadas.slice(0, quantasCortadas).map((conjunto) => (
              <Linha key={conjunto.chave} conjunto={conjunto} onIr={onIr} />
            ))}
          </ul>
          <MostrarMais faltam={cortadas.length - quantasCortadas} onClick={() => setQuantasCortadas(quantasCortadas + LINHAS_POR_VEZ)} />
        </details>
      )}
    </div>
  )
}

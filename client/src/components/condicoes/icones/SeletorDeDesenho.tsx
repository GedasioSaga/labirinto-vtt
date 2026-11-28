import { useDeferredValue, useId, useState, type KeyboardEvent } from 'react'
import { camposDoDesenho, nomeDoDesenho, simboloDaCondicaoPropria, type DesenhoDeCondicao } from '../../../lib/condicoesProprias'
import { buscarDesenhos, CATEGORIAS_DE_DESENHOS, categoriaDoDesenho, type IdDaCategoria } from '../../../lib/iconesDeCondicao/categorias'
import { PastilhaDeCondicao } from '../../PastilhaDeCondicao'
import './seletorDeDesenho.css'

/** A pastilha de cada desenho na grade: maior que a da ficha (18), menor que a prévia do editor (64). */
const PASTILHA_DA_GRADE = 26

/** Setas e pontas na fila de categorias: para trás, para a frente, a primeira e a última. */
const PASSOS_NAS_ABAS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }

/** Quantos desenhos cabem numa linha da grade: os que estão na mesma altura do primeiro. */
function colunasDa(radios: readonly HTMLElement[]): number {
  const topo = radios[0]?.offsetTop
  return Math.max(1, radios.filter((radio) => radio.offsetTop === topo).length)
}

/**
 * As setas na grade: para os lados anda um desenho, para cima e para baixo anda uma linha, Home e End vão às
 * pontas, e o desenho a que se chega fica escolhido, como em todo grupo de rádio do editor. A tecla para aqui:
 * o mapa (`PixiCanvas`) ouve o teclado no `window` e faria da seta um empurrão da seleção.
 */
function andarNaGrade(evento: KeyboardEvent<HTMLElement>): void {
  const radios = Array.from(evento.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'))
  const atual = radios.findIndex((radio) => radio === evento.target)
  if (atual < 0) return
  const colunas = colunasDa(radios)
  const passos: Readonly<Record<string, number>> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -colunas,
    ArrowDown: colunas,
    Home: -radios.length,
    End: radios.length,
  }
  const passo = passos[evento.key]
  if (passo === undefined) return
  evento.preventDefault()
  evento.stopPropagation()
  const destino = radios[Math.min(radios.length - 1, Math.max(0, atual + passo))]
  if (destino === undefined || destino === evento.target) return
  destino.focus()
  destino.click()
}

export interface SeletorDeDesenhoProps {
  /** O id do rótulo "Desenho" em volta: a grade se apresenta por ele. */
  rotuloId: string
  /** A cor da pastilha: cada desenho aparece nela, como vai sair no mapa. */
  cor: string
  /** O desenho da condição (a reserva, quando vale o símbolo digitado). */
  desenho: DesenhoDeCondicao
  /** Falso quando vale o símbolo digitado: aí nenhum desenho fica marcado. */
  ativo: boolean
  aoEscolher: (desenho: DesenhoDeCondicao) => void
}

/**
 * O SELETOR DE DESENHO da pastilha (pedido de 28/11/2026, "vários ícones… muitos mesmo"): os 181 desenhos em
 * oito categorias, cada uma numa aba, e a busca por nome e por palavra, que procura em todas. Cada desenho é a
 * pastilha de verdade, na cor escolhida (`simboloDaCondicaoPropria`, a mesma conta do mapa e da ficha).
 *
 * Teclado: a busca, a fila de abas e a grade são uma parada de Tab cada. Nas abas, as setas trocam de
 * categoria; na grade, as setas andam (para cima e para baixo, uma linha) e escolhem. Esc na busca a limpa.
 * Escolher um desenho achado na busca deixa aberta a aba dele, para quando a busca for limpa.
 */
export function SeletorDeDesenho({ rotuloId, cor, desenho, ativo, aoEscolher }: SeletorDeDesenhoProps) {
  const [termo, setTermo] = useState('')
  const [categoria, setCategoria] = useState<IdDaCategoria>(() => categoriaDoDesenho(desenho))
  // A grade de até 181 pastilhas redesenha depois da letra: o campo responde na hora.
  const termoDaGrade = useDeferredValue(termo)
  const buscaId = useId()
  const painelId = useId()
  const prefixoDaAba = useId()

  const buscando = termoDaGrade.trim() !== ''
  const aberta = CATEGORIAS_DE_DESENHOS.find((opcao) => opcao.id === categoria)
  const lista = buscando ? buscarDesenhos(termoDaGrade) : (aberta?.desenhos ?? [])
  const focavel = lista.includes(desenho) ? desenho : lista[0]
  const categoriaDoEscolhido = categoriaDoDesenho(desenho)
  const nomeDaCategoriaDoEscolhido = CATEGORIAS_DE_DESENHOS.find((opcao) => opcao.id === categoriaDoEscolhido)?.nome ?? ''
  const escolhidoNaAbaAberta = !buscando && categoriaDoEscolhido === categoria

  const abrir = (id: IdDaCategoria) => {
    setCategoria(id)
    setTermo('')
  }

  const escolher = (opcao: DesenhoDeCondicao) => {
    aoEscolher(opcao)
    if (buscando) setCategoria(categoriaDoDesenho(opcao))
  }

  const andarPelasAbas = (evento: KeyboardEvent<HTMLDivElement>) => {
    const total = CATEGORIAS_DE_DESENHOS.length
    const atual = CATEGORIAS_DE_DESENHOS.findIndex((opcao) => opcao.id === categoria)
    const passo = PASSOS_NAS_ABAS[evento.key]
    const indice = evento.key === 'Home' ? 0 : evento.key === 'End' ? total - 1 : passo === undefined ? null : (atual + passo + total) % total
    if (indice === null) return
    evento.preventDefault()
    evento.stopPropagation()
    const proxima = CATEGORIAS_DE_DESENHOS[indice]
    if (proxima === undefined) return
    abrir(proxima.id)
    evento.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[indice]?.focus()
  }

  return (
    <div className="lb-cd-dz">
      <div className="lb-cd-dz__busca">
        <label htmlFor={buscaId}>Procurar</label>
        <input
          id={buscaId}
          className="lb-cd-entrada lb-cd-dz__campo"
          type="search"
          value={termo}
          placeholder="fogo, preso, cura, navio…"
          autoComplete="off"
          spellCheck={false}
          aria-controls={painelId}
          onChange={(evento) => setTermo(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key !== 'Escape' || termo === '') return
            evento.preventDefault()
            evento.stopPropagation()
            setTermo('')
          }}
        />
      </div>

      <div className="lb-cd-dz__abas" role="tablist" aria-label="Categorias de desenho" onKeyDown={andarPelasAbas}>
        {CATEGORIAS_DE_DESENHOS.map((opcao) => (
          <button
            key={opcao.id}
            type="button"
            role="tab"
            id={`${prefixoDaAba}-${opcao.id}`}
            className="lb-cd-dz__aba"
            aria-label={`${opcao.nome}, ${opcao.desenhos.length} desenhos`}
            aria-selected={!buscando && opcao.id === categoria}
            aria-controls={painelId}
            tabIndex={opcao.id === categoria ? 0 : -1}
            onClick={() => abrir(opcao.id)}
          >
            {opcao.nome}
            <span className="lb-cd-dz__conta">{opcao.desenhos.length}</span>
          </button>
        ))}
      </div>

      <div
        className="lb-cd-dz__painel"
        id={painelId}
        role={buscando ? 'region' : 'tabpanel'}
        aria-labelledby={buscando ? undefined : `${prefixoDaAba}-${categoria}`}
        aria-label={buscando ? 'Desenhos achados na busca' : undefined}
      >
        {buscando && (
          <p className="lb-cd-dz__achados" role="status">
            {lista.length === 0
              ? `Nenhum desenho com “${termoDaGrade.trim()}”. Tente outra palavra, como fogo, preso ou cura.`
              : `${lista.length} ${lista.length === 1 ? 'desenho' : 'desenhos'} com “${termoDaGrade.trim()}”`}
          </p>
        )}
        {lista.length > 0 && (
          <div className="lb-cd-dz__grade" role="radiogroup" aria-labelledby={rotuloId} onKeyDown={andarNaGrade}>
            {lista.map((opcao) => (
              <button
                key={opcao}
                type="button"
                role="radio"
                className="lb-cd-dz__desenho"
                aria-checked={ativo && opcao === desenho}
                aria-label={nomeDoDesenho(opcao)}
                title={nomeDoDesenho(opcao)}
                tabIndex={opcao === focavel ? 0 : -1}
                onClick={() => escolher(opcao)}
              >
                <PastilhaDeCondicao symbol={simboloDaCondicaoPropria({ cor, ...camposDoDesenho(opcao) })} tamanho={PASTILHA_DA_GRADE} />
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="lb-cd-dz__escolhido">
        {!ativo ? (
          'Vale o símbolo digitado. Escolha um desenho para trocar.'
        ) : (
          <>
            Escolhido: <b>{nomeDoDesenho(desenho)}</b>, em{' '}
            {escolhidoNaAbaAberta ? (
              nomeDaCategoriaDoEscolhido
            ) : (
              <button type="button" className="lb-cd-dz__ir" onClick={() => abrir(categoriaDoEscolhido)}>
                {nomeDaCategoriaDoEscolhido}
              </button>
            )}
          </>
        )}
      </p>
    </div>
  )
}

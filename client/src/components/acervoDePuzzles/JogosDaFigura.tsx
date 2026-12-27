import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { ACERVO_DE_ITENS_NAO_LIDO } from '../../lib/acervoDeItens'
import type { CartaoDoPuzzle, PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { jogoEmUso } from '../../puzzles/acervo/limpar'
import type { FichaComMochila } from '../../puzzles/acervo/ondeEsta'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useAcervoDePuzzlesStore } from '../../stores/acervoDePuzzlesStore'
import { MotivoDeEstarParado } from '../controleParado/ControleParado'
import { ImagemOuIniciais } from '../FichaPecas'
import { Botao } from '../grimorio/Botao'
import { Dialogo } from '../grimorio/Dialogo'
import { ChevronDownIcon } from '../icons'
import { ArteDoPuzzle } from './ArteDoPuzzle'
import { contar, contaDasPecas, ondeOJogoEsta, ondeOPuzzleEsta } from './frases'
import { apagarJogos, jogosQuePodemSair } from './limpezaDosJogos'

export interface PropsDosJogos {
  cartao: CartaoDoPuzzle
  fichas: readonly FichaComMochila[]
  /** O jogo de onde se voltou: o foco cai na linha dele. */
  focoNo: RefObject<string | null>
  onErro: (mensagem: string) => void
  onVoltar: () => void
}

/**
 * OS JOGOS DA MESMA FIGURA (pedido do dono, 26/12/2026): cada mesa de luz corta a figura de outro jeito, e por isso cada
 * uma tem as próprias lâminas. Um cartão só por figura, e aqui dentro cada jogo com o que o distingue. O que está em uso
 * vem primeiro; os outros saem de uma vez, com pergunta e Desfazer.
 */
export function JogosDaFigura({ cartao, fichas, focoNo, onErro, onVoltar }: PropsDosJogos) {
  const idBase = useId()
  const telaRef = useRef<HTMLElement>(null)
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const jogos = cartao.jogos ?? []

  // Voltando de um jogo, a linha dele já pegou o foco antes daqui; o título só o recebe quando ele não caiu em nenhuma.
  useEffect(() => {
    if (telaRef.current?.contains(document.activeElement) === true) return
    focoNo.current = null
    tituloRef.current?.focus()
  }, [focoNo])

  const tecla = (evento: KeyboardEvent<HTMLElement>) => {
    if (evento.key !== 'Escape' || !(evento.target instanceof Node) || !evento.currentTarget.contains(evento.target)) return
    evento.preventDefault()
    evento.stopPropagation()
    onVoltar()
  }

  return (
    <article ref={telaRef} className="pza-aberto" aria-labelledby={`${idBase}-t`} onKeyDown={tecla}>
      <Botao tamanho="p" variante="fantasma" className="pza-aberto__voltar" onClick={onVoltar} title="Voltar (Esc)">
        <ChevronDownIcon size={14} />
        Todos os puzzles
      </Botao>
      <div className="pza-aberto__arte">
        <ArteDoPuzzle cartao={cartao} prefixo={`${idBase}-arte`} />
      </div>
      <h3 id={`${idBase}-t`} ref={tituloRef} tabIndex={-1} className="pza-aberto__nome">
        {cartao.nome}
      </h3>
      <p className="gr-nota">
        {contaDasPecas(cartao)}. {ondeOPuzzleEsta(cartao)}. Cada jogo corta a figura de um jeito, e só serve ao puzzle dele.
      </p>
      <Limpar cartao={cartao} fichas={fichas} onErro={onErro} />
      <ul className="pza-cartoes" aria-label="Jogos de peças desta figura">
        {jogos.map((jogo) => (
          <li key={jogo.id}>
            <button
              type="button"
              className="pza-cartao pza-jogo"
              ref={(botao) => {
                if (botao === null || focoNo.current !== jogo.id) return
                focoNo.current = null
                botao.focus()
              }}
              onClick={() => useAcervoDePuzzlesStore.getState().abrir(jogo.id, cartao.id)}
            >
              <Laminas pecas={jogo.pecas} />
              <span className="pza-cartao__texto">
                <span className="pza-cartao__nome">{jogo.jogo}</span>
                <span className="pza-cartao__onde">{ondeOJogoEsta(jogo)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}

/** O corte: as lâminas lado a lado. Empilhadas, os nove jogos dariam a mesma figura. */
function Laminas({ pecas }: { pecas: readonly PecaNoAcervo[] }) {
  return (
    <span className="pza-corte" aria-hidden="true">
      {pecas.map((peca) => (
        <span key={peca.itemId} className="pza-corte__lamina">
          <ImagemOuIniciais imagem={peca.imagem} nome={peca.nome} />
        </span>
      ))}
    </span>
  )
}

function Limpar({ cartao, fichas, onErro }: Pick<PropsDosJogos, 'cartao' | 'fichas' | 'onErro'>) {
  const idBase = useId()
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const [conferindo, setConferindo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [saem, setSaem] = useState<readonly CartaoDoPuzzle[]>([])
  const [perguntando, setPerguntando] = useState(false)
  const jogos = cartao.jogos ?? []
  const parado = !podeGravar ? ACERVO_DE_ITENS_NAO_LIDO : jogos.every(jogoEmUso) ? 'Todos estão em uso: não há o que limpar.' : null

  const conferir = async () => {
    setConferindo(true)
    setAviso('')
    try {
      const podem = await jogosQuePodemSair(cartao, fichas)
      setSaem(podem)
      if (podem.length === 0) setAviso('Nada saiu: alguma aventura, ficha ou puzzle ainda fala de todos eles.')
      else setPerguntando(true)
    } catch (erro) {
      onErro(`Não deu para conferir todas as aventuras, e nada foi apagado. ${erro instanceof Error ? erro.message : String(erro)}`)
    } finally {
      setConferindo(false)
    }
  }
  const apagar = () => {
    setPerguntando(false)
    void apagarJogos(cartao, saem, fichas, onErro).catch((erro: unknown) => onErro(erro instanceof Error ? erro.message : String(erro)))
  }

  const pecas = saem.reduce((soma, jogo) => soma + jogo.pecas.length, 0)
  const ficam = jogos.length - saem.length

  return (
    <div className="pza-aberto__acoes">
      <Botao largo disabled={parado !== null || conferindo} aria-busy={conferindo} aria-describedby={parado === null ? undefined : `${idBase}-parado`} onClick={() => void conferir()}>
        {conferindo ? 'Conferindo as aventuras…' : 'Limpar os que não uso'}
      </Botao>
      {parado !== null && <MotivoDeEstarParado id={`${idBase}-parado`}>{parado}</MotivoDeEstarParado>}
      <p className="pza-aberto__aviso" role="status">
        {aviso}
      </p>
      <Dialogo
        aberto={perguntando}
        alerta
        pequeno
        titulo={saem.length === 1 ? 'Apagar 1 jogo de peças?' : `Apagar ${saem.length} jogos de peças?`}
        descricao={cartao.nome}
        focoInicial={cancelarRef}
        onFechar={() => setPerguntando(false)}
      >
        <p className="gr-nota">
          {saem.length === 1 ? 'Não aparece' : 'Não aparecem'} em nenhum mapa, mochila, baú, colheita nem puzzle das aventuras guardadas no programa.{ficam > 0 ? ` ${contar(ficam, 'outro fica', 'outros ficam')}: um puzzle, uma ficha ou um baú ainda fala ${ficam === 1 ? 'dele' : 'deles'}.` : ''}
        </p>
        <p className="gr-nota">Mapa salvo em outra pasta e fechado agora não foi conferido: se você usa um, abra-o antes de apagar.</p>
        {/* Rola aqui dentro: os botões ficam à vista com nove jogos ou com quarenta. */}
        <ul className="pza-saem" tabIndex={0} aria-label="Jogos que saem do acervo">
          {saem.map((jogo) => (
            <li key={jogo.id}>
              <Laminas pecas={jogo.pecas} />
              <span>{jogo.jogo}</span>
            </li>
          ))}
        </ul>
        <div className="pza-saem__acoes">
          <Botao ref={cancelarRef} onClick={() => setPerguntando(false)}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={apagar}>
            {`Apagar ${contar(pecas, 'peça', 'peças')}`}
          </Botao>
        </div>
      </Dialogo>
    </div>
  )
}

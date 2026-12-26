import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { pecasAPor, type CartaoDoPuzzle, type PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import type { PecaAPor } from '../../puzzles/acervo/espalhar'
import { ACERVO_DE_ITENS_NAO_LIDO } from '../../lib/acervoDeItens'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useAdventureStore } from '../../stores/adventureStore'
import { MotivoDeEstarParado } from '../controleParado/ControleParado'
import { Botao } from '../grimorio/Botao'
import { ChevronDownIcon } from '../icons'
import { useEditorDoPuzzleStore } from '../puzzles/editorDoPuzzleStore'
import { ArteDoPuzzle } from './ArteDoPuzzle'
import { contar, contaDasPecas, ondeOPuzzleEsta } from './frases'
import { PecaNaLinha, type AcoesDaPeca } from './PecaNaLinha'
import { daParaTrazer, trazerDeVolta } from './trazerDeVolta'

export interface PropsDoPuzzleAberto {
  cartao: CartaoDoPuzzle
  acoes: AcoesDaPeca
  /** Põe as peças no mapa, num passo só do Ctrl+Z; `null` = não há mapa na tela. */
  porNoMapa: (pecas: readonly PecaAPor[], escondidas: boolean) => number | null
  onErro: (mensagem: string) => void
  onVoltar: () => void
  /** Para onde se volta: o cartão da figura, quando se veio dele. */
  voltaPara?: string
}

/** Um puzzle aberto: a imagem grande, o que fazer com as peças todas e cada peça na ordem de encaixe. */
export function PuzzleAberto({ cartao, acoes, porNoMapa, onErro, onVoltar, voltaPara = 'Todos os puzzles' }: PropsDoPuzzleAberto) {
  const idBase = useId()
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const [ocupado, setOcupado] = useState<'por' | 'trazer' | null>(null)
  /** `faltavam` = as que faltavam ao pôr. Voltaram a faltar (Ctrl+Z)? O aviso não vale mais. */
  const [aviso, setAviso] = useState<{ texto: string; faltavam: number } | null>(null)
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)

  useEffect(() => tituloRef.current?.focus(), [])

  // As feitas só para o mapa nunca foram do acervo: não saíram dele nem têm como voltar.
  const fora = cartao.pecas.filter(({ item, soNoMapa }) => item === null && !soNoMapa)
  const desenhadas = fora.filter(daParaTrazer)
  const soDele = fora.length - desenhadas.length
  // Com o acervo sem poder gravar, nenhuma volta: a tela diz o motivo no lugar do botão.
  const voltam = podeGravar ? desenhadas : []
  const aPor = pecasAPor(cartao)
  const quantasAPor = aPor.reduce((soma, { quantas }) => soma + quantas, 0)
  const pedidas = cartao.pecas.reduce((soma, peca) => soma + peca.pedidas, 0)

  const trabalhar = async (qual: 'por' | 'trazer', fazer: () => Promise<void>) => {
    setOcupado(qual)
    setAviso(null)
    try {
      await fazer()
    } catch (erro) {
      onErro(erro instanceof Error ? erro.message : String(erro))
    } finally {
      setOcupado(null)
    }
  }

  const por = (escondidas: boolean) =>
    trabalhar('por', async () => {
      if (voltam.length > 0) await trazerDeVolta(cartao)
      // Do acervo de agora: as que acabaram de voltar já têm item.
      const porId = new Map(useAcervoDeItensStore.getState().itens.map((item) => [item.id, item]))
      const pecas = aPor.flatMap(({ peca, quantas }) => {
        const item = porId.get(peca.itemId)
        return item === undefined ? [] : [{ item, quantas }]
      })
      const entraram = porNoMapa(pecas, escondidas)
      if (entraram === null) onErro('Abra um mapa antes de pôr as peças.')
      else if (entraram > 0) setAviso({ faltavam: quantasAPor, texto: `${contar(entraram, 'peça entrou', 'peças entraram')} no mapa${escondidas ? ', escondidas dos jogadores' : ''}. Arraste uma e vão todas; Ctrl+Z desfaz.` })
    })

  const tecla = (evento: KeyboardEvent<HTMLElement>) => {
    // A janela do item mora num portal: o Esc dela sobe até aqui pelo React, mas não é desta tela.
    if (evento.key !== 'Escape' || !(evento.target instanceof Node) || !evento.currentTarget.contains(evento.target)) return
    evento.preventDefault()
    evento.stopPropagation()
    onVoltar()
  }

  const naoVoltam = soDele === 0 ? '' : soDele === 1 ? ' Uma era imagem sua: suba de novo no editor do puzzle.' : ` ${soDele} eram imagens suas: suba de novo no editor do puzzle.`
  const semOQuePor = quantasAPor === 0 || (aPor.every(({ peca }) => peca.item === null) && voltam.length === 0)

  return (
    <article className="pza-aberto" aria-labelledby={`${idBase}-t`} onKeyDown={tecla}>
      <Botao tamanho="p" variante="fantasma" className="pza-aberto__voltar" onClick={onVoltar} title="Voltar (Esc)">
        <ChevronDownIcon size={14} />
        {voltaPara}
      </Botao>
      <div className="pza-aberto__arte">
        <ArteDoPuzzle cartao={cartao} prefixo={`${idBase}-arte`} />
      </div>
      <h3 id={`${idBase}-t`} ref={tituloRef} tabIndex={-1} className="pza-aberto__nome">
        {cartao.nome}
      </h3>
      <p className="gr-nota">
        {cartao.jogo === undefined ? '' : `${cartao.jogo}. `}
        {ondeOPuzzleEsta(cartao)}. {contaDasPecas(cartao)}.{cartao.pecas.length > 0 && cartao.semEscolha > 0 ? ` ${contar(cartao.semEscolha, 'encaixe ainda sem peça', 'encaixes ainda sem peça')}.` : ''}
      </p>

      {cartao.pecas.length > 0 && (
        <div className="pza-aberto__acoes">
          <Botao variante="primario" largo disabled={semOQuePor || ocupado !== null} aria-describedby={semOQuePor ? `${idBase}-parado` : undefined} onClick={() => void por(false)}>
            {ocupado === 'por' ? 'Pondo no mapa…' : quantasAPor === pedidas || quantasAPor === 0 ? 'Pôr todas no mapa' : quantasAPor === 1 ? 'Pôr no mapa a que falta' : `Pôr no mapa as ${quantasAPor} que faltam`}
          </Botao>
          {semOQuePor ? (
            <MotivoDeEstarParado id={`${idBase}-parado`}>{porQueParou({ quantasAPor, soNoMapa: aPor.some(({ peca }) => peca.soNoMapa), podeGravar })}</MotivoDeEstarParado>
          ) : (
            <Botao largo disabled={ocupado !== null} title="Entram no mapa com “Oculto para jogadores”: só você vê, até mostrar" onClick={() => void por(true)}>
              Pôr escondidas
            </Botao>
          )}
        </div>
      )}
      <AbrirOPuzzle cartao={cartao} />
      <p className="pza-aberto__aviso" role="status">
        {aviso !== null && quantasAPor < aviso.faltavam ? aviso.texto : ''}
      </p>

      {fora.length > 0 && cartao.tipo !== 'pronto' && (
        <div className="lb-parado">
          <p>
            {contar(fora.length, 'peça saiu', 'peças saíram')} do acervo.{naoVoltam}
          </p>
          {!podeGravar && <p>{ACERVO_DE_ITENS_NAO_LIDO}</p>}
          {voltam.length > 0 && (
            <Botao variante="latao" tamanho="p" disabled={ocupado !== null} onClick={() => void trabalhar('trazer', () => trazerDeVolta(cartao))}>
              {ocupado === 'trazer' ? 'Trazendo…' : 'Trazer de volta'}
            </Botao>
          )}
        </div>
      )}

      <Pecas titulo="Na ordem de encaixe" pecas={cartao.pecas} acoes={acoes} />
      {usaAsPlacasDoAcervo(cartao) && <p className="gr-nota">Este painel usa as placas que estão no acervo: apagada uma, outra desta arte entra no lugar.</p>}
      <Pecas titulo="Outras peças desta arte, que ele não pede" pecas={cartao.outras} acoes={acoes} />
    </article>
  )
}

/** O painel pronto com placa sobrando: é quando apagar uma põe outra no lugar (`placaQueEntra`). */
function usaAsPlacasDoAcervo({ tipo, arte, outras }: CartaoDoPuzzle): boolean {
  return tipo === 'pronto' && arte?.visual.tipo === 'relevo' && outras.length > 0
}

function porQueParou({ quantasAPor, soNoMapa, podeGravar }: { quantasAPor: number; soNoMapa: boolean; podeGravar: boolean }): string {
  if (quantasAPor === 0) return 'Todas já estão em jogo: veja embaixo onde está cada uma.'
  if (soNoMapa) return 'Foram feitas só para o mapa delas: sem cópia no acervo, não há o que pôr aqui.'
  return podeGravar ? 'As que faltam eram imagens suas e saíram do acervo.' : 'As que faltam saíram do acervo.'
}

function Pecas({ titulo, pecas, acoes }: { titulo: string; pecas: readonly PecaNoAcervo[]; acoes: AcoesDaPeca }) {
  const id = useId()
  if (pecas.length === 0) return null
  return (
    <section aria-labelledby={id}>
      <h4 id={id} className="pza-titulo">
        {titulo}
      </h4>
      <ul className="pza-pecas">
        {pecas.map((peca) => (
          <PecaNaLinha key={peca.itemId} peca={peca} acoes={acoes} />
        ))}
      </ul>
    </section>
  )
}

/** "Abrir o puzzle": o do mapa aberto, o de Meus puzzles, ou o pronto como rascunho. O de um mapa fechado diz o que dá para fazer daqui. */
function AbrirOPuzzle({ cartao }: { cartao: CartaoDoPuzzle }) {
  const { abrir } = useEditorDoPuzzleStore.getState()
  const { arte, modeloId } = cartao
  const aqui = cartao.mapas.find((mapa) => mapa.aqui)
  const naMesa = cartao.mapas.find((mapa) => mapa.naMesa)
  if (arte === null || cartao.tipo === 'orfao') return <MotivoDeEstarParado>O puzzle destas peças não está em nenhum mapa nem em Meus puzzles, e elas só servem a ele.</MotivoDeEstarParado>
  if (aqui !== undefined) return <BotaoDeAbrir onClick={() => abrir({ tipo: 'copia', desafioId: aqui.desafio })}>Abrir o puzzle</BotaoDeAbrir>
  if (naMesa !== undefined) {
    const irEAbrir = () => {
      if (useAdventureStore.getState().switchScene(naMesa.id)) abrir({ tipo: 'copia', desafioId: naMesa.desafio })
    }
    return <BotaoDeAbrir onClick={irEAbrir}>{`Ir para ${naMesa.nome} e abrir`}</BotaoDeAbrir>
  }
  if (modeloId !== null) return <BotaoDeAbrir onClick={() => abrir({ tipo: 'modelo', modeloId })}>Abrir o puzzle</BotaoDeAbrir>
  return (
    <>
      <BotaoDeAbrir onClick={() => abrir({ tipo: 'rascunho', puzzle: arte })}>{cartao.mapas.length > 0 ? 'Abrir uma cópia' : 'Abrir o puzzle'}</BotaoDeAbrir>
      {cartao.mapas.length > 0 && <p className="gr-nota">O original está num mapa fechado: para mudar o de lá, abra aquele mapa.</p>}
    </>
  )
}

function BotaoDeAbrir({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <Botao largo onClick={onClick}>
      {children}
    </Botao>
  )
}

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { escolherImagemDoItem, IMAGEM_DO_ITEM_GRANDE, IMAGEM_DO_ITEM_TIPO } from '../../lib/imagemDoItem'
import { preparoLigado } from '../../lib/preparo/chave'
import type { Verbete } from '../../lib/preparo/tipos'
import { lerPreludioParaAFicha } from '../../lib/vigiaDosPinosLigados'
import { imagemDoLugar } from '../../preludio/enciclopedia/pastas/CartaoDoVerbete'
import { urlDaMidia, useRaizDaMidia } from '../../preludio/midia'
import { nomesParaRevelar, quadroInteiro } from '../../regras/quadro/doMestre'
import { CHAVE_DE_TODOS, chaveDoNome, vagaLivre } from '../../regras/quadro/estado'
import { COISAS_NO_QUADRO_MAX, TEXTO_DO_BILHETE_MAX } from '../../regras/quadro/leitura'
import { comCoisa, comFio, comLugar, comPalavra, comQuemVe, comTexto, quadroCheio, quadroVazio, semCoisa, semFio, type CoisaNova } from '../../regras/quadro/mudar'
import { vistaDoQuadro, type CartaoNaVista } from '../../regras/quadro/vista'
import { useSituacaoDosPinosLigados } from '../../stores/colocacaoDoPreludio'
import { useContasStore } from '../../stores/contasStore'
import { useImagemAosJogadores } from '../../stores/imagemAosJogadoresStore'
import { useMapStore } from '../../stores/mapStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import type { QuadroDaPeca } from '../../types/mapa/quadro'
import { Botao } from '../grimorio/Botao'
import { CampoSel, CampoTexto } from '../grimorio/CampoTexto'
import { Dialogo } from '../grimorio/Dialogo'
import { Cortica } from './Cortica'
import { DetalheDaCoisa } from './DetalheDaCoisa'
import { EscolhaDoCartao } from './EscolhaDoCartao'
import './editorDoQuadro.css'

/**
 * O QUADRO DE INVESTIGAÇÃO DO MESTRE (29/12/2026): a cortiça, com o que ele prende, e a coluna da coisa escolhida. Tudo nasce só dele;
 * "Quem vê" revela uma por uma. "Ver como" mostra o quadro pela mesma conta que manda a mensagem à jogadora (`vistaDoQuadro`).
 * Cada gesto é um passo do Ctrl+Z, que vale também aqui dentro.
 */
interface EditorDoQuadroProps {
  propId: string
  quadro: QuadroDaPeca
  aoFechar: () => void
}

const VOCE = 'voce'
const TODOS = 'todos'
/** O valor do "Ver como" de uma pessoa: o prefixo separa a jogadora chamada "Todos" da opção. */
const PESSOA = 'pessoa:'

type Coluna = 'coisa' | 'bilhete' | 'cartao'

/** Por que a foto não entrou, e o que fazer. O limite é o da imagem de um item. */
function porQueAFotoNaoEntrou(erro: unknown): string {
  const motivo = erro instanceof Error ? erro.message : ''
  if (motivo === IMAGEM_DO_ITEM_GRANDE) return 'Essa foto passa de 2 MB. Escolha uma menor.'
  if (motivo === IMAGEM_DO_ITEM_TIPO) return 'Esse arquivo não serve de foto. Escolha um PNG, JPG, WebP ou GIF.'
  return 'Não deu para usar essa foto. Tente de novo ou escolha outra.'
}

export function EditorDoQuadro({ propId, quadro, aoFechar }: EditorDoQuadroProps) {
  const updateProp = useMapStore((estado) => estado.updateProp)
  const naMesa = useImagemAosJogadores((estado) => estado.jogadores)
  const verbetes = useSituacaoDosPinosLigados((estado) => estado.verbetes)
  const mesa = usePreludioNaMesa((estado) => estado.mesa)
  const contas = useContasStore((estado) => estado.arquivo.contas)
  const raiz = useRaizDaMidia()
  const comPreludio = preparoLigado()
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [ligando, setLigando] = useState(false)
  const [coluna, setColuna] = useState<Coluna>('coisa')
  const [verComo, setVerComo] = useState(VOCE)
  const [bilhete, setBilhete] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  // O Ctrl+Z daqui não passa do que foi feito aqui: o resto do mapa está atrás da janela. Conta os gestos, e não o tamanho do
  // histórico, que para de crescer no teto.
  const gestos = useRef({ feitos: 0, desfeitos: 0 })

  useEffect(() => {
    if (comPreludio) lerPreludioParaAFicha()
  }, [comPreludio])

  /** Lê o quadro na hora de mudar: um bilhete de uma jogadora pode ter entrado no meio do gesto. */
  const mudar = (troca: (agora: QuadroDaPeca) => QuadroDaPeca, passo?: string): void => {
    const agora = useMapStore.getState().map.props.find(({ id }) => id === propId)?.quadro ?? quadroVazio()
    const novo = troca(agora)
    if (novo === agora) return
    const { past } = useMapStore.getState()
    updateProp(propId, { quadro: novo }, passo)
    // O gesto que continua o de antes (a seta segurada) é o mesmo passo do desfazer.
    const { feitos } = gestos.current
    gestos.current = { feitos: useMapStore.getState().past === past ? Math.max(1, feitos) : feitos + 1, desfeitos: 0 }
  }
  const prender = (nova: CoisaNova): void => {
    const id = crypto.randomUUID()
    mudar((agora) => comCoisa(agora, { ...nova, id, ...vagaLivre(agora.itens) }))
    setEscolhida(id)
    setColuna('coisa')
  }

  const inteiro = quadroInteiro(quadro, (verbeteId) => verbetes?.get(verbeteId)?.titulo)
  const nomes = nomesParaRevelar(quadro, naMesa.map(({ nome }) => nome))
  const pessoa = verComo.startsWith(PESSOA) ? verComo.slice(PESSOA.length) : null
  const contaDela = pessoa === null ? undefined : contas.find(({ nome }) => chaveDoNome(nome) === chaveDoNome(pessoa))?.id
  const vista =
    verComo === VOCE
      ? null
      : vistaDoQuadro(quadro, { chave: pessoa === null ? CHAVE_DE_TODOS : chaveDoNome(pessoa), le: mesa?.leitorDe(contaDela ?? null), cartoes: new Set(mesa?.reveladosPara(contaDela ?? null).map(({ id }) => id) ?? []) })
  const coisa = quadro.itens.find(({ id }) => id === escolhida)
  const cheio = quadroCheio(quadro)

  const retratoDe = ({ verbeteId }: CartaoNaVista): string | null => {
    const verbete = verbeteId === undefined ? undefined : verbetes?.get(verbeteId)
    return verbete === undefined || raiz === null ? null : urlDaMidia(raiz, imagemDoLugar(verbete))
  }
  const porFoto = async (): Promise<void> => {
    setErro(null)
    try {
      const imagem = await escolherImagemDoItem()
      if (imagem !== null) prender({ tipo: 'foto', imagem })
    } catch (erroDaFoto) {
      setErro(porQueAFotoNaoEntrou(erroDaFoto))
    }
  }
  const prenderBilhete = (): void => {
    const texto = bilhete.trim()
    if (texto === '') return
    prender({ tipo: 'bilhete', texto })
    setBilhete('')
  }
  const tocar = (id: string): void => {
    if (ligando && escolhida !== null && id !== escolhida) {
      mudar((agora) => comFio(agora, crypto.randomUUID(), escolhida, id))
      setLigando(false)
      return
    }
    setLigando(false)
    setEscolhida(id)
    setColuna('coisa')
  }
  const teclar = (evento: KeyboardEvent<HTMLDivElement>): void => {
    if (evento.key === 'Escape' && ligando) {
      evento.preventDefault()
      setLigando(false)
      return
    }
    const escrevendo = evento.target instanceof HTMLInputElement || evento.target instanceof HTMLTextAreaElement
    if (escrevendo || !(evento.ctrlKey || evento.metaKey) || evento.key.toLowerCase() !== 'z') return
    evento.preventDefault()
    const { feitos, desfeitos } = gestos.current
    if ((evento.shiftKey ? desfeitos : feitos) === 0) return
    const { undo, redo, past } = useMapStore.getState()
    if (evento.shiftKey) redo()
    else undo()
    if (useMapStore.getState().past === past) return
    const passo = evento.shiftKey ? 1 : -1
    gestos.current = { feitos: feitos + passo, desfeitos: desfeitos - passo }
  }
  const abrirColuna = (qual: Coluna): void => {
    setColuna(coluna === qual ? 'coisa' : qual)
    setLigando(false)
    setErro(null)
  }

  return (
    <Dialogo aberto titulo="Quadro de investigação" onFechar={aoFechar} classe="qi-janela" aoTeclar={teclar}>
      <div className="qi-editor" data-gr-foco>
        <div className="qi-editor__barra">
          <div className="qi-editor__prender" role="group" aria-label="Prender no quadro">
            <Botao onClick={() => void porFoto()} disabled={vista !== null || cheio}>
              Foto
            </Botao>
            <Botao aria-pressed={coluna === 'bilhete'} onClick={() => abrirColuna('bilhete')} disabled={vista !== null || cheio}>
              Bilhete
            </Botao>
            {comPreludio && (
              <Botao aria-pressed={coluna === 'cartao'} onClick={() => abrirColuna('cartao')} disabled={vista !== null || cheio}>
                Cartão do Prelúdio
              </Botao>
            )}
            {cheio && <span className="gr-nota">O quadro está cheio: {COISAS_NO_QUADRO_MAX} coisas. Tire uma para prender outra.</span>}
          </div>
          <CampoSel
            rotulo="Ver como"
            valor={verComo}
            opcoes={[{ valor: VOCE, rotulo: 'Você' }, { valor: TODOS, rotulo: 'Todos' }, ...nomes.map((nome) => ({ valor: `${PESSOA}${nome}`, rotulo: nome }))]}
            onChange={(valor) => {
              setVerComo(valor)
              setLigando(false)
            }}
          />
        </div>
        {vista === null ? (
          <Cortica
            {...inteiro}
            rotulo="O quadro inteiro"
            retratoDe={retratoDe}
            aoTocar={tocar}
            vazio="Prenda uma foto, um bilhete ou um cartão. Só você vê, até revelar."
            mestre={{ escondidas: inteiro.escondidas, escolhida, ligando, aoMover: (id, x, y) => mudar((agora) => comLugar(agora, id, x, y), `quadro:${propId}:${id}`) }}
          />
        ) : (
          <Cortica {...vista} rotulo={pessoa === null ? 'O que todos veem' : `O que ${pessoa} vê`} retratoDe={retratoDe} vazio="Ainda não há nada preso aqui." />
        )}
        <aside className="qi-editor__coluna">
          {vista !== null ? (
            <p className="gr-nota">{pessoa === null ? 'O quadro como todos o veem agora.' : `O quadro como ${pessoa} o vê agora.`} Volte a “Você” para mexer nele.</p>
          ) : coluna === 'bilhete' ? (
            <section className="qi-detalhe" aria-label="Bilhete novo">
              <h3>Bilhete novo</h3>
              <CampoTexto rotulo="Texto" valor={bilhete} onChange={setBilhete} maxLength={TEXTO_DO_BILHETE_MAX} multilinha />
              <Botao variante="latao" largo disabled={bilhete.trim() === ''} onClick={prenderBilhete}>
                Prender
              </Botao>
            </section>
          ) : coluna === 'cartao' ? (
            <section className="qi-detalhe" aria-label="Cartão do Prelúdio">
              <h3>Cartão do Prelúdio</h3>
              <EscolhaDoCartao
                verbetes={verbetes}
                presos={new Set(quadro.itens.flatMap((uma) => (uma.tipo === 'cartao' ? [uma.verbeteId] : [])))}
                aoEscolher={(verbete: Verbete) => prender({ tipo: 'cartao', verbeteId: verbete.id, copia: verbete.titulo.trim() })}
              />
            </section>
          ) : coisa === undefined ? (
            <p className="gr-nota">{quadro.itens.length === 0 ? 'O que você prende nasce escondido.' : 'Toque numa coisa para dizer quem vê, ligar com barbante ou tirar. Arraste para mudar de lugar; no teclado, Alt com as setas.'}</p>
          ) : (
            <DetalheDaCoisa
              coisa={coisa}
              quadro={quadro}
              inteiro={inteiro}
              nomes={nomes}
              ligando={ligando}
              aoMudarTexto={(texto) => mudar((agora) => comTexto(agora, coisa.id, texto))}
              aoMudarQuemVe={(vistoPor) => mudar((agora) => comQuemVe(agora, coisa.id, vistoPor))}
              aoLigar={() => setLigando(!ligando)}
              aoMudarPalavra={(fioId, palavra) => mudar((agora) => comPalavra(agora, fioId, palavra))}
              aoTirarFio={(fioId) => mudar((agora) => semFio(agora, fioId))}
              aoTirar={() => {
                mudar((agora) => semCoisa(agora, coisa.id))
                setEscolhida(null)
                setLigando(false)
              }}
            />
          )}
          {erro !== null && (
            <p className="gr-nota qi-erro" role="alert">
              {erro}
            </p>
          )}
        </aside>
      </div>
    </Dialogo>
  )
}

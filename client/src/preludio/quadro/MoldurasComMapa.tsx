import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useEditor, useValue, type Editor, type TLComponents, type TLFrameShape, type TLShapeId } from 'tldraw'
import { mapaDaMoldura, novosNaLista, type MapaDaMoldura } from '../../lib/preparo/mapaDaMoldura'
import type { Quadro } from '../../lib/preparo/tipos'
import { desligarMapaDaMoldura, mudarListaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { useEstadoDoLink } from '../mesa/catalogo'
import { perguntarQualMapa } from '../mesa/perguntas'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'
import { useCampanhaDoQuadro } from './campanhaDoQuadro'
import { conteudoDaMoldura, fazerMapaDaMoldura, pastaDaCampanha, verbetesDaMoldura, type ConteudoDaMoldura } from './fazerMapaDaMoldura'
import { MiniaturaDoMapa } from './MiniaturaDoMapa'
import { PerguntaDoMapa, type RespostaDoMapa } from './PerguntaDoMapa'
import { usarMapaNaMoldura } from './usarMapaNaMoldura'
import './moldurasComMapa.css'

/**
 * A MOLDURA QUE VIRA MAPA, na tela do quadro (24/12/2026, plano P6): com uma
 * moldura escolhida, "Usar um mapa meu" e "Fazer um mapa daqui" no pé dela; a que
 * já tem mapa mostra sempre a miniatura e "Abrir na mesa", e escolhida também se
 * desliga dele (o mapa não muda). Fica por cima do quadro e por baixo dos
 * menus do tldraw, e não é forma nenhuma: não entra no arquivo nem no desfazer.
 */

export interface QuadroDasMolduras {
  readonly quadroId: string
  readonly quadro: Pick<Quadro, 'nome' | 'campanhaId' | 'sessaoId'>
  readonly editavel: boolean
  /** Onde a pergunta abre: a tela do quadro, fora do tldraw (os atalhos dele não ouvem o que se digita nela). */
  readonly tela: RefObject<HTMLElement | null>
  readonly avisar: (texto: string, falhou: boolean) => void
}

const Contexto = createContext<QuadroDasMolduras | null>(null)
export const QuadroDasMoldurasProvider = Contexto.Provider

const FOLGA_DO_PE = 10
/** A barra do tldraw: quando o pé da moldura sai da vista, o selo fica encostado por dentro da borda, acima dela. */
const PE_DA_TELA = 64
const BORDA = 12
/** Moldura menor que isto na tela: só a miniatura; menor ainda, nada (o quadro visto de longe, onde a miniatura tamparia a moldura). */
const LARGURA_DO_TEXTO = 230
const LARGURA_MINIMA = 140

interface LugarDoSelo {
  readonly x: number
  readonly y: number
  /** Até onde o pé do selo pode descer. */
  readonly fundo: number
  readonly curto: boolean
}

/** O pé direito da moldura, na tela. `null` = fora da vista, ou pequena demais. */
function lugarDoSelo(editor: Editor, molduraId: TLShapeId, escolhida: boolean): LugarDoSelo | null {
  const caixa = editor.getShapePageBounds(molduraId)
  if (caixa === undefined) return null
  const vista = editor.getViewportScreenBounds()
  const alto = editor.pageToViewport({ x: caixa.minX, y: caixa.minY })
  const pe = editor.pageToViewport({ x: caixa.maxX, y: caixa.maxY })
  if (pe.x < BORDA || pe.y < 0 || alto.x > vista.w || alto.y > vista.h - PE_DA_TELA) return null
  const largura = pe.x - alto.x
  if (largura < LARGURA_MINIMA && !escolhida) return null
  return { x: Math.min(pe.x, vista.w - BORDA), y: pe.y + FOLGA_DO_PE, fundo: vista.h - PE_DA_TELA, curto: largura < LARGURA_DO_TEXTO && !escolhida }
}

const ehMoldura = (forma: { readonly type: string } | null | undefined): forma is TLFrameShape => forma?.type === 'frame'

const conta = (quantos: number, um: string, varios: string) => (quantos === 1 ? `1 ${um}` : `${quantos} ${varios}`)

/** Os cartões que não têm o que virar num mapa. */
const ficamOsGrupos = (quantos: number) => (quantos === 0 ? '' : ` ${conta(quantos, 'grupo fica', 'grupos ficam')} só no quadro.`)

function MoldurasComMapa() {
  const editor = useEditor()
  const contexto = useContext(Contexto)
  const registros = usePreludio((estado) => estado.mapasDasMolduras)
  const camada = useRef<HTMLDivElement>(null)
  const quadroId = contexto?.quadroId ?? null
  const escolhida = useValue('moldura escolhida', () => {
    const forma = editor.getOnlySelectedShape()
    return ehMoldura(forma) ? forma.id : null
  }, [editor])
  const doQuadro = registros.filter((um) => um.quadroId === quadroId)

  // O tldraw ouve o teclado no conteiner dele: o Enter num botão daqui também mandaria renomear a moldura.
  useEffect(() => {
    const raiz = camada.current
    if (raiz === null) return
    const parar = (evento: KeyboardEvent) => evento.stopPropagation()
    raiz.addEventListener('keydown', parar)
    raiz.addEventListener('keyup', parar)
    return () => {
      raiz.removeEventListener('keydown', parar)
      raiz.removeEventListener('keyup', parar)
    }
  }, [])

  // A moldura apagada não leva o mapa junto, e o quadro diz.
  const avisar = useRef(contexto?.avisar)
  useEffect(() => {
    avisar.current = contexto?.avisar
  }, [contexto])
  useEffect(
    () =>
      editor.store.listen(
        ({ changes }) => {
          for (const registro of Object.values(changes.removed)) {
            if (registro.typeName !== 'shape' || registro.type !== 'frame' || quadroId === null) continue
            const tinha = mapaDaMoldura(usePreludio.getState().mapasDasMolduras, quadroId, registro.id)
            if (tinha !== undefined) avisar.current?.('A moldura saiu do quadro. O mapa dela continua em Carregar mapa; Ctrl+Z traz a moldura de volta, ligada a ele.', false)
          }
        },
        { scope: 'document', source: 'user' },
      ),
    [editor, quadroId],
  )

  if (contexto === null) return null
  const daEscolhida = escolhida === null ? undefined : doQuadro.find((um) => um.molduraId === escolhida)
  return (
    <div ref={camada} className="pr-molduras">
      {doQuadro.map((registro) => (
        <Selo
          key={registro.molduraId}
          molduraId={registro.molduraId as TLShapeId} // o índice guarda como texto o id que o próprio tldraw deu à moldura; se ela não existe mais, nada aparece
          registro={registro}
          escolhida={registro.molduraId === escolhida}
          contexto={contexto}
        />
      ))}
      {escolhida !== null && daEscolhida === undefined && contexto.editavel && <Selo key={escolhida} molduraId={escolhida} registro={null} escolhida contexto={contexto} />}
    </div>
  )
}

/** O que o `<Tldraw>` recebe: fixo, para ele não montar tudo de novo. */
export const COMPONENTES_DO_QUADRO: TLComponents = { InFrontOfTheCanvas: MoldurasComMapa }

interface Pedido {
  readonly nome: string
  readonly conteudo: ConteudoDaMoldura
  /** A pasta de mapas da campanha; `null` = ela não tem, ou a dela foi apagada. */
  readonly pastaId: string | null
}

interface SeloProps {
  molduraId: TLShapeId
  registro: MapaDaMoldura | null
  escolhida: boolean
  contexto: QuadroDasMolduras
}

function Selo({ molduraId, registro, escolhida, contexto }: SeloProps) {
  const editor = useEditor()
  const lugar = useValue('lugar do selo', () => lugarDoSelo(editor, molduraId, escolhida), [editor, molduraId, escolhida])
  const [pergunta, setPergunta] = useState<Pedido | null>(null)
  const [fazendo, setFazendo] = useState(false)
  /** Ligando ou desligando um mapa que já existe. */
  const [ligando, setLigando] = useState(false)
  const ocupado = fazendo || ligando || pergunta !== null
  const campanhas = usePreludio((estado) => estado.campanhas)
  const sessao = usePreludio((estado) => (contexto.quadro.sessaoId === undefined ? undefined : estado.verbetes.get(contexto.quadro.sessaoId)))
  const campanhaId = useCampanhaDoQuadro(contexto.quadro)
  const campanha = campanhas.find((uma) => uma.id === campanhaId) ?? null

  const fazer = async ({ nome, conteudo, pastaId }: Pedido, { pasta, fundo }: RespostaDoMapa) => {
    setFazendo(true)
    const fim = await fazerMapaDaMoldura({
      quadroId: contexto.quadroId,
      molduraId,
      nome,
      itens: conteudo.itens,
      sessaoId: sessao?.id ?? null,
      campanhaSemPasta: campanha !== null && pastaId === null ? campanha.id : null,
      pasta,
      fundo,
    })
    setFazendo(false)
    if (!fim.ok) return fim.motivo
    setPergunta(null)
    const { itens, ficamNoQuadro } = conteudo
    const espera = itens.length === 0 ? '' : `, com ${conta(itens.length, 'cartão', 'cartões')} para posicionar`
    contexto.avisar(`O mapa ${fim.nomeDoMapa} está pronto${sessao === undefined ? '' : ' e ligado a esta sessão'}${espera}.${ficamOsGrupos(ficamNoQuadro)}${fim.aviso === null ? '' : ` ${fim.aviso}`}`, false)
    return null
  }

  const pedir = async () => {
    const moldura = editor.getShape(molduraId)
    if (!ehMoldura(moldura) || ocupado) return
    // O mapa que nasceu daqui guardou o nome que ganhou; o que já existia, só o da moldura.
    const nome = moldura.props.name.trim() || (registro?.sceneId === undefined ? registro?.moldura : '') || contexto.quadro.nome.trim() || 'Mapa da moldura'
    const conteudo = conteudoDaMoldura(editor, moldura, usePreludio.getState().verbetes)
    // O botão já para aqui: ler as pastas leva um instante, e o clique repetido pediria outra vez.
    setFazendo(true)
    const pastaId = await pastaDaCampanha(campanha)
    const pedido: Pedido = { nome, conteudo, pastaId }
    // Só pergunta o que o app não tem como saber: a pasta, e se a imagem grande é a planta.
    if (pastaId === null || conteudo.fundo !== null) {
      setFazendo(false)
      setPergunta(pedido)
      return
    }
    const motivo = await fazer(pedido, { pasta: { id: pastaId }, fundo: null })
    if (motivo !== null) contexto.avisar(motivo, true)
  }

  const usar = async () => {
    const moldura = editor.getShape(molduraId)
    if (!ehMoldura(moldura) || ocupado) return
    const alvo = await perguntarQualMapa({
      titulo: 'Usar um mapa meu',
      descricao: sessao === undefined ? 'A moldura mostra o mapa. Nada muda dentro dele.' : 'A moldura mostra o mapa, ele entra nesta sessão, e o Roteiro dele passa a abrir nela. Nada muda dentro dele.',
      sessaoId: sessao?.id ?? null,
      daMoldura: { quadroId: contexto.quadroId, molduraId },
    })
    if (alvo === null) return
    setLigando(true)
    const { itens, ficamNoQuadro } = verbetesDaMoldura(editor, moldura, usePreludio.getState().verbetes)
    const fim = await usarMapaNaMoldura({ quadroId: contexto.quadroId, molduraId, moldura: moldura.props.name.trim() || 'sem nome', itens, sessaoId: sessao?.id ?? null, alvo })
    setLigando(false)
    // O botão clicado saiu da tela: o teclado volta para o quadro.
    editor.focus()
    if (!fim.ok) return contexto.avisar(fim.motivo, true)
    const lista = itens.length === 0 ? '' : ` ${conta(itens.length, 'cartão', 'cartões')} na lista Para posicionar; quem já está no mapa não aparece nela.`
    contexto.avisar(`Moldura ligada ao mapa ${fim.nomeDoMapa}.${lista}${ficamOsGrupos(ficamNoQuadro)}`, false)
  }

  const desligar = async () => {
    if (registro === null || ocupado) return
    setLigando(true)
    const motivo = await desligarMapaDaMoldura(registro)
    setLigando(false)
    editor.focus()
    contexto.avisar(motivo ?? `Moldura desligada do mapa. Ele continua em Carregar mapa${sessao === undefined ? '' : ' e na sessão'}.`, motivo !== null)
  }

  const abrir = async () => {
    if (registro === null) return
    const moldura = editor.getShape(molduraId)
    // O cartão que entrou na moldura depois do mapa também vai para a lista dele.
    const mais = ehMoldura(moldura) ? novosNaLista(registro, verbetesDaMoldura(editor, moldura, usePreludio.getState().verbetes).itens) : []
    const motivo = mais.length === 0 ? null : await mudarListaDaMoldura(registro, { mais })
    if (motivo !== null) contexto.avisar(motivo, true)
    await abrirNaMesaPeloPreludio({ chave: registro.chave, sceneId: registro.sceneId ?? '' })
  }

  const tela = contexto.tela.current
  const usarUmMeu = (
    <button type="button" className="gr-bt gr-bt--p pr-moldura__bt" disabled={ocupado} onClick={() => void usar()}>
      Usar um mapa meu
    </button>
  )
  const fazerUm = (rotulo: string) => (
    <button type="button" className="gr-bt gr-bt--p gr-bt--latao pr-moldura__bt" disabled={ocupado} aria-busy={fazendo} onClick={() => void pedir()}>
      {fazendo ? 'Fazendo o mapa…' : rotulo}
    </button>
  )
  return (
    <>
      {lugar !== null && (
        <div
          className="pr-moldura"
          data-curto={lugar.curto ? 'sim' : undefined}
          // Os botões podem quebrar em duas linhas: o limite de baixo conta a altura que ele tem, e não uma medida fixa.
          style={{ maxWidth: Math.max(LARGURA_MINIMA, lugar.x - BORDA), transform: `translate(-100%) translate(${lugar.x}px, min(${lugar.y}px, calc(${lugar.fundo}px - 100%)))` }}
        >
          {registro === null ? (
            <>
              {usarUmMeu}
              {fazerUm('Fazer um mapa daqui')}
            </>
          ) : (
            <MapaDaMolduraFeito
              registro={registro}
              curto={lugar.curto}
              aoAbrir={() => void abrir()}
              refazer={
                contexto.editavel && (
                  <>
                    {fazerUm('Fazer outro')}
                    {usarUmMeu}
                  </>
                )
              }
              desligar={
                contexto.editavel &&
                escolhida && (
                  <button type="button" className="gr-bt gr-bt--p pr-moldura__bt" disabled={ocupado} title="A moldura fica sem mapa; o mapa não muda" onClick={() => void desligar()}>
                    Desligar do mapa
                  </button>
                )
              }
            />
          )}
        </div>
      )}
      {pergunta !== null &&
        tela !== null &&
        createPortal(
          <PerguntaDoMapa
            nome={pergunta.nome}
            conteudo={pergunta.conteudo}
            campanha={campanha}
            aoFazer={(resposta) => fazer(pergunta, resposta)}
            aoDispensar={() => {
              setPergunta(null)
              editor.focus()
            }}
          />,
          tela,
        )}
    </>
  )
}

interface MapaDaMolduraFeitoProps {
  registro: MapaDaMoldura
  curto: boolean
  aoAbrir: () => void
  /** Os botões de quando o mapa não existe mais; `false` = o quadro só para ver. */
  refazer: ReactNode
  /** O botão de soltar o mapa; `false` = a moldura não está escolhida, ou o quadro é só para ver. */
  desligar: ReactNode
}

function MapaDaMolduraFeito({ registro, curto, aoAbrir, refazer, desligar }: MapaDaMolduraFeitoProps) {
  const { chave, sceneId = '' } = registro
  const link = useEstadoDoLink({ tipo: 'cena', chave, sceneId })
  if (link.t === 'quebrado') {
    if (curto) return null
    return (
      <div className="pr-moldura__selo pr-moldura__selo--sem-mapa">
        <span className="pr-moldura__motivo">{sceneId === '' ? 'O mapa' : 'O mapa ou a cena'} desta moldura não existe mais.</span>
        {refazer}
        {desligar}
      </div>
    )
  }
  // Enquanto lê: o mapa que nasceu daqui tem o nome da moldura; o que já existia, não se sabe.
  const nome = link.t === 'ok' ? link.nome : registro.sceneId === undefined ? registro.moldura : 'Mapa desta moldura'
  const onde = link.t === 'ok' ? link.onde : nome
  return (
    <>
      <button type="button" className="pr-moldura__selo" aria-label={`Abrir o mapa ${nome} na mesa`} title={curto || onde !== nome ? `${onde}: abrir na mesa` : undefined} onClick={aoAbrir}>
        <MiniaturaDoMapa key={`${chave}\n${sceneId}`} chave={chave} sceneId={sceneId} fundo={registro.fundo} />
        {!curto && (
          <span className="pr-moldura__texto">
            <span className="pr-moldura__nome">{nome}</span>
            <span className="pr-moldura__acao">Abrir na mesa</span>
          </span>
        )}
      </button>
      {desligar}
    </>
  )
}

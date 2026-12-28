import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useEditor, useValue, type Editor, type TLComponents, type TLFrameShape, type TLShapeId } from 'tldraw'
import { mapaDaMoldura, novosNaLista, type MapaDaMoldura } from '../../lib/preparo/mapaDaMoldura'
import type { Quadro } from '../../lib/preparo/tipos'
import { mudarListaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { useEstadoDoLink } from '../mesa/catalogo'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'
import { useCampanhaDoQuadro } from './campanhaDoQuadro'
import { conteudoDaMoldura, fazerMapaDaMoldura, pastaDaCampanha, verbetesDaMoldura, type ConteudoDaMoldura } from './fazerMapaDaMoldura'
import { MiniaturaDoMapa } from './MiniaturaDoMapa'
import { PerguntaDoMapa, type RespostaDoMapa } from './PerguntaDoMapa'
import './moldurasComMapa.css'

/**
 * A MOLDURA QUE VIRA MAPA, na tela do quadro (24/12/2026, plano P6): com uma
 * moldura escolhida, "Fazer um mapa daqui" no pé dela; a que já tem mapa mostra
 * sempre a miniatura e "Abrir na mesa". Fica por cima do quadro e por baixo dos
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
/** O que o selo ocupa: quando o pé da moldura sai da vista, ele fica encostado por dentro da borda, acima da barra do tldraw. */
const ALTURA_DO_SELO = 48
const PE_DA_TELA = 64
const BORDA = 12
/** Moldura menor que isto na tela: só a miniatura; menor ainda, nada (o quadro visto de longe, onde a miniatura tamparia a moldura). */
const LARGURA_DO_TEXTO = 230
const LARGURA_MINIMA = 140

interface LugarDoSelo {
  readonly x: number
  readonly y: number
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
  return { x: Math.min(pe.x, vista.w - BORDA), y: Math.min(pe.y + FOLGA_DO_PE, vista.h - PE_DA_TELA - ALTURA_DO_SELO), curto: largura < LARGURA_DO_TEXTO && !escolhida }
}

const ehMoldura = (forma: { readonly type: string } | null | undefined): forma is TLFrameShape => forma?.type === 'frame'

const conta = (quantos: number, um: string, varios: string) => (quantos === 1 ? `1 ${um}` : `${quantos} ${varios}`)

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
            if (tinha !== undefined) avisar.current?.(`A moldura saiu do quadro. O mapa ${tinha.moldura} continua em Carregar mapa; Ctrl+Z traz a moldura de volta, ligada a ele.`, false)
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
    const ficou = ficamNoQuadro === 0 ? '' : ` ${conta(ficamNoQuadro, 'grupo fica', 'grupos ficam')} só no quadro.`
    const espera = itens.length === 0 ? '' : `, com ${conta(itens.length, 'cartão', 'cartões')} para posicionar`
    contexto.avisar(`O mapa ${fim.nomeDoMapa} está pronto${sessao === undefined ? '' : ' e ligado a esta sessão'}${espera}.${ficou}${fim.aviso === null ? '' : ` ${fim.aviso}`}`, false)
    return null
  }

  const pedir = async () => {
    const moldura = editor.getShape(molduraId)
    if (!ehMoldura(moldura) || fazendo) return
    const nome = moldura.props.name.trim() || registro?.moldura || contexto.quadro.nome.trim() || 'Mapa da moldura'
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
  return (
    <>
      {lugar !== null && (
        <div className="pr-moldura" data-curto={lugar.curto ? 'sim' : undefined} style={{ transform: `translate(${lugar.x}px, ${lugar.y}px) translateX(-100%)` }}>
          {registro === null ? (
            <button type="button" className="gr-bt gr-bt--p gr-bt--latao pr-moldura__fazer" disabled={fazendo || pergunta !== null} aria-busy={fazendo} onClick={() => void pedir()}>
              {fazendo ? 'Fazendo o mapa…' : 'Fazer um mapa daqui'}
            </button>
          ) : (
            <MapaDaquiFeito registro={registro} curto={lugar.curto} fazendo={fazendo} podeRefazer={contexto.editavel} aoAbrir={() => void abrir()} aoRefazer={() => void pedir()} />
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

interface MapaDaquiFeitoProps {
  registro: MapaDaMoldura
  curto: boolean
  fazendo: boolean
  podeRefazer: boolean
  aoAbrir: () => void
  aoRefazer: () => void
}

function MapaDaquiFeito({ registro, curto, fazendo, podeRefazer, aoAbrir, aoRefazer }: MapaDaquiFeitoProps) {
  const link = useEstadoDoLink({ tipo: 'cena', chave: registro.chave, sceneId: registro.sceneId ?? '' })
  if (link.t === 'quebrado') {
    if (curto) return null
    return (
      <div className="pr-moldura__selo pr-moldura__selo--sem-mapa">
        <span className="pr-moldura__nome">O mapa {registro.moldura} foi apagado.</span>
        {podeRefazer && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={fazendo} aria-busy={fazendo} onClick={aoRefazer}>
            {fazendo ? 'Fazendo o mapa…' : 'Fazer outro'}
          </button>
        )}
      </div>
    )
  }
  const nome = link.t === 'ok' ? link.nome : registro.moldura
  return (
    <button type="button" className="pr-moldura__selo" aria-label={`Abrir o mapa ${nome} na mesa`} title={curto ? `${nome}: abrir na mesa` : undefined} onClick={aoAbrir}>
      <MiniaturaDoMapa chave={registro.chave} sceneId={registro.sceneId ?? ''} fundo={registro.fundo} />
      {!curto && (
        <span className="pr-moldura__texto">
          <span className="pr-moldura__nome">{nome}</span>
          <span className="pr-moldura__acao">Abrir na mesa</span>
        </span>
      )}
    </button>
  )
}

import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CHAT_TEXT_MAX_LENGTH, chatSpeakerLabel, cleanChatText } from '../../lib/chat'
import { formatNoteTime } from '../../player/PlayerNotebook'
import type { MasterChatState, PlayerInfo } from '../../tipos/rede'
import { ImagemOuIniciais } from '../FichaPecas'
import { ATRIBUTO_COLA_IMAGEM } from '../PinImageDrop'
import { AnexoDaImagem, BotaoDeImagem } from './AnexoDaImagem'
import { useAreaQueRecebeImagem, type AnexosDeImagem } from './anexosDeImagem'
import { contadorDoCampo, ehEnterDeMandar, type ImagemNoCampoDoMestre } from './ComposerDoMestre'
import { ImagemNaConversa } from './ImagemNaConversa'
import { COMO_NARRADOR, falaDoNarrador, MostrarNaTela, SubiuNaTela, type FraseNaTela } from './narracaoDoMestre'
import type { ComNarracao } from '../../regras/narracao'
import './conversaDoMestre.css'

/** Um sussurro como a sessão o entrega ao mestre: as duas pontas com o id delas (`null` = o próprio mestre). */
export type SussurroLido = NonNullable<MasterChatState['sussurros']>[number]

/** Quem está na sala, para o "Para" do mestre. */
export type JogadorNaSala = Pick<PlayerInfo, 'playerId' | 'name' | 'connected' | 'status'>

const COMO_MESTRE = 'mestre'

type Aviso = 'vazio' | 'longo' | 'ninguem' | 'falhou' | 'sem_imagem'

const TEXTO_DO_AVISO: Record<Aviso, string> = {
  vazio: 'Escreva o sussurro antes de mandar.',
  longo: `Passou de ${CHAT_TEXT_MAX_LENGTH} caracteres. Corte um pouco e mande de novo.`,
  ninguem: 'Escolha para quem é.',
  falhou: 'O sussurro não saiu: esse jogador não está mais na mesa.',
  sem_imagem: 'A imagem não saiu. Veja se esse jogador ainda está na mesa e mande de novo.',
}

/** Até esta distância do fim, em px, a lista acompanha o sussurro novo; mais acima, quem lê não é empurrado. */
const PERTO_DO_FIM_PX = 48

/** Quem não vai ler agora: o sussurro espera, e o mestre sabe disso antes de mandar. */
function nomeNaLista(jogador: JogadorNaSala): string {
  if (!jogador.connected) return `${jogador.name} (fora, lê quando voltar)`
  return jogador.status === 'playing' ? jogador.name : `${jogador.name} (sem ficha, lê quando entrar)`
}

export interface SussurrosDoMestreProps {
  sussurros: readonly SussurroLido[]
  jogadores: readonly JogadorNaSala[]
  faces: ReadonlyMap<string, string>
  /** A aba está à vista: desce até o fim ao abrir. */
  visivel: boolean
  /** Manda só a este jogador; `false` = não saiu. */
  onSussurro: (playerId: string, text: string, narracao?: ComNarracao) => boolean
  /** A NARRAÇÃO NA TELA: em que tela cada sussurro do Narrador subiu, pelo id. */
  naTela?: MasterChatState['naTela']
  /** O mestre apaga a linha das duas pontas. Ausente (teste) = sem o botão. */
  onApagar?: (id: string) => void
  /** IMAGEM (23/12/2026): a prévia de cada jogador, pelo `playerId`: trocar o "Para" não a leva a outro. Ausente = sem o botão. */
  imagem?: { anexos: AnexosDeImagem; onMandar: ImagemNoCampoDoMestre<ComNarracao & { sussurroA: string }>['onMandar'] }
}

/**
 * A aba SUSSURROS do chat do mestre (22/12/2026, item 41): tudo o que se sussurrou na sala, com as duas pontas, e o campo
 * para sussurrar a um jogador. A lista é da sessão: fecha a sala, some.
 */
export function SussurrosDoMestre({ sussurros, jogadores, faces, visivel, onSussurro, naTela, onApagar, imagem }: SussurrosDoMestreProps) {
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState('')
  const [voz, setVoz] = useState(COMO_MESTRE)
  const narrador = voz === COMO_NARRADOR
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [mandando, setMandando] = useState(false)
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const listaRef = useRef<HTMLDivElement | null>(null)
  const campoRef = useRef<HTMLTextAreaElement | null>(null)
  const noFimRef = useRef(true)
  const id = useId()

  // Sem escolha ainda, o "Para" sugere quem falou com o mestre por último. Com o cursor no campo ela para de mudar: o
  // sussurro que chega nessa hora não troca quem vai ler.
  const ultimoQueFalou = sussurros.filter((linha) => linha.paraPlayerId === null).at(-1)?.dePlayerId ?? null
  const para = jogadores.find((jogador) => jogador.playerId === (escolhido ?? ultimoQueFalou)) ?? (escolhido === null ? jogadores[0] : undefined)
  const contador = contadorDoCampo(rascunho)
  const ultimoId = sussurros.at(-1)?.id ?? ''
  const anexo = para === undefined ? undefined : imagem?.anexos.de(para.playerId)
  const anexar =
    imagem === undefined || para === undefined || mandando
      ? undefined
      : (arquivo: Blob): void => {
          // A prévia prende o destino: um sussurro que chega agora não troca quem vai ver a foto.
          setEscolhido(para.playerId)
          imagem.anexos.anexar(para.playerId, arquivo)
          setAviso(null)
          campoRef.current?.focus()
        }
  const area = useAreaQueRecebeImagem(visivel ? anexar : undefined)

  useLayoutEffect(() => {
    const caixa = listaRef.current
    if (caixa !== null && noFimRef.current) caixa.scrollTop = caixa.scrollHeight
  }, [ultimoId, visivel])

  function mandar(): void {
    const text = cleanChatText(rascunho)
    const foto = anexo?.imagem
    if (mandando || anexo?.fase === 'preparando') return
    if ((text === '' && foto === undefined) || text.length > CHAT_TEXT_MAX_LENGTH) {
      setAviso(text === '' ? 'vazio' : 'longo')
      campoRef.current?.focus()
      return
    }
    if (para === undefined) {
      setAviso('ninguem')
      return
    }
    const narracao = narrador ? falaDoNarrador() : undefined
    if (imagem !== undefined && foto !== undefined) {
      setMandando(true)
      void imagem.onMandar(foto, text, { ...narracao, sussurroA: para.playerId }).then((recusa) => {
        setMandando(false)
        setAviso(recusa === null ? null : 'sem_imagem')
        if (recusa !== null) return
        imagem.anexos.tirar(para.playerId)
        setRascunho('')
        noFimRef.current = true
      })
      return
    }
    if (!onSussurro(para.playerId, text, narracao)) {
      setAviso('falhou')
      return
    }
    setAviso(null)
    setRascunho('')
    setEscolhido(para.playerId)
    noFimRef.current = true
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    mandar()
  }

  return (
    <div className={area.soltando ? 'lb-mchat__pagina ic-soltando' : 'lb-mchat__pagina'} {...area.alvo}>
      <div
        ref={listaRef}
        className="lb-sussurro__log lb-scroll"
        {...{ [ATRIBUTO_COLA_IMAGEM]: '' }}
        role="log"
        aria-label="Sussurros da mesa"
        tabIndex={0}
        onScroll={(event) => {
          const caixa = event.currentTarget
          noFimRef.current = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight <= PERTO_DO_FIM_PX
        }}
      >
        {sussurros.length === 0 ? (
          <p className="lb-mchat__empty">Ninguém sussurrou ainda. Aqui aparece o que os jogadores sussurram para você e entre eles.</p>
        ) : (
          <ul className="lb-mchat__list">
            {sussurros.map((linha) => (
              <LinhaDoSussurro
                key={linha.id}
                linha={linha}
                naTela={naTela?.get(linha.id)}
                confirmando={confirmando === linha.id}
                onConfirmar={onApagar === undefined ? undefined : setConfirmando}
                onApagar={() => {
                  setConfirmando(null)
                  onApagar?.(linha.id)
                }}
                face={linha.dePlayerId === null ? null : (faces.get(linha.de) ?? null)}
                // Só responde quem ainda está na sala.
                onResponder={
                  linha.dePlayerId !== null && jogadores.some((jogador) => jogador.playerId === linha.dePlayerId)
                    ? () => {
                        setEscolhido(linha.dePlayerId)
                        setAviso(null)
                        campoRef.current?.focus()
                      }
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </div>
      {jogadores.length === 0 ? (
        <p className="lb-mchat__readonly">Quando alguém entrar na mesa, você sussurra por aqui.</p>
      ) : (
        <form className="lb-mchat__form" aria-label="Mandar sussurro" noValidate onSubmit={submit}>
          <div className="lb-voz">
            <label className="lb-voz__rotulo" htmlFor={`${id}-para`}>
              Para
            </label>
            <select
              id={`${id}-para`}
              className="lb-input lb-voz__campo"
              value={para?.playerId ?? ''}
              onChange={(event) => {
                setEscolhido(event.target.value)
                setAviso(null)
              }}
            >
              {para === undefined && (
                <option value="" disabled>
                  Escolha
                </option>
              )}
              {jogadores.map((jogador) => (
                <option key={jogador.playerId} value={jogador.playerId}>
                  {nomeNaLista(jogador)}
                </option>
              ))}
            </select>
            <label className="lb-voz__rotulo" htmlFor={`${id}-voz`}>
              Falar como
            </label>
            <select id={`${id}-voz`} className="lb-input lb-voz__campo" value={voz} onChange={(event) => setVoz(event.target.value)}>
              <option value={COMO_MESTRE}>Mestre</option>
              <option value={COMO_NARRADOR}>Narrador</option>
            </select>
          </div>
          <label className="lb-sr-only" htmlFor={`${id}-campo`}>
            Sussurro
          </label>
          {anexo !== undefined && para !== undefined && <AnexoDaImagem anexo={anexo} destino={`Só ${para.name} vê.`} onTirar={() => imagem?.anexos.tirar(para.playerId)} />}
          <div className="lb-mchat__row">
            {anexar !== undefined && <BotaoDeImagem onArquivo={anexar} />}
            <textarea
              ref={campoRef}
              id={`${id}-campo`}
              className="lb-input lb-mchat__input"
              rows={2}
              value={rascunho}
              maxLength={CHAT_TEXT_MAX_LENGTH}
              readOnly={mandando}
              placeholder={anexo?.fase === 'pronta' ? 'Legenda (opcional)' : para === undefined ? 'Sussurro' : `Só ${para.name} lê`}
              autoComplete="off"
              aria-invalid={aviso === 'vazio' || aviso === 'longo' ? true : undefined}
              aria-describedby={[contador === null ? '' : `${id}-contador`, aviso === null ? '' : `${id}-aviso`].filter((parte) => parte !== '').join(' ') || undefined}
              onChange={(event) => {
                setRascunho(event.target.value)
                setAviso(null)
              }}
              onFocus={() => {
                if (escolhido === null && para !== undefined) setEscolhido(para.playerId)
              }}
              onKeyDown={(event) => {
                if (!ehEnterDeMandar(event)) return
                event.preventDefault()
                mandar()
              }}
            />
            <button type="submit" className="lb-btn lb-btn--primary lb-mchat__send">
              Enviar
            </button>
          </div>
          <MostrarNaTela narrador={narrador} semFrase={anexo?.fase === 'pronta' && rascunho.trim() === ''} />
          {contador !== null && (
            <p id={`${id}-contador`} className="lb-mchat__note">
              {contador}
            </p>
          )}
          {aviso !== null && (
            <p id={`${id}-aviso`} className="lb-mchat__alert" role="alert">
              {TEXTO_DO_AVISO[aviso]}
            </p>
          )}
        </form>
      )}
    </div>
  )
}

/** Uma ponta como o mestre a lê: ele mesmo é "você", e o jogador chamado "Mestre" não se passa por ele. */
function ponta(playerId: string | null, nome: string): string {
  return playerId === null ? 'você' : chatSpeakerLabel(nome)
}

interface LinhaDoSussurroProps {
  linha: SussurroLido
  naTela: FraseNaTela | undefined
  face: string | null
  onResponder?: () => void
  confirmando: boolean
  /** Pede a confirmação desta linha, ou desiste dela (`null`). Ausente = sem o "Apagar". */
  onConfirmar?: (id: string | null) => void
  onApagar: () => void
}

function LinhaDoSussurro({ linha, naTela, face, onResponder, confirmando, onConfirmar, onApagar }: LinhaDoSussurroProps) {
  const doMestre = linha.dePlayerId === null
  const paraMim = linha.paraPlayerId === null
  const doNarrador = doMestre && linha.narrador === true
  const de = doNarrador ? 'Narrador' : doMestre ? 'Você' : ponta(linha.dePlayerId, linha.de)
  const className = ['lb-mchat__msg', doMestre ? 'lb-mchat__msg--master' : '', doNarrador ? 'lb-mchat__msg--narrador' : '', paraMim ? 'lb-mchat__msg--mention' : ''].filter((nome) => nome !== '').join(' ')
  return (
    <li className={className}>
      <p className="lb-mchat__meta">
        <span className="lb-mchat__face" aria-hidden="true">
          <ImagemOuIniciais imagem={face} nome={chatSpeakerLabel(linha.de, doMestre, undefined, linha.narrador)} />
        </span>
        <span className="lb-mchat__from">{de}</span>
        <span className="lb-sussurro__para">para {ponta(linha.paraPlayerId, linha.para)}</span>
        <time className="lb-mchat__time">{formatNoteTime(linha.at)}</time>
        {onResponder !== undefined && (
          <button type="button" className="lb-sussurro__responder" aria-label={`Responder a ${de}`} onClick={onResponder}>
            Responder
          </button>
        )}
        {onConfirmar !== undefined && !confirmando && (
          <button type="button" className="lb-mchat__delete" aria-label={`Apagar o sussurro de ${de} das ${formatNoteTime(linha.at)}`} onClick={() => onConfirmar(linha.id)}>
            Apagar
          </button>
        )}
      </p>
      {linha.imagem !== undefined && <ImagemNaConversa imagem={linha.imagem} legenda={linha.imagem.semLegenda === true ? null : linha.text} de={de} />}
      {linha.imagem?.semLegenda !== true && <p className="lb-mchat__text">{linha.text}</p>}
      <SubiuNaTela frase={naTela} />
      {confirmando && (
        <div className="lb-mchat__confirm" role="group" aria-label="Apagar dos dois lados?">
          <span>Apagar dos dois lados?</span>
          <button type="button" className="lb-btn lb-mchat__confirm-yes" onClick={onApagar}>
            Apagar
          </button>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={() => onConfirmar?.(null)}>
            Cancelar
          </button>
        </div>
      )}
    </li>
  )
}

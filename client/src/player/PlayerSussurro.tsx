import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { AnexoDaImagem, BotaoDeImagem } from '../components/chat/AnexoDaImagem'
import { useAreaQueRecebeImagem } from '../components/chat/anexosDeImagem'
import { ImagemNaConversa } from '../components/chat/ImagemNaConversa'
import { ImagemOuIniciais } from '../components/FichaPecas'
import { CHAT_TEXT_MAX_LENGTH, chatSpeakerLabel, cleanChatText } from '../lib/chat'
import type { PartyMember } from '../net/protocol'
import type { SussurroNoFio } from '../net/protocoloDoSussurro'
import type { SussurroEnvio } from './conexao/despachoDaMesaAoVivo'
import { useImagemNoCampo, type ImagemNoChat } from './imagemNoCampo'
import { formatNoteTime } from './PlayerNotebook'
import './PlayerSussurro.css'

/** O que a página entrega ao canal Sussurro do chat. */
export interface SussurroNoChat {
  /** As conversas dela, da mais velha à mais nova. */
  sussurros: readonly SussurroNoFio[]
  /** O último envio e a resposta do mestre. Ausente = nada mandado ainda. */
  envio?: SussurroEnvio
  /** Quantos chegaram sem ela ver. */
  naoLidos: number
  /** Manda; `para` é o nome na sala, `null` = o mestre. `false` = não saiu. */
  onSend: (para: string | null, text: string) => boolean
  /** O canal foi visto. */
  onRead: () => void
}

export interface PlayerSussurroProps extends SussurroNoChat {
  /** Os companheiros: qualquer um da sala, esteja onde estiver. */
  party: readonly PartyMember[]
  faces: ReadonlyMap<string, string>
  /** IMAGEM (23/12/2026): por sussurro, só ao mestre. Ausente = sem o botão. */
  imagem?: ImagemNoChat
  /** O canal está aberto e à vista. */
  visivel: boolean
}

type Recusa = Exclude<SussurroEnvio['phase'], 'sending' | 'sent'>
type AvisoDaTela = 'vazio' | 'longo' | 'ninguem' | 'sem_conexao' | 'imagem_so_ao_mestre'

const TEXTO_DA_RECUSA: Record<Recusa, string> = {
  too_soon: 'Espere um instante e mande de novo.',
  sem_destino: 'Essa pessoa não está mais na mesa. Escolha outra.',
  not_seated: 'Você está sem ficha agora: o sussurro volta quando o mestre te der uma.',
  failed: 'O mestre não aceitou o sussurro. Tente de novo.',
}

const TEXTO_DO_AVISO: Record<AvisoDaTela, string> = {
  vazio: 'Escreva o sussurro antes de mandar.',
  longo: `Passou de ${CHAT_TEXT_MAX_LENGTH} caracteres. Corte um pouco e mande de novo.`,
  ninguem: 'Escolha para quem é.',
  sem_conexao: 'Sem conexão com o mestre. Tente de novo.',
  imagem_so_ao_mestre: 'Imagem por sussurro só vai ao mestre. Troque o "Para", ou mande na Cena ou no Global.',
}

/** Até esta distância do fim, em px, a lista acompanha o sussurro novo; mais acima, quem lê não é empurrado. */
const PERTO_DO_FIM_PX = 48

/** O mestre na lista "Para". O prefixo dos nomes impede uma colega chamada "mestre" de se passar por ele. */
const AO_MESTRE = 'mestre'
/** O destino da imagem por aqui é sempre ele. */
const SO_AO_MESTRE = ['mestre'] as const
const comoColega = (nome: string): string => `colega:${nome}`

function ehRecusa(phase: SussurroEnvio['phase'] | undefined): phase is Recusa {
  return phase !== undefined && phase !== 'sending' && phase !== 'sent'
}

/** As duas pontas como ela as lê: ela mesma é "Você", e só a marca do host vira "Mestre". */
function pontas(linha: SussurroNoFio): { de: string; para: string } {
  if (linha.meu === true) return { de: 'Você', para: linha.paraMestre === true ? 'o mestre' : chatSpeakerLabel(linha.para) }
  return { de: chatSpeakerLabel(linha.de, linha.deMestre === true, undefined, linha.narrador), para: 'você' }
}

/**
 * O canal SUSSURRO do chat da jogadora (22/12/2026, item 41): uma mensagem que só o mestre, ou só uma colega e o mestre,
 * leem. A tela diz isso ao lado do "Para", antes de ela escrever. Como no chat, o texto só sai do campo quando o mestre
 * confirma. A lista é da sessão: não vai a arquivo nenhum.
 */
export function PlayerSussurro({ sussurros, envio, naoLidos, onSend, onRead, party, faces, imagem, visivel }: PlayerSussurroProps) {
  const [destino, setDestino] = useState(AO_MESTRE)
  const [rascunho, setRascunho] = useState('')
  const [aviso, setAviso] = useState<AvisoDaTela | null>(null)
  // A recusa que ela já respondeu mexendo no texto ou no destino: o aviso sai.
  const [recusaVista, setRecusaVista] = useState<string | null>(null)
  const campoRef = useRef<HTMLTextAreaElement | null>(null)
  const listaRef = useRef<HTMLDivElement | null>(null)
  const noFimRef = useRef(true)
  // O texto do último envio: some do campo quando o mestre confirmar, se ela não o mudou.
  const mandadoRef = useRef<string | null>(null)
  const id = useId()

  const colega = party.find((membro) => comoColega(membro.name) === destino) ?? null
  const semDestino = destino !== AO_MESTRE && colega === null
  const enviando = envio?.phase === 'sending'
  const aoMestre = destino === AO_MESTRE
  const daImagem = useImagemNoCampo(imagem, SO_AO_MESTRE, 'mestre', (texto) => setRascunho((agora) => (texto === '' || agora === '' ? texto : agora)))
  const { anexar } = daImagem
  const anexarAqui =
    anexar === undefined
      ? undefined
      : (arquivo: Blob): void => {
          setAviso(aoMestre ? null : 'imagem_so_ao_mestre')
          if (aoMestre) anexar(arquivo)
          campoRef.current?.focus()
        }
  const area = useAreaQueRecebeImagem(visivel ? anexarAqui : undefined, true)
  const chegou = envio?.phase === 'sent' ? envio.reqId : null
  const recusa = envio !== undefined && ehRecusa(envio.phase) && envio.reqId !== recusaVista ? TEXTO_DA_RECUSA[envio.phase] : null
  const mostrado = aviso === null ? recusa : TEXTO_DO_AVISO[aviso]
  const ultimoId = sussurros.at(-1)?.id ?? ''

  useEffect(() => {
    if (visivel && naoLidos > 0) onRead()
  }, [visivel, naoLidos, onRead])

  useEffect(() => {
    if (chegou === null) return
    const mandado = mandadoRef.current
    mandadoRef.current = null
    if (mandado !== null) setRascunho((agora) => (agora === mandado ? '' : agora))
  }, [chegou])

  useLayoutEffect(() => {
    const caixa = listaRef.current
    if (caixa !== null && noFimRef.current) caixa.scrollTop = caixa.scrollHeight
  }, [ultimoId, visivel])

  function mexeu(): void {
    setAviso(null)
    if (envio !== undefined && ehRecusa(envio.phase)) setRecusaVista(envio.reqId)
  }

  function mandar(): void {
    if (enviando) return
    const text = cleanChatText(rascunho)
    if (aoMestre && text.length <= CHAT_TEXT_MAX_LENGTH && daImagem.mandar(text)) {
      setAviso(null)
      noFimRef.current = true
      return
    }
    if (text === '' || text.length > CHAT_TEXT_MAX_LENGTH) {
      setAviso(text === '' ? 'vazio' : 'longo')
      campoRef.current?.focus()
      return
    }
    if (semDestino) {
      setAviso('ninguem')
      return
    }
    if (!onSend(colega === null ? null : colega.name, text)) {
      setAviso('sem_conexao')
      return
    }
    setAviso(null)
    mandadoRef.current = rascunho
    noFimRef.current = true
  }

  function aoTeclar(event: ReactKeyboardEvent<HTMLTextAreaElement>): void {
    // Enter que confirma a palavra do teclado de acentos não é Enter de mandar.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    mandar()
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    mandar()
  }

  return (
    <div className={area.soltando ? 'pc-sussurro ic-soltando' : 'pc-sussurro'} hidden={!visivel} {...area.alvo}>
      <div
        ref={listaRef}
        className="pc-sussurro__log"
        role="log"
        aria-label="Seus sussurros"
        tabIndex={0}
        onScroll={(event) => {
          const caixa = event.currentTarget
          noFimRef.current = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight <= PERTO_DO_FIM_PX
        }}
      >
        {sussurros.length === 0 ? (
          <p className="pp-empty pc-log__empty">Nenhum sussurro ainda.</p>
        ) : (
          <ul className="pc-list">
            {sussurros.map((linha) => {
              const { de, para } = pontas(linha)
              const doMestre = linha.deMestre === true
              const responde = linha.meu === true ? null : doMestre ? AO_MESTRE : party.some((membro) => membro.name === linha.de) ? comoColega(linha.de) : null
              return (
                <li key={linha.id} className={`pc-msg${doMestre ? ' pc-msg--master' : ''}${linha.narrador === true ? ' pc-msg--narrador' : ''}`}>
                  <p className="pc-msg__meta">
                    <span className="pc-msg__face" aria-hidden="true">
                      <ImagemOuIniciais imagem={doMestre ? null : (faces.get(linha.de) ?? null)} nome={chatSpeakerLabel(linha.de, doMestre, undefined, linha.narrador)} />
                    </span>
                    <span className="pc-msg__from">{de}</span>
                    <span className="pc-sussurro__para">para {para}</span>
                    <time className="pc-msg__time">{formatNoteTime(linha.at)}</time>
                    {responde !== null && (
                      <button
                        type="button"
                        className="pc-sussurro__responder"
                        aria-label={`Responder a ${de}`}
                        onClick={() => {
                          setDestino(responde)
                          mexeu()
                          campoRef.current?.focus()
                        }}
                      >
                        Responder
                      </button>
                    )}
                  </p>
                  {linha.imagem !== undefined && <ImagemNaConversa imagem={linha.imagem} legenda={linha.imagem.semLegenda === true ? null : linha.text} de={de} />}
                  {linha.imagem?.semLegenda !== true && <p className="pc-msg__text">{linha.text}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <form className="pc-form" aria-label="Mandar sussurro" noValidate onSubmit={submit}>
        <div className="pc-sussurro__destino">
          <label className="pp-label" htmlFor={`${id}-para`}>
            Para
          </label>
          <select
            id={`${id}-para`}
            className="pp-input pc-sussurro__escolha"
            value={semDestino ? '' : destino}
            aria-describedby={`${id}-quem-le`}
            onChange={(event) => {
              setDestino(event.target.value)
              mexeu()
            }}
          >
            {semDestino && (
              <option value="" disabled>
                Escolha
              </option>
            )}
            <option value={AO_MESTRE}>Mestre</option>
            {party.map((membro) => (
              <option key={membro.playerId} value={comoColega(membro.name)}>
                {membro.where === 'fora' ? `${chatSpeakerLabel(membro.name)} (fora, lê quando voltar)` : chatSpeakerLabel(membro.name)}
              </option>
            ))}
          </select>
        </div>
        <p id={`${id}-quem-le`} className="pp-empty pc-sussurro__quem-le">
          {colega === null ? 'Só o mestre lê.' : `Só ${chatSpeakerLabel(colega.name)} e o mestre leem.`}
        </p>
        <label className="pp-visually-hidden" htmlFor={`${id}-campo`}>
          Sussurro
        </label>
        {aoMestre && daImagem.anexo !== undefined && (
          <AnexoDaImagem anexo={daImagem.anexo} destino="Só o mestre vê." andamento={daImagem.andamento} semConexao={imagem?.semConexao} onTirar={daImagem.tirar} />
        )}
        <div className="pc-row">
          {imagem?.podem === true && anexarAqui !== undefined && aoMestre && <BotaoDeImagem onArquivo={anexarAqui} disabled={daImagem.andamento !== undefined} />}
          <textarea
            ref={campoRef}
            id={`${id}-campo`}
            className="pp-input pc-input"
            rows={2}
            value={rascunho}
            placeholder={aoMestre && daImagem.anexo?.fase === 'pronta' && daImagem.andamento === undefined ? 'Legenda (opcional)' : undefined}
            maxLength={CHAT_TEXT_MAX_LENGTH}
            enterKeyHint="send"
            autoComplete="off"
            aria-invalid={aviso === 'vazio' || aviso === 'longo' ? true : undefined}
            aria-describedby={mostrado === null ? undefined : `${id}-aviso`}
            onChange={(event) => {
              setRascunho(event.target.value)
              mexeu()
            }}
            onKeyDown={aoTeclar}
          />
          <button type="submit" className="pp-button pc-send" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
        {aoMestre && daImagem.aviso !== null && (
          <p className="pp-error pc-alert" role="alert">
            {daImagem.aviso}
          </p>
        )}
        {mostrado !== null && (
          <p id={`${id}-aviso`} className="pp-error pc-alert" role="alert">
            {mostrado}
          </p>
        )}
      </form>
    </div>
  )
}

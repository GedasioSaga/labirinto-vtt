import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { CHAT_TEXT_MAX_LENGTH, cleanChatText, cleanPlayerName, type OpcoesDaFalaDoMestre } from '../../lib/chat'
import type { ImagemReduzida } from '../../lib/imagem/oficinaDaImagemDoChat'
import { NOME_DO_PERSONAGEM_MAX } from '../../lib/nomesParaFalar'
import { fraseDaRecusa, type RecusaDaImagem } from '../../regras/imagemDoChat'
import { AnexoDaImagem, BotaoDeImagem } from './AnexoDaImagem'
import type { Anexo } from './anexosDeImagem'
import { COMO_NARRADOR, falaDoNarrador, MostrarNaTela } from './narracaoDoMestre'
import './conversaDoMestre.css'

/** O contador aparece quando faltam menos caracteres que isto. */
const COUNTER_FROM = 250

/** Os valores do "Falar como" que não são nome: o prefixo impede um personagem de se passar por eles. */
const COMO_MESTRE = 'mestre'
const OUTRO_NOME = 'outro'
const comoNome = (nome: string): string => `nome:${nome}`

type Aviso = 'vazia' | 'longa' | 'sem_nome' | 'falhou' | 'sem_imagem'

const TEXTO_DO_AVISO: Record<Aviso, string> = {
  vazia: 'Escreva a mensagem antes de mandar.',
  longa: `Passou de ${CHAT_TEXT_MAX_LENGTH} caracteres. Corte um pouco e mande de novo.`,
  sem_nome: 'Escreva o nome de quem fala.',
  falhou: 'A mensagem não saiu: a mesa online está fechada.',
  sem_imagem: `A imagem não saiu. ${fraseDaRecusa('falhou')}`,
}

/** O que o mestre começou a escrever e com que voz. */
export interface RascunhoDoMestre {
  texto: string
  voz: string
  /** O nome escrito à mão, com a voz em "Outro nome…". */
  outroNome: string
}

export const SEM_RASCUNHO: RascunhoDoMestre = { texto: '', voz: COMO_MESTRE, outroNome: '' }

/** O contador do campo, igual ao da tela do jogador; `null` = ainda longe do teto. */
export function contadorDoCampo(texto: string): string | null {
  const faltam = CHAT_TEXT_MAX_LENGTH - texto.length
  if (faltam >= COUNTER_FROM) return null
  return faltam >= 0 ? `Faltam ${faltam} caracteres` : `Passou ${-faltam} caracteres do limite`
}

/** Enter manda, Shift e Enter quebram a linha. Enter que confirma a palavra do teclado de acentos não é Enter de mandar. */
export function ehEnterDeMandar(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
}

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** Quem vai ler, dito antes do Enter: o pior erro aqui é o segredo no lugar errado. */
function quemVaiLer(naCena: boolean, quem: readonly string[]): string {
  const nomes = juntar.format([...quem])
  if (naCena) return quem.length === 0 ? 'Ninguém está lá agora: a mensagem fica na conversa da cena, e quem chegar depois lê.' : `Só ${nomes} ${quem.length === 1 ? 'lê' : 'leem'} agora.`
  return quem.length === 0 ? 'Ninguém tem ficha na mesa agora: quem ganhar uma depois lê.' : `A mesa inteira lê: ${nomes}.`
}

/** A imagem que espera o Enter num campo do mestre, e como ela sai. `null` = saiu. */
export interface ImagemNoCampoDoMestre<Opcoes> {
  anexo: Anexo | undefined
  onAnexar: (arquivo: Blob) => void
  onTirar: () => void
  onMandar: (imagem: ImagemReduzida, legenda: string, opcoes: Opcoes) => Promise<RecusaDaImagem | null>
}

export interface ComposerDoMestreProps {
  /** O canal aberto: o Global (`null`), ou uma cena da aventura, aberta no mapa ou não. */
  cena: { key: string; name: string } | null
  /** Os nomes de quem lê este canal agora. Ausente (teste) = sem a linha do destino. */
  quemLe?: readonly string[]
  /** Mora no painel, um por canal: trocar de canal não o perde nem o leva junto. */
  rascunho: RascunhoDoMestre
  onRascunho: (rascunho: RascunhoDoMestre) => void
  /** Os personagens do canal, pelo nome que os jogadores leem (`nomesParaFalar`). Ausente = sem "Falar como". */
  nomes?: readonly string[]
  /** Manda; `false` = não saiu. */
  onSend: (text: string, opcoes?: OpcoesDaFalaDoMestre) => boolean
  /** IMAGEM (23/12/2026) deste canal. Ausente (teste) = sem o botão. */
  imagem?: ImagemNoCampoDoMestre<OpcoesDaFalaDoMestre>
  /** Saiu: o painel volta a acompanhar o fim da conversa. */
  onMandou: () => void
}

/**
 * O campo do chat do mestre (saiu do `MasterChatPanel.tsx` com o item 41): escreve no canal aberto, com a voz de "Falar
 * como". A voz fica para a próxima fala, e o campo diz com que nome ela sai, para onde vai e quem a lê antes do Enter.
 */
export function ComposerDoMestre({ cena, quemLe, rascunho, onRascunho, nomes, onSend, imagem, onMandou }: ComposerDoMestreProps) {
  const { texto, voz, outroNome } = rascunho
  const [aviso, setAviso] = useState<Aviso | null>(null)
  // A imagem está indo ao disco e à mesa: um segundo Enter não a manda de novo.
  const [mandando, setMandando] = useState(false)
  const campoRef = useRef<HTMLTextAreaElement | null>(null)
  const nomeRef = useRef<HTMLInputElement | null>(null)
  // Escolheu "Outro nome…": o campo do nome abre já com o cursor. Só na escolha, nunca ao voltar a este canal.
  const abriuONomeRef = useRef(false)
  const id = useId()

  useEffect(() => {
    if (!abriuONomeRef.current) return
    abriuONomeRef.current = false
    nomeRef.current?.focus()
  }, [voz])

  // Imagem nova: o cursor vai à legenda, e o Enter seguinte manda.
  const fase = imagem?.anexo?.fase
  useEffect(() => {
    if (fase === 'preparando') campoRef.current?.focus()
  }, [fase])

  const contador = contadorDoCampo(texto)
  const lugar = cena === null ? 'o Global' : `a cena ${cena.name}`
  const narrador = voz === COMO_NARRADOR
  const npc = voz === COMO_MESTRE || narrador ? null : voz === OUTRO_NOME ? cleanPlayerName(outroNome) : voz.slice(comoNome('').length)
  // O personagem escolhido saiu da cena (o mestre abriu outra): a voz continua, e a lista a mostra.
  const lista = nomes ?? []
  const nomesNaLista = npc === null || voz === OUTRO_NOME || lista.includes(npc) ? lista : [npc, ...lista]

  function mandar(): void {
    const text = cleanChatText(texto)
    const foto = imagem?.anexo?.imagem
    if (mandando || fase === 'preparando') return
    if ((text === '' && foto === undefined) || text.length > CHAT_TEXT_MAX_LENGTH) {
      setAviso(text === '' ? 'vazia' : 'longa')
      campoRef.current?.focus()
      return
    }
    if (npc === '') {
      setAviso('sem_nome')
      nomeRef.current?.focus()
      return
    }
    const opcoes: OpcoesDaFalaDoMestre = narrador ? falaDoNarrador() : {}
    if (npc !== null) opcoes.npc = npc
    if (cena !== null) opcoes.cena = cena.key
    if (imagem !== undefined && foto !== undefined) {
      setMandando(true)
      void imagem.onMandar(foto, text, opcoes).then((recusa) => {
        setMandando(false)
        setAviso(recusa === null ? null : 'sem_imagem')
        if (recusa !== null) return
        imagem.onTirar()
        onRascunho({ ...rascunho, texto: '' })
        onMandou()
      })
      return
    }
    if (!onSend(text, opcoes)) {
      setAviso('falhou')
      return
    }
    setAviso(null)
    onRascunho({ ...rascunho, texto: '' })
    onMandou()
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    mandar()
  }

  return (
    <form className="lb-mchat__form" aria-label={cena === null ? 'Mandar mensagem no Global' : `Mandar mensagem na cena ${cena.name}`} noValidate onSubmit={submit}>
      {nomes !== undefined && (
        <div className="lb-voz">
          <label className="lb-voz__rotulo" htmlFor={`${id}-voz`}>
            Falar como
          </label>
          <select
            id={`${id}-voz`}
            className="lb-input lb-voz__campo"
            value={voz}
            onChange={(event) => {
              abriuONomeRef.current = event.target.value === OUTRO_NOME
              onRascunho({ ...rascunho, voz: event.target.value })
              setAviso(null)
            }}
          >
            <option value={COMO_MESTRE}>Mestre</option>
            <option value={COMO_NARRADOR}>Narrador</option>
            {nomesNaLista.length > 0 && (
              <optgroup label="Personagens da cena">
                {nomesNaLista.map((nome) => (
                  <option key={nome} value={comoNome(nome)}>
                    {nome}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={OUTRO_NOME}>Outro nome…</option>
          </select>
          {voz === OUTRO_NOME && (
            <input
              ref={nomeRef}
              className="lb-input lb-voz__campo lb-voz__campo--nome"
              type="text"
              aria-label="Nome de quem fala"
              placeholder="Nome de quem fala"
              value={outroNome}
              maxLength={NOME_DO_PERSONAGEM_MAX}
              autoComplete="off"
              aria-invalid={aviso === 'sem_nome' ? true : undefined}
              onChange={(event) => {
                onRascunho({ ...rascunho, outroNome: event.target.value })
                setAviso(null)
              }}
            />
          )}
        </div>
      )}
      <label className="lb-sr-only" htmlFor={`${id}-campo`}>
        Mensagem para {lugar}
      </label>
      {quemLe !== undefined && (
        <p id={`${id}-destino`} className={cena === null ? 'lb-mchat__destino' : 'lb-mchat__destino lb-mchat__destino--cena'}>
          Vai para {cena === null ? 'o ' : 'a cena '}
          <strong>{cena === null ? 'Global' : cena.name}</strong>. {quemVaiLer(cena !== null, quemLe)}
        </p>
      )}
      {imagem?.anexo !== undefined && <AnexoDaImagem anexo={imagem.anexo} onTirar={imagem.onTirar} />}
      <div className="lb-mchat__row">
        {imagem !== undefined && <BotaoDeImagem onArquivo={imagem.onAnexar} disabled={mandando} />}
        <textarea
          ref={campoRef}
          id={`${id}-campo`}
          className="lb-input lb-mchat__input"
          rows={2}
          value={texto}
          readOnly={mandando}
          maxLength={CHAT_TEXT_MAX_LENGTH}
          placeholder={fase === 'pronta' ? 'Legenda (opcional)' : npc === null || npc === '' ? `${narrador ? 'Narração' : 'Mensagem'} para ${cena === null ? 'todos' : cena.name}` : `${npc} diz…`}
          autoComplete="off"
          aria-invalid={aviso === 'vazia' || aviso === 'longa' ? true : undefined}
          aria-describedby={[quemLe === undefined ? '' : `${id}-destino`, contador === null ? '' : `${id}-contador`, aviso === null ? '' : `${id}-aviso`].filter((parte) => parte !== '').join(' ') || undefined}
          onChange={(event) => {
            onRascunho({ ...rascunho, texto: event.target.value })
            setAviso(null)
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
      {nomes !== undefined && <MostrarNaTela narrador={narrador} semFrase={fase === 'pronta' && texto.trim() === ''} />}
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
  )
}

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { idNovo } from '../../lib/preparo/enciclopedia'
import { dadosDaSessao, eventoDoAcontecimento } from '../../lib/preparo/sessoes'
import type { Acontecimento, DadosDaSessao, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { useRascunhoAberto } from '../estado/rascunhos'
import { verNaLinha } from '../tempo/irNaLinha'
import './anotar.css'

/**
 * "O QUE ACONTECEU" (F4): uma linha por acontecimento, durante o jogo (o Anotar
 * da faixa da sessão, a aba Roteiro ao lado do mapa) ou depois dele, na folha da
 * sessão: é a mesma lista nos três. Um clique leva a linha para a lista de
 * eventos da linha do tempo (`preparo/tempo.json`), com o mesmo id e a campanha
 * da sessão; "Tirar" desfaz.
 * A linha que está na linha do tempo não muda por aqui: a edição dela é da
 * Linha do tempo (E3c, `tempo/LinhaDoTempo.tsx`).
 */

interface LinhaProps {
  acontecimento: Acontecimento
  naLinhaDoTempo: boolean
  editavel: boolean
  comVer: boolean
  /** Por que a linha do tempo não aceita mudança agora; `null` = aceita. */
  parado: string | null
  aoMudar: (texto: string) => void
  aoApagar: () => void
  aoLevar: () => Promise<void>
  aoTirar: () => Promise<void>
}

function Linha({ acontecimento, naLinhaDoTempo, editavel, comVer, parado, aoMudar, aoApagar, aoLevar, aoTirar }: LinhaProps) {
  const [gravando, setGravando] = useState(false)
  const vazio = acontecimento.texto.trim() === ''
  const agir = (acao: () => Promise<void>) => {
    setGravando(true)
    void acao().finally(() => setGravando(false))
  }
  if (naLinhaDoTempo) {
    return (
      <li className="pr-aconteceu__linha pr-aconteceu__linha--evento">
        <span className="pr-aconteceu__texto">{acontecimento.texto}</span>
        <span className="pr-aconteceu__selo">Na linha do tempo</span>
        {comVer && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="Abre a linha do tempo neste evento" onClick={() => verNaLinha(acontecimento.id)}>
            Ver
          </button>
        )}
        {editavel && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" disabled={gravando || parado !== null} title={parado ?? 'Tira o evento da linha do tempo; a linha volta a poder mudar.'} onClick={() => agir(aoTirar)}>
            Tirar
          </button>
        )}
      </li>
    )
  }
  return (
    <li className="pr-aconteceu__linha">
      {/* Na coluna estreita a frase comprida desce para a linha de baixo, em vez de sumir na borda; continua um acontecimento só, sem Enter. */}
      <textarea
        className="pr-aconteceu__campo"
        rows={1}
        value={acontecimento.texto}
        aria-label="Acontecimento"
        readOnly={!editavel}
        onChange={(evento) => aoMudar(evento.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.preventDefault()
        }}
      />
      {editavel && (
        <>
          <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={vazio || gravando || parado !== null} title={parado ?? (vazio ? 'Escreva o acontecimento antes.' : undefined)} onClick={() => agir(aoLevar)}>
            Para a linha do tempo
          </button>
          <button type="button" className="pr-hoje__tirar" aria-label="Apagar esta linha" title="Apagar esta linha" onClick={aoApagar}>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M6 6l8 8M14 6l-8 8" />
            </svg>
          </button>
        </>
      )}
    </li>
  )
}

/** Lê a sessão na loja: a linha que entra quando a tela sai já não tem tela de onde ler. */
function porNaSessao(sessaoId: string, escrito: string): void {
  const texto = escrito.trim()
  if (texto === '') return
  const linha: Acontecimento = { id: idNovo('ev'), texto }
  usePreludio.getState().mudarVerbete(sessaoId, (atual) => {
    const dados = dadosDaSessao(atual)
    return { ...atual, sessao: { ...dados, aconteceu: [...dados.aconteceu, linha] } }
  })
}

interface OQueAconteceuProps {
  /** Quem chama põe `key={sessao.id}`: a linha pela metade é desta sessão. */
  sessao: Verbete
  editavel: boolean
  /** Abre com o cursor no campo (o Anotar). */
  focar?: boolean
  /** Na aba Roteiro, ao lado do mapa: sem o "Ver", que é do Prelúdio. */
  noLivro?: boolean
  /** `false` = continua montada, mas fora da tela: o Livro guarda assim a aba que não está aberta. */
  aVista?: boolean
}

export function OQueAconteceu({ sessao, editavel, focar = false, noLivro = false, aVista = true }: OQueAconteceuProps) {
  const mudarVerbete = usePreludio((estado) => estado.mudarVerbete)
  const tempo = usePreludio((estado) => estado.tempo)
  const aviso = usePreludio((estado) => estado.avisoDoTempo)
  const dispensarAviso = usePreludio((estado) => estado.dispensarAvisoDoTempo)
  const registrarEvento = usePreludio((estado) => estado.registrarEvento)
  const tirarEvento = usePreludio((estado) => estado.tirarEvento)
  const [nova, setNova] = useState('')
  // Na aba Roteiro a linha não segura o Prelúdio, que está noutro lugar da tela: ela entra na lista quando a aba sai.
  useRascunhoAberto(nova.trim() === '' ? null : 'Em "O que aconteceu" há uma linha que ainda não entrou na lista: aperte Enter nela ou apague antes.', noLivro)
  const campoNovo = useRef<HTMLInputElement>(null)
  const titulo = useId()
  const dados = dadosDaSessao(sessao)
  const eventos = new Set((tempo.tempo?.eventos ?? []).map((evento) => evento.id))
  const parado = tempo.tempo === null ? (tempo.soLeitura ?? 'A linha do tempo ainda não abriu.') : tempo.soLeitura

  const mudarDados = (mudar: (dados: DadosDaSessao) => DadosDaSessao) => mudarVerbete(sessao.id, (atual) => ({ ...atual, sessao: mudar(dadosDaSessao(atual)) }))
  const mudarLinha = (id: string, mudar: (linha: Acontecimento) => Acontecimento | null) =>
    mudarDados((atual) => ({ ...atual, aconteceu: atual.aconteceu.flatMap((linha) => (linha.id === id ? [mudar(linha)].filter((uma): uma is Acontecimento => uma !== null) : [linha])) }))

  const acrescentar = () => {
    if (nova.trim() === '') return
    porNaSessao(sessao.id, nova)
    setNova('')
    campoNovo.current?.focus()
  }
  // Fechar o painel (ou trocar de aba) com a linha pela metade não a perde: ela entra na lista desta sessão.
  const pelaMetade = useRef('')
  useEffect(() => {
    pelaMetade.current = nova
  }, [nova])
  useEffect(
    () => () => {
      porNaSessao(sessao.id, pelaMetade.current)
      pelaMetade.current = ''
    },
    [sessao.id],
  )
  // Sair da aba do Livro não desmonta nada: a linha entra aqui. Com o Prelúdio travado ela espera no campo, em vez de sumir.
  useEffect(() => {
    if (aVista || !editavel || nova.trim() === '') return
    porNaSessao(sessao.id, nova)
    // Já, e não quando o campo se esvaziar: um desmonte logo depois a poria outra vez.
    pelaMetade.current = ''
    setNova('')
  }, [aVista, editavel, nova, sessao.id])
  useEffect(() => {
    if (focar) campoNovo.current?.focus()
  }, [focar])
  const aoTeclarNova = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== 'Enter') return
    evento.preventDefault()
    acrescentar()
  }
  const levados = dados.aconteceu.filter((linha) => eventos.has(linha.id)).length

  return (
    <section className="pr-aconteceu" aria-labelledby={titulo}>
      <header className="pr-aconteceu__cabeca">
        <h3 id={titulo} className="pr-sessao__subtitulo">
          O que aconteceu
        </h3>
        {dados.aconteceu.length > 0 && (
          <span className="pr-aconteceu__conta">
            {levados === 0 ? 'Nenhum na linha do tempo' : levados === 1 ? '1 na linha do tempo' : `${levados} na linha do tempo`}
          </span>
        )}
      </header>
      {editavel && <p className="pr-quieto">Uma linha por acontecimento: escreva e aperte Enter. Depois, com um clique, cada uma vai para a Linha do tempo da campanha, ainda sem data.</p>}
      {!editavel && dados.aconteceu.length === 0 && <p className="pr-quieto">Nada anotado nesta sessão.</p>}
      {parado !== null && editavel && (
        <p className="pr-aviso" role="note">
          {parado}
        </p>
      )}
      {dados.aconteceu.length > 0 && (
        <ol className="pr-aconteceu__lista">
          {dados.aconteceu.map((linha) => (
            <Linha
              key={linha.id}
              acontecimento={linha}
              naLinhaDoTempo={eventos.has(linha.id)}
              editavel={editavel}
              comVer={!noLivro}
              parado={parado}
              aoMudar={(texto) => mudarLinha(linha.id, (atual) => ({ ...atual, texto }))}
              aoApagar={() => mudarLinha(linha.id, () => null)}
              aoLevar={() => registrarEvento(eventoDoAcontecimento(linha, sessao))}
              aoTirar={() => tirarEvento(linha.id)}
            />
          ))}
        </ol>
      )}
      {editavel && (
        <div className="pr-aconteceu__nova">
          <input
            ref={campoNovo}
            className="pr-campo__entrada"
            value={nova}
            aria-label="Novo acontecimento"
            placeholder="O que aconteceu? Enter põe na lista"
            onChange={(evento) => setNova(evento.target.value)}
            onKeyDown={aoTeclarNova}
          />
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" disabled={nova.trim() === ''} onClick={acrescentar}>
            Pôr na lista
          </button>
        </div>
      )}
      {aviso !== null && (
        <p className="pr-aviso pr-revelar__aviso" role="alert">
          <span>{aviso}</span>
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={dispensarAviso}>
            Entendi
          </button>
        </p>
      )}
    </section>
  )
}

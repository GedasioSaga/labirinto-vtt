import { useId, useState } from 'react'
import type { ContaDeJogador } from '../../../lib/contasDosJogadores'
import type { PastaDeMapas, RpgDaPasta } from '../../../lib/pastasDeMapas'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { CampanhaNoApp } from '../../../stores/nuvemStore'
import type { EstadoDaConta } from '../ContaNaNuvem'
import { bloqueioDoDragonBall, dragonBallNaPasta, fichasComOBloco, fichasQueSobem, publicarPasta, type ProgressoDaPublicacao, type Publicacao } from '../ponteDoLobby'
import { listaDeNomes } from '../textosDoLobby'
import type { PastaPublicada } from '../usePastaPublicada'

interface PublicarNoLobbyProps {
  pasta: PastaDeMapas
  rpg: RpgDaPasta
  sistema: SistemaDeRpg | undefined
  contas: readonly ContaDeJogador[]
  conta: EstadoDaConta
  publicada: boolean
  campanhaLigada: CampanhaNoApp | undefined
  falhaAoLigar: string | null
  onPublicada: PastaPublicada['marcarPublicada']
}

type Publicando = { t: 'parado' } | { t: 'publicando'; progresso: ProgressoDaPublicacao } | { t: 'feito'; relatorio: Publicacao } | { t: 'falhou'; mensagem: string }

/** "Enviando imagens 3 de 11…": a imagem em curso, não as que já foram (com 3 de uma vez, a conta anda aos saltos). */
function textoDoProgresso(progresso: ProgressoDaPublicacao): string {
  if (progresso.t === 'fichas' || progresso.total === 0) return 'Publicando as fichas…'
  return `Enviando imagens ${Math.min(progresso.feitas + 1, progresso.total)} de ${progresso.total}…`
}

/** Por que o botão Publicar não pode agir agora; `null` = pode. */
function bloqueioDaPublicacao(sistema: SistemaDeRpg | undefined, personagens: readonly Personagem[], conta: EstadoDaConta): string | null {
  if (sistema === undefined) return 'Escolha o sistema universal na aba Sistema e personagens: pasta sem sistema não vai ao Lobby.'
  // O sistema e as fichas que sobem: ficha que guardou o bloco do Dragon Ball também fica fora (12.21).
  const dragonBall = bloqueioDoDragonBall(sistema, personagens)
  if (dragonBall !== null) return dragonBall
  if (conta.t === 'carregando') return 'Conferindo a Conta na nuvem…'
  if (conta.t === 'indisponivel') return conta.falha.mensagem
  if (!conta.guardada) return 'Cole o token do app em Conta na nuvem, no fim desta aba, para publicar.'
  if (fichasQueSobem(personagens).length === 0) return 'Nenhuma ficha de jogador nesta pasta ainda: importe ou copie os jogadores na aba Sistema e personagens.'
  return null
}

/**
 * A pasta já está no Lobby e ganhou Dragon Ball por um caminho que não passa
 * pelo app (um `rpg.json` mexido à mão: o Configurar pasta e a grade de
 * sistemas do mapa recusam trocar o sistema da pasta publicada). As mudanças
 * continuam subindo: o aviso diz o que é e o que evitar até o bloco ser
 * detalhado campo a campo.
 */
function avisoDoDragonBallPublicado(sistema: SistemaDeRpg | undefined, personagens: readonly Personagem[]): string | null {
  const achado = dragonBallNaPasta(sistema, personagens)
  if (achado === null) return null
  const oQue = achado.t === 'sistema' ? 'o sistema dela agora é Dragon Ball' : `${fichasComOBloco(achado.fichas)} o bloco do Dragon Ball`
  return `Esta pasta já está no Lobby, mas ${oQue}, que ainda não vai ao Lobby. As mudanças nos blocos do Dragon Ball sobem do mesmo jeito e podem brigar no site: não mexa neles até o bloco ser detalhado campo a campo.`
}

export function PublicarNoLobby({ pasta, rpg, sistema, contas, conta, publicada, campanhaLigada, falhaAoLigar, onPublicada }: PublicarNoLobbyProps) {
  const id = useId()
  const [publicando, setPublicando] = useState<Publicando>({ t: 'parado' })
  const fichas = fichasQueSobem(rpg.personagens)
  const npcs = rpg.personagens.length - fichas.length

  const publicar = async () => {
    if (sistema === undefined) return
    setPublicando({ t: 'publicando', progresso: { t: 'fichas' } })
    try {
      const resultado = await publicarPasta({ pastaId: pasta.id, nome: pasta.nome, sistema, personagens: rpg.personagens, contas }, (progresso) =>
        setPublicando({ t: 'publicando', progresso }),
      )
      if (!resultado.ok) {
        setPublicando({ t: 'falhou', mensagem: resultado.falha.mensagem })
        return
      }
      setPublicando({ t: 'feito', relatorio: resultado.valor })
      onPublicada(resultado.valor.campanha)
    } catch (erro) {
      setPublicando({ t: 'falhou', mensagem: `Não deu para publicar: ${erro instanceof Error ? erro.message : String(erro)}` })
    }
  }

  const relatorio = publicando.t === 'feito' ? <RelatorioDaPublicacao relatorio={publicando.relatorio} /> : null
  const bloqueio = bloqueioDaPublicacao(sistema, rpg.personagens, conta)
  const ocupado = publicando.t === 'publicando'
  const progresso =
    publicando.t === 'publicando' ? (
      <p className="lby-dica" role="status">
        {textoDoProgresso(publicando.progresso)}
      </p>
    ) : null
  const falhou =
    publicando.t === 'falhou' ? (
      <p className="lb-field__error" role="alert">
        {publicando.mensagem}
      </p>
    ) : null

  if (publicada) {
    const dragonBall = avisoDoDragonBallPublicado(sistema, rpg.personagens)
    return (
      <section className="lby-publicar" data-estado="publicada" aria-labelledby={`${id}-t`}>
        <h4 className="lby-cab__t" id={`${id}-t`}>
          Publicada no Lobby
        </h4>
        <p className="lby-dica">Os jogadores com e-mail veem as fichas no site. Cada mudança, daqui ou de lá, sobe sozinha; ficha nova de jogador entra no Lobby assim que nasce na pasta.</p>
        {dragonBall !== null && (
          <p className="lby-aviso" role="alert">
            {dragonBall}
          </p>
        )}
        {campanhaLigada === undefined && falhaAoLigar !== null && (
          <p className="lb-field__error" role="alert">
            {falhaAoLigar}
          </p>
        )}
        {/* Publicar de novo é seguro: a ficha que já está lá não muda, e sobem as imagens que faltaram. */}
        <div className="lby-linha">
          <button
            type="button"
            className="lb-btn lb-btn--ghost lb-btn--compact"
            disabled={bloqueio !== null || ocupado}
            aria-describedby={bloqueio !== null ? `${id}-bloqueio` : `${id}-de-novo`}
            onClick={() => void publicar()}
          >
            {ocupado ? 'Publicando…' : 'Publicar de novo'}
          </button>
          <span className="lby-dica" id={`${id}-de-novo`}>
            Manda as imagens que faltam no site; o que já está lá não muda.
          </span>
        </div>
        {bloqueio !== null && (
          <p className="lby-aviso" data-tom="latao" id={`${id}-bloqueio`}>
            {bloqueio}
          </p>
        )}
        {progresso}
        {falhou}
        {relatorio}
      </section>
    )
  }

  return (
    <section className="lby-publicar" aria-labelledby={`${id}-t`}>
      <h4 className="lby-cab__t" id={`${id}-t`}>
        Publicar no Lobby
      </h4>
      <p className="lby-dica" id={`${id}-dica`}>
        {fichas.length === 0 ? 'Sobem as fichas de jogador' : fichas.length === 1 ? 'Sobe 1 ficha de jogador' : `Sobem ${fichas.length} fichas de jogador`}
        {npcs > 0 ? ` (${npcs === 1 ? 'o NPC fica' : `os ${npcs} NPCs ficam`} só no app)` : ''} e a lista de jogadores com e-mail. Depois disso, cada mudança sobe sozinha.
      </p>
      {bloqueio !== null && (
        <p className="lby-aviso" data-tom="latao" id={`${id}-bloqueio`}>
          {bloqueio}
        </p>
      )}
      <div className="lby-linha">
        <button
          type="button"
          className="lb-btn lb-btn--primary lb-btn--compact"
          disabled={bloqueio !== null || ocupado}
          aria-describedby={bloqueio !== null ? `${id}-bloqueio` : `${id}-dica`}
          onClick={() => void publicar()}
        >
          {ocupado ? 'Publicando…' : 'Publicar no Lobby'}
        </button>
      </div>
      {progresso}
      {falhou}
      {relatorio}
    </section>
  )
}

function RelatorioDaPublicacao({ relatorio }: { relatorio: Publicacao }) {
  const noLobby = relatorio.fichas.filter((ficha) => ficha.situacao === 'publicada' || ficha.situacao === 'ja-publicada')
  const fora = relatorio.fichas.filter((ficha) => ficha.situacao === 'recusada' || ficha.situacao === 'adiada')
  const { imagens } = relatorio
  return (
    <div className="lby-relatorio" role="status">
      <p className="lby-ok">{noLobby.length === 1 ? '1 ficha está no Lobby.' : `${noLobby.length} fichas estão no Lobby.`}</p>
      {fora.length > 0 && (
        <ul className="lby-relatorio__fora" aria-label="Fichas que não subiram">
          {fora.map((ficha) => (
            <li key={ficha.fichaId}>
              <b>{ficha.nome}</b>: {ficha.motivo ?? 'não subiu'}
            </li>
          ))}
        </ul>
      )}
      {imagens.enviadas > 0 && <p className="lby-ok">{imagens.enviadas === 1 ? '1 imagem está no site.' : `${imagens.enviadas} imagens estão no site.`}</p>}
      {imagens.falhas.length > 0 && (
        <>
          <p className="lby-aviso" data-tom="latao">
            {imagens.falhas.length === 1 ? '1 imagem não subiu' : `${imagens.falhas.length} imagens não subiram`}. As fichas estão lá; no site, elas mostram as iniciais no lugar da imagem até você publicar de novo.
          </p>
          <ul className="lby-relatorio__fora" aria-label="Imagens que não subiram">
            {imagens.falhas.map((falha) => (
              <li key={falha.midiaId}>
                <b>{listaDeNomes(falha.fichas)}</b>: {falha.motivo}
              </li>
            ))}
          </ul>
        </>
      )}
      {relatorio.embutidasDeFora > 0 && (
        <p className="lby-dica">
          {relatorio.embutidasDeFora === 1 ? '1 foto antiga ainda não virou mídia e ficou' : `${relatorio.embutidasDeFora} fotos antigas ainda não viraram mídia e ficaram`} só no app.
        </p>
      )}
      {!relatorio.ligou && (
        <p className="lb-field__error" role="alert">
          A campanha foi criada, mas o Lobby desta pasta não ligou no app: as mudanças ainda não sobem. Feche e abra o app.
        </p>
      )}
    </div>
  )
}

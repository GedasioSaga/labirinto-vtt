import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { ContaDeJogador } from '../../lib/contasDosJogadores'
import type { PastaDeMapas, RpgDaPasta } from '../../lib/pastasDeMapas'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { useContasStore } from '../../stores/contasStore'
import { useNuvemStore } from '../../stores/nuvemStore'
import { useToastStore } from '../../stores/toastStore'
import { ContaNaNuvem, type EstadoDaConta } from './ContaNaNuvem'
import { problemaDoEmail, reenviarContasAtuais, trocarEmailDaConta } from './contasNoLobby'
import { IndicadorDoLobby } from './IndicadorDoLobby'
import { MudancasParaDecidir } from './MudancasParaDecidir'
import { fichasQueSobem, type EnvioDosMembros } from './ponteDoLobby'
import { contaComOMesmoEmail, emailRepetidoParado, listaDeNomes } from './textosDoLobby'
import { SEM_DONO, useArrastoDaFicha } from './useArrastoDaFicha'
import { usePastaPublicada } from './usePastaPublicada'
// Fase 3 da arrumação: os pedaços da aba moram em jogadoresDoLobby/ (situação, publicar, linha do jogador, ficha no quadro e convite).
import type { Envio, Situacao } from './jogadoresDoLobby/situacao'
import { PublicarNoLobby } from './jogadoresDoLobby/publicarNoLobby'
import { LinhaDoJogador } from './jogadoresDoLobby/linhaDoJogador'
import { FichaNoQuadro } from './jogadoresDoLobby/fichaNoQuadro'
import { ConviteDeJogador } from './jogadoresDoLobby/conviteDeJogador'
import './lobby.css'

/**
 * "JOGADORES DO LOBBY", a aba nova do Configurar pasta (docs/planos/lobby-jogadores-2026-11-05.md
 * §8.1 A6 e a última linha da §12; protótipo aprovado em
 * docs/design/lobby/prototipo-mestre.html, vista "No app"): publicar a pasta,
 * quem entra no site (a conta do app com o e-mail Google) e de quem é cada
 * ficha. "Sem dono": só o mestre edita, os colegas veem (12.6).
 *
 * Como no protótipo: a ficha vai ao jogador pelo "Dono" do cartão ou
 * arrastada até a linha dele (`useArrastoDaFicha`); trocar o dono e tirar do
 * Lobby avisam com Desfazer, e o Ctrl+Z da aba volta a última dessas duas.
 * Desvio até a W4: a linha diz "Convite feito, aguardando o primeiro acesso"
 * (sem o "Convidado/Convidada" do protótipo, porque a conta do app não guarda
 * o gênero), e o app ainda não sabe quem já entrou; o e-mail só deixa entrar
 * depois que o mestre o põe também no grupo do Access.
 */

/** Quantas mudanças o Ctrl+Z da aba ainda volta. */
const PILHA_DO_DESFAZER_MAX = 20
/** Quanto a ficha que acabou de trocar de dono fica marcada para entrar com movimento na lista nova. */
const CHEGADA_MS = 400

interface EntradaDoDesfazer {
  desfazer: () => void
  /** O aviso com o botão Desfazer: sai da tela quando o Ctrl+Z desfaz por ele. */
  avisoId: string | null
}

function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

export interface JogadoresDoLobbyProps {
  pasta: PastaDeMapas
  rpg: RpgDaPasta
  sistema: SistemaDeRpg | undefined
  /** A mudança no RPG da pasta pelo funil de sempre (`editarRpgDaPasta`): o dono que muda vira op do mestre. */
  onMudar: (mudar: (rpg: RpgDaPasta) => RpgDaPasta) => Promise<void>
}

function comDono(ficha: Personagem, contaId: string | null): Personagem {
  if (contaId !== null) return { ...ficha, dono: contaId }
  const copia = { ...ficha }
  delete copia.dono
  return copia
}

export function JogadoresDoLobby({ pasta, rpg, sistema, onMudar }: JogadoresDoLobbyProps) {
  const contas = useContasStore((state) => state.arquivo.contas)
  const podeGravarContas = useContasStore((state) => state.podeGravar)
  const avisoDasContas = useContasStore((state) => state.aviso)
  const contasLidas = useContasStore((state) => state.lidas)
  const { publicada, campanhaLigada, marcarPublicada } = usePastaPublicada(pasta.id)
  const falhaAoLigar = useNuvemStore((state) => state.falhaAoLigar)
  const [conta, setConta] = useState<EstadoDaConta>({ t: 'carregando' })
  const [envios, setEnvios] = useState<Readonly<Record<string, Envio>>>({})
  const [emailAberto, setEmailAberto] = useState<string | null>(null)
  const [erroDoDono, setErroDoDono] = useState<string | null>(null)
  const [chegou, setChegou] = useState<string | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const pilha = useRef<EntradaDoDesfazer[]>([])

  useEffect(() => {
    void useContasStore.getState().carregar()
  }, [])

  useEffect(() => {
    if (chegou === null) return
    const espera = setTimeout(() => setChegou(null), CHEGADA_MS)
    return () => clearTimeout(espera)
  }, [chegou])

  const fichas = fichasQueSobem(rpg.personagens)
  const idsDasContas = new Set(contas.map((candidata) => candidata.id))
  const donoDe = (ficha: Personagem): string | null => (ficha.dono !== undefined && idsDasContas.has(ficha.dono) ? ficha.dono : null)
  const semDono = fichas.filter((ficha) => donoDe(ficha) === null)
  const nomeDaConta = (contaId: string): string => contas.find((candidata) => candidata.id === contaId)?.nome ?? 'outro jogador'

  // ── Desfazer: o botão do aviso e o Ctrl+Z da aba voltam a mesma entrada, uma vez só ──

  const rodarDesfazer = (entrada: EntradaDoDesfazer) => {
    const indice = pilha.current.indexOf(entrada)
    if (indice < 0) return
    pilha.current = pilha.current.filter((outra) => outra !== entrada)
    if (entrada.avisoId !== null) useToastStore.getState().dismiss(entrada.avisoId)
    entrada.desfazer()
  }

  const avisarComDesfazer = (texto: string, desfazer: () => void) => {
    const entrada: EntradaDoDesfazer = { desfazer, avisoId: null }
    pilha.current = [...pilha.current, entrada].slice(-PILHA_DO_DESFAZER_MAX)
    entrada.avisoId = useToastStore.getState().push('info', texto, undefined, { actions: [{ label: 'Desfazer', run: () => rodarDesfazer(entrada) }] })
  }

  const desfazerPeloTeclado = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return
    // No campo de texto, o Ctrl+Z é da digitação.
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    const ultima = pilha.current[pilha.current.length - 1]
    if (ultima === undefined) return
    event.preventDefault()
    rodarDesfazer(ultima)
  }

  /**
   * Muda o dono só se a ficha ainda estiver com `esperado` (a ficha pode ter
   * mudado por outro caminho entre o clique e a gravação, ou entre a troca e
   * o Desfazer); `false` = não estava, e nada mudou.
   */
  const mudarDono = async (fichaId: string, contaId: string | null, esperado: string | null): Promise<boolean> => {
    const visto: { confere: boolean | null } = { confere: null }
    await onMudar((atual) => {
      const ids = new Set(useContasStore.getState().arquivo.contas.map((candidata) => candidata.id))
      const ficha = atual.personagens.find((candidata) => candidata.id === fichaId)
      const agora = ficha?.dono !== undefined && ids.has(ficha.dono) ? ficha.dono : null
      const confere = ficha !== undefined && agora === esperado
      // O funil chama a mudança mais de uma vez (o disco, a prévia, a cópia aberta): vale o que a primeira, a do disco, viu.
      if (visto.confere === null) visto.confere = confere
      return confere ? { ...atual, personagens: atual.personagens.map((candidata) => (candidata.id === fichaId ? comDono(candidata, contaId) : candidata)) } : atual
    })
    return visto.confere === true
  }

  const desfazerDono = async (nome: string, fichaId: string, depois: string | null, antes: string | null, nomeAntes: string | null) => {
    const toasts = useToastStore.getState()
    try {
      if (!(await mudarDono(fichaId, antes, depois))) {
        toasts.push('error', `Não deu para desfazer: o dono de ${nome} mudou depois.`)
        return
      }
    } catch (erro) {
      toasts.push('error', `Não deu para desfazer: ${mensagemDe(erro)}`)
      return
    }
    setChegou(fichaId)
    toasts.push('info', `Desfeito: ${nome} voltou ${nomeAntes === null ? 'para Sem dono' : `para ${nomeAntes}`}.`)
  }

  const desfazerTirar = async (contaId: string, nome: string, email: string) => {
    const toasts = useToastStore.getState()
    const agora = useContasStore.getState().arquivo.contas
    const alvo = agora.find((candidata) => candidata.id === contaId)
    if (alvo === undefined || alvo.email !== undefined) {
      toasts.push('error', `Não deu para desfazer: a conta de ${nome} mudou depois.`)
      return
    }
    const problema = problemaDoEmail(agora, contaId, email)
    if (problema !== null) {
      toasts.push('error', `Não deu para desfazer: ${problema}`)
      return
    }
    try {
      await comEnvio([contaId], () => trocarEmailDaConta(contaId, email))
    } catch (erro) {
      toasts.push('error', `Não deu para desfazer: ${mensagemDe(erro)}`)
      return
    }
    toasts.push('info', `Desfeito: ${nome} voltou ao Lobby.`)
  }

  const aoTirar = (alvo: ContaDeJogador, email: string) => {
    const dele = fichas.filter((ficha) => ficha.dono === alvo.id).map((ficha) => ficha.nome)
    const resto = dele.length === 0 ? '' : ` ${listaDeNomes(dele)} ${dele.length === 1 ? 'fica' : 'ficam'} sem quem edite pelo site.`
    avisarComDesfazer(`${alvo.nome} saiu do Lobby.${resto}`, () => void desfazerTirar(alvo.id, alvo.nome, email))
  }

  /** Roda o envio da lista de jogadores e marca as linhas tocadas enquanto ele vai. */
  const comEnvio = async (contaIds: readonly string[], enviar: () => Promise<EnvioDosMembros>) => {
    setEnvios((antes) => ({ ...antes, ...Object.fromEntries(contaIds.map((contaId): [string, Envio] => [contaId, { t: 'enviando' }])) }))
    let resultado: EnvioDosMembros
    try {
      resultado = await enviar()
    } catch (erro) {
      setEnvios((antes) => {
        const resto = { ...antes }
        for (const contaId of contaIds) delete resto[contaId]
        return resto
      })
      throw erro
    }
    const { falha } = resultado
    setEnvios((antes) => {
      const resto = { ...antes }
      for (const contaId of contaIds) {
        if (falha === null) delete resto[contaId]
        else resto[contaId] = { t: 'falhou', mensagem: falha.mensagem }
      }
      return resto
    })
  }

  const situacaoDe = (alvo: ContaDeJogador): Situacao => {
    const envio = envios[alvo.id]
    if (envio !== undefined) return envio.t
    if (alvo.email === undefined) return 'sem-email'
    if (emailRepetidoParado(contas, alvo)) return 'repetido'
    return publicada ? 'convidado' : 'guardado'
  }

  /** O "Dono" do cartão e o arrasto chegam aqui: troca, marca a chegada e avisa com Desfazer. */
  const trocarDono = async (fichaId: string, contaId: string | null) => {
    setErroDoDono(null)
    const ficha = rpg.personagens.find((candidata) => candidata.id === fichaId)
    if (ficha === undefined) return
    const antes = donoDe(ficha)
    if (antes === contaId) return
    try {
      if (!(await mudarDono(fichaId, contaId, antes))) {
        setErroDoDono(`O dono de ${ficha.nome} mudou enquanto você escolhia. Confira o quadro e escolha de novo.`)
        return
      }
    } catch (erro) {
      setErroDoDono(mensagemDe(erro))
      return
    }
    setChegou(fichaId)
    const nomeAntes = antes === null ? null : nomeDaConta(antes)
    avisarComDesfazer(contaId === null ? `${ficha.nome} ficou sem dono: só você edita.` : `${ficha.nome} agora é de ${nomeDaConta(contaId)}.`, () => void desfazerDono(ficha.nome, fichaId, contaId, antes, nomeAntes))
  }

  const arrasto = useArrastoDaFicha(
    raiz,
    (fichaId) => {
      const ficha = fichas.find((candidata) => candidata.id === fichaId)
      return (ficha === undefined ? null : donoDe(ficha)) ?? SEM_DONO
    },
    (fichaId, alvo) => trocarDono(fichaId, alvo === SEM_DONO ? null : alvo),
  )

  /** O que a vaga diz, na pausa antes de soltar, onde o papel vai cair. */
  const vagaEm = (alvo: string): string | null => {
    const { sobre } = arrasto
    if (sobre === null || sobre.alvo !== alvo) return null
    const ficha = fichas.find((candidata) => candidata.id === sobre.fichaId)
    if (ficha === undefined) return null
    return alvo === SEM_DONO ? `Soltar: ${ficha.nome} fica sem dono` : `Soltar: ${ficha.nome} passa a ser de ${nomeDaConta(alvo)}`
  }
  const vagaSemDono = vagaEm(SEM_DONO)

  const avisos = contas.flatMap((alvo) => {
    const situacao = situacaoDe(alvo)
    if (situacao === 'repetido') {
      const primeira = contaComOMesmoEmail(contas, alvo)
      return [{ tom: 'brasa', contaId: alvo.id, texto: `${primeira?.nome ?? 'Outra conta'} e ${alvo.nome} estão com o mesmo e-mail. Cada e-mail vale para um jogador só: troque o de ${alvo.nome}.`, botao: 'Trocar o e-mail', rotulo: `Trocar o e-mail de ${alvo.nome}` }]
    }
    if (situacao === 'sem-email') {
      const dele = fichas.filter((ficha) => ficha.dono === alvo.id).map((ficha) => ficha.nome)
      const resto = dele.length > 0 ? ` ${listaDeNomes(dele)} ${dele.length === 1 ? 'continua' : 'continuam'} de ${alvo.nome} na mesa.` : ''
      return [{ tom: 'latao', contaId: alvo.id, texto: `${alvo.nome} não tem e-mail: não entra no site.${resto}`, botao: 'Adicionar e-mail', rotulo: `Adicionar o e-mail de ${alvo.nome}` }]
    }
    return []
  })

  return (
    <div className="jl" ref={raiz} onPointerDown={arrasto.onPointerDown} onKeyDown={desfazerPeloTeclado}>
      <div className="jl-topo">
        <p className="jl-intro">Quem entra no site desta campanha e de quem é cada ficha. Escolha o dono no cartão da ficha, ou arraste a ficha até o jogador.</p>
        {campanhaLigada !== undefined && <IndicadorDoLobby campanha={campanhaLigada} />}
      </div>

      <PublicarNoLobby pasta={pasta} rpg={rpg} sistema={sistema} contas={contas} conta={conta} publicada={publicada} campanhaLigada={campanhaLigada} falhaAoLigar={falhaAoLigar} onPublicada={marcarPublicada} />

      {campanhaLigada !== undefined && <MudancasParaDecidir campanha={campanhaLigada} fichas={rpg.personagens} sistema={sistema} />}

      {avisoDasContas !== null && (
        <p className="lb-field__error" role="alert">
          {avisoDasContas}
        </p>
      )}
      {avisos.length > 0 && (
        <ul className="jl-avisos" aria-label="Avisos">
          {avisos.map((aviso) => (
            <li key={aviso.contaId} className="jl-aviso" data-tom={aviso.tom}>
              <p>{aviso.texto}</p>
              <button type="button" className="lb-btn lb-btn--compact" aria-label={aviso.rotulo} onClick={() => setEmailAberto(aviso.contaId)}>
                {aviso.botao}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="jl-quadro">
        <section aria-labelledby={`jl-t-${pasta.id}`}>
          <div className="jl-cab">
            <h4 className="jl-cab__t" id={`jl-t-${pasta.id}`}>
              Jogadores
            </h4>
            <span className="jl-cab__n">{contas.length}</span>
          </div>
          {/* Sem disco (fora do app) os botões das contas ficam desligados: o porquê fica à vista. */}
          {contasLidas && !podeGravarContas && avisoDasContas === null && (
            <p className="lby-dica">Convidar, trocar e-mail e tirar do Lobby só funcionam no app instalado do Labirinto, que guarda as contas no computador.</p>
          )}
          {contas.length === 0 ? (
            <div className="jl-vazio">
              <p className="jl-vazio__t">Ninguém no Lobby ainda</p>
              <p>Convide cada jogador pelo e-mail Google, logo abaixo. As fichas ficam sem dono até você dizer de quem são.</p>
            </div>
          ) : (
            <ul className="jl-jogadores" aria-labelledby={`jl-t-${pasta.id}`}>
              {contas.map((alvo) => (
                <LinhaDoJogador
                  key={alvo.id}
                  conta={alvo}
                  contas={contas}
                  nomeDaCampanha={pasta.nome}
                  situacao={situacaoDe(alvo)}
                  envio={envios[alvo.id]}
                  podeGravar={podeGravarContas}
                  publicada={publicada}
                  fichas={fichas.filter((ficha) => ficha.dono === alvo.id)}
                  emailAberto={emailAberto === alvo.id}
                  vaga={vagaEm(alvo.id)}
                  chegou={chegou}
                  onAbrirEmail={(aberto) => setEmailAberto(aberto ? alvo.id : null)}
                  onTrocarEmail={(email) => comEnvio([alvo.id], () => trocarEmailDaConta(alvo.id, email))}
                  onTirado={(email) => aoTirar(alvo, email)}
                  onReenviar={() => void comEnvio([alvo.id], reenviarContasAtuais).catch(() => undefined)}
                  onTrocarDono={trocarDono}
                />
              ))}
            </ul>
          )}
          <ConviteDeJogador contas={contas} podeGravar={podeGravarContas} onConvidar={(contaId, email) => comEnvio([contaId], () => trocarEmailDaConta(contaId, email))} />
        </section>
        <section className="jl-sem-dono" data-alvo={SEM_DONO} data-sobre={vagaSemDono !== null || undefined} aria-labelledby={`jl-sd-${pasta.id}`}>
          <div className="jl-cab">
            <h4 className="jl-cab__t" id={`jl-sd-${pasta.id}`}>
              Sem dono
            </h4>
            <span className="jl-cab__n">{semDono.length}</span>
          </div>
          <p className="lby-dica">Só você edita. Os colegas veem.</p>
          <ul className="jl-fichas" aria-label="Fichas sem dono">
            {semDono.length === 0 ? (
              <li className="jl-fichas__vazio">{fichas.length === 0 ? 'Nenhuma ficha de jogador nesta pasta. Crie em Sistema e personagens.' : 'Toda ficha tem dono. Solte uma aqui para ela ficar sem dono.'}</li>
            ) : (
              semDono.map((ficha) => <FichaNoQuadro key={ficha.id} ficha={ficha} contas={contas} chegou={chegou === ficha.id} onTrocarDono={trocarDono} />)
            )}
            {vagaSemDono !== null && (
              <li className="jl-vaga" aria-hidden="true">
                {vagaSemDono}
              </li>
            )}
          </ul>
        </section>
      </div>
      {erroDoDono !== null && (
        <p className="lb-field__error" role="alert">
          {erroDoDono}
        </p>
      )}

      <ContaNaNuvem onEstado={setConta} />
    </div>
  )
}

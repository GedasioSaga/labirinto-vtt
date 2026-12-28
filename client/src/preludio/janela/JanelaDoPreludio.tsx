import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AbrirNaMesa } from '../mesa/ponte'
import { abrirCanalDoNavegador } from '../../net/visaoDeTeste/canal'
import { usePreludio } from '../estado/preludio'
import { rascunhoAberto } from '../estado/rascunhos'
import { TelaDoPreludio } from '../TelaDoPreludio'
import { ligarFioDoPreludio, type FioDoPreludio } from './fioDaJanela'
import { aoPondo, definirFioDaMesa, useMesaNaJanela } from './mesaNaJanela'
import { aoMudarDeLugar, irACitacao, irAoLugar, irAoVerbete, ondeEstou } from './irNoPreludio'
import { definirAvisoDeMudanca } from './mudancas'
import { relerOQueMudou } from './relerOQueMudou'
import { nomeDoCanal, type EstadoDaMesa } from './protocolo'
import './janela.css'

/**
 * A JANELA DO PRELÚDIO (P1): a faixa "Mesa" (o que está em jogo na janela
 * principal) em cima e o Prelúdio inteiro embaixo. Os links de cena e pino
 * pedem à mesa que leve o mapa até lá; o "Abrir no Prelúdio" da mesa traz um
 * verbete (a sessão, com o quadro dela) para a frente.
 */

/** Gravar não pode segurar a janela: passado isto, ela fecha avisando. */
const ESPERA_PARA_GRAVAR_MS = 4000
/** Por quanto tempo o segundo X fecha sem avisar de novo: mais tarde na sessão, o que está por salvar já é outro texto. */
const O_AVISO_VALE_MS = 60_000
const AINDA_GRAVANDO = 'O Prelúdio ainda está gravando as últimas mudanças.'
const FALTOU = 'Uma mudança do Prelúdio ainda não foi para o disco.'

/** Tira o foco do campo (o editor segura o texto 250 ms) e grava tudo. `null` = tudo no disco, e nenhum formulário por salvar. */
async function salvarTudo(): Promise<string | null> {
  const ativo = document.activeElement instanceof HTMLElement ? document.activeElement : null
  ativo?.blur()
  let relogio: ReturnType<typeof setTimeout> | undefined
  const prazo = new Promise<string>((resolver) => {
    relogio = setTimeout(() => resolver(AINDA_GRAVANDO), ESPERA_PARA_GRAVAR_MS)
  })
  try {
    const gravou = await Promise.race([usePreludio.getState().salvarPendentes(), prazo])
    if (gravou === true) return rascunhoAberto()
    if (gravou === false) {
      const salvamento = usePreludio.getState().salvamento
      return salvamento.t === 'falhou' ? salvamento.motivo : FALTOU
    }
    return gravou
  } finally {
    clearTimeout(relogio)
    if (ativo?.isConnected === true) ativo.focus({ preventScroll: true })
  }
}

/** Antes de fechar: a principal que recarregou com esta janela aberta ainda não sabe onde ela está, e o painel abre onde ela estiver. */
function contarOndeEstou(fio: FioDoPreludio): void {
  const onde = ondeEstou()
  if (onde !== null) fio.estouEm(onde)
}

function textoDaMesa(estado: EstadoDaMesa | null): string {
  if (estado === null || estado.mapa === null) return 'Nenhum mapa aberto na janela principal.'
  const onde = estado.cena === null ? estado.mapa.nome : `${estado.mapa.nome}, cena ${estado.cena.nome}`
  return estado.pino === null ? `${onde}.` : `${onde}. No mapa, selecionado: ${estado.pino.nome}.`
}

function FaixaDaMesa({ estado, viva, aviso }: { estado: EstadoDaMesa | null; viva: boolean; aviso: string | null }) {
  return (
    <div className={`pr-mesa-agora${viva ? '' : ' pr-mesa-agora--longe'}`} role="status" aria-live="polite">
      <span className="pr-mesa-agora__ponto" aria-hidden="true" />
      <span className="pr-mesa-agora__txt">
        <b>Mesa:</b> {viva ? textoDaMesa(estado) : 'a janela principal não está respondendo.'}
      </span>
      {aviso !== null && <span className="pr-mesa-agora__aviso">{aviso}</span>}
    </div>
  )
}

export function JanelaDoPreludio({ sessao }: { sessao: string }) {
  const [estado, setEstado] = useState<EstadoDaMesa | null>(null)
  const [viva, setViva] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const fio = useRef<FioDoPreludio | null>(null)

  useEffect(() => {
    const canal = abrirCanalDoNavegador(nomeDoCanal(sessao))
    useMesaNaJanela.setState({ ligada: true })
    const ligado = ligarFioDoPreludio({
      sessao,
      canal,
      aoEstado: (novo) => {
        setEstado(novo)
        useMesaNaJanela.setState({ estado: novo })
      },
      aoViva: (agora) => {
        setViva(agora)
        useMesaNaJanela.setState({ viva: agora })
      },
      aoAviso: setAviso,
      aoAbrirVerbete: (verbeteId, aba, secaoId) => irAoVerbete(verbeteId, aba, setAviso, secaoId),
      aoAbrirQuadro: (alvo) => irACitacao(alvo, setAviso),
      aoAbrirLugar: irAoLugar,
      aoPondo,
      aoNaMesa: (itens) => useMesaNaJanela.setState({ naMesa: itens }),
      aoMudar: (mudanca) => void relerOQueMudou(mudanca),
      salvarTudo: () => {
        contarOndeEstou(ligado)
        return salvarTudo()
      },
    })
    const pararDeContar = aoMudarDeLugar((onde) => ligado.estouEm(onde))
    fio.current = ligado
    definirFioDaMesa(ligado)
    definirAvisoDeMudanca((mudanca) => ligado.avisarMudanca(mudanca))
    return () => {
      definirAvisoDeMudanca(null)
      definirFioDaMesa(null)
      fio.current = null
      pararDeContar()
      ligado.desligar()
      canal.fechar()
    }
  }, [sessao])

  // O X desta janela grava antes; se algo não gravou, ou há um formulário por salvar, avisa uma vez e o segundo X fecha.
  const avisouEm = useRef(Number.NEGATIVE_INFINITY)
  useEffect(() => {
    if (!isTauri()) return
    let parar: (() => void) | null = null
    let desmontou = false
    getCurrentWindow()
      .onCloseRequested(async (pedido) => {
        if (fio.current !== null) contarOndeEstou(fio.current)
        const motivo = await salvarTudo()
        if (motivo === null || Date.now() - avisouEm.current < O_AVISO_VALE_MS) return
        avisouEm.current = Date.now()
        pedido.preventDefault()
        setAviso(`${motivo} Feche de novo para sair mesmo assim.`)
      })
      .then((desligar) => {
        if (desmontou) desligar()
        else parar = desligar
      })
      .catch(() => undefined)
    return () => {
      desmontou = true
      parar?.()
    }
  }, [])

  const irAMesa = useCallback<AbrirNaMesa>(async (alvo, naoSalvo) => {
    if (fio.current === null) return { t: 'falhou', motivo: 'A janela do Prelúdio ainda não achou a mesa.' }
    // Quem pergunta do trabalho não salvo é esta janela (`devolver`): pelo fio só vai a resposta.
    return fio.current.irAMesa(alvo, naoSalvo === 'salvar' || naoSalvo === 'descartar' ? naoSalvo : undefined)
  }, [])

  return (
    <div className="pr-janela">
      <FaixaDaMesa estado={estado} viva={viva} aviso={aviso} />
      <div className="pr-janela__tela">
        <TelaDoPreludio naJanela onBack={() => undefined} aoAbrirNaMesa={irAMesa} />
      </div>
    </div>
  )
}

import { lugarDoVerbete } from '../enciclopedia/ListaDeVerbetes'
import type { AlvoDaCitacao } from '../editor/citacao'
import { usePreludio } from '../estado/preludio'
import { useQuadros } from '../quadro/estadoDosQuadros'
import { abrirCitacao } from '../quadro/irAoQuadro'
import type { FocoNoPreludio } from './portaDaJanela'
import type { AbaDoVerbete } from './protocolo'

/**
 * UM LINK DO MAPA CHEGOU AO PRELÚDIO: o "Abrir no Prelúdio" do Livro do mestre,
 * do pino ligado e das citações, na janela própria e no painel ao lado do mapa.
 */

/** A seção do pino ligado (P3): rola até ela e a marca por um instante, depois que a página desenha. */
function marcarSecao(secaoId: string): void {
  let tentativas = 0
  const procurar = () => {
    const secao = document.querySelector<HTMLElement>(`[data-secao-id="${CSS.escape(secaoId)}"]`)
    if (secao === null) {
      tentativas += 1
      if (tentativas < MARCAR_TENTATIVAS) requestAnimationFrame(procurar)
      return
    }
    secao.scrollIntoView({ block: 'center' })
    secao.classList.add('e-marcada')
    setTimeout(() => secao.classList.remove('e-marcada'), MARCADA_MS)
  }
  requestAnimationFrame(procurar)
}

/** Quantos quadros esperar a seção aparecer (as seções de um verbete grande entram uma por quadro). */
const MARCAR_TENTATIVAS = 60
const MARCADA_MS = 2000

/**
 * Leva o Prelúdio ao verbete; espera a leitura do disco, se ainda está lendo.
 * `decidir` não mexe na loja: o `ir` muda a loja, e a loja avisa quem escuta na
 * hora, então a ação só roda depois de parar de escutar (senão uma chama a outra sem fim).
 */
export function irAoVerbete(verbeteId: string, aba: AbaDoVerbete | null, avisar: (aviso: string | null) => void, secaoId: string | null = null): void {
  const decidir = (): (() => void) | null => {
    const { carga, verbetes, ir } = usePreludio.getState()
    if (carga.t === 'falhou') return () => undefined
    if (carga.t !== 'pronta') return null
    const verbete = verbetes.get(verbeteId)
    if (verbete === undefined) return () => avisar('Este verbete não existe mais no Prelúdio.')
    return () => {
      // A sessão abre no quadro dela; quem pediu uma seção quer o texto.
      const naAba = aba ?? (secaoId === null ? null : 'roteiro')
      if (verbete.tipo === 'sessao') ir(naAba === null ? { secao: 'sessoes', sessaoId: verbeteId } : { secao: 'sessoes', sessaoId: verbeteId, aba: naAba })
      else ir(lugarDoVerbete(verbete, verbetes))
      avisar(null)
      if (secaoId !== null) marcarSecao(secaoId)
    }
  }
  const agora = decidir()
  if (agora !== null) {
    agora()
    return
  }
  const parar = usePreludio.subscribe(() => {
    const acao = decidir()
    if (acao === null) return
    parar()
    acao()
  })
}

/** A citação só sabe se o quadro é de uma sessão com o Prelúdio e a lista de quadros lidos. */
function quandoOsQuadrosAbrirem(fazer: () => void): void {
  const prontos = () => usePreludio.getState().carga.t === 'pronta' && useQuadros.getState().lista.t === 'pronta'
  if (prontos()) {
    fazer()
    return
  }
  const conferir = () => {
    if (!prontos()) return
    parar.forEach((um) => um())
    fazer()
  }
  const parar = [usePreludio.subscribe(conferir), useQuadros.subscribe(conferir)]
}

/** O ponto de um quadro que o roteiro cita. */
export function irACitacao(alvo: AlvoDaCitacao, avisar: (aviso: string | null) => void): void {
  quandoOsQuadrosAbrirem(() => {
    avisar(null)
    abrirCitacao(alvo)
  })
}

export function irAoFoco(foco: FocoNoPreludio, avisar: (aviso: string | null) => void): void {
  if ('quadroId' in foco) irACitacao(foco, avisar)
  else irAoVerbete(foco.verbeteId, foco.aba, avisar, foco.secaoId ?? null)
}

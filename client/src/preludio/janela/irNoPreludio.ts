import { lugarDoVerbete } from '../enciclopedia/ListaDeVerbetes'
import type { AlvoDaCitacao } from '../editor/citacao'
import type { OndeEsta } from '../estado/lugar'
import { usePreludio } from '../estado/preludio'
import { useQuadros } from '../quadro/estadoDosQuadros'
import { abrirCitacao } from '../quadro/irAoQuadro'
import type { FocoNoPreludio } from './portaDaJanela'
import type { AbaDoVerbete } from './protocolo'

/**
 * UM LINK DO MAPA CHEGOU AO PRELÚDIO: o "Abrir no Prelúdio" do Livro do mestre,
 * do pino ligado e das citações, na janela própria e no painel ao lado do mapa.
 * E o Prelúdio que muda de uma dessas telas para a outra: a que sai diz
 * `ondeEstou`, a que entra faz `irAoLugar`, nos dois sentidos.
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

const oPreludioAbriu = () => usePreludio.getState().carga.t === 'pronta'
/** A citação só sabe se o quadro é de uma sessão com o Prelúdio e a lista de quadros lidos. */
const osQuadrosAbriram = () => oPreludioAbriu() && useQuadros.getState().lista.t === 'pronta'

function quando(prontos: () => boolean, fazer: () => void): void {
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
  quando(osQuadrosAbriram, () => {
    avisar(null)
    abrirCitacao(alvo)
  })
}

/** Onde esta tela do Prelúdio está; `null` = ainda lendo o disco, e não está em lugar nenhum. */
export function ondeEstou(): OndeEsta | null {
  const { lugar, campanhaId } = usePreludio.getState()
  return oPreludioAbriu() ? { lugar, campanhaId } : null
}

/** Conta onde esta tela está ao abrir e a cada mudança. Devolve o desligar. */
export function aoMudarDeLugar(contar: (onde: OndeEsta) => void): () => void {
  return usePreludio.subscribe((agora, antes) => {
    if (agora.lugar === antes.lugar && agora.campanhaId === antes.campanhaId && agora.carga === antes.carga) return
    const onde = ondeEstou()
    if (onde !== null) contar(onde)
  })
}

/** O lugar em que a outra tela do Prelúdio estava. O que não existe mais, a própria página diz. */
export function irAoLugar({ lugar, campanhaId }: OndeEsta): void {
  quando(oPreludioAbriu, () => {
    const { campanhas, campanhaId: noFiltro, escolherCampanha, ir } = usePreludio.getState()
    const campanha = campanhas.some((uma) => uma.id === campanhaId) ? campanhaId : null
    if (campanha !== noFiltro) escolherCampanha(campanha)
    ir(lugar)
  })
}

export function irAoFoco(foco: FocoNoPreludio, avisar: (aviso: string | null) => void): void {
  if ('lugar' in foco) irAoLugar(foco)
  else if ('quadroId' in foco) irACitacao(foco, avisar)
  else irAoVerbete(foco.verbeteId, foco.aba, avisar, foco.secaoId ?? null)
}

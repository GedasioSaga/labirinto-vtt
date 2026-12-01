import { create } from 'zustand'
import { comMaisUmaTentativa, TENTATIVAS_MAX, type TentativaNaFechadura } from '../lib/fechaduras/tentativas'

/**
 * As tentativas nas fechaduras (`lib/fechaduras/tentativas.ts`): a ponte do
 * host registra cada uma que o host conferiu; a página Jogos lê. Desde a G3 a
 * lista vai à pasta da aventura (`ligarTentativasAoDisco`): fechar o app não a
 * apaga mais. Sem pasta (aventura nunca salva, mapa solto, navegador), fica
 * na memória, como antes.
 */
interface EstadoDasTentativas {
  tentativas: TentativaNaFechadura[]
  registrar: (tentativa: TentativaNaFechadura) => void
  limpar: () => void
}

export const useTentativasNasFechadurasStore = create<EstadoDasTentativas>((set) => ({
  tentativas: [],
  registrar: (tentativa) => set((estado) => ({ tentativas: comMaisUmaTentativa(estado.tentativas, tentativa) })),
  limpar: () => set({ tentativas: [] }),
}))

/** Onde a lista mora: a pasta da aventura e o id dela (outra aventura = outra lista). */
export interface LugarDasTentativas {
  pasta: string
  mesaId: string
}

/** O disco (em produção, `lib/fechaduras/tentativasNoDisco.ts`). Cada operação lança o erro do disco; `null` = a pasta não tem lista. */
export interface DiscoDasTentativas {
  ler: (pasta: string) => Promise<TentativaNaFechadura[] | null>
  gravar: (pasta: string, lista: readonly TentativaNaFechadura[]) => Promise<void>
}

export interface OpcoesDasTentativasNoDisco {
  /** A aventura aberta com a pasta gravada; `null` = não há onde guardar. */
  lugar: () => LugarDasTentativas | null
  /** Chama `aoMudar` quando a aventura aberta pode ter mudado. Devolve o cancelamento. */
  assinarLugar: (aoMudar: () => void) => () => void
  disco: DiscoDasTentativas
  /** A primeira falha de disco de uma sequência. */
  aoFalhar?: (acao: string, erro: unknown) => void
  /** A mudança chega ao disco depois deste tempo sem outra (várias tentativas seguidas = uma gravação). */
  intervaloMs?: number
}

/** Uma tentativa chega ao disco em até 1 s: fechar o app perde no máximo isso. */
export const TENTATIVAS_INTERVALO_MS = 1000

/**
 * Liga a lista à pasta da aventura aberta: ao abrir uma aventura, a lista é a
 * dela (o que estava na memória da MESMA aventura, antes de ela ganhar pasta,
 * entra junto, por cima); a cada mudança, grava na pasta dela. Trocar de
 * aventura grava o que faltava na de antes e começa a lista da nova. Devolve
 * o desligar.
 */
export function ligarTentativasAoDisco(opcoes: OpcoesDasTentativasNoDisco): () => void {
  const loja = useTentativasNasFechadurasStore
  const intervaloMs = opcoes.intervaloMs ?? TENTATIVAS_INTERVALO_MS
  let mesaId: string | null = null
  let pasta: string | null = null
  // A lista da pasta ainda não foi lida: gravar agora passaria por cima dela.
  let lida = false
  // A última lista que já está no disco (lida ou gravada): igual = nada a gravar.
  let noDisco: readonly TentativaNaFechadura[] | null = null
  let relogio: ReturnType<typeof setTimeout> | null = null
  let falhou = false

  const falhar = (acao: string) => (erro: unknown) => {
    if (!falhou) opcoes.aoFalhar?.(acao, erro)
    falhou = true
  }

  const gravarAgora = () => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    const lista = loja.getState().tentativas
    if (pasta === null || !lida || lista === noDisco) return
    noDisco = lista
    opcoes.disco.gravar(pasta, lista).then(() => {
      falhou = false
    }, falhar('guardar as tentativas nas fechaduras'))
  }

  const agendar = () => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = setTimeout(gravarAgora, intervaloMs)
  }

  const seguirOLugar = () => {
    const agora = opcoes.lugar()
    if (agora === null || (agora.mesaId === mesaId && agora.pasta === pasta)) return
    // O que faltava gravar vai à pasta de antes, antes da troca.
    gravarAgora()
    if (mesaId !== null && agora.mesaId !== mesaId) loja.setState({ tentativas: [] })
    mesaId = agora.mesaId
    pasta = agora.pasta
    lida = false
    noDisco = null
    const alvo = agora.pasta
    opcoes.disco.ler(alvo).then((doDisco) => {
      if (pasta !== alvo) return
      lida = true
      const naMemoria = loja.getState().tentativas
      const juntas = [...naMemoria, ...(doDisco ?? [])].slice(0, TENTATIVAS_MAX)
      noDisco = naMemoria.length === 0 ? juntas : null
      loja.setState({ tentativas: juntas })
      if (naMemoria.length > 0) agendar()
    }, falhar('ler as tentativas nas fechaduras'))
  }

  const cancelarLoja = loja.subscribe((estado, antes) => {
    if (estado.tentativas !== antes.tentativas && estado.tentativas !== noDisco) agendar()
  })
  const cancelarLugar = opcoes.assinarLugar(seguirOLugar)
  seguirOLugar()
  return () => {
    gravarAgora()
    cancelarLoja()
    cancelarLugar()
  }
}

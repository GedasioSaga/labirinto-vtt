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

/** Uma tentativa chega ao disco em até 1 s; fechar a janela, a aventura ou voltar ao início grava na hora. */
export const TENTATIVAS_INTERVALO_MS = 1000

/** Quanto o fechar da janela espera a lista chegar ao disco: um disco preso não segura a janela. */
export const TENTATIVAS_ESPERA_AO_FECHAR_MS = 2000

/** O "grave já" da lista ligada ao disco; `null` = nenhuma ligada (navegador, ou antes de o App ligar). */
let gravarJa: (() => Promise<void>) | null = null

/**
 * Grava na hora o que a espera de 1 s ainda segura e espera a gravação em
 * curso acabar, sem passar de `esperaMaximaMs`. O App chama ao fechar a janela
 * (a limpeza do efeito não roda quando a janela morre) e ao voltar ao início.
 * A lista que já está no disco não é gravada de novo.
 */
export async function gravarTentativasAgora(esperaMaximaMs = TENTATIVAS_ESPERA_AO_FECHAR_MS): Promise<void> {
  if (gravarJa === null) return
  let relogio: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      gravarJa(),
      new Promise<void>((resolve) => {
        relogio = setTimeout(resolve, esperaMaximaMs)
      }),
    ])
  } finally {
    clearTimeout(relogio)
  }
}

/**
 * Liga a lista à pasta da aventura aberta: ao abrir uma aventura, a lista é a
 * dela (o que estava na memória da MESMA aventura, antes de ela ganhar pasta,
 * entra junto, por cima); a cada mudança, grava na pasta dela. Trocar de
 * aventura ou fechá-la grava na hora o que faltava na de antes; trocar começa
 * a lista da nova, e fechar (ou abrir uma sem pasta) solta a pasta e começa a
 * lista da memória (`soltarAPasta`). Devolve o desligar.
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
  // As gravações em fila, uma por vez no mesmo arquivo; nunca rejeita (a falha vai ao `aoFalhar`).
  let emCurso: Promise<void> = Promise.resolve()
  // A última consulta achou a aventura com pasta: a próxima sem pasta é ela fechando.
  let comLugar = false

  const falhar = (acao: string) => (erro: unknown) => {
    if (!falhou) opcoes.aoFalhar?.(acao, erro)
    falhou = true
  }

  /** Grava já o que mudou; a promessa acaba quando o disco tem a lista (ou falhou). */
  const gravarAgora = (): Promise<void> => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    const lista = loja.getState().tentativas
    if (pasta === null || !lida || lista === noDisco) return emCurso
    noDisco = lista
    const alvo = pasta
    emCurso = emCurso
      .then(() => opcoes.disco.gravar(alvo, lista))
      .then(() => {
        falhou = false
      }, falhar('guardar as tentativas nas fechaduras'))
    return emCurso
  }

  const agendar = () => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = setTimeout(gravarAgora, intervaloMs)
  }

  /**
   * A aventura com pasta fechou, ou a aberta não tem pasta (o mapa novo nunca
   * salvo, G4): o que a espera segurava vai já à pasta da de antes, e a pasta
   * é solta, senão a tentativa do mapa novo iria ao arquivo da de antes. A
   * lista lida da pasta é dela e já está a caminho do disco: sai da memória. A
   * que ainda não foi lida é só da memória e fica.
   */
  const soltarAPasta = () => {
    void gravarAgora()
    const eraDaPasta = lida
    mesaId = null
    pasta = null
    lida = false
    noDisco = null
    if (eraDaPasta) loja.setState({ tentativas: [] })
  }

  const seguirOLugar = () => {
    const agora = opcoes.lugar()
    if (agora === null) {
      if (comLugar) soltarAPasta()
      comLugar = false
      return
    }
    comLugar = true
    if (agora.mesaId === mesaId && agora.pasta === pasta) return
    // O que faltava gravar vai à pasta de antes, antes da troca.
    void gravarAgora()
    if (mesaId !== null && agora.mesaId !== mesaId) loja.setState({ tentativas: [] })
    mesaId = agora.mesaId
    pasta = agora.pasta
    lida = false
    noDisco = null
    const alvo = agora.pasta
    // Lê depois das gravações em fila: reabrir a mesma aventura logo depois de fechá-la não lê o arquivo de antes da última.
    emCurso.then(() => opcoes.disco.ler(alvo)).then((doDisco) => {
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
  gravarJa = gravarAgora
  return () => {
    void gravarAgora()
    if (gravarJa === gravarAgora) gravarJa = null
    cancelarLoja()
    cancelarLugar()
  }
}

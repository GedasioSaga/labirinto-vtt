import { create } from 'zustand'
import { CANAIS_NEUTROS, lerCanais, noCanal, type CanaisDeSom, type CanalDeSom } from '../regras/canaisDeSom'

/**
 * SOM DA MESA: volume e mudo dos sons de clima (`lib/sons`). É preferência do
 * APARELHO: mora no localStorage de quem ouve (o mestre no app, cada jogador
 * no navegador dele) e nunca vai pela rede.
 *
 * OS TRÊS CANAIS (23/12/2026, `regras/canaisDeSom.ts`): na página do jogador, música ambiente, efeitos sonoros e
 * efeitos de sala têm volume e liga/desliga próprios, vezes o geral. Quem toca pergunta pelo canal dele
 * (`preferenciaDoCanal`, `useVolumeDoCanal`), nunca pelo geral sozinho: fonte nova que lê só o geral foge dos três
 * controles. Só a página do jogador guarda a escolha (`lembrarCanaisDesteAparelho`); no mestre e na TV os canais ficam
 * no neutro, porque lá não há onde mexer neles.
 */

export interface PreferenciaDeSom {
  /** 0 a 1, na escala da barra; o ganho aplicado é o quadrado (`lib/sons/sintetizador.ts`). */
  volume: number
  mudo: boolean
}

/** O pedido é "som baixo": o padrão já nasce discreto. */
export const PREFERENCIA_DE_SOM_PADRAO: PreferenciaDeSom = { volume: 0.35, mudo: false }
export const CHAVE_DA_PREFERENCIA_DE_SOM = 'lb-som'
/** Chave à parte do `lb-som`: a página de antes dos canais regrava o `lb-som` inteiro e apagaria a escolha. */
export const CHAVE_DOS_CANAIS_DE_SOM = 'lb-som-canais'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDeSom = Pick<Storage, 'getItem' | 'setItem'>

export function limitarVolume(volume: number): number {
  return Math.min(1, Math.max(0, volume))
}

/** O volume como a barra o mostra: de 0 a 100, inteiro. */
export function percentualDoVolume(volume: number): number {
  return Math.round(volume * 100)
}

/**
 * NADA SAI: mudo, ou a barra no 0%. Vale para todo som da página (os de clima
 * e o bipe do "Chamar o mestre") e é a mesma regra que corta o alto-falante do
 * botão (`ControleDeSom`): o desenho e o silêncio nunca discordam. O 0% é o
 * que a barra mostra, arredondado; volume que não é número também não toca.
 */
export function estaCalado({ volume, mudo }: PreferenciaDeSom): boolean {
  return mudo || !(percentualDoVolume(volume) > 0)
}

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

/** Storage bloqueado, vazio ou adulterado: cada campo inválido volta ao padrão, e nada lança. */
export function lerPreferenciaDeSom(armazem: ArmazemDeSom | null): PreferenciaDeSom {
  if (armazem === null) return { ...PREFERENCIA_DE_SOM_PADRAO }
  let dado: unknown
  try {
    const texto = armazem.getItem(CHAVE_DA_PREFERENCIA_DE_SOM)
    if (texto === null) return { ...PREFERENCIA_DE_SOM_PADRAO }
    dado = JSON.parse(texto)
  } catch {
    return { ...PREFERENCIA_DE_SOM_PADRAO }
  }
  if (!isRecord(dado)) return { ...PREFERENCIA_DE_SOM_PADRAO }
  const { volume, mudo } = dado
  return {
    // JSON.parse('1e999') dá Infinity: só número finito é volume.
    volume: typeof volume === 'number' && Number.isFinite(volume) ? limitarVolume(volume) : PREFERENCIA_DE_SOM_PADRAO.volume,
    mudo: typeof mudo === 'boolean' ? mudo : PREFERENCIA_DE_SOM_PADRAO.mudo,
  }
}

/** Storage cheio ou bloqueado (aba anônima): a escolha vale só enquanto a página estiver aberta. */
export function gravarPreferenciaDeSom(armazem: ArmazemDeSom | null, preferencia: PreferenciaDeSom): void {
  if (armazem === null) return
  try {
    armazem.setItem(CHAVE_DA_PREFERENCIA_DE_SOM, JSON.stringify({ volume: preferencia.volume, mudo: preferencia.mudo }))
  } catch {
    // Sem persistência: o som segue com a escolha em memória.
  }
}

/** Storage bloqueado, vazio ou adulterado: cada canal inválido volta ao neutro, e nada lança. */
function lerCanaisGuardados(armazem: ArmazemDeSom | null): CanaisDeSom {
  if (armazem === null) return CANAIS_NEUTROS
  try {
    return lerCanais(JSON.parse(armazem.getItem(CHAVE_DOS_CANAIS_DE_SOM) ?? 'null'))
  } catch {
    return CANAIS_NEUTROS
  }
}

interface SomState extends PreferenciaDeSom {
  canais: CanaisDeSom
  /** Barra de volume: fora de 0..1 é limitado; o que não é número é ignorado. */
  setVolume: (volume: number) => void
  alternarMudo: () => void
  /** A barra de um canal. Mexer nela liga o canal: quem mexe quer ouvir. */
  setVolumeDoCanal: (canal: CanalDeSom, volume: number) => void
  alternarCanal: (canal: CanalDeSom) => void
  /** O "Ligar o som" de dentro de um jogo: tira do mudo e do 0% o que estiver calando estes canais, senão o botão mentiria. */
  fazerSoar: (canais: readonly CanalDeSom[]) => void
  /** Lê os canais guardados e, daqui em diante, grava cada mudança. Sem esta chamada eles valem só enquanto a página durar. */
  lembrarCanais: (armazem: ArmazemDeSom | null) => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useSomStore`. */
export function criarSomStore(armazem: ArmazemDeSom | null) {
  return create<SomState>()((set, get) => {
    let armazemDosCanais: ArmazemDeSom | null = null
    function gravar(): void {
      const { volume, mudo } = get()
      gravarPreferenciaDeSom(armazem, { volume, mudo })
    }
    function mudarCanal(canal: CanalDeSom, mudanca: Partial<CanaisDeSom[CanalDeSom]>): void {
      const { canais } = get()
      const novos: CanaisDeSom = { ...canais, [canal]: { ...canais[canal], ...mudanca } }
      set({ canais: novos })
      try {
        armazemDosCanais?.setItem(CHAVE_DOS_CANAIS_DE_SOM, JSON.stringify(novos))
      } catch {
        // Sem persistência: o som segue com a escolha em memória.
      }
    }
    return {
      ...lerPreferenciaDeSom(armazem),
      canais: CANAIS_NEUTROS,
      setVolume: (volume) => {
        if (!Number.isFinite(volume)) return
        set({ volume: limitarVolume(volume) })
        gravar()
      },
      alternarMudo: () => {
        set({ mudo: !get().mudo })
        gravar()
      },
      setVolumeDoCanal: (canal, volume) => {
        if (!Number.isFinite(volume)) return
        mudarCanal(canal, { volume: limitarVolume(volume), ligado: true })
      },
      alternarCanal: (canal) => mudarCanal(canal, { ligado: !get().canais[canal].ligado }),
      fazerSoar: (canais) => {
        const { volume, mudo, alternarMudo, setVolume } = get()
        if (mudo) alternarMudo()
        if (!(percentualDoVolume(volume) > 0)) setVolume(PREFERENCIA_DE_SOM_PADRAO.volume)
        for (const canal of canais) {
          const ajuste = get().canais[canal]
          if (!ajuste.ligado) mudarCanal(canal, { ligado: true })
          // Baixo demais para passar de 0% junto do geral: volta ao cheio, e o geral decide a altura.
          if (estaCalado(noCanal(get(), get().canais, canal))) mudarCanal(canal, { volume: 1 })
        }
      },
      lembrarCanais: (armazem) => {
        armazemDosCanais = armazem
        set({ canais: lerCanaisGuardados(armazem) })
      },
    }
  })
}

function armazemDoNavegador(): ArmazemDeSom | null {
  try {
    // Só ler `localStorage` já lança em iframe sem permissão ou com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useSomStore = criarSomStore(armazemDoNavegador())

/** A página do jogador, ao abrir: os três canais guardados neste navegador voltam a valer, e as mudanças ficam nele. */
export function lembrarCanaisDesteAparelho(): void {
  useSomStore.getState().lembrarCanais(armazemDoNavegador())
}

/** O volume e o mudo que valem para as fontes do canal agora: o geral vezes o canal. */
export function preferenciaDoCanal(canal: CanalDeSom): PreferenciaDeSom {
  const estado = useSomStore.getState()
  return noCanal(estado, estado.canais, canal)
}

/** O mesmo, para a tela que precisa acompanhar a mudança. */
export function usePreferenciaDoCanal(canal: CanalDeSom): PreferenciaDeSom {
  const volume = useSomStore((estado) => noCanal(estado, estado.canais, canal).volume)
  const mudo = useSomStore((estado) => noCanal(estado, estado.canais, canal).mudo)
  return { volume, mudo }
}

/** O volume do canal de 0 a 1, já com 0 quando nada deve sair. */
export function useVolumeDoCanal(canal: CanalDeSom): number {
  const preferencia = usePreferenciaDoCanal(canal)
  return estaCalado(preferencia) ? 0 : preferencia.volume
}

/**
 * Para a fonte de volume próprio que nunca seguiu a barra geral (o tique do cronômetro, a alavanca): só o canal mexe
 * nela, na mesma curva ao quadrado, e o que cala tudo a cala também. No neutro é 1: ela soa como sempre soou.
 */
export function fatorSoDoCanal({ canais, ...geral }: Pick<SomState, 'volume' | 'mudo' | 'canais'>, canal: CanalDeSom): number {
  return estaCalado(noCanal(geral, canais, canal)) ? 0 : canais[canal].volume ** 2
}

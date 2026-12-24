import { create } from 'zustand'
import type { ArrivedScene, OpenedMapFile } from '../lib/mapFileIO'
import { comVisualNovo } from '../lib/mapaNovo'
import type { RecoveryCopy } from '../lib/recoveryCopy'
import type { MapData } from '../types/map'

/**
 * VISUAL NOVO EM TODOS OS MAPAS (pedido de 23/12/2026: "deixa o ligar visual novo como padrão sempre ativado"). A chave é
 * uma preferência DESTE computador, como o Andar novo (`andarNovoStore`): localStorage, nunca no arquivo nem na rede.
 * Nasce ligada. Quem a muda pela tela é `definirVisualNovoSempre` (`visualNovo.ts`), que também acerta o que está aberto.
 */
export const CHAVE_DO_VISUAL_NOVO_SEMPRE = 'lb-visual-novo-sempre'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: ligada, e nada lança. */
function ler(armazem: Armazem | null): boolean {
  try {
    return armazem?.getItem(CHAVE_DO_VISUAL_NOVO_SEMPRE) !== '0'
  } catch {
    return true
  }
}

interface EstadoDoVisualNovoSempre {
  ligado: boolean
  definir: (ligado: boolean) => void
}

/** Store com o armazém injetado, para o teste reabrir o programa; o app usa `useVisualNovoSempre`. */
export function criarVisualNovoSempreStore(armazem: Armazem | null) {
  return create<EstadoDoVisualNovoSempre>()((set) => ({
    ligado: ler(armazem),
    definir: (ligado) => {
      set({ ligado })
      try {
        armazem?.setItem(CHAVE_DO_VISUAL_NOVO_SEMPRE, ligado ? '1' : '0')
      } catch {
        // Storage cheio ou bloqueado: a escolha vale só enquanto o programa estiver aberto.
      }
    },
  }))
}

function armazemDoNavegador(): Armazem | null {
  try {
    // Só ler `localStorage` já lança com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useVisualNovoSempre = criarVisualNovoSempreStore(armazemDoNavegador())

/**
 * A PORTA ÚNICA: todo mapa que ENTRA na memória (abrir, cena de fundo que chega do disco, cópia de recuperação) passa por
 * aqui antes de o editor, a sala e a jogadora o verem. Só acrescenta o campo ausente: o que o mestre desligou está no
 * arquivo como desligado. Não é edição: quem chama não acende "não salvo" nem cria passo, e o arquivo só ganha os campos
 * no próximo Salvar daquela cena. Ler para listar, renomear, duplicar ou importar não passa: regravaria o mapa sem pedir.
 */
export function comVisualDeSempre(map: MapData): MapData {
  return useVisualNovoSempre.getState().ligado ? comVisualNovo(map) : map
}

/** A cena de fundo que acabou de chegar do disco, pela porta. */
export function cenaComVisual(load: ArrivedScene): ArrivedScene {
  return { ...load, map: comVisualDeSempre(load.map) }
}

/** O que a abertura leu, pela porta: o mapa pedido e toda cena que já chegou. */
export function aberturaComVisual(opened: OpenedMapFile): OpenedMapFile {
  return { ...opened, map: comVisualDeSempre(opened.map), scenes: opened.scenes.map((load) => (load.status === 'ok' ? cenaComVisual(load) : load)) }
}

/** A cópia de recuperação, pela porta: a cena aberta e as de fundo que ela levou. */
export function copiaComVisual(copy: RecoveryCopy): RecoveryCopy {
  return { ...copy, map: comVisualDeSempre(copy.map), scenes: Object.fromEntries(Object.entries(copy.scenes).map(([id, map]) => [id, comVisualDeSempre(map)])) }
}

import type { Adventure } from '../lib/adventure'
import { mesaDoArmazemAntigo, type MesaDaAventura } from '../lib/mesaNoArquivo'
import type { TableStorage } from '../lib/savedTable'

/**
 * A MESA VIVA DA AVENTURA ABERTA (Fase 2, item 3): donos, explorado e notas
 * como a sessão deixou. Vem do `adventure.json` (`Adventure.mesa`) ou, na
 * primeira vez, do localStorage antigo; volta ao arquivo pelo Salvar
 * (`aventuraComMesa`, em `persistenciaDaAventura.ts`).
 *
 * Fora do `adventure` da store de propósito: o explorado muda a cada passo de
 * jogador, e trocar o `adventure` redesenharia o App e quem assina a aventura.
 * Não importa a store (a store importa a gravação, que importa isto); quem
 * liga a mesa à aventura aberta é `mesaDaSalaNoApp.ts`.
 */

interface MesaViva {
  aventuraId: string
  /**
   * A mesa que o arquivo trouxe nesta abertura. A referência marca a abertura:
   * reabrir lê o `adventure.json` de novo (outra referência), e a mesa viva da
   * abertura anterior, salva ou não, deixa de valer. Arquivo sem a chave não
   * tem referência: aí quem marca é o fechar (`esquecerMesaViva`).
   */
  origem: MesaDaAventura | undefined
  mesa: MesaDaAventura
}

let viva: MesaViva | null = null

/** O localStorage antigo, ou `null` quando o acesso lança (dado bloqueado) ou não há janela. */
export function armazemAntigoDaMesa(): TableStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function mesaVivaDe(adventure: Adventure): MesaViva {
  if (viva !== null && viva.aventuraId === adventure.id && viva.origem === adventure.mesa) return viva
  // A MIGRAÇÃO: arquivo sem a chave `mesa` traz a do localStorage antigo, que fica lá como cópia.
  const mesa = adventure.mesa ?? mesaDoArmazemAntigo(armazemAntigoDaMesa(), adventure.id)
  viva = { aventuraId: adventure.id, origem: adventure.mesa, mesa }
  return viva
}

/** A aventura fechou ou trocou (`mesaDaSalaNoApp.ts` acompanha a store): a próxima leitura volta ao arquivo. */
export function esquecerMesaViva(): void {
  viva = null
}

/** A mesa viva da aventura (a mesma referência enquanto nada muda). */
export function mesaDaAventura(adventure: Adventure): MesaDaAventura {
  return mesaVivaDe(adventure).mesa
}

/**
 * Troca uma parte da mesa viva. Devolve se mudou: gravar igual (a sessão
 * regrava os donos a cada mudança na lista de jogadores) não deixa nada por salvar.
 */
export function trocarParteDaMesa<K extends keyof MesaDaAventura>(adventure: Adventure, parte: K, valor: NonNullable<MesaDaAventura[K]>): boolean {
  const atual = mesaVivaDe(adventure)
  if (JSON.stringify(atual.mesa[parte]) === JSON.stringify(valor)) return false
  viva = { ...atual, mesa: { ...atual.mesa, [parte]: valor } }
  return true
}

/**
 * A aventura como vai ao disco: com a mesa viva na chave `mesa`. Aventura sem
 * mesa nenhuma (nem no arquivo, nem no localStorage antigo, nem na sessão)
 * grava sem a chave, igual a antes.
 */
export function aventuraComMesa(adventure: Adventure): Adventure {
  const { origem, mesa } = mesaVivaDe(adventure)
  if (origem === undefined && Object.keys(mesa).length === 0) return adventure
  return { ...adventure, mesa }
}

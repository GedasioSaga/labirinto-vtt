/**
 * A MESA DA SALA NO ARQUIVO DA AVENTURA (Fase 2, item 3 do plano de arrumação):
 * os donos das fichas, a névoa explorada e as notas de cada jogador moram no
 * `adventure.json`, na chave `mesa`, e vão ao disco pelo Salvar, como o resto
 * da aventura. Cada parte tem o formato e o leitor de `lib/savedTable.ts`.
 *
 * Antes moravam no localStorage do app (chaves `lb-mesa*`). A aventura cujo
 * arquivo ainda não tem a chave traz de lá, uma vez (`mesaDoArmazemAntigo`);
 * o localStorage antigo não é apagado: fica como cópia de segurança, sem
 * leitura depois que o arquivo passa a ter a mesa.
 */
import { lerCronometrosGuardados, type Cronometro } from '../regras/cronometro'
import { lerMesasDeCartas } from './cartas/leitor'
import type { MesaDeCartas } from './cartas/tipos'
import { isRecord } from './fio/validar'
import {
  loadSavedExploration,
  loadSavedMyNotes,
  loadSavedTable,
  parseSavedExploration,
  parseSavedMyNotes,
  parseSavedTable,
  type SavedExploration,
  type SavedMyNotes,
  type SavedTable,
  type TableStorage,
} from './savedTable'

/** Ausente = nada guardado daquela parte. */
export interface MesaDaAventura {
  donos?: SavedTable
  explorado?: SavedExploration
  notas?: SavedMyNotes
  /** CRONÔMETRO (plano das mecânicas novas, seção 5): os da sessão, sempre pausados. Ausente = nenhum guardado. */
  cronometros?: Cronometro[]
  /** MESAS DE CARTAS (22/12/2026, item 43): o monte, as mãos e o descarte de cada uma. Só do mestre. Ausente = nenhuma. */
  cartas?: MesaDeCartas[]
}

function comPartes(
  donos: SavedTable | null,
  explorado: SavedExploration | null,
  notas: SavedMyNotes | null,
  cronometros: Cronometro[] | null = null,
  cartas: MesaDeCartas[] | null = null,
): MesaDaAventura {
  return {
    ...(donos === null ? {} : { donos }),
    ...(explorado === null ? {} : { explorado }),
    ...(notas === null ? {} : { notas }),
    ...(cronometros === null ? {} : { cronometros }),
    ...(cartas === null ? {} : { cartas }),
  }
}

/**
 * A chave `mesa` do `adventure.json`. Ausente (aventura de antes) = `undefined`,
 * e a abertura procura no localStorage antigo. Presente, mesmo vazia, é a mesa
 * desta aventura: parte torta sai sozinha e as outras valem.
 */
export function lerMesaDoArquivo(bruto: unknown): MesaDaAventura | undefined {
  if (!isRecord(bruto)) return undefined
  return comPartes(
    parseSavedTable(bruto.donos),
    parseSavedExploration(bruto.explorado),
    parseSavedMyNotes(bruto.notas),
    lerCronometrosGuardados(bruto.cronometros),
    lerMesasDeCartas(bruto.cartas),
  )
}

/** A mesa que o localStorage antigo guarda para `tableId` (a migração). Nada lança; sem nada = `{}`. */
export function mesaDoArmazemAntigo(armazem: TableStorage | null, tableId: string): MesaDaAventura {
  return comPartes(loadSavedTable(armazem, tableId), loadSavedExploration(armazem, tableId), loadSavedMyNotes(armazem, tableId))
}

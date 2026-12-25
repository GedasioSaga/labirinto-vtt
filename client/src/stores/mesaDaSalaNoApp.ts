import type { Adventure } from '../lib/adventure'
import type { Cronometro } from '../regras/cronometro'
import {
  loadSavedExploration,
  loadSavedMyNotes,
  loadSavedTable,
  parseSavedExploration,
  parseSavedMyNotes,
  parseSavedTable,
  storeSavedExploration,
  storeSavedMyNotes,
  storeSavedTable,
  type SavedExploration,
  type SavedMyNotes,
  type SavedTable,
} from '../lib/savedTable'
import { useAdventureStore } from './adventureStore'
import { armazemAntigoDaMesa, esquecerMesaViva, mesaDaAventura, trocarParteDaMesa } from './mesaDaSala'

/**
 * A MESA DA SALA NO APP (Fase 2, item 3): o que a ponte da sala (`loadTable`,
 * `saveTable`...), o "Retomar a mesa?" e a lista de donos leem e gravam, pela
 * chave da mesa (`currentTableId` do App: o id da aventura, ou o do mapa solto).
 *
 * - Mesa da aventura ABERTA: lê e grava a mesa viva (`stores/mesaDaSala.ts`),
 *   que vai ao `adventure.json` no Salvar. Mudar a mesa deixa a aventura por
 *   salvar, como mexer numa ficha.
 * - Mesa de FORA (mapa solto sem aventura, ou a sala aberta numa aventura que
 *   o mestre trocou no meio): não há arquivo aberto onde gravar, e segue no
 *   localStorage, como antes.
 *
 * A leitura passa pelo leitor de `lib/savedTable.ts`, como quando o dado
 * vinha do localStorage: mesa sem assento é `null`, e o que volta é cópia.
 */

// A aventura fechou (`reset`) ou outra abriu: a mesa viva era da abertura que saiu.
// Assina ao importar, como `miniaturasDasCenas.ts`: quem lê a mesa importa este arquivo.
useAdventureStore.subscribe((agora, antes) => {
  if (agora.adventure?.id !== antes.adventure?.id) esquecerMesaViva()
})

function aventuraDaMesa(tableId: string): Adventure | null {
  const { adventure } = useAdventureStore.getState()
  return adventure !== null && adventure.id === tableId ? adventure : null
}

function marcarPorSalvar(mudou: boolean): void {
  const { structureDirty, daLeitura } = useAdventureStore.getState()
  // A mesa muda sem trocar o objeto da aventura: a lista que só a leitura tinha completado passa a ter mudança de verdade.
  if (mudou && (!structureDirty || daLeitura.adventure !== null)) useAdventureStore.setState({ structureDirty: true, daLeitura: { ...daLeitura, adventure: null } })
}

export function lerDonosDaMesa(tableId: string): SavedTable | null {
  const adventure = aventuraDaMesa(tableId)
  return adventure === null ? loadSavedTable(armazemAntigoDaMesa(), tableId) : parseSavedTable(mesaDaAventura(adventure).donos)
}

export function lerExploradoDaMesa(tableId: string): SavedExploration | null {
  const adventure = aventuraDaMesa(tableId)
  return adventure === null ? loadSavedExploration(armazemAntigoDaMesa(), tableId) : parseSavedExploration(mesaDaAventura(adventure).explorado)
}

export function lerNotasDaMesa(tableId: string): SavedMyNotes | null {
  const adventure = aventuraDaMesa(tableId)
  return adventure === null ? loadSavedMyNotes(armazemAntigoDaMesa(), tableId) : parseSavedMyNotes(mesaDaAventura(adventure).notas)
}

export function gravarDonosDaMesa(tableId: string, donos: SavedTable): void {
  const adventure = aventuraDaMesa(tableId)
  if (adventure === null) storeSavedTable(armazemAntigoDaMesa(), tableId, donos)
  else marcarPorSalvar(trocarParteDaMesa(adventure, 'donos', donos))
}

/**
 * PINOS DE ANTES: quem conta os que ninguém leu (`preludio/mesa/reveladoNaMesa.ts`), chamado com o explorado de ANTES
 * ainda guardado. Sem ninguém ligado (mapa sem pino do Prelúdio), fica o que já estava.
 */
let contarNuncaLidos: ((tableId: string) => readonly string[]) | null = null
export function aoGravarExplorado(contar: (tableId: string) => readonly string[]): void {
  contarNuncaLidos = contar
}

/**
 * O explorado sem a hora em que cada jogadora foi vista. Com ela conectada, a hora é a de agora a cada gravação: vai ao
 * arquivo no próximo Salvar, mas sozinha não é mudança do mestre e não pode pedir para salvar.
 */
function semAHora(explorado: SavedExploration | undefined): string {
  const grupo = explorado?.grupo
  return JSON.stringify(grupo === undefined ? explorado : { ...explorado, grupo: { ...grupo, saidas: grupo.saidas.map((saida) => ({ ...saida, em: 0 })) } })
}

export function gravarExploradoDaMesa(tableId: string, novo: SavedExploration): void {
  const nuncaLidos = contarNuncaLidos?.(tableId) ?? lerExploradoDaMesa(tableId)?.nuncaLidos ?? []
  const explorado: SavedExploration = nuncaLidos.length === 0 ? novo : { ...novo, nuncaLidos: [...nuncaLidos] }
  const adventure = aventuraDaMesa(tableId)
  if (adventure === null) storeSavedExploration(armazemAntigoDaMesa(), tableId, explorado)
  else {
    const antes = mesaDaAventura(adventure).explorado
    const mudou = trocarParteDaMesa(adventure, 'explorado', explorado)
    marcarPorSalvar(mudou && semAHora(antes) !== semAHora(explorado))
  }
}

export function gravarNotasDaMesa(tableId: string, notas: SavedMyNotes): void {
  const adventure = aventuraDaMesa(tableId)
  if (adventure === null) storeSavedMyNotes(armazemAntigoDaMesa(), tableId, notas)
  else marcarPorSalvar(trocarParteDaMesa(adventure, 'notas', notas))
}

/** CRONÔMETRO: os da mesa da aventura aberta, pausados. Sem aventura, nenhum (o mapa solto não guarda cronômetro). */
export function lerCronometrosDaMesa(): Cronometro[] {
  const { adventure } = useAdventureStore.getState()
  return adventure === null ? [] : (mesaDaAventura(adventure).cronometros ?? [])
}

/** CRONÔMETRO: grava na mesa da aventura aberta. Aventura que nunca teve cronômetro não ganha a chave (nem fica por salvar). */
export function gravarCronometrosDaMesa(cronometros: Cronometro[]): void {
  const { adventure } = useAdventureStore.getState()
  if (adventure === null) return
  if (cronometros.length === 0 && mesaDaAventura(adventure).cronometros === undefined) return
  marcarPorSalvar(trocarParteDaMesa(adventure, 'cronometros', cronometros))
}

/** As seis portas da mesa que a ponte da sala recebe (`createHostBridge`), pela chave que `mesaDaSala` devolve na hora. */
export function portasDaMesaGuardada(mesaDaSala: () => string) {
  return {
    loadTable: () => lerDonosDaMesa(mesaDaSala()),
    saveTable: (table: SavedTable) => gravarDonosDaMesa(mesaDaSala(), table),
    loadExploration: () => lerExploradoDaMesa(mesaDaSala()),
    saveExploration: (exploration: SavedExploration) => gravarExploradoDaMesa(mesaDaSala(), exploration),
    loadMyNotes: () => lerNotasDaMesa(mesaDaSala()),
    saveMyNotes: (notes: SavedMyNotes) => gravarNotasDaMesa(mesaDaSala(), notes),
  }
}

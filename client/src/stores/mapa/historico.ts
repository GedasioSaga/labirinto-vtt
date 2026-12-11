/** O DESFAZER da store do mapa: o teto do histórico, o empurrar no `past` e a chave que junta os passos de um arrasto do pino. */
import type { MapData } from '../../types/map'

/**
 * Chave de agrupamento do desfazer para o patch do pino que vem de um ARRASTO:
 * o deslizante "Tamanho" e o seletor nativo de "Outra cor…" mudam o valor a
 * cada passo, e cada passo viraria um Ctrl+Z. Patch só de escala (ou só de
 * cor) do mesmo pino, em sequência, é um passo só; qualquer outro, um por mudança.
 */
export function chaveDoArrastoDoPino(id: string, patch: object): string | undefined {
  const campos = Object.keys(patch)
  if (campos.length !== 1) return undefined
  if (campos[0] === 'escala') return `pin-escala:${id}`
  if (campos[0] === 'cor') return `pin-cor:${id}`
  return undefined
}

/**
 * Onda 3, item 20 (Frente D) — cap do histórico de undo/redo. `past` guarda a
 * REFERÊNCIA do `map` anterior a cada ação (nunca `structuredClone`), sem
 * limite algum antes desta mudança: numa sessão longa (app desktop Tauri,
 * fica aberto por horas) isso é vazamento de memória de verdade, não
 * estética. Justificativa completa do número 50 (medição sobre
 * `lib/__fixtures__/legacy-map.json`, um mapa real, e projeção pra "mapa
 * grande") em `stores/historyCap.test.ts:1-38` — não repetida aqui pra não
 * ter duas fontes de verdade sobre a mesma conta.
 */
export const HISTORY_CAP = 50

/**
 * Empurra `entry` no topo de `past`, descartando a entrada MAIS ANTIGA
 * quando o cap estoura — nunca a mais recente. Compartilhada pelos dois
 * pontos de push (`withHistory` e `commitDragHistory`) pra não divergir —
 * `stores/historyCap.test.ts` cobre os dois. Exportada para o passo de
 * desfazer guardado numa cena de FUNDO ("Aplicar às fichas desta cena",
 * `adventureStore.aplicarTamanhoAsFichasDaCena`), com o mesmo teto.
 */
export function pushPast(past: MapData[], entry: MapData): MapData[] {
  const next = [...past, entry]
  return next.length > HISTORY_CAP ? next.slice(next.length - HISTORY_CAP) : next
}



import type { MapData } from '../types/map'

/**
 * GUARDA DO FORMATO DO MAPA (08/12/2026, `docs/design/agua-niveis/PLANO.md` §1),
 * no molde do acervo de itens (`lib/acervoDeItens.ts`): o `map.json` ganha
 * `versaoDoFormato` só quando usa um campo que a 0.6.30 perderia ao gravar.
 * Mapa sem campo novo continua byte a byte o de antes. Ao abrir um número
 * maior que o conhecido, o app avisa, sem bloquear a abertura.
 *
 * A guarda só protege a partir da versão que a conhece: a 0.6.30 não lê o
 * número e grava por cima sem os campos novos.
 */

/** O formato que esta versão do app conhece. 1 = nível, margem, parada e anel da água; alavanca ligada a uma água. */
export const VERSAO_DO_FORMATO_DO_MAPA = 1

export const AVISO_DE_FORMATO_NOVO =
  'Este mapa foi gravado por uma versão mais nova do app. Ele abre, mas o que esta versão não conhece pode se perder ao salvar. Atualize o app.'

/** O mapa usa algum campo do formato 1 (que a 0.6.30 perderia ao gravar)? */
function usaCampoDoFormato1(map: Pick<MapData, 'aguas' | 'pins'>): boolean {
  const aguaNova = (map.aguas ?? []).some((a) => a.nivel !== undefined || a.beira !== undefined || a.parada !== undefined || a.anel !== undefined)
  return aguaNova || map.pins.some((p) => p.aguaLigada !== undefined)
}

/** O mapa como vai para o arquivo: com o número só quando há campo novo; sem ele, o mapa de antes. */
export function comVersaoDoFormato(map: MapData): MapData {
  if (usaCampoDoFormato1(map)) return map.versaoDoFormato === VERSAO_DO_FORMATO_DO_MAPA ? map : { ...map, versaoDoFormato: VERSAO_DO_FORMATO_DO_MAPA }
  if (map.versaoDoFormato === undefined) return map
  const { versaoDoFormato: _fora, ...resto } = map
  return resto
}

/**
 * Leitura do arquivo: só o número MAIOR que o conhecido fica no mapa aberto
 * (é ele que pede o aviso). O conhecido, o menor e o torto voltam ausentes: o
 * próximo salvar recalcula pelo que o mapa usa.
 */
export function versaoDoFormatoDoArquivo(raw: unknown): Pick<MapData, 'versaoDoFormato'> {
  return typeof raw === 'number' && Number.isInteger(raw) && raw > VERSAO_DO_FORMATO_DO_MAPA ? { versaoDoFormato: raw } : {}
}

/** O aviso ao abrir o mapa gravado por uma versão mais nova; `null` = nada a dizer. */
export function avisoDoFormato(map: Pick<MapData, 'versaoDoFormato'>): string | null {
  return map.versaoDoFormato !== undefined && map.versaoDoFormato > VERSAO_DO_FORMATO_DO_MAPA ? AVISO_DE_FORMATO_NOVO : null
}

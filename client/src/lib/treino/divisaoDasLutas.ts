/**
 * AS LUTAS DIVIDIDAS EM K WORKERS (B2 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6). Puro:
 * quantos workers, dividir as N lutas por índice em K partes contíguas e juntar as partes na ordem do índice. Quem soma
 * é o motor (`balancoDasLutas`, `medidaDasLutas`), sobre a lista juntada: a mesma conta, na mesma ordem, que com 1
 * worker, então o resultado é o mesmo byte a byte.
 */

/** As lutas `inicio` até `fim - 1` da série (a semente de cada uma sai do índice: `sementeDaLuta`). */
export interface ParteDasLutas {
  inicio: number
  fim: number
}

/** Mais que isso não acelera o bastante para valer a memória de mais um motor (cada worker carrega o seu). */
export const WORKERS_NO_MAXIMO = 4
/** `navigator.deviceMemory` (GB, só no Chromium) igual ou abaixo disso = 1 worker: a máquina do dono fica sem RAM. */
export const MEMORIA_DE_UM_WORKER_SO = 4

/**
 * K: o menor entre `WORKERS_NO_MAXIMO` e os núcleos menos 1 (um fica para a página), e 1 quando a memória é
 * `MEMORIA_DE_UM_WORKER_SO` GB ou menos. Sem saber os núcleos, 1; sem saber a memória (fora do Chromium), pelos núcleos.
 */
export function quantosWorkers(nucleos: number | undefined, memoriaGb: number | undefined): number {
  if (nucleos === undefined || !Number.isFinite(nucleos)) return 1
  if (memoriaGb !== undefined && memoriaGb <= MEMORIA_DE_UM_WORKER_SO) return 1
  return Math.max(1, Math.min(WORKERS_NO_MAXIMO, Math.floor(nucleos) - 1))
}

/** As `n` lutas em até `k` partes contíguas, as primeiras com uma luta a mais; nunca parte vazia (k > n dá n partes). */
export function dividirLutas(n: number, k: number): ParteDasLutas[] {
  const partes = Math.max(1, Math.min(Math.floor(k), n))
  const base = Math.floor(n / partes)
  const sobra = n % partes
  const lista: ParteDasLutas[] = []
  let inicio = 0
  for (let indice = 0; indice < partes; indice += 1) {
    const fim = inicio + base + (indice < sobra ? 1 : 0)
    lista.push({ inicio, fim })
    inicio = fim
  }
  return lista
}

/**
 * As lutas das partes na ordem do índice. Parte que falta, que sobra, fora de ordem com buraco ou com o número errado
 * de lutas = `RangeError`: somar uma lista torta daria um balanço que parece certo.
 */
export function juntarLutas<T>(partes: readonly { parte: ParteDasLutas; lutas: readonly T[] }[], n: number): T[] {
  const ordenadas = [...partes].sort((x, y) => x.parte.inicio - y.parte.inicio)
  const juntas: T[] = []
  for (const { parte, lutas } of ordenadas) {
    if (parte.inicio !== juntas.length || lutas.length !== parte.fim - parte.inicio) throw new RangeError(`parte das lutas fora do lugar: ${parte.inicio} a ${parte.fim} com ${lutas.length} lutas, depois de ${juntas.length}`)
    juntas.push(...lutas)
  }
  if (juntas.length !== n) throw new RangeError(`as partes juntas dão ${juntas.length} lutas, e eram ${n}`)
  return juntas
}

import type { ContraAtaque, GolpeDaBatalha, InvocadoNaBatalha, SeloDaBatalha } from './combate'
import type { LinhaDoRegistro } from './doRegistro/tipos'
import { inserirCarta, type AcoesExtras, type CartaDaOrdem, type GastoDaVez, type TurnosDaCena } from './turnos'

/**
 * A CARTA QUE VOLTA (22/12/2026): o que sai da batalha junto com a carta e volta com ela. Duas portas: o Desfazer de
 * "saiu da luta" (`doRegistro/reverter.ts`) e a ficha apagada do mapa que o Ctrl+Z devolve (`stores/batalha/ordem.ts`,
 * `normalizarCena`). Puro: sem store.
 */

/** O que os turnos guardam pelo id da carta. Só o que ela tinha. */
export interface DadosDaCarta {
  d20?: number
  empate?: number
  extras?: AcoesExtras
  gasto?: GastoDaVez
}

export interface CartaGuardada {
  carta: CartaDaOrdem
  indice: number
  dados?: DadosDaCarta
}

function dadosDaCarta(turnos: TurnosDaCena, cartaId: string): DadosDaCarta {
  const dados: DadosDaCarta = {}
  const { [cartaId]: d20 } = turnos.d20
  const { [cartaId]: empate } = turnos.empates
  const { [cartaId]: extras } = turnos.extras
  const { [cartaId]: gasto } = turnos.gastos
  if (d20 !== undefined) dados.d20 = d20
  if (empate !== undefined) dados.empate = empate
  if (extras !== undefined) dados.extras = extras
  if (gasto !== undefined) dados.gasto = gasto
  return dados
}

/** A carta como estava em `turnos`, com o lugar e o que era dela. */
export function guardarCarta(turnos: TurnosDaCena, carta: CartaDaOrdem, indice: number): CartaGuardada {
  const dados = dadosDaCarta(turnos, carta.id)
  return Object.keys(dados).length === 0 ? { carta, indice } : { carta, indice, dados }
}

/**
 * A carta de volta no lugar, com o que era dela. As ações extras "só nesta rodada" de outra rodada já venceram, e o gasto só
 * vale na vez dela. Carta que já está na ordem: nada.
 */
export function voltarCarta(turnos: TurnosDaCena, { carta, indice, dados }: CartaGuardada): TurnosDaCena {
  const com = inserirCarta(turnos, carta, indice)
  if (com === turnos || dados === undefined) return com
  const { d20, empate, extras, gasto } = dados
  const venceu = extras?.duracao === 'rodada' && extras.rodada !== undefined && extras.rodada !== turnos.rodada
  return {
    ...com,
    ...(d20 === undefined ? {} : { d20: { ...com.d20, [carta.id]: d20 } }),
    ...(empate === undefined ? {} : { empates: { ...com.empates, [carta.id]: empate } }),
    ...(extras === undefined || venceu ? {} : { extras: { ...com.extras, [carta.id]: extras } }),
    ...(gasto === undefined || turnos.vez !== carta.id ? {} : { gastos: { ...com.gastos, [carta.id]: gasto } }),
  }
}

/** O que uma ficha apagada do mapa levou da batalha, à espera de ela voltar com o mesmo id. */
export interface FichaForaDoMapa {
  tokenId: string
  cartas: readonly CartaGuardada[]
  selos: readonly SeloDaBatalha[]
  invocado?: InvocadoNaBatalha
  /** Os golpes em que ela bateu ou esperava reagir, como eram. */
  golpes: readonly GolpeDaBatalha[]
  contras: readonly ContraAtaque[]
  /** A vez e a rodada em que ela saiu: com a vez já noutra, o golpe e o contra-ataque dela passaram. */
  vez: string | null
  rodada: number
  /** Ela era a última da ordem e a vez ficou com ninguém: volta com ela. */
  levouAVez?: true
  /** O registro na saída: a última linha (`seq`) e as que já estavam desfeitas. O que se desfaz depois não volta (`doRegistro/fichaFora.ts`). */
  ultimaLinha: number
  jaDesfeitas: readonly string[]
}

/** A carta sai com a ficha `tokenId`? A do bando, com o último invocado dele. */
function saiComEla(carta: CartaDaOrdem, tokenId: string, invocado: InvocadoNaBatalha | undefined): boolean {
  return carta.bando === undefined ? carta.tokenId === tokenId : invocado !== undefined && carta.bando.donoTokenId === invocado.donoTokenId
}

/** O que cada ficha que não está em `tokenIdsDaCena` levou: `antes` e `depois` da limpeza (`normalizar`). */
export function fichasQueSairam(antes: TurnosDaCena, depois: TurnosDaCena, tokenIdsDaCena: ReadonlySet<string>, registro: readonly LinhaDoRegistro[]): FichaForaDoMapa[] {
  const ultimaLinha = registro.reduce((maior, linha) => Math.max(maior, linha.seq), 0)
  const jaDesfeitas = registro.filter((linha) => linha.desfeita !== undefined).map((linha) => linha.id)
  const cartasQueFicam = new Set(depois.cartas.map((carta) => carta.id))
  const golpesDeAgora = new Map((depois.golpes ?? []).map((golpe) => [golpe.id, golpe]))
  const citadas = [
    ...antes.cartas.filter((carta) => carta.bando === undefined).map((carta) => carta.tokenId),
    ...(antes.invocados ?? []).map((invocado) => invocado.tokenId),
    ...(antes.selos ?? []).map((selo) => selo.tokenId),
  ]
  return [...new Set(citadas)]
    .filter((tokenId) => !tokenIdsDaCena.has(tokenId))
    .map((tokenId) => {
      const invocado = antes.invocados?.find((candidato) => candidato.tokenId === tokenId)
      const fora: FichaForaDoMapa = {
        tokenId,
        cartas: antes.cartas.flatMap((carta, indice) => (!cartasQueFicam.has(carta.id) && saiComEla(carta, tokenId, invocado) ? [guardarCarta(antes, carta, indice)] : [])),
        selos: (antes.selos ?? []).filter((selo) => selo.tokenId === tokenId),
        golpes: (antes.golpes ?? []).filter((golpe) => golpesDeAgora.get(golpe.id) !== golpe && (golpe.atacanteTokenId === tokenId || golpe.alvos.some((alvo) => alvo.tokenId === tokenId))),
        contras: (antes.contras ?? []).filter((contra) => contra.tokenId === tokenId),
        vez: depois.vez,
        rodada: depois.rodada,
        ultimaLinha,
        jaDesfeitas,
      }
      if (invocado !== undefined) fora.invocado = invocado
      if (antes.vez !== null && depois.vez === null) fora.levouAVez = true
      return fora
    })
}

/** O golpe guardado de volta: inteiro, ou só o alvo que saiu, no lugar dele. O alvo de uma ficha que segue fora do mapa não volta. */
function comOGolpe(golpes: readonly GolpeDaBatalha[], guardado: GolpeDaBatalha, tokenId: string, tokenIdsDaCena: ReadonlySet<string>): readonly GolpeDaBatalha[] {
  const deAgora = golpes.find((golpe) => golpe.id === guardado.id)
  const alvos = guardado.alvos.flatMap((alvo) => {
    const jaLa = deAgora?.alvos.find((outro) => outro.tokenId === alvo.tokenId)
    if (jaLa !== undefined) return [jaLa]
    return alvo.tokenId === tokenId || (deAgora === undefined && tokenIdsDaCena.has(alvo.tokenId)) ? [alvo] : []
  })
  if (deAgora !== undefined) return golpes.map((golpe) => (golpe === deAgora ? { ...golpe, alvos } : golpe))
  return tokenIdsDaCena.has(guardado.atacanteTokenId) ? [...golpes, { ...guardado, alvos }] : golpes
}

/**
 * A ficha que voltou ao mapa volta à luta como saiu. Já tem carta de novo (o mestre a incluiu à mão): só os selos. Com a vez
 * já noutra carta, o golpe que a esperava e o contra-ataque dela passaram e não voltam. O que o mestre desfez enquanto ela
 * estava fora sai antes (`semOQueFoiDesfeito`, `doRegistro/fichaFora.ts`).
 */
export function comAFichaDeVolta(turnos: TurnosDaCena, fora: FichaForaDoMapa, tokenIdsDaCena: ReadonlySet<string>): TurnosDaCena {
  const jaNaOrdem = turnos.cartas.some((carta) => carta.tokenId === fora.tokenId && carta.extra === undefined)
  let volta = turnos
  // Em ordem crescente de lugar: cada uma cai no índice que tinha.
  if (!jaNaOrdem) for (const guardada of fora.cartas) volta = voltarCarta(volta, guardada)
  if (fora.levouAVez === true && volta.vez === null && volta.cartas.length > 0) volta = { ...volta, vez: volta.cartas[0]?.id ?? null }
  const { invocado } = fora
  if (invocado !== undefined && !(volta.invocados ?? []).some((outro) => outro.tokenId === invocado.tokenId)) volta = { ...volta, invocados: [...(volta.invocados ?? []), invocado] }
  const selos = fora.selos.filter((selo) => !(volta.selos ?? []).some((outro) => outro.id === selo.id))
  if (selos.length > 0) volta = { ...volta, selos: [...(volta.selos ?? []), ...selos] }
  if (turnos.vez !== fora.vez || turnos.rodada !== fora.rodada) return volta
  for (const golpe of fora.golpes) volta = { ...volta, golpes: comOGolpe(volta.golpes ?? [], golpe, fora.tokenId, tokenIdsDaCena) }
  const contras = fora.contras.filter((contra) => !(volta.contras ?? []).some((outro) => outro.golpeId === contra.golpeId && outro.tokenId === contra.tokenId))
  return contras.length === 0 ? volta : { ...volta, contras: [...(volta.contras ?? []), ...contras] }
}

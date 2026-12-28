import type { MapData } from '../../../types/map'
import { sementesDasPortas } from '../../../regras/vida/alcanceDaSala'
import { type AceitaPonto, cruzaBarreira, pontoLivre, pontoQueServe, type SalaDaVida } from '../sala'
import type { Ponto, Sorte } from '../tipos'

/**
 * A BEIRA DA SALA (B8, os eventos da cidade): por onde a gente chega e vai embora quando um jogador está olhando. Ninguém
 * aparece nem some no meio da praça: entra e sai a pé, por uma porta do contorno ou por um pedaço dele sem parede. A porta
 * secreta e a trancada não contam: ver alguém sair de uma parede contaria o segredo ao jogador. Na rua pintada (B5), a beira
 * são as saídas dela: as pontas, e não os lados (`regras/populacao/rua/ruaViva.ts`). Puro.
 */

/** Quantos pedaços do contorno são sorteados a cada pergunta. */
const PEDACOS_SORTEADOS = 12
/** O ponto fica a isto da borda, além da folga do corpo, em casas; do outro lado se confere que nada fecha a passagem. */
const PARA_DENTRO_CASAS = 0.1
const PARA_FORA_CASAS = 0.3

/** Um ponto livre junto a um pedaço aberto do contorno, sorteado; `null` = o pedaço sorteado tem parede ou não serve. */
function pedacoAberto(sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined): Ponto | null {
  const pontos = sala.sala.points
  const i = Math.min(pontos.length - 1, Math.floor(sorte() * pontos.length))
  const [a, b] = [pontos[i], pontos[(i + 1) % pontos.length]]
  if (a === undefined || b === undefined) return null
  const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
  if (comprimento < 1e-9) return null
  const t = sorte()
  const naBorda = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  const normal = { x: -(b.y - a.y) / comprimento, y: (b.x - a.x) / comprimento }
  const dentro = folga + PARA_DENTRO_CASAS * sala.grid
  const fora = PARA_FORA_CASAS * sala.grid
  for (const lado of [1, -1]) {
    const ponto = { x: naBorda.x + normal.x * lado * dentro, y: naBorda.y + normal.y * lado * dentro }
    const alem = { x: naBorda.x - normal.x * lado * fora, y: naBorda.y - normal.y * lado * fora }
    if (pontoQueServe(sala, ponto, folga, aceita) && !cruzaBarreira(sala, alem, ponto)) return ponto
  }
  return null
}

/** Entre quantas saídas da rua quem está de passagem escolhe a mais longe dele. */
const SAIDAS_OLHADAS = 4

/** Uma saída da rua; com `longeDe`, a mais longe de umas poucas: quem passa atravessa a rua, e não volta por onde entrou. */
function saidaDaRua(saidas: readonly Ponto[], sorte: Sorte, longeDe: Ponto | undefined): Ponto | null {
  const sortear = (): Ponto | null => saidas[Math.min(saidas.length - 1, Math.floor(sorte() * saidas.length))] ?? null
  let escolhida = sortear()
  if (longeDe === undefined) return escolhida
  const longe = (p: Ponto | null): number => (p === null ? -1 : Math.hypot(p.x - longeDe.x, p.y - longeDe.y))
  for (let k = 1; k < SAIDAS_OLHADAS; k += 1) {
    const outra = sortear()
    if (longe(outra) > longe(escolhida)) escolhida = outra
  }
  return escolhida
}

/**
 * Por onde entrar ou sair da sala agora, sorteado entre as portas do contorno e os pedaços abertos dele; antes os que ninguém
 * vê (`aVista`). `aceita` = o que se alcança (quem sai, do ponto em que está; quem chega, da porta). `null` = não há beira que
 * sirva (sala toda fechada): quem chama faz como fazia. `longeDe`: só na rua, quem está de passagem prefere a ponta longe dali.
 */
export function pontoDaBeira(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, aceita?: AceitaPonto, aVista?: (p: Ponto) => boolean, longeDe?: Ponto): Ponto | null {
  if (sala.rua !== undefined) {
    const saidas = sala.rua.saidas.map((s) => s.ponto).filter((p) => aceita === undefined || aceita(p))
    const semNinguem = aVista === undefined ? [] : saidas.filter((p) => !aVista(p))
    return saidaDaRua(semNinguem.length > 0 ? semNinguem : saidas, sorte, longeDe)
  }
  const pontos = sementesDasPortas(map, sala, (p) => pontoLivre(sala, p, folga), (porta) => porta.secret !== true && !porta.locked).filter((p) => aceita === undefined || aceita(p))
  for (let k = 0; k < PEDACOS_SORTEADOS; k += 1) {
    const ponto = pedacoAberto(sala, folga, sorte, aceita)
    if (ponto !== null) pontos.push(ponto)
  }
  const escondidos = aVista === undefined ? [] : pontos.filter((p) => !aVista(p))
  const lista = escondidos.length > 0 ? escondidos : pontos
  return lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))] ?? null
}

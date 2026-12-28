import type { MapData } from '../../../types/map'
import { sementesDasPortas } from '../../../regras/vida/alcanceDaSala'
import type { RuaViva, SaidaDaRua } from '../../../regras/populacao/rua/ruaViva'
import { type AceitaPonto, cruzaBarreira, pontoLivre, pontoQueServe, type SalaDaVida, sortearPontoNaSala } from '../sala'
import type { Ponto, Sorte } from '../tipos'

/**
 * A BEIRA DA SALA (B8, os eventos da cidade): por onde a gente chega e vai embora quando um jogador está olhando. Ninguém
 * aparece nem some no meio da praça: entra e sai a pé, por uma porta do contorno ou por um pedaço dele sem parede. A porta
 * secreta e a trancada não contam: ver alguém sair de uma parede contaria o segredo ao jogador. Pelo pedaço sem parede só se sai
 * fora da vista ou na beira do mapa. Na rua pintada (B5), a beira são as saídas dela, a beira do mapa e a porta que dá para ela
 * (`regras/populacao/rua/ruaViva.ts`): a pintura que acaba no meio do mapa não é saída, porque a jogadora veria a pessoa sumir
 * ali. Puro.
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

/** Quantas saídas da rua se olham a cada pergunta: a praça na beira do mapa tem centenas, e cada uma paga a conta da vista. */
const SAIDAS_SORTEADAS = 12
/** Entre quantas delas quem está de passagem escolhe a mais longe dele. */
const SAIDAS_OLHADAS = 4
/** Tentativas de achar na rua sem saída um ponto que ninguém veja, para quem chega. */
const TENTATIVAS_FORA_DA_VISTA = 8
/** Até isto da beira do mapa, em casas, ele está saindo a pé para fora: some ali mesmo que alguém veja. */
const NA_BEIRA_DO_MAPA_CASAS = 0.6
/** E até isto do ponto de entrar de uma porta da Sala: quem chegou a ela, com o empurrão dos outros. */
const NA_PORTA_CASAS = 0.8

const umDe = <T>(lista: readonly T[], sorte: Sorte): T | null => lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))] ?? null

/** O ponto está junto da beira do mapa. */
export function naBeiraDoMapa(map: MapData, p: Ponto): boolean {
  return Math.min(p.x, p.y, map.width * map.grid - p.x, map.height * map.grid - p.y) <= NA_BEIRA_DO_MAPA_CASAS * map.grid
}

/** Até `SAIDAS_SORTEADAS` saídas, sem repetir. */
function algumas(saidas: readonly SaidaDaRua[], sorte: Sorte): readonly SaidaDaRua[] {
  if (saidas.length <= SAIDAS_SORTEADAS) return saidas
  const vistas = new Set<SaidaDaRua>()
  for (let k = 0; k < SAIDAS_SORTEADAS; k += 1) {
    const saida = umDe(saidas, sorte)
    if (saida !== null) vistas.add(saida)
  }
  return [...vistas]
}

/** Uma saída da rua; com `longeDe`, a mais longe de umas poucas: quem passa atravessa a rua, e não volta por onde entrou. */
function saidaMaisLonge(saidas: readonly Ponto[], sorte: Sorte, longeDe: Ponto | undefined): Ponto | null {
  const sortear = (): Ponto | null => umDe(saidas, sorte)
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
 * Por onde sair da rua agora: antes o que ninguém vê; à vista, só a beira do mapa. `null` = não há saída que sirva, e ele fica:
 * sumir diante da jogadora, mesmo numa porta fechada, é o que ela estranha.
 */
function saidaDaRuaAgora({ saidas }: RuaViva, sorte: Sorte, aceita: AceitaPonto | undefined, aVista: ((p: Ponto) => boolean) | undefined, longeDe?: Ponto): Ponto | null {
  const serve = (s: SaidaDaRua): boolean => aceita === undefined || aceita(s.ponto)
  const sorteadas = algumas(saidas, sorte).filter(serve)
  // O pedaço de uma saída só, numa rua de centenas, quase nunca a sorteava: antes de dizer que não há, olha todas.
  const servem = sorteadas.length > 0 ? sorteadas : saidas.filter(serve)
  const semNinguem = servem.filter((s) => aVista?.(s.ponto) !== true)
  const lista = semNinguem.length > 0 ? semNinguem : servem.filter((s) => s.onde === 'mapa')
  return saidaMaisLonge(lista.map((s) => s.ponto), sorte, longeDe)
}

/** Por onde quem falta chega à rua: uma saída dela; senão um ponto que ninguém vê; e só então, à vista, uma ponta da pintura. */
export function chegadaNaRua(sala: SalaDaVida, rua: RuaViva, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined, aVista: (p: Ponto) => boolean): Ponto | null {
  const saida = saidaDaRuaAgora(rua, sorte, aceita, aVista)
  if (saida !== null) return saida
  for (let k = 0; k < TENTATIVAS_FORA_DA_VISTA; k += 1) {
    const ponto = sortearPontoNaSala(sala, folga, sorte, aceita)
    if (ponto !== null && !aVista(ponto)) return ponto
  }
  return umDe(rua.pontas.filter((p) => aceita === undefined || aceita(p)), sorte)
}

/** O ponto logo para dentro de cada porta do contorno da Sala por onde se passa à vista de todos. */
function portasDaSala(map: MapData, sala: SalaDaVida, folga: number): Ponto[] {
  return sementesDasPortas(map, sala, (p) => pontoLivre(sala, p, folga), (porta) => porta.secret !== true && !porta.locked)
}

/** O ponto está junto de uma porta do contorno da Sala. */
export function naPortaDaSala(map: MapData, sala: SalaDaVida, folga: number, p: Ponto): boolean {
  return portasDaSala(map, sala, folga).some((porta) => Math.hypot(porta.x - p.x, porta.y - p.y) <= NA_PORTA_CASAS * sala.grid)
}

/** Pedaços abertos do contorno da Sala, sorteados. */
function pedacosAbertos(sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined): Ponto[] {
  return Array.from({ length: PEDACOS_SORTEADOS }, () => pedacoAberto(sala, folga, sorte, aceita)).filter((p) => p !== null)
}

/**
 * Por onde quem falta chega à Sala, sorteado entre as portas do contorno e os pedaços abertos dele; antes os que ninguém vê
 * (`aVista`). `aceita` = o que se alcança da porta. `null` = não há beira que sirva (sala toda fechada).
 */
export function chegadaNaSala(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto, aVista: (p: Ponto) => boolean): Ponto | null {
  const pontos = [...portasDaSala(map, sala, folga).filter(aceita), ...pedacosAbertos(sala, folga, sorte, aceita)]
  const escondidos = pontos.filter((p) => !aVista(p))
  return umDe(escondidos.length > 0 ? escondidos : pontos, sorte)
}

/**
 * Por onde sair daqui agora: antes o que ninguém vê. À vista, da Sala só se sai por uma porta ou pela beira do mapa: na praça sem
 * parede, o fim do desenho não é saída, e a jogadora veria a pessoa sumir ali. `aceita` = o que ele alcança de onde está. `null` =
 * não há saída que sirva. Na rua, a saída dela (`saidaDaRuaAgora`); `longeDe`: só ali, quem está de passagem prefere a saída longe
 * dele.
 */
export function saidaDaqui(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined, aVista: (p: Ponto) => boolean, longeDe?: Ponto): Ponto | null {
  if (sala.rua !== undefined) return saidaDaRuaAgora(sala.rua, sorte, aceita, aVista, longeDe)
  const portas = portasDaSala(map, sala, folga).filter((p) => aceita === undefined || aceita(p))
  const abertos = pedacosAbertos(sala, folga, sorte, aceita)
  const escondidos = [...portas, ...abertos].filter((p) => !aVista(p))
  return umDe(escondidos.length > 0 ? escondidos : [...portas, ...abertos.filter((p) => naBeiraDoMapa(map, p))], sorte)
}

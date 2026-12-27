import { pontoNoLugar, type LugarDaCena } from '../../../regras/moradia/lugares'
import { chaveDoMorador, moradiaDaCena, type Morador } from '../../../regras/moradia/quemMoraOnde'
import { semOMorador } from '../../../regras/moradia/semOMorador'
import type { MapData, Periodo, Prop, Token } from '../../../types/map'
import type { DiaDaFicha, LinhaDoDia } from '../../../types/mapa/diaDaFicha'
import type { CensoDaFicha } from '../../../types/populacao'
import { vidaComJeito } from '../jeitos/palpite'

/**
 * "FALO COM AQUELE ALI" NUM MORADOR (População, fatia 3): ele vira ficha no mesmo lugar, com o nome que o censo dá a ele e a mesma vida de
 * antes. Dorme na cama dele à noite e, se cuidava de uma loja, segue no balcão nas horas dela. A casa perde um morador: ele é a ficha agora.
 * Puro: quem consulta o censo é a tela, e quem aplica com desfazer é `stores/mapa/fatiaDaGente.ts`.
 */
export interface MoradorQueViraFicha {
  readonly morador: Morador
  /** Onde ele está agora. */
  readonly ponto: { readonly x: number; readonly y: number; readonly piso: number }
  readonly tokenId: string
  readonly cor: string
  readonly nome: string
  readonly censo: CensoDaFicha
}

/** A folga entre a beira da cama e quem está de pé ao lado, em casas: a do palpite do dia (`jeitos/palpite.ts`). */
const AO_LADO_CASAS = 0.75
const PERIODOS: readonly Periodo[] = ['dia', 'tarde', 'noite']

/** De pé ao lado da cama, dentro da casa; cercada por todos os lados, em cima dela. */
function aoLadoDa(cama: Prop, lugar: LugarDaCena, piso: number, grid: number): { x: number; y: number } {
  const giro = ((cama.rotation ?? 0) * Math.PI) / 180
  const [l, a] = [cama.width / 2 + AO_LADO_CASAS * grid, cama.height / 2 + AO_LADO_CASAS * grid]
  const lados = [[l, 0], [-l, 0], [0, a], [0, -a]].map(([x = 0, y = 0]) => ({ x: Math.round(cama.x + Math.cos(giro) * x - Math.sin(giro) * y), y: Math.round(cama.y + Math.sin(giro) * x + Math.cos(giro) * y) }))
  return lados.find((p) => pontoNoLugar(lugar, piso, p.x, p.y)) ?? { x: cama.x, y: cama.y }
}

/** O mapa com a ficha dele; quem não mora mais ali: o MESMO mapa. */
export function comFichaDoMorador(map: MapData, e: MoradorQueViraFicha): MapData {
  const { casas, lojas } = moradiaDaCena(map)
  const casa = casas.find((c) => c.casa.id === e.morador.casa && c.quem.includes(e.morador.n))
  if (casa === undefined || map.tokens.some((t) => t.id === e.tokenId)) return map
  const leito = casa.camas.get(e.morador.n)
  const cama = leito === undefined ? undefined : map.props.find((p) => p.id === leito.propId)
  const loja = lojas.find((l) => l.dono !== null && chaveDoMorador(l.dono) === chaveDoMorador(e.morador)) ?? null
  const semEle = semOMorador(map, e.morador, loja === null ? null : { lojaId: loja.loja.id, fichaId: e.tokenId })
  const { x, y, piso } = e.ponto
  // O nome do censo é do mestre até ele o mostrar em "Nome para os jogadores".
  const ficha: Token = { id: e.tokenId, characterId: null, name: e.nome, x: Math.round(x), y: Math.round(y), size: 1, image: null, color: e.cor, npc: true, publicName: null, censo: e.censo, ...(piso === 0 ? {} : { piso }) }
  const { vida } = vidaComJeito(semEle, ficha, loja === null ? 'morador' : 'vendedor')
  const salaDela = casa.lugar !== null && 'sala' in casa.lugar.ref ? { sala: casa.lugar.ref.sala } : {}
  const dorme: LinhaDoDia | null = leito === undefined || cama === undefined || casa.lugar === null ? null : { faz: 'dorme', onde: { t: 'movel', id: cama.id, ...aoLadoDa(cama, casa.lugar, leito.piso, map.grid) } }
  const { posto } = loja ?? { posto: null }
  const atende: LinhaDoDia | null = posto === null ? null : { faz: 'atende', onde: { t: 'movel', id: posto.propId, x: Math.round(posto.x), y: Math.round(posto.y) } }
  const doDia = (dia: DiaDaFicha): DiaDaFicha => {
    const linhas = { ...dia }
    if (dorme !== null) linhas.noite = dorme
    if (atende !== null) for (const p of PERIODOS) if (loja?.abre.includes(p) === true) linhas[p] = atende
    return linhas
  }
  return { ...semEle, tokens: [...semEle.tokens, { ...ficha, vida: { ...vida, ...salaDela, ...(vida.dia === undefined ? {} : { dia: doDia(vida.dia) }) } }] }
}

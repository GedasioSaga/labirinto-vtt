import type { MapData, Periodo, Token } from '../../types/map'
import type { LinhaDoDia, OndeDoDia } from '../../types/mapa/diaDaFicha'
import { linhaDoPeriodo, mudaNaHora, RONDA_DE_FABRICA } from '../../regras/vida/jeitos'
import { longeDosMoveis } from '../../regras/populacao/rua/paredesDaRua'
import { raioDaFicha } from '../caminhamento/daFicha'
import { folgaDaParede } from '../caminhamento/malha'
import { horaDaCena } from '../periodo'
import { pisoDe } from '../pisos'
import { pisoDaLinha } from './escadas'
import { lugarOnde, type SalaDaVida, salaDaVida, sortearPontoNaSala } from './sala'
import type { CenaDaVida, Ponto, Sorte } from './tipos'

/**
 * O DIA DE CADA UM (R2.3 da rotina de NPC): para onde a ficha com jeito vai agora, pela hora da cena
 * (`horaDaCena`: Dia, Tarde, Noite). A linha da hora diz o que ela faz e onde (`types/mapa/diaDaFicha.ts`); quando
 * a hora troca e a linha muda, ela larga o que fazia e vai andando ("Ir andando") ou aparece lá ("Já estar lá",
 * `lugarDaHora`). Puro: o mapa, a hora e a sorte entram por parâmetro; quem anda é `fichas.ts`.
 */

/** Tentativas de sortear um ponto do "passeia por perto" dentro do raio. */
const TENTATIVAS_DO_PERTO = 12
/** Longe disto (em casas) do lugar dela, a ficha que já chegou volta para lá (o mestre a arrastou, alguém a empurrou). */
export const FORA_DO_LUGAR_CASAS = 0.5

/** A chave da linha: muda quando a hora troca e a linha da nova hora é outra. */
export function chaveDaLinha(linha: LinhaDoDia): string {
  return JSON.stringify(linha)
}

/** A linha que vale agora para a ficha; `null` = ela não tem dia (a ficha do R0, que passeia na sala). */
export function linhaDeAgora(token: Token, periodo: Periodo): LinhaDoDia | null {
  const dia = token.vida?.dia
  return dia === undefined ? null : linhaDoPeriodo(dia, periodo)
}

/** O lugar fixo da linha (ponto ou móvel); `null` = ela anda (ronda, sala, perto). */
export function lugarFixo(onde: OndeDoDia): Ponto | null {
  return onde.t === 'ponto' || onde.t === 'movel' ? { x: onde.x, y: onde.y } : null
}

/** O ponto da ronda mais perto de `aqui` (por onde ela entra na ronda quando a hora troca). */
export function pontoDaRondaMaisPerto(pontos: readonly Ponto[], aqui: Ponto): number {
  let melhor = 0
  let menor = Number.POSITIVE_INFINITY
  pontos.forEach((p, i) => {
    const d = Math.hypot(p.x - aqui.x, p.y - aqui.y)
    if (d < menor) {
      menor = d
      melhor = i
    }
  })
  return melhor
}

/** A rua só com as casas perto do ponto: na rua comprida, o sorteio pela rua inteira quase nunca cairia no raio. A Sala fica igual. */
function ruaPerto(sala: SalaDaVida, aqui: Ponto, raio: number): SalaDaVida {
  const { rua } = sala
  return rua === undefined ? sala : { ...sala, rua: { ...rua, pontos: rua.pontos.filter((p) => Math.hypot(p.x - aqui.x, p.y - aqui.y) <= raio) } }
}

/** Um ponto livre sorteado onde a linha deixa passear: a sala inteira, ou até `raio` casas do centro, na sala ou na rua pintada dele. */
export function pontoDoPasseio(map: MapData, token: Token, onde: Extract<OndeDoDia, { t: 'sala' | 'perto' }>, sorte: Sorte): Ponto | null {
  const piso = pisoDe(token)
  const salaId = onde.t === 'sala' ? onde.id : lugarOnde(map, onde, piso)
  const sala = salaId === null ? null : salaDaVida(map, salaId)
  if (sala === null) return null
  const folga = folgaDaParede(raioDaFicha(token, map.grid), map.grid)
  // Um destino em cima da mesa faria a ficha subir nela. A sala, ou o canto dela, tomada de móveis não tem outro.
  const livre = longeDosMoveis(map, piso, folga)
  if (onde.t === 'sala') return sortearPontoNaSala(sala, folga, sorte, livre) ?? sortearPontoNaSala(sala, folga, sorte)
  const raio = onde.raio * map.grid
  const daqui = ruaPerto(sala, onde, raio)
  for (const aceita of [livre, undefined]) {
    for (let i = 0; i < TENTATIVAS_DO_PERTO; i += 1) {
      const p = sortearPontoNaSala(daqui, folga, sorte, aceita)
      if (p !== null && Math.hypot(p.x - onde.x, p.y - onde.y) <= raio) return p
    }
  }
  return null
}

/** "Já estar lá": onde a ficha aparece na hora nova (com o piso, se o lugar o diz), e por qual ponto da ronda ela segue. `null` = fica onde está. */
export function lugarDaHora(map: MapData, token: Token, linha: LinhaDoDia, sorte: Sorte): { ponto: Ponto; piso?: number; iRonda?: number } | null {
  const { onde } = linha
  const la = pisoDaLinha(map, onde)
  const piso = la === null ? {} : { piso: la }
  if (onde.t === 'ponto' || onde.t === 'movel') return { ponto: { x: onde.x, y: onde.y }, ...piso }
  if (onde.t === 'ronda') {
    const iRonda = Math.min(Math.floor(sorte() * onde.pontos.length), onde.pontos.length - 1)
    const ponto = onde.pontos[iRonda]
    return ponto === undefined ? null : { ponto, iRonda }
  }
  const ponto = pontoDoPasseio(map, token, onde, sorte)
  return ponto === null ? null : { ponto, ...piso }
}

/** A espera em cada ponto da ronda (o `esp` do protótipo). */
export const ESPERA_NA_RONDA_MS = RONDA_DE_FABRICA.esperaMs

/** Quantas fichas com dia, nas cenas carregadas, mudam de lugar se o Período do Grupo for de `de` para `para`. A cena presa numa hora não muda. */
export function quantosMudamNaHora(cenas: readonly CenaDaVida[], de: Periodo, para: Periodo): number {
  if (de === para) return 0
  let n = 0
  for (const { map } of cenas) {
    const [antes, depois] = [horaDaCena(map, de), horaDaCena(map, para)]
    if (antes !== depois) for (const token of map.tokens) if (token.vida?.dia !== undefined && mudaNaHora(token.vida.dia, antes, depois)) n += 1
  }
  return n
}

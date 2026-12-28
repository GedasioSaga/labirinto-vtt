import type { MapData, Token } from '../../types/map'
import { vidaDaCenaCompleta } from '../../types/mapa/vida'
import { estaCongelada } from '../../regras/congelado'
import { separadasPeloMorro } from '../../regras/ferrovia/quemVai'
import { segmentsIntersect } from '../collision'
import { fichasNaCamadaDoJogador } from '../nevoa/escondidoDosJogadores'
import { pisoDe } from '../pisos'
import { estaArisco, type OuvidosDoGuarda } from './barulho'
import { segmentosDoPiso } from './cones'
import { type AjusteDoGuarda, cantoDoOlho, ehGuarda, estranhaDeNovoEm, GUARDA } from './guarda'
import type { FichaComVida, FichasComVida } from './fichas'
import { salaOnde } from './sala'
import { acabouDeEstranhar, distanciaNoCone, type NivelDaCena, passoDaSuspeita, SUSPEITA_ZERO, type SuspeitaDeUm } from './suspeita'
import { type AvisosDaCena, MARCA_DURA_MS, type MarcaDaVida } from './tiro'
import type { Figurante } from './tipos'

/**
 * OS OLHOS NUMA CENA (R3.2): a cada tique, cada guarda com vida olha para cada ficha de jogador da cena e a suspeita
 * dele sobre ela anda um passo (`suspeita.ts`). Quando ela passa de 30, ele ESTRANHA: marca "?" (com a ficha como
 * causa), para e vira para ela por 2,5 s. O resto da máquina (vai ver a 60, flagra a 100, corre atrás) é de `guarda.ts` (R4.1), que lê `vendo`.
 *
 * O que entra no relógio de hoje: o cone com a linha livre (parede, porta fechada e o que tapa a visão cortam), o
 * caminho andado nos últimos 3 s, a gente em volta, a área proibida e a Atenção. O escuro entra no R5.1 (`escuros`:
 * sem luz do mapa, sem lanterna). "Ela vê o guarda" é a linha livre de volta, com o guarda à mostra para os
 * jogadores (não escondido, camada visível) e fora de sala secreta que não é a dela.
 *
 * Puro: quem chama é `stores/vidaStore.ts`, que guarda o caminho de cada jogador.
 */

/** O guarda que estranhou para e vira por isto (ms): o "Estranhou" do `DESENHO.md` §4. */
export const ESTRANHOU_MS = 2500
/** No meio de gente: tantos figurantes ou mais a menos de 1,6 casa, andando até 8 casas em 3 s (o protótipo). */
const GENTE_PERTO = { quantos: 3, casas: 1.6, ateCasasEm3s: 8 } as const

/** O andar de uma ficha de jogador: neste tique e nos últimos 3 s, em casas. */
export interface AndarDoJogador {
  andouCasas: number
  casasEm3s: number
}

export interface EntradaDosOlhos {
  map: MapData
  fichas: FichasComVida
  /** A suspeita de cada guarda (id da ficha) sobre cada ficha de jogador. */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  /** As fichas dos jogadores da sala nesta cena, com o andar de cada uma. */
  jogadores: ReadonlyMap<string, AndarDoJogador>
  figurantes: readonly Figurante[]
  agora: number
  dtMs: number
  avisos: AvisosDaCena
  /** R4.3: o nível da cena (Calmo, Atento, Caçada) multiplica a suspeita do guarda. Ausente: Calmo. */
  nivel?: NivelDaCena
  /** R5.1: as fichas de jogador no escuro sem luz própria (`escurosDaCena` de `furtividade.ts`): a suspeita leva o 0,3. Ausente: ninguém. */
  escuros?: ReadonlySet<string>
  /** R5: o passo do "estranha de novo" (`GUARDA.estranhaDeNovo*`) e o canto do olho (`GUARDA.cantoDoOlho*`). Ausente: os de fábrica. */
  ajuste?: AjusteDoGuarda
}

export interface OlhosNaCena {
  suspeitas: Map<string, ReadonlyMap<string, SuspeitaDeUm>>
  fichas: Map<string, FichaComVida>
  avisos: AvisosDaCena
  /** Os pares (guarda, ficha) que estranharam neste tique. */
  estranharam: Array<{ guarda: string; ficha: string }>
  /** R4.1: a que distância (casas) cada guarda vê cada ficha neste tique (no cone e com a linha livre). */
  vendo: Map<string, ReadonlyMap<string, number>>
}

export function olhosNaCena(e: EntradaDosOlhos): OlhosNaCena {
  const { map } = e
  const grid = map.grid
  // R4.2: o guarda parado pelo mestre não olha (congela com todos os prazos).
  const guardas = map.tokens.filter((t) => ehGuarda(t) && e.fichas.has(t.id) && e.fichas.get(t.id)?.parado === undefined && !estaCongelada(t))
  const jogadores = map.tokens.filter((t) => e.jogadores.has(t.id))
  const suspeitas = new Map<string, ReadonlyMap<string, SuspeitaDeUm>>()
  const fichas = new Map(e.fichas)
  const estranharam: OlhosNaCena['estranharam'] = []
  const vendo = new Map<string, ReadonlyMap<string, number>>()
  if (guardas.length === 0 || jogadores.length === 0 || grid <= 0) return { suspeitas, fichas, avisos: e.avisos, estranharam, vendo }
  const cena = vidaDaCenaCompleta(map.vidaDaCena)
  const proibidas = new Set(cena.proibidas)
  const aMostra = new Set(fichasNaCamadaDoJogador(map, guardas).filter((t) => t.hidden !== true).map((t) => t.id))
  const novas: MarcaDaVida[] = []
  for (const g of guardas) {
    const piso = pisoDe(g)
    const segmentos = segmentosDoPiso(map, piso)
    const linhaLivre = (a: Token, b: Token): boolean => !separadasPeloMorro(map, a, b) && !segmentos.some((s) => segmentsIntersect(a, b, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }))
    const estado = fichas.get(g.id)
    const ang = estado?.ang ?? 0
    const salaDoGuarda = salaOnde(map, g, piso)
    const guardaNaSecreta = salaDoGuarda !== null && map.regions.some((r) => r.id === salaDoGuarda && r.secret === true)
    const antes = e.suspeitas.get(g.id)
    const dele = new Map<string, SuspeitaDeUm>()
    const ve = new Map<string, number>()
    for (const j of jogadores) {
      if (pisoDe(j) !== piso) continue
      // R4.1: a ficha solta ou deixada passar tem folga: por 30 s ele não a estranha.
      if ((estado?.ignora?.[j.id] ?? 0) > e.agora) continue
      const andar = e.jogadores.get(j.id) ?? { andouCasas: 0, casasEm3s: 0 }
      const noCone = distanciaNoCone({ x: g.x / grid, y: g.y / grid }, ang, { x: j.x / grid, y: j.y / grid }, true)
      const dCasas = noCone !== null && linhaLivre(g, j) ? noCone : null
      if (dCasas !== null) ve.set(j.id, dCasas)
      const salaDela = salaOnde(map, j, piso)
      const naGente = andar.casasEm3s <= GENTE_PERTO.ateCasasEm3s && e.figurantes.filter((f) => Math.abs(f.x - j.x) < GENTE_PERTO.casas * grid && Math.abs(f.y - j.y) < GENTE_PERTO.casas * grid).length >= GENTE_PERTO.quantos
      const veOGuarda = aMostra.has(g.id) && (!guardaNaSecreta || salaDela === salaDoGuarda) && linhaLivre(j, g)
      const anterior = antes?.get(j.id) ?? SUSPEITA_ZERO
      let depois = passoDaSuspeita(anterior, {
        dCasas,
        andouCasas: andar.andouCasas,
        como: { casasEm3s: andar.casasEm3s, noEscuro: e.escuros?.has(j.id) === true, naGente, cantoDoOlho: cantoDoOlho(g, ang, j, dCasas, e.ajuste ?? GUARDA) },
        ajustes: { atencao: g.vida?.atencao ?? 'normal', arisco: estaArisco(e.ouvidos.get(g.id), e.agora), alerta: e.nivel ?? 'calmo' },
        estranha: cena.estranha,
        emAreaProibida: salaDela !== null && proibidas.has(salaDela),
        veOGuarda,
        dtMs: e.dtMs,
        agora: e.agora,
      })
      // R4.1: quem já está fora da rotina (corre, procura...) não para para estranhar; a cabeça dele é `guarda.ts`.
      const naRotina = estado?.guarda === undefined || estado.guarda.fase === 'volta'
      if (naRotina && acabouDeEstranhar(anterior, depois)) {
        // R5: ele estranha de novo quando a suspeita subir mais 20 (o `limiar` do protótipo), sem esperar baixar de 12.
        const { limiar: _antigo, ...semLimiar } = depois
        const limiar = estranhaDeNovoEm(depois.valor, e.ajuste ?? GUARDA)
        depois = { ...semLimiar, estranhou: true, ...(limiar === undefined ? {} : { limiar }) }
        estranharam.push({ guarda: g.id, ficha: j.id })
        novas.push({ tokenId: g.id, sinal: '?', ate: e.agora + MARCA_DURA_MS, causa: { tipo: 'ficha', tokenId: j.id } })
        const atual = fichas.get(g.id)
        // Quem já vai ver um barulho segue indo; os outros param e viram para ela.
        if (atual !== undefined && atual.vaiVer === undefined) fichas.set(g.id, { ...atual, esperaAte: Math.max(atual.esperaAte, e.agora + ESTRANHOU_MS), ang: Math.atan2(j.y - g.y, j.x - g.x) })
      }
      if (depois.valor > 0 || depois.estranhou) dele.set(j.id, depois)
    }
    if (dele.size > 0) suspeitas.set(g.id, dele)
    if (ve.size > 0) vendo.set(g.id, ve)
  }
  if (novas.length === 0) return { suspeitas, fichas, avisos: e.avisos, estranharam, vendo }
  const marcas = [...e.avisos.marcas.filter((m) => !novas.some((n) => n.tokenId === m.tokenId)), ...novas]
  return { suspeitas, fichas, avisos: { marcas, ondas: e.avisos.ondas }, estranharam, vendo }
}

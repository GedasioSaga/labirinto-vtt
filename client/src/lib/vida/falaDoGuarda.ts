import type { MapData } from '../../types/map'
import type { CausaDaFala, FalasDoGuarda, MomentoDaFala } from '../../types/mapa/vida'
import { tempoDeLeitura } from '../etapasDoNpc'
import type { FichaComVida, FichasComVida } from './fichas'
import { type AjusteDoGuarda, ehGuarda, type FaseDoGuarda, GUARDA } from './guarda'
import type { MarcaDaVida } from './tiro'

/**
 * O GUARDA FALA EM BALÃO (28/12/2026): quando estranha alguém ou vai ver um barulho, quando corre atrás e quando alcança. As
 * frases são do mestre, na ficha dele (`VidaDaFicha.falas`). Uma frase por vez: a nova troca a de antes, e a mesma só volta
 * depois de `GUARDA.falaDeNovoMs`. O balão é o de sempre (`Token.fala`) e some sozinho no tempo de ler.
 *
 * A fala segue a regra da marca "?" e "!": `Token.falaPor` diz a causa (a ficha que o guarda viu, ou quem ouviu o barulho que o
 * chamou), e o recorte só a entrega a quem vê essa ficha ou ouviu (`lib/nevoa/faseDasFichasELuzes.ts`). Senão o balão contaria
 * que há alguém ali.
 *
 * Puro: o que ele já disse mora na `FichaComVida` (da sessão), e quem roda e aplica é o relógio da vida (`stores/vidaStore.ts`).
 */

export const FALAS_DE_FABRICA: Readonly<Record<MomentoDaFala, string>> = {
  estranha: 'Quem está aí?',
  corre: 'Parado aí!',
  alcanca: 'Te peguei!',
}

/** O que a ficha com vida guarda da fala dela. */
export interface FalaDaFicha {
  /** A hora em que ele estava no último tique (`chaveDaHora`); `null` = nenhuma em que se fala. */
  readonly hora: string | null
  /** Até quando (ms do relógio dos NPCs) a frase fica no balão. Ausente: calado. */
  readonly ate?: number
  /** Quando ele disse a frase de cada hora (`chaveDaHora`) pela última vez (ms). */
  readonly ditas: Readonly<Record<string, number>>
}

/** O balão que muda numa ficha: a frase e a causa; `null` = cala. */
export interface MudancaDeFala {
  readonly tokenId: string
  readonly fala: { readonly texto: string; readonly por: CausaDaFala } | null
}

/** A hora em que o guarda fala e o que a causou. */
interface HoraDaFala {
  readonly momento: MomentoDaFala
  readonly por: CausaDaFala
}

const MOMENTO_DA_FASE: Readonly<Partial<Record<FaseDoGuarda, MomentoDaFala>>> = { estranhou: 'estranha', vaiVer: 'estranha', corre: 'corre', alcancou: 'alcanca' }
const CALADO: FalaDaFicha = { hora: null, ditas: {} }

/** A frase que vale nesta hora: a do mestre ou a de fábrica. Vazia: ele não fala. */
export function fraseDoGuarda(falas: FalasDoGuarda, momento: MomentoDaFala): string {
  return (falas[momento] ?? FALAS_DE_FABRICA[momento]).trim()
}

/**
 * A hora em que ele está. Na perseguição, a fase dela. Na rotina (ou voltando), o barulho que ele vai ver, enquanto a marca "?"
 * está no ar: é ela que diz quem ouviu. Quem só virou o rosto não fala: cada barulho tem uma voz só.
 */
function horaDaFala(tokenId: string, estado: FichaComVida, marcas: readonly MarcaDaVida[]): HoraDaFala | null {
  const { guarda } = estado
  if (guarda !== undefined && guarda.fase !== 'volta') {
    const momento = MOMENTO_DA_FASE[guarda.fase]
    return momento === undefined || guarda.alvo === undefined ? null : { momento, por: { tipo: 'ficha', tokenId: guarda.alvo } }
  }
  if (estado.vaiVer === undefined) return null
  const causa = marcas.find((m) => m.tokenId === tokenId)?.causa
  return causa?.tipo === 'barulho' ? { momento: 'estranha', por: causa } : null
}

/**
 * O nome da hora na memória dele. O barulho que nenhum jogador ouviu (o passo, o eco) tem um à parte: só o mestre lê essa
 * frase, e ela não pode gastar a dos jogadores.
 */
function chaveDaHora({ momento, por }: HoraDaFala): string {
  return por.tipo === 'barulho' && por.ouviram.length === 0 ? `${momento}:mestre` : momento
}

/**
 * Um tique das falas da cena, depois da cabeça dos guardas: o estado novo de quem mudou e os balões a trocar. Roda também sem
 * guarda na cena: o balão que ficou numa ficha (a cópia, o Ctrl+Z, o guarda que virou vendedor) é calado aqui.
 */
export function falasDosGuardas(e: { map: MapData; fichas: FichasComVida; marcas: readonly MarcaDaVida[]; agora: number; ajuste?: AjusteDoGuarda }): { fichas: Map<string, FichaComVida>; mudancas: MudancaDeFala[] } {
  const { agora } = e
  const ajuste = e.ajuste ?? GUARDA
  const fichas = new Map<string, FichaComVida>()
  const mudancas: MudancaDeFala[] = []
  for (const token of e.map.tokens) {
    const estado = e.fichas.get(token.id)
    const falas = ehGuarda(token) && token.vida?.falas?.ligada === true ? token.vida.falas : null
    const agoraEle = falas === null || estado === undefined ? null : horaDaFala(token.id, estado, e.marcas)
    const hora = agoraEle === null ? null : chaveDaHora(agoraEle)
    const antes = estado?.fala ?? CALADO
    const mudou = hora !== antes.hora
    if (estado !== undefined && falas !== null && mudou && hora !== null && agoraEle !== null) {
      const texto = fraseDoGuarda(falas, agoraEle.momento)
      const haPouco = [agoraEle.momento, hora].some((chave) => agora - (antes.ditas[chave] ?? Number.NEGATIVE_INFINITY) < ajuste.falaDeNovoMs)
      if (texto !== '' && !haPouco) {
        fichas.set(token.id, { ...estado, fala: { hora, ate: agora + tempoDeLeitura(texto), ditas: { ...antes.ditas, [hora]: agora } } })
        mudancas.push({ tokenId: token.id, fala: { texto, por: agoraEle.por } })
        continue
      }
    }
    const segue = falas !== null && antes.ate !== undefined && antes.ate > agora
    if (!segue && token.falaPor !== undefined) mudancas.push({ tokenId: token.id, fala: null })
    if (estado !== undefined && (mudou || (!segue && antes.ate !== undefined))) {
      fichas.set(token.id, { ...estado, fala: { hora, ditas: antes.ditas, ...(segue ? { ate: antes.ate } : {}) } })
    }
  }
  return { fichas, mudancas }
}

/** O mapa com os balões trocados; nada a trocar: o MESMO mapa. */
export function comFalas(map: MapData, mudancas: readonly MudancaDeFala[]): MapData {
  if (mudancas.length === 0) return map
  const porId = new Map(mudancas.map((m): [string, MudancaDeFala['fala']] => [m.tokenId, m.fala]))
  const tokens = map.tokens.map((token) => {
    const nova = porId.get(token.id)
    if (nova === undefined) return token
    const { fala: _antes, falaPor: _causa, ...calada } = token
    return nova === null ? calada : { ...calada, fala: nova.texto, falaPor: nova.por }
  })
  return { ...map, tokens }
}

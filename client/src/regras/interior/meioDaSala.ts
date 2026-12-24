import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { RetanguloGirado } from '../posicaoValida'
import { EPOCA_PADRAO, PADRAO_PADRAO, sorteioDaSemente, type QuantidadeDoInterior } from './arranjo'
import { chaoDa, cobertoPor, medir, pinta, TAPETE, type Ret } from './chaoDaSala'
import { semChegada } from './chegadaNaMalha'
import { contextoDaGrade, type PecaPosta } from './colocacao'
import { comOsConsertos, deixaCadeiraPerdida, mesasEmGrade, semEnxame } from './consertosDoMeio'
import type { GradeDaSala } from './gradeDaSala'
import { type CenaDoMeio, type GrupoDoMeio, grupoNaCena, RECEITAS_DO_MEIO, type ReceitaDoMeio } from './gruposDoMeio'
import { chaoAgora, dePe, lugaresNaParede, lugaresSoltos, type Lugar } from './lugarDoGrupo'
import { ehTampo } from './regua/comodos'

/*
 * O MEIO DA SALA (24/12/2026, item 17; o dono: "monte de objeto aleatório", tudo encostado e o meio nu): depois de a
 * arrumação estar de pé no mundo, a loja, a cozinha, a taverna e a sala de estar passam por dois passos. Primeiro os
 * consertos (`consertosDoMeio.ts`): o que ficou tapado, repetido, em grade ou virado para o nada. Depois o maior pedaço
 * vazio ganha um grupo que se lê sozinho (`gruposDoMeio.ts`), até o vazio e o chão coberto ficarem na medida da régua. O
 * grupo guarda passagem em volta, a frente das portas e dos móveis e a chegada a pé; sem lugar bom, a sala fica como
 * estava. Puro. Quem chama: `aplicar.ts` (`mobiliarSala`), então só o Mobiliar novo muda.
 */

/** O que se pode trocar. Ausente = o de fábrica. */
export interface AjusteDoMeio {
  readonly ligado?: boolean
  /** Os consertos do que a arrumação deixou errado; `false` = só os grupos. */
  readonly consertos?: boolean
  /** O corredor em volta do grupo solto, em casas (`medidas-e-folgas.md`, passagem de 0,75 m a 1 m, com a cadeira puxada). */
  readonly passagem?: number
  /** A parte do chão que pode ser um vazio só (0 a 1) e a que os móveis cobrem no mínimo. */
  readonly vazio?: number
  readonly ocupado?: number
}

export interface PedidoDoMeio {
  readonly modeloId: string
  readonly variante?: string
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly quantidade?: QuantidadeDoInterior
  readonly enfeites?: boolean
  /** O teto de peças da escolha: o meio não passa dele. */
  readonly teto?: number
  readonly semente: number
  /** Os objetos que já estavam na sala e ficam. */
  readonly fixos: readonly RetanguloGirado[]
  readonly ajuste?: AjusteDoMeio
}

const PASSAGEM = 0.75
/** Sem lugar com o corredor inteiro, o grupo tenta com esta parte dele (0,6 casa = 0,9 m). */
const APERTO = 0.8
/** A medida de cada modelo, um pouco melhor que a da régua (`regua/tabela.ts`: 0,35 e 0,2; a taverna 0,25 e 0,15). */
interface MedidaDoMeio {
  readonly vazio: number
  readonly ocupado: number
  /** O corredor em volta do grupo solto, quando não é a `PASSAGEM`. */
  readonly passagem?: number
  /** Só a partir de tantas casas; e sem os consertos, que são de sala de gente. */
  readonly desde?: number
}
const MEDIDA: Readonly<Record<string, MedidaDoMeio>> = {
  // Fileiras no meio só no depósito grande, com o corredor da mercadoria (`deposito.md`, DE-4); o de até 56 casas tem o meio livre.
  deposito: { vazio: 0.3, ocupado: 0.17, passagem: 1.1, desde: 56 },
  loja: { vazio: 0.33, ocupado: 0.17 }, cozinha: { vazio: 0.33, ocupado: 0.22 }, taverna: { vazio: 0.235, ocupado: 0.165 }, salaDeEstar: { vazio: 0.33, ocupado: 0.215 },
}
/** Quanto a quantidade aperta o vazio e enche o chão. */
const DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, { readonly vazio: number; readonly ocupado: number }>> = {
  pouca: { vazio: 1, ocupado: 1 }, media: { vazio: 0.92, ocupado: 1.08 }, cheia: { vazio: 0.78, ocupado: 1.3 },
}
/** O vazio de até tantas casas² é o giro do cômodo, por menor que ele seja (o 4x3 da régua). */
const GIRO_DO_COMODO = 11.5
/** O modelo que não se lê sem uma mesa ou uma bancada (`regua/comodos.ts`, os essenciais). */
const PEDE_TAMPO: ReadonlySet<string> = new Set(['cozinha', 'salaDeEstar'])
/** Afasta a sorte do meio da do arranjo, que parte da mesma vez. */
const SEMENTE_DO_MEIO = 0x17a5
/** Tentativas por sala (uma a cada tantas casas, e no mínimo estas); lugares conferidos no mundo por grupo, a tantas casas um do outro. */
const TENTATIVAS = 10
const CASAS_POR_TENTATIVA = 11
const LONGE_UM_DO_OUTRO = 0.6
const LUGARES_CONFERIDOS = 5

/** Os melhores lugares de um grupo, longe um do outro: cinco vizinhos do mesmo ponto falhariam pelo mesmo motivo. */
function espalhados(lugares: readonly Lugar[]): Lugar[] {
  const out: Lugar[] = []
  for (const l of [...lugares].sort((a, b) => a.nota - b.nota)) {
    if (out.length === LUGARES_CONFERIDOS) break
    if (out.every((q) => q.parede !== l.parede || Math.hypot(q.x - l.x, q.y - l.y) >= LONGE_UM_DO_OUTRO)) out.push(l)
  }
  return out
}

export function comOMeioDaSala(g: GradeDaSala, pecas: readonly PecaPosta[], o: PedidoDoMeio): PecaPosta[] {
  const receitas = RECEITAS_DO_MEIO[o.modeloId]
  const medida = MEDIDA[o.modeloId]
  const cx = contextoDaGrade(g)
  if (receitas === undefined || medida === undefined || g.dentro.reduce((n, d) => n + d, 0) < (medida.desde ?? 0) || cx === null || g.divisa !== undefined || o.ajuste?.ligado === false || pecas.length === 0) return [...pecas]
  const quanto = DA_QUANTIDADE[o.quantidade ?? 'media']
  const alvo = { vazio: (o.ajuste?.vazio ?? medida.vazio) * quanto.vazio, ocupado: (o.ajuste?.ocupado ?? medida.ocupado) * quanto.ocupado, giro: GIRO_DO_COMODO * quanto.vazio }
  const k = chaoDa(g)
  const sorte = sorteioDaSemente(o.semente * 7919 + SEMENTE_DO_MEIO)
  const epoca = o.epoca ?? EPOCA_PADRAO
  let atuais = o.ajuste?.consertos === false || medida.desde !== undefined ? [...pecas] : comOsConsertos(g, cx, k, pecas, { modeloId: o.modeloId, epoca, fixos: o.fixos, sorte })
  const cena: CenaDoMeio = {
    epoca, padrao: o.padrao ?? PADRAO_PADRAO, variante: o.variante ?? 'base', enfeites: o.enfeites !== false, sorte,
    quantas: (tipo) => atuais.filter((p) => p.tipo === tipo).length,
  }
  const vezes = new Map<ReceitaDoMeio, number>()
  /** O vazio em que nada coube: não volta a ser tentado, e o seguinte entra no lugar dele. */
  const semLugar: Ret[] = []
  let semParede = false
  const passagem = o.ajuste?.passagem ?? medida.passagem ?? PASSAGEM
  for (let n = 0; n < Math.max(TENTATIVAS, (g.colunas * g.linhas) / CASAS_POR_TENTATIVA); n += 1) {
    const em = cobertoPor(g, k, atuais, o.fixos)
    const m = medir(k, em)
    const querTampo = PEDE_TAMPO.has(o.modeloId) && !atuais.some((p) => ehTampo(p.tipo))
    if ((m.vazio <= alvo.vazio || m.casas <= alvo.giro) && m.ocupado >= alvo.ocupado && !querTampo) break
    for (const r of semLugar) pinta(k, em, r, TAPETE)
    const agora = semLugar.length === 0 ? m : medir(k, em)
    const chao = chaoAgora(k, em, agora)
    const antes = semChegada(g, k, atuais, o.fixos)
    const daVez = receitas.flatMap((r) => {
      const grupo = (vezes.get(r) ?? 0) < r.vezes ? grupoNaCena(r, cena) : null
      return grupo === null || atuais.length + grupo.pecas.length > (o.teto ?? Number.POSITIVE_INFINITY) || (querTampo && !grupo.pecas.some((p) => ehTampo(p.tipo))) ? [] : [{ r, grupo }]
    })
    /** Põe o melhor lugar que fica de pé, sem tirar a chegada de ninguém nem formar tabuleiro de mesas. */
    const poe = (lugaresDe: (grupo: GrupoDoMeio) => readonly Lugar[], quais: typeof daVez): boolean => {
      const lugares = quais.flatMap(({ r, grupo }) => espalhados(lugaresDe(grupo)).map((l) => ({ l, r }))).sort((a, b) => a.l.nota - b.l.nota)
      for (const { l, r } of lugares) {
        const novas = dePe(g, cx, atuais, o.fixos, l, sorte)
        if (novas === null) continue
        const todas = [...novas.filter((p) => ehMovelDoChao(p.tipo)), ...atuais, ...novas.filter((p) => !ehMovelDoChao(p.tipo))] // o tapete entra antes: quem vem depois é desenhado por cima
        if (semChegada(g, k, todas, o.fixos) > antes || mesasEmGrade(g, todas, novas) || deixaCadeiraPerdida(g, atuais, novas)) continue
        vezes.set(r, (vezes.get(r) ?? 0) + 1)
        atuais = todas
        return true
      }
      return false
    }
    const soltos = daVez.filter(({ grupo }) => grupo.naParede !== true)
    const naParede = daVez.filter(({ grupo }) => grupo.naParede === true)
    if ([passagem, passagem * APERTO].some((folga) => poe((grupo) => lugaresSoltos(chao, grupo, folga, sorte), soltos))) continue
    if (!semParede && poe((grupo) => lugaresNaParede(g, chao, grupo, sorte), naParede)) continue
    semParede = true
    if (agora.casas === 0) break
    semLugar.push(agora.onde)
  }
  return o.modeloId === 'loja' ? semEnxame(atuais) : atuais
}

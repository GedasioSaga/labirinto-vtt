import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { ehMovelDeImagem } from '../../../lib/mobilia/moveisDeImagem'
import { pintarMovel, type DesenhoDoMovel } from '../../../texturas/meioTermo/moveis/index'
import type { Prop, Region, Wall } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { meiaDoCorpo } from '../../posicaoValida'
import { desenhoDaPeca } from '../desenhoDasPecas'
import type { GradeDaSala } from '../gradeDaSala'
import type { PlantaAplicada } from './aplicarPlanta'
import type { PlantaGerada } from './gerador'
import { contornosDoComodo } from './salaDoComodo'

/*
 * AS FALTAS DA CASA DIVIDIDA, POR REGRA (24/12/2026, o conselho dos cômodos): a conta única em porcentagem dizia que a
 * casa estava boa com o tapete por cima da parede e o poço de pedra na casa moderna. Aqui cada defeito achado é uma regra
 * com o número dela, medido no desenho: a silhueta que a peça pinta (os pixels cheios, sem a sombra), e não a pegada. A
 * peça de imagem não se pinta no Node, e vai pela medida guardada em `desenhoDasPecas.ts`. A meta de toda regra é 0.
 */

export type RegraDoDesenho =
  | 'desenhoNaParede'
  | 'paredeNaPortaDaRua'
  | 'coisaDeMesaSemMesa'
  | 'pocoNaCidade'
  | 'ferroNoMedieval'
  | 'escrivaninhaNoJantar'
  | 'geladeiraNaDespensa'
  | 'fraseFalsa'

export interface FaltaDoDesenho {
  readonly regra: RegraDoDesenho
  readonly quem: string
}

export interface CasaDesenhada {
  /** A casa como vai ao mapa: as paredes de fora e as da planta. */
  readonly mapa: { readonly grid: number; readonly walls: readonly Wall[]; readonly regions: readonly Region[] }
  readonly grade: GradeDaSala
  readonly planta: PlantaGerada
  readonly aplicada: Pick<PlantaAplicada, 'moveis' | 'comodos' | 'paredes'>
  readonly epoca: Epoca
}

type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]

/** Até onde o desenho entra no corpo da parede sem se ver, em casas: o tapete, nada; o móvel, os pés e a quina dele (0,14 na estante, mais a linha fina). */
const NO_CORPO = { chao: 0.06, firme: 0.16 } as const
/** Da sombra para baixo não é desenho. */
const ALFA_CHEIO = 140
/** Metade do detalhe da tela: a conta é de beira, não de cor. */
const ESCALA = 0.5
/** A vela do pobre fica no chão de propósito, e a vara vai pendurada no teto (`acabamento/soltasNoChao.ts`). */
const SEM_MESA_DE_PROPOSITO: ReadonlySet<string> = new Set(['velaNoPires', 'varaDePendurar'])

/** O pedido de pintura da peça (`chaveDoMovel`, de `pixi/`): vem de quem chama, que as regras não importam a tela. */
export type PedidoDaPintura = (p: Prop, zoom: number, resolucao: number) => { readonly desenho: DesenhoDoMovel } | null

const silhuetas = new Map<string, Caixa | null>()

/** A caixa dos pixels cheios da pintura, em px do mundo a partir do centro da peça sem giro. */
function silhueta(p: Prop, pintura: PedidoDaPintura): Caixa | null {
  const pedido = pintura({ ...p, rotation: 0 }, 1, 1)
  if (pedido === null) return null
  // A semente só muda o veio, e a beira do desenho é a mesma: sem ela a mesma peça pinta uma vez.
  const chave = JSON.stringify({ ...pedido.desenho, semente: 0 })
  const guardada = silhuetas.get(chave)
  if (guardada !== undefined) return guardada
  const { limites, pixels } = pintarMovel(pedido.desenho, ESCALA)
  const largura = Math.round(limites.W)
  let [x0, y0, x1, y1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, -1, -1]
  for (let i = 0; i < pixels.length / 4; i += 1) {
    if (pixels[i * 4 + 3] < ALFA_CHEIO) continue
    const [x, y] = [i % largura, Math.floor(i / largura)]
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x + 1)
    y1 = Math.max(y1, y + 1)
  }
  const caixa: Caixa | null = x1 < 0 ? null : [limites.x0 + x0 / ESCALA, limites.y0 + y0 / ESCALA, limites.x0 + x1 / ESCALA, limites.y0 + y1 / ESCALA]
  silhuetas.set(chave, caixa)
  return caixa
}

/** A caixa do desenho no mundo, com o giro. */
function desenhoNoMundo(p: Prop, casa: number, pintura: PedidoDaPintura): Caixa | null {
  const giro = p.rotation ?? 0
  let local: Caixa | null
  let centro = { x: p.x, y: p.y }
  if (p.mobilia !== undefined && ehMovelDeImagem(p.mobilia)) {
    const d = desenhoDaPeca({ tipo: p.mobilia, x: p.x, y: p.y, largura: p.width, altura: p.height, giro }, casa)
    centro = { x: d.x, y: d.y }
    local = [-d.largura / 2, -d.altura / 2, d.largura / 2, d.altura / 2]
  } else local = silhueta(p, pintura)
  if (local === null) return null
  const a = (giro * Math.PI) / 180
  const [x0, y0, x1, y1] = local
  const cantos = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [centro.x + x * Math.cos(a) - y * Math.sin(a), centro.y + x * Math.sin(a) + y * Math.cos(a)])
  const [xs, ys] = [cantos.map((c) => c[0]), cantos.map((c) => c[1])]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** O corpo da parede reta, da espessura desenhada. */
function corpoDa(w: Wall, casa: number): Caixa {
  const meia = meiaDoCorpo(w, casa)
  const deitada = Math.abs(w.x1 - w.x2) > Math.abs(w.y1 - w.y2)
  const [mx, my] = deitada ? [0, meia] : [meia, 0]
  return [Math.min(w.x1, w.x2) - mx, Math.min(w.y1, w.y2) - my, Math.max(w.x1, w.x2) + mx, Math.max(w.y1, w.y2) + my]
}

const entra = (a: Caixa, b: Caixa): number => Math.min(a[2] - b[0], b[2] - a[0], a[3] - b[1], b[3] - a[1])

/** As pontas das paredes de dentro a menos de 1 casa do vão de uma porta de fora, na linha dela. */
function pontasNaPortaDaRua(casa: CasaDesenhada): number {
  const { grid, walls } = casa.mapa
  const daPlanta = new Set(casa.aplicada.paredes.map((w) => w.id))
  const portas = walls.filter((w) => w.door !== null && !daPlanta.has(w.id))
  return casa.aplicada.paredes.flatMap((w) => [[w.x1, w.y1], [w.x2, w.y2]]).filter(([x, y]) =>
    portas.some((d) => {
      const deitada = d.y1 === d.y2
      const [daLinha, ao, de, ate] = deitada ? [y - d.y1, x, Math.min(d.x1, d.x2), Math.max(d.x1, d.x2)] : [x - d.x1, y, Math.min(d.y1, d.y2), Math.max(d.y1, d.y2)]
      return Math.abs(daLinha) < grid / 3 && ao > de - grid + 1 && ao < ate + grid - 1
    }),
  ).length
}

/** A frase do cartão contra os contornos dos cômodos no mundo: quem ela diz na frente encosta na parede da rua, e o quarto que ela diz atrás, não. */
function fraseFalsa(casa: CasaDesenhada, frase: string): boolean {
  const { mapa, grade, planta, aplicada } = casa
  const sala = mapa.regions.find((r) => r.id === grade.salaId)
  const daPlanta = new Set(aplicada.paredes.map((w) => w.id))
  const rua = mapa.walls.find((w) => w.door !== null && !daPlanta.has(w.id))
  if (sala === undefined || rua === undefined) return true
  const naRua = planta.comodos.filter((_, k) => contornosDoComodo(sala, grade, planta, k).flat().some((p) => Math.abs(rua.y1 === rua.y2 ? p.y - rua.y1 : p.x - rua.x1) < 1)).map((c) => c.comodo.uso)
  const tem = (uso: string): boolean => planta.comodos.some((c) => c.comodo.uso === uso)
  const frente = frase.toLowerCase().split(' na frente')[0]
  const diz = [
    [/\bsala\b(?! de jantar)/.test(frente), naRua.includes('salaDeEstar')],
    [/cozinha/.test(frente), naRua.includes('cozinha')],
    [/quarto/.test(frente), naRua.includes('quarto')],
    [/quartos? atrás/.test(frase), tem('quarto') && !naRua.includes('quarto')],
    [/(?<!sem )corredor/.test(frase), tem('corredor')],
    [/quintal/.test(frase), tem('quintal')],
    [/quintal no fundo/.test(frase), tem('quintal') && !naRua.includes('quintal')],
  ]
  // "mais 2": a frase não diz todos os nomes, e o que falta não é mentira.
  const curta = /\bmais \d/.test(frente)
  return diz.some(([dito, real]) => dito !== real && !(curta && !dito))
}

/** As faltas da casa, uma por peça ou por ponta de parede. `frase` = a do cartão dela. */
export function faltasDaPlanta(casa: CasaDesenhada, frase: string, pintura: PedidoDaPintura): FaltaDoDesenho[] {
  const { mapa, planta, aplicada, epoca } = casa
  const { grid } = mapa
  const { moveis } = aplicada
  const corpos = mapa.walls.map((w) => corpoDa(w, grid))
  const usoDe = new Map(aplicada.comodos.flatMap((c) => c.moveis.map((id) => [id, planta.comodos[c.indice].comodo.uso] as const)))
  const saida: FaltaDoDesenho[] = []
  for (const p of moveis) {
    const tipo = p.mobilia ?? ''
    const uso = usoDe.get(p.id)
    const falta = (regra: RegraDoDesenho, quanto = ''): void => {
      saida.push({ regra, quem: `${tipo} (${uso ?? '?'})${quanto}` })
    }
    const desenho = desenhoNoMundo(p, grid, pintura)
    const tolera = (ehMovelDoChao(p.mobilia) ? NO_CORPO.chao : NO_CORPO.firme) * grid
    const fundo = desenho === null ? 0 : Math.max(...corpos.map((c) => entra(desenho, c)))
    if (fundo > tolera) falta('desenhoNaParede', ` ${(fundo / grid).toFixed(2)}`)
    const segura = (q: Prop): boolean =>
      q !== p && !ehMovelDoChao(q.mobilia) && !ehMovelDeCimaDaMesa(q.mobilia) && Math.hypot(q.x - p.x, q.y - p.y) <= Math.hypot(q.width, q.height) / 2
    if (ehMovelDeCimaDaMesa(p.mobilia) && !SEM_MESA_DE_PROPOSITO.has(tipo) && !moveis.some(segura)) falta('coisaDeMesaSemMesa')
    if (epoca === 'moderno' && tipo === 'poco') falta('pocoNaCidade')
    if (epoca === 'medieval' && /^fogao|^salamandra/.test(tipo)) falta('ferroNoMedieval')
    if (uso === 'jantar' && tipo === 'escrivaninha') falta('escrivaninhaNoJantar')
    if (uso === 'despensa' && /^geladeira/.test(tipo)) falta('geladeiraNaDespensa')
  }
  for (let n = pontasNaPortaDaRua(casa); n > 0; n -= 1) saida.push({ regra: 'paredeNaPortaDaRua', quem: 'parede' })
  if (fraseFalsa(casa, frase)) saida.push({ regra: 'fraseFalsa', quem: frase })
  return saida
}

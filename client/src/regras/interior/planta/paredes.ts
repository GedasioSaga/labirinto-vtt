import type { Region, RegionPoint, Wall } from '../../../types/map'
import { distanciaAoSegmento, doQuadroAoMundo, noQuadro, type GradeDaSala } from '../gradeDaSala'
import { ladosDoContorno, PAREDE_DO_CONTORNO, pontaNaParedeDeFora } from './encontroDasParedes'
import type { PlantaGerada } from './gerador'

/*
 * AS PAREDES DA PLANTA NO MUNDO (P5, §5 do plano): as arestas de parede da planta (na grade da casa) viram `Wall` de
 * verdade. As arestas seguidas na mesma linha, sem porta no meio, viram uma parede só (menos segmentos para a visão);
 * cada porta é uma parede própria com `door` (aberta ou fechada como a planta mandou, destrancada, `normal`), no molde
 * dos 3 pedaços colineares do `addDoorOnWall`. Toda parede leva `wallKind: 'interior'`, barra a luz e o passo, o piso
 * da casa, o estilo da casa (a parede mais comum dela, opção `estilo`) e a marca `planta` com a casa e a assinatura.
 * A que chega à beira da casa termina na parede de fora, nunca na última casa inteira (`encontroDasParedes.ts`).
 * A planta não usa `regionId` (§5): arrastar a divisória não move a casa.
 */

/** O estilo da parede da planta: o da casa (a parede mais comum dela) ou o padrão do mapa. */
export type EstiloDaParede = 'daCasa' | 'padrao'

type CampoDoEstilo = 'material' | 'feitio' | 'color' | 'thickness' | 'lineStyle'
const CAMPOS_DO_ESTILO: readonly CampoDoEstilo[] = ['material', 'feitio', 'color', 'thickness', 'lineStyle']

/** FNV-1a de 32 bits, em hexadecimal. */
function fnv1a(texto: string): string {
  let h = 0x811c9dc5
  for (let k = 0; k < texto.length; k += 1) {
    h ^= texto.charCodeAt(k)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

const arredondar = (v: number): string => (Math.round(v * 100) / 100).toFixed(2)

/**
 * A assinatura do que a planta pôs (§5): as pontas, a porta (presente e `kind`), as travas, o segredo, a chave, as
 * regras de estado, o lado que abre, o espiar, o oculto, a janela e o que barra. Não entram `door.open` (abrir a porta
 * no jogo não tira a parede da planta) nem o estilo (repintar também não).
 */
export function assinaturaDaParede(w: Wall): string {
  const d = w.door
  const partes = [
    arredondar(w.x1), arredondar(w.y1), arredondar(w.x2), arredondar(w.y2),
    d === null ? '-' : d.kind, d?.locked === true ? 'L' : '', d?.secret === true ? 'S' : '', d?.abreCom ?? '',
    d?.porEstado === undefined ? '' : JSON.stringify(d.porEstado), d?.opensFrom ?? '', d?.semEspiar === true ? 'E' : '',
    w.locked === true ? 'T' : '', w.hidden === true ? 'H' : '', w.janela === true ? 'J' : '', w.blocksLight ? 'l' : '', w.blocksMove ? 'm' : '',
  ]
  return fnv1a(partes.join('|'))
}

/**
 * As paredes de fora da casa: as vinculadas à sala; sem nenhuma, as soltas que correm no contorno dela, no mesmo piso
 * (24/12/2026: na casa feita só de paredes a parede de dentro saía um fio no meio das de tora).
 */
function paredesDeFora(walls: readonly Wall[], sala: Region, casa: number): Wall[] {
  const lisas = walls.filter((w) => w.door === null)
  const vinculadas = lisas.filter((w) => w.regionId === sala.id)
  if (vinculadas.length > 0) return vinculadas
  const lados = ladosDoContorno(sala.points)
  const noContorno = (x: number, y: number): boolean => lados.some((l) => distanciaAoSegmento({ x, y }, { x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }) <= PAREDE_DO_CONTORNO * casa)
  return lisas.filter((w) => (w.piso ?? 0) === (sala.piso ?? 0) && noContorno(w.x1, w.y1) && noContorno(w.x2, w.y2) && noContorno((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
}

/** O estilo mais comum das paredes de fora da casa, campo a campo; sem parede, nada. */
export function estiloDaCasa(walls: readonly Wall[], sala: Region, casa: number): Partial<Pick<Wall, CampoDoEstilo>> {
  const daCasa = paredesDeFora(walls, sala, casa)
  const contagem = new Map<string, { n: number; w: Wall }>()
  for (const w of daCasa) {
    const chave = JSON.stringify(CAMPOS_DO_ESTILO.map((c) => w[c] ?? null))
    const atual = contagem.get(chave)
    contagem.set(chave, { n: (atual?.n ?? 0) + 1, w })
  }
  let melhor: Wall | null = null
  let n = 0
  for (const v of contagem.values()) {
    if (v.n > n) {
      n = v.n
      melhor = v.w
    }
  }
  if (melhor === null) return {}
  const estilo: Partial<Pick<Wall, CampoDoEstilo>> = {}
  if (melhor.material !== undefined) estilo.material = melhor.material
  if (melhor.feitio !== undefined) estilo.feitio = melhor.feitio
  if (melhor.color !== undefined) estilo.color = melhor.color
  if (melhor.thickness !== undefined) estilo.thickness = melhor.thickness
  if (melhor.lineStyle !== undefined) estilo.lineStyle = melhor.lineStyle
  return estilo
}

/** Um trecho reto de arestas da grade: em pé (`linha` = a coluna da linha de parede) ou deitado (a linha da grade). */
interface Trecho {
  readonly emPe: boolean
  /** A coordenada fixa, em casas (a linha de parede). */
  readonly fixo: number
  /** De onde a onde corre, em casas. */
  readonly de: number
  readonly ate: number
}

/** O trecho de uma aresta da grade (chave de `arestaDaGrade`). */
function trechoDaAresta(colunas: number, chave: number): Trecho {
  const i = chave >> 1
  const c = i % colunas
  const l = Math.floor(i / colunas)
  return (chave & 1) === 0 ? { emPe: true, fixo: c + 1, de: l, ate: l + 1 } : { emPe: false, fixo: l + 1, de: c, ate: c + 1 }
}

/** As arestas seguidas na mesma linha viram um trecho só. */
function juntar(trechos: readonly Trecho[]): Trecho[] {
  const ordem = [...trechos].sort((a, b) => Number(a.emPe) - Number(b.emPe) || a.fixo - b.fixo || a.de - b.de)
  const saida: Trecho[] = []
  for (const t of ordem) {
    const ultimo = saida[saida.length - 1]
    if (ultimo !== undefined && ultimo.emPe === t.emPe && ultimo.fixo === t.fixo && ultimo.ate === t.de) saida[saida.length - 1] = { ...ultimo, ate: t.ate }
    else saida.push(t)
  }
  return saida
}

/** A linha de parede acaba na beira da casa: na `fila` seguinte ao fim do trecho, nenhum dos dois lados é da sala. */
function acabaNaBeira(g: GradeDaSala, t: Trecho, fila: number): boolean {
  const naSala = (coluna: number, linha: number): boolean => coluna >= 0 && linha >= 0 && coluna < g.colunas && linha < g.linhas && g.dentro[linha * g.colunas + coluna] === 1
  return t.emPe ? !naSala(t.fixo - 1, fila) && !naSala(t.fixo, fila) : !naSala(fila, t.fixo - 1) && !naSala(fila, t.fixo)
}

/**
 * As duas pontas do trecho no mundo. A que acaba na última casa inteira da casa vai até a parede de FORA (24/12/2026,
 * `encontroDasParedes.ts`): na casa de 12,66 casas de largura a parede parava na 12ª e sobrava uma fresta de 0,66.
 */
function pontasNoMundo(g: GradeDaSala, t: Trecho): { x1: number; y1: number; x2: number; y2: number } {
  const ponto = (k: number): RegionPoint => (t.emPe ? noQuadro(g, t.fixo, k) : noQuadro(g, k, t.fixo))
  const paraFora = (sentido: 1 | -1): RegionPoint => (t.emPe ? { x: 0, y: sentido } : { x: sentido, y: 0 })
  const a = acabaNaBeira(g, t, t.de - 1) ? pontaNaParedeDeFora(g, ponto(t.de), paraFora(-1)) : doQuadroAoMundo(g.quadro, ponto(t.de))
  const b = acabaNaBeira(g, t, t.ate) ? pontaNaParedeDeFora(g, ponto(t.ate), paraFora(1)) : doQuadroAoMundo(g.quadro, ponto(t.ate))
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

export interface ParedesDaPlanta {
  readonly paredes: readonly Wall[]
  /** O id da parede de cada porta da planta, na ordem de `PlantaGerada.portas`. */
  readonly portas: readonly string[]
}

/** As paredes da planta no mundo, com as portas, a marca e o estilo. `grade` é a da casa em que a planta foi gerada. */
export function paredesDaPlanta(g: GradeDaSala, planta: PlantaGerada, salaId: string, novoId: () => string, estilo: Partial<Pick<Wall, CampoDoEstilo>> = {}): ParedesDaPlanta {
  const comPorta = new Set(planta.portas.flatMap((p) => p.arestas))
  const base = (pontas: { x1: number; y1: number; x2: number; y2: number }, door: Wall['door']): Wall => {
    const w: Wall = {
      id: novoId(),
      ...pontas,
      blocksLight: true,
      blocksMove: true,
      door,
      wallKind: 'interior',
      ...estilo,
      ...(g.piso === 0 ? {} : { piso: g.piso }),
    }
    return { ...w, planta: { casa: salaId, assinatura: assinaturaDaParede(w) } }
  }
  const lisas = juntar(planta.paredes.filter((a) => !comPorta.has(a)).map((a) => trechoDaAresta(g.colunas, a)))
  const paredes = lisas.map((t) => base(pontasNoMundo(g, t), null))
  const portas: string[] = []
  for (const p of planta.portas) {
    const t = juntar(p.arestas.map((a) => trechoDaAresta(g.colunas, a)))[0]
    if (t === undefined) continue
    const w = base(pontasNoMundo(g, t), { open: p.aberta, locked: false, kind: 'normal' })
    paredes.push(w)
    portas.push(w.id)
  }
  return { paredes, portas }
}

/**
 * ONDE CADA ENFEITE FICA: chaminés, águas-furtadas, claraboias, cata-vento, torrinha e as coisas do terraço. O mestre diz só
 * quantos; o lugar sai da geometria, sempre o mesmo para a mesma sala, e gira com ela. Nenhum cobre outro nem sai da face em
 * que pousa. Puro: o pintor, a fumaça e a luz da noite leem a mesma lista.
 */
import { dentroDoPoligono } from '../../lib/telhado/aguas'
import { COISAS_DO_TERRACO, type CoisaDoTerraco, type TelhadoDaSala } from '../../types/mapa/telhados'
import { novaAmostraDoTelhado } from './amostra'
import { ehLaje } from './catalogo'
import { passoDoDente, TELHA_DO_DENTE } from './formas/perfil'
import type { TelhadoMontado } from './montar'
import { larguraDe } from './planta'

export interface PontoDoEnfeite {
  readonly x: number
  readonly y: number
}

/** Um enfeite deitado na face: o centro, para onde a face desce, a largura e o comprimento (no sentido da água). */
export interface PecaNoTelhado extends PontoDoEnfeite {
  readonly tipo: 'lucarna' | 'claraboia' | CoisaDoTerraco
  readonly dx: number
  readonly dy: number
  readonly larg: number
  readonly comp: number
}

export interface ChamineNoLugar extends PontoDoEnfeite {
  readonly lado: number
}

export interface EnfeitesNoTelhado {
  readonly chamines: readonly ChamineNoLugar[]
  readonly pecas: readonly PecaNoTelhado[]
  readonly cataVento: PontoDoEnfeite | null
  readonly torrinha: (PontoDoEnfeite & { readonly raio: number }) | null
  /** A ponta que fecha o cone, a pirâmide e o pagode. */
  readonly pontas: readonly PontoDoEnfeite[]
}

const LADO_DA_CHAMINE = { maior: 20, menor: 11 }
/** Tamanhos em casas do mapa, e o quanto cada um pode encolher para caber. */
const LUCARNA = { larg: 0.5, comp: 0.56 }
const CLARABOIA = { larg: 0.42, comp: 0.36 }
const ENCOLHE = [1, 0.8, 0.64]
/** Quanto da fundura da água o enfeite pode ocupar. */
const NA_FUNDURA = 0.66
const RAIO_DA_TORRINHA = 0.55
const COISAS: Readonly<Record<CoisaDoTerraco, { larg: number; comp: number; canto: readonly [number, number] }>> = {
  escada: { larg: 0.6, comp: 0.5, canto: [1, -1] },
  tanque: { larg: 0.5, comp: 0.5, canto: [-1, -1] },
  varal: { larg: 1.15, comp: 0.6, canto: [-1, 1] },
  horta: { larg: 0.95, comp: 0.5, canto: [1, 1] },
}

interface Ocupado extends PontoDoEnfeite {
  readonly raio: number
}

interface Obra {
  readonly t: TelhadoMontado
  readonly ocupados: Ocupado[]
}

const livre = (obra: Obra, x: number, y: number, raio: number): boolean => obra.ocupados.every((o) => Math.hypot(o.x - x, o.y - y) >= o.raio + raio + 2)

const AQUI = novaAmostraDoTelhado()

/** O retângulo cabe inteiro na mesma face, longe da emenda e da beira? */
function naMesmaFace(obra: Obra, x: number, y: number, dx: number, dy: number, larg: number, comp: number): boolean {
  const { t } = obra
  let face = -1
  let tipo = ''
  for (let j = 0; j <= 4; j += 1)
    for (let i = 0; i <= 4; i += 1) {
      const l = (i / 4 - 0.5) * (larg + 5)
      const c = (j / 4 - 0.5) * (comp + 5)
      const px = x - dy * l + dx * c
      const py = y + dx * l + dy * c
      if (!t.amostrar(px, py, AQUI) || AQUI.testeira !== Infinity || AQUI.ponta < t.beiral * 0.6 || (AQUI.tipo !== 'agua' && AQUI.tipo !== 'laje')) return false
      if (face < 0) {
        face = AQUI.face
        tipo = AQUI.tipo
      } else if (AQUI.face !== face || AQUI.tipo !== tipo) return false
    }
  return true
}

/** O lado de trás da sala e o da frente, na ordem em que os enfeites preferem as paredes. */
function paredesPorPreferencia({ geo, giro, grade }: TelhadoMontado, frentePrimeiro: boolean): number[] {
  const r = (giro * Math.PI) / 180
  const [fx, fy] = [-Math.sin(r), Math.cos(r)]
  const nota = (i: number) => {
    const frente = -geo.nx[i] * fx - geo.ny[i] * fy
    // As duas compridas (frente e fundo) antes das de lado; a de trás é a da chaminé, como sempre foi.
    return Math.round(Math.abs(frente) * 4) * 100 + Math.round((frentePrimeiro ? frente : -frente) * 4) * 10 + Math.min(9, geo.comprimento[i] / grade)
  }
  return Array.from({ length: geo.n }, (_, i) => i)
    .filter((i) => geo.comprimento[i] >= 0.6 * grade)
    .sort((a, b) => nota(b) - nota(a))
}

/** A fundura da água a partir de um ponto da parede: até a face trocar. */
function funduraAli({ amostrar, geo, raio }: TelhadoMontado, i: number, px: number, py: number): number {
  let face = -1
  let fundo = 0
  for (let h = 1; h < raio * 2 + 4; h += 1) {
    if (!amostrar(px + geo.nx[i] * h, py + geo.ny[i] * h, AQUI)) break
    // A mureta do terraço fica antes do piso.
    if (face < 0 && AQUI.tipo === 'parapeito') continue
    if (face < 0) {
      // A água tem de descer para esta parede: na ponta da casa, atrás da empena, ela desce para os lados.
      if (AQUI.tipo === 'empena' || (AQUI.tipo === 'agua' && -geo.nx[i] * AQUI.dx - geo.ny[i] * AQUI.dy < 0.7)) return 0
      face = AQUI.face
    } else if (AQUI.face !== face) break
    fundo = h
  }
  return fundo
}

function ocupar(obra: Obra, x: number, y: number, larg: number, comp: number): void {
  obra.ocupados.push({ x, y, raio: Math.hypot(larg, comp) / 2 })
}

/** Uma peneira de pontos dentro da sala, no eixo dela. */
function furosDaSala({ geo, planta }: TelhadoMontado): PontoDoEnfeite[] {
  const { caixa, cos, sen } = planta
  const FUROS = 14
  return Array.from({ length: FUROS * FUROS }, (_, k) => {
    const lx = caixa.x0 + ((caixa.x1 - caixa.x0) * ((k % FUROS) + 0.5)) / FUROS
    const ly = caixa.y0 + ((caixa.y1 - caixa.y0) * (Math.floor(k / FUROS) + 0.5)) / FUROS
    return { x: lx * cos - ly * sen, y: lx * sen + ly * cos }
  }).filter((p) => dentroDoPoligono(geo, p.x, p.y))
}

/**
 * O que a fila não achou: a água que não desce para parede nenhuma (borboleta, dentes de serra) e a sala redonda, de paredes
 * curtas. A peça olha para onde a água dali desce; a primeira procura a frente e a meia altura, as outras a distância.
 */
function naPeneira(obra: Obra, tipo: 'lucarna' | 'claraboia', faltam: number, medida: { larg: number; comp: number }, postas: PecaNoTelhado[]): void {
  if (faltam <= 0) return
  const { t } = obra
  const g = (t.giro * Math.PI) / 180
  const furos = furosDaSala(t).flatMap((p) => {
    if (!t.amostrar(p.x, p.y, AQUI) || (AQUI.tipo !== 'agua' && AQUI.tipo !== 'laje')) return []
    const [dx, dy] = AQUI.tipo === 'laje' ? [-Math.sin(g), Math.cos(g)] : [AQUI.dx, AQUI.dy]
    return [{ ...p, dx, dy, nota: 0.4 * dy - 1.4 * Math.abs(AQUI.z / Math.max(1, t.alturaMaxima) - 0.45) }]
  })
  for (let k = 0; k < faltam; k += 1) {
    const longe = (p: PontoDoEnfeite) => (postas.length === 0 ? 0 : Math.min(...postas.map((c) => Math.hypot(c.x - p.x, c.y - p.y))) / t.raio)
    const porNota = furos.map((p) => ({ p, nota: p.nota + 2 * longe(p) })).sort((a, b) => b.nota - a.nota)
    const lugar = ENCOLHE.flatMap((parte) => porNota.map(({ p }) => ({ p, larg: medida.larg * t.grade * parte, comp: medida.comp * t.grade * parte }))).find(
      ({ p, larg, comp }) => livre(obra, p.x, p.y, Math.hypot(larg, comp) / 2) && naMesmaFace(obra, p.x, p.y, p.dx, p.dy, larg, comp),
    )
    if (lugar === undefined) return
    const { p, larg, comp } = lugar
    postas.push({ tipo, x: p.x, y: p.y, dx: p.dx, dy: p.dy, larg, comp })
    ocupar(obra, p.x, p.y, larg, comp)
  }
}

/** Uma fila de peças iguais: metade na frente, metade atrás, e o que não couber vai para os lados. */
function emFila(obra: Obra, tipo: 'lucarna' | 'claraboia', quantas: number, medida: { larg: number; comp: number }, naAltura: number): PecaNoTelhado[] {
  const { t } = obra
  const { geo, grade } = t
  const saida: PecaNoTelhado[] = []
  const paredes = paredesPorPreferencia(t, true)
  for (let volta = 0; volta < 3 && saida.length < quantas; volta += 1) {
    for (const i of paredes) {
      const faltam = quantas - saida.length
      if (faltam <= 0) break
      const cabem = Math.max(1, Math.floor(geo.comprimento[i] / (1.15 * grade)))
      const aqui = Math.min(cabem, volta === 0 ? Math.max(1, Math.ceil(quantas / 2)) : faltam, faltam)
      for (let k = 0; k < aqui; k += 1) {
        // A segunda volta entra nos vãos da primeira.
        const f = volta === 0 ? (k + 0.5) / aqui : (k + 0.5 + 0.5 / (volta + 1)) / (aqui + 0.5)
        const px = geo.ax[i] + geo.dx[i] * f * geo.comprimento[i]
        const py = geo.ay[i] + geo.dy[i] * f * geo.comprimento[i]
        const fundura = funduraAli(t, i, px, py)
        for (const parte of ENCOLHE) {
          const larg = medida.larg * grade * parte
          const comp = Math.min(medida.comp * grade * parte, fundura * NA_FUNDURA)
          if (comp < 9) break
          const h = Math.max(comp / 2 + 3, naAltura * fundura)
          const [x, y] = [px + geo.nx[i] * h, py + geo.ny[i] * h]
          if (!livre(obra, x, y, Math.hypot(larg, comp) / 2) || !naMesmaFace(obra, x, y, -geo.nx[i], -geo.ny[i], larg, comp)) continue
          saida.push({ tipo, x, y, dx: -geo.nx[i], dy: -geo.ny[i], larg, comp })
          ocupar(obra, x, y, larg, comp)
          break
        }
      }
    }
  }
  naPeneira(obra, tipo, quantas - saida.length, medida, saida)
  return saida
}

/** As chaminés: a primeira na água de trás, perto da ponta, como a do telhado de fábrica; as outras, longe dela. */
function chamines(obra: Obra, quantas: number): ChamineNoLugar[] {
  const { t } = obra
  const { geo, planta } = t
  const saida: ChamineNoLugar[] = []
  const por = (x: number, y: number, fundura: number): boolean => {
    for (let lado = Math.min(LADO_DA_CHAMINE.maior, Math.max(LADO_DA_CHAMINE.menor, 0.4 * fundura)); lado >= LADO_DA_CHAMINE.menor; lado -= 2) {
      if (!livre(obra, x, y, lado * 0.8) || !naMesmaFace(obra, x, y, 0, 1, lado + 3, lado + 3)) continue
      saida.push({ x, y, lado })
      obra.ocupados.push({ x, y, raio: lado * 0.8 })
      return true
    }
    return false
  }
  for (const i of paredesPorPreferencia(t, false)) {
    if (saida.length > 0) break
    for (const f of geo.dx[i] >= 0 ? [0.74, 0.26, 0.5] : [0.26, 0.74, 0.5]) {
      const [px, py] = [geo.ax[i] + geo.dx[i] * f * geo.comprimento[i], geo.ay[i] + geo.dy[i] * f * geo.comprimento[i]]
      const fundura = funduraAli(t, i, px, py)
      if (fundura >= 2 * LADO_DA_CHAMINE.menor && por(px + geo.nx[i] * 0.54 * fundura, py + geo.ny[i] * 0.54 * fundura, fundura)) break
    }
  }
  // As outras (e a primeira, quando nenhuma parede serviu): numa peneira na sala, o lugar mais longe das que já estão.
  const furos = furosDaSala(t)
  while (saida.length < quantas) {
    const longe = (p: PontoDoEnfeite) => (saida.length === 0 ? -Math.hypot(p.x - planta.cx, p.y - planta.cy) : Math.min(...saida.map((c) => Math.hypot(c.x - p.x, c.y - p.y))))
    const pela = [...furos].sort((a, b) => longe(b) - longe(a))
    if (!pela.some((p) => por(p.x, p.y, t.raio))) break
  }
  return saida
}

/** O ponto mais alto, um pouco para o lado: em cima da cumeeira, e não no meio exato dela. */
function noAlto(obra: Obra, raio: number, noMeio: boolean): PontoDoEnfeite | null {
  const { t } = obra
  const { caixa, cos, sen } = t.planta
  const FUROS = 30
  let melhor: { x: number; y: number; nota: number } | null = null
  for (let j = 0; j <= FUROS; j += 1)
    for (let i = 0; i <= FUROS; i += 1) {
      const lx = caixa.x0 + ((caixa.x1 - caixa.x0) * i) / FUROS
      const ly = caixa.y0 + ((caixa.y1 - caixa.y0) * j) / FUROS
      const [x, y] = [lx * cos - ly * sen, lx * sen + ly * cos]
      if (!dentroDoPoligono(t.geo, x, y) || !t.amostrar(x, y, AQUI) || AQUI.ponta < t.beiral + 8 || !livre(obra, x, y, raio)) continue
      // A ponta procura o meio; o cata-vento, um terço da cumeeira.
      const longe = noMeio ? Math.hypot(x - t.planta.cx, y - t.planta.cy) / t.raio : Math.abs(i / FUROS - 0.28)
      const nota = AQUI.z / t.alturaMaxima - (noMeio ? 0.2 : 0.03) * longe
      if (melhor === null || nota > melhor.nota) melhor = { x, y, nota }
    }
  if (melhor === null) return null
  // Sobe a água até a cumeeira: a peneira para a até um furo dela.
  let { x, y } = melhor
  for (let passo = 6; passo > 0.2; passo /= 2)
    for (let k = 0; k < 4; k += 1) {
      if (!t.amostrar(x, y, AQUI)) break
      const [z, ux, uy] = [AQUI.z, x - AQUI.dx * passo, y - AQUI.dy * passo]
      if (!t.amostrar(ux, uy, AQUI) || AQUI.z <= z) break
      x = ux
      y = uy
    }
  return { x, y }
}

/** A torrinha no canto pedido da sala: 1 = de cima à esquerda, e segue o relógio. A quina para fora mais perto dele. */
function torrinhaNoCanto(t: TelhadoMontado, canto: number): (PontoDoEnfeite & { raio: number }) | null {
  const { geo, giro, grade, planta } = t
  const r = (giro * Math.PI) / 180
  const [sx, sy] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][canto - 1] ?? [-1, -1]
  const paraLa = { x: sx * Math.cos(r) - sy * Math.sin(r), y: sx * Math.sin(r) + sy * Math.cos(r) }
  let melhor = -1
  let nota = -Infinity
  for (let i = 0; i < geo.n; i += 1) {
    const n = geo.ax[i] * paraLa.x + geo.ay[i] * paraLa.y
    if (geo.concavo[i] === 0 && n > nota + 0.01) {
      melhor = i
      nota = n
    }
  }
  if (melhor < 0) return null
  const a = geo.anterior[melhor]
  const [bx, by] = [geo.nx[a] + geo.nx[melhor], geo.ny[a] + geo.ny[melhor]]
  const k = Math.hypot(bx, by) || 1
  const raio = Math.min(RAIO_DA_TORRINHA * grade, 0.42 * larguraDe(planta.asas[0]))
  return { x: geo.ax[melhor] + (bx / k) * raio * 0.3, y: geo.ay[melhor] + (by / k) * raio * 0.3, raio }
}

/** As coisas do terraço, uma em cada canto do braço mais largo; a que não cabe encolhe, e no fim não entra. */
function doTerraco(obra: Obra, sem: readonly CoisaDoTerraco[]): PecaNoTelhado[] {
  const { t } = obra
  const { planta, grade, giro } = t
  const { cos, sen } = planta
  const r = planta.asas[0]
  // O canto conta da frente da sala: o eixo da planta pode estar um quarto de volta para o lado.
  const g = (giro * Math.PI) / 180
  const [ex, ey] = [Math.cos(g) * cos + Math.sin(g) * sen, Math.sin(g) * cos - Math.cos(g) * sen]
  const deitado = Math.abs(ex) >= Math.abs(ey)
  const vira = deitado ? Math.sign(ex) || 1 : Math.sign(ey) || 1
  return COISAS_DO_TERRACO.filter((c) => !sem.includes(c)).flatMap((tipo) => {
    const { larg: l, comp: c, canto } = COISAS[tipo]
    for (const parte of ENCOLHE) {
      const [larg, comp] = [l * grade * parte, c * grade * parte]
      const margem = 13
      const [mx, my] = deitado ? [larg, comp] : [comp, larg]
      const [qx, qy] = deitado ? [canto[0] * vira, canto[1] * vira] : [-canto[1] * vira, canto[0] * vira]
      const lx = qx < 0 ? r.x0 + margem + mx / 2 : r.x1 - margem - mx / 2
      const ly = qy < 0 ? r.y0 + margem + my / 2 : r.y1 - margem - my / 2
      const [x, y] = [lx * cos - ly * sen, lx * sen + ly * cos]
      const [dx, dy] = [-Math.sin(g), Math.cos(g)]
      if (!livre(obra, x, y, Math.hypot(larg, comp) / 2.6) || !naMesmaFace(obra, x, y, dx, dy, larg, comp)) continue
      obra.ocupados.push({ x, y, raio: Math.hypot(larg, comp) / 2.6 })
      return [{ tipo, x, y, dx, dy, larg, comp }]
    }
    return []
  })
}

/** Todos os enfeites deste telhado, no lugar. `comChamine` = `RoomMeta.chamine`. */
export function enfeitesDoTelhado(t: TelhadoMontado, escolha: TelhadoDaSala, comChamine: boolean): EnfeitesNoTelhado {
  const obra: Obra = { t, ocupados: [] }
  const torrinha = escolha.torrinha === undefined ? null : torrinhaNoCanto(t, escolha.torrinha)
  if (torrinha !== null) obra.ocupados.push(torrinha)
  const pontuda = t.forma === 'cone' || t.forma === 'pagode' || t.forma === 'piramide' || t.forma === 'octogonal'
  const cimo = pontuda ? noAlto({ t, ocupados: [] }, 0, true) : null
  if (cimo !== null) obra.ocupados.push({ ...cimo, raio: 6 })
  const daChamine = comChamine ? chamines(obra, escolha.quantasChamines ?? 1) : []
  const pecas: PecaNoTelhado[] = []
  if (t.forma === 'terraco') pecas.push(...doTerraco(obra, escolha.semNoTerraco ?? []))
  if (escolha.lucarnas !== undefined && !ehLaje(t.forma)) pecas.push(...emFila(obra, 'lucarna', escolha.lucarnas, LUCARNA, 0.42))
  if (escolha.claraboias !== undefined && t.forma !== 'jardim') pecas.push(...emFila(obra, 'claraboia', escolha.claraboias, CLARABOIA, t.forma === 'terraco' ? 0.5 : 0.62))
  const cataVento = escolha.cataVento !== true ? null : (cimo ?? (torrinha !== null ? { x: torrinha.x, y: torrinha.y } : noAlto(obra, 5, false)))
  return { chamines: daChamine, pecas, cataVento, torrinha, pontas: cimo === null || cataVento === cimo ? [] : [cimo] }
}

/** Uma faixa de vidro dos dentes de serra, em quatro cantos no mapa: é o que acende à noite. */
export type FaixaDeVidro = readonly [PontoDoEnfeite, PontoDoEnfeite, PontoDoEnfeite, PontoDoEnfeite]

/** Os vidros dos dentes de serra, cortados onde a sala acaba. Outra forma: nenhum. */
export function vidrosDaSerra(t: TelhadoMontado): FaixaDeVidro[] {
  if (t.forma !== 'dentesDeSerra') return []
  const { caixa, cos, sen } = t.planta
  const paraX = t.descida.x * cos + t.descida.y * sen
  const paraY = t.descida.y * cos - t.descida.x * sen
  const noX = Math.abs(paraX) > Math.abs(paraY)
  const sentido = noX ? Math.sign(paraX) : Math.sign(paraY)
  const [c0, c1, l0, l1] = noX ? [caixa.x0, caixa.x1, caixa.y0, caixa.y1] : [caixa.y0, caixa.y1, caixa.x0, caixa.x1]
  const meia = (c1 - c0) / 2
  const meio = (c0 + c1) / 2
  const dente = passoDoDente(meia, t.grade)
  const noMapa = (c: number, l: number): PontoDoEnfeite => {
    const [lx, ly] = noX ? [c, l] : [l, c]
    return { x: lx * cos - ly * sen, y: lx * sen + ly * cos }
  }
  const saida: FaixaDeVidro[] = []
  for (let k = 0; k < Math.round((2 * meia) / dente); k += 1) {
    const em = (f: number) => meio + sentido * (meia - (k + f) * dente)
    const [de, ate] = [em(TELHA_DO_DENTE + 0.03), em(0.98)]
    const noFundo = em((TELHA_DO_DENTE + 1) / 2)
    let inicio: number | null = null
    for (let l = l0 + 1; l <= l1 + 1; l += 2) {
      const p = noMapa(noFundo, l)
      const dentro = l <= l1 - 1 && dentroDoPoligono(t.geo, p.x, p.y)
      if (dentro && inicio === null) inicio = l + 2
      if (!dentro && inicio !== null) {
        if (l - 4 > inicio) saida.push([noMapa(de, inicio), noMapa(ate, inicio), noMapa(ate, l - 4), noMapa(de, l - 4)])
        inicio = null
      }
    }
  }
  return saida
}

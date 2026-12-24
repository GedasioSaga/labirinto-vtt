import { describe, expect, it } from 'vitest'
import { computeVisibility } from '../../../lib/visibility'
import type { RegionPoint, Wall } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { sorteioDaSemente } from '../arranjo'
import { doMundoAoQuadro, doQuadroAoMundo, gradeDaSala, noQuadro, type GradeDaSala, type MapaDaGrade } from '../gradeDaSala'
import { retangulo, salaDeProva, type EstiloDaParedeDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { estadoDasParedes, fecharAsParedes, temFresta } from './fecharAsParedes'
import { candidatasDaCasa, type PlantaGerada } from './gerador'
import { paredesDaPlanta } from './paredes'
import { partesDasSementes } from './partesDoRobo.testkit'
import { programaDaCasa } from './programa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * AS PAREDES FECHAM (24/12/2026; o dono: "as paredes elas não fecham, fica sempre aberto"). A casa do mapa quase nunca
 * tem um número inteiro de casas: a planta parava na última casa inteira e o resto virava uma fresta à direita e
 * embaixo. A régua daqui não usa a conta do conserto: ponta solta é a que não encosta em nenhuma outra parede, e fresta
 * é o olho (o `computeVisibility` da jogadora) no meio de um cômodo de portas fechadas chegar a outro. O conferente
 * achou no mesmo dia: na casa que ENCOLHE o conserto sumia com a parede, e a divisória terminava no vão da porta da rua.
 */

const CASAS = 300
/** Quantas casas cada parte confere: a parte termina em menos de 5 minutos. */
const CASAS_POR_PARTE = 75
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const PAREDES: readonly (EstiloDaParedeDeProva | undefined)[] = [undefined, { material: 'tijolo', thickness: 'thin' }, { material: 'castelo', thickness: 'medium' }, { material: 'madeira', thickness: 'thick' }]
/** A ponta encosta noutra parede até esta distância, em px. */
const ENCOSTA = 0.5
/** O olho vê o corpo da própria parede: o ponto alcançado volta isto, em px, antes de perguntar de que cômodo é. */
const VOLTA_DO_RAIO = 4
/** Quanto a casa encolhe depois de dividida, em casas. */
const ENCOLHE = [0.3, 0.5, 0.6, 1, 1.7]
/** Menos que isto dentro da casa, em casas, a parede conta como da rua. */
const QUASE_TODA_NA_RUA = 0.05

interface CasaQuebrada {
  readonly nome: string
  readonly mapa: MapaDaGrade
  readonly grade: GradeDaSala
  readonly planta: PlantaGerada
  /** Em todas as candidatas: as pontas de parede da planta que caem no vão da porta da rua. */
  readonly noVao: number
  /** As paredes de fora, as mais as da planta. */
  readonly walls: readonly Wall[]
}

/** A casa sorteada: tamanho e lugar quebrados, a de cada 4 girada, a parede de fora de 4 grossuras. */
function casaQuebrada(k: number): CasaQuebrada | null {
  const s = sorteioDaSemente(24_122 + k * 101)
  const W = 7 + Math.floor(s() * 12) + (k % 7 === 0 ? 0 : 0.03 + s() * 0.94)
  const H = 7 + Math.floor(s() * 8) + (k % 11 === 0 ? 0 : 0.03 + s() * 0.94)
  const dx = s()
  const dy = s()
  const aresta = Math.floor(s() * 4)
  const comprimento = aresta % 2 === 0 ? W : H
  const giro = k % 4 === 3 ? 5 + s() * 80 : 0
  const casa = 1 + s() * (comprimento - 3)
  const pontos = retangulo(W, H).map((p) => ({ x: p.x + dx, y: p.y + dy }))
  const sala = salaDeProva({ nome: `${k}: ${W.toFixed(2)}x${H.toFixed(2)}`, pontos, portas: [{ aresta, casa }], giro }, PAREDES[k % PAREDES.length])
  const grade = gradeDaSala(sala.mapa, sala.salaId)
  const principal = grade === null ? undefined : portaPrincipal(grade)
  if (grade === null || principal === undefined) return null
  const lado = ladoDaPorta(grade, principal.ancora)
  const programa = programaDaCasa('familia', EPOCAS[k % 2], PADROES[k % 3], grade.dentro.reduce((n, v) => n + v, 0))
  if (lado === undefined || programa === null) return null
  const { candidatas } = candidatasDaCasa(grade, { entrada: { casa: principal.ancora, lado, ...arestasDasPortas(grade) }, programa, vez: 1 + (k % 5), estrategias: ['corredorReto'] })
  const planta = candidatas[0]
  if (planta === undefined) return null
  let n = 0
  const { paredes } = paredesDaPlanta(grade, planta, sala.salaId, () => `planta-${(n += 1)}`)
  const daRua = sala.mapa.walls.filter((w) => w.door !== null)
  const noVao = candidatas.reduce((soma, c) => soma + paredesDaPlanta(grade, c, sala.salaId, () => 'candidata').paredes.flatMap((w) => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]).filter((p) => daRua.some((d) => noVaoDe(p, d))).length, 0)
  return { nome: sala.nome, mapa: sala.mapa, grade, planta, noVao, walls: [...sala.mapa.walls, ...paredes] }
}

function distancia(p: RegionPoint, w: Wall): number {
  const dx = w.x2 - w.x1
  const dy = w.y2 - w.y1
  const t = Math.max(0, Math.min(1, ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(p.x - (w.x1 + t * dx), p.y - (w.y1 + t * dy))
}

/** O ponto está na porta, os dois batentes inclusive: a parede ali come a beirada do vão. */
const noVaoDe = (p: RegionPoint, porta: Wall): boolean => distancia(p, porta) <= ENCOSTA

/**
 * A casa que ENCOLHEU pela direita depois de dividida: só a parede que atravessa a de fora muda, e só na ponta da rua. A
 * que ficou inteira na rua, e a porta, ficam como estavam. Devolve quantas saíram diferentes disso.
 */
function erradasAoEncolher(casa: CasaQuebrada, quanto: number): number {
  const { lado } = casa.grade
  const direita = Math.max(...casa.mapa.regions[0].points.map((p) => p.x))
  const beira = direita - quanto * lado
  const aperta = (w: Wall): Wall => ({ ...w, x1: Math.min(w.x1, beira), x2: Math.min(w.x2, beira) })
  const menor: MapaDaGrade = {
    ...casa.mapa,
    regions: casa.mapa.regions.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p, x: Math.min(p.x, beira) })) })),
    walls: casa.walls.map((w) => (w.planta === undefined ? aperta(w) : w)).filter((w) => Math.hypot(w.x2 - w.x1, w.y2 - w.y1) > 1),
  }
  const depois = fecharAsParedes(menor, 'sala')
  let erradas = temFresta(depois, 'sala') ? 1 : 0
  const conta = { compridas: 0, naRua: 0 }
  for (const w of menor.walls) {
    if (w.planta === undefined) continue
    const agora = depois.walls.find((x) => x.id === w.id)
    const esquerda = Math.min(w.x1, w.x2)
    const passa = Math.max(w.x1, w.x2) > beira + 0.01 * lado
    const entra = esquerda < beira - QUASE_TODA_NA_RUA * lado
    const corta = passa && entra && w.door === null
    if (corta) conta.compridas += 1
    else if (passa) conta.naRua += 1
    const x = (v: number): number => (corta && v > beira ? beira : v)
    if (agora === undefined || Math.abs(agora.x1 - x(w.x1)) > ENCOSTA || Math.abs(agora.x2 - x(w.x2)) > ENCOSTA || agora.y1 !== w.y1 || agora.y2 !== w.y2) erradas += 1
  }
  const aviso = estadoDasParedes(menor, 'sala')
  return erradas + (aviso.compridas === conta.compridas && aviso.naRua === conta.naRua && aviso.curtas === 0 ? 0 : 1)
}

/** As pontas das paredes da planta que não encostam em nenhuma outra parede. */
function pontasSoltas(walls: readonly Wall[]): number {
  let soltas = 0
  for (const w of walls) {
    if (w.planta === undefined) continue
    for (const p of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
      if (!walls.some((o) => o !== w && distancia(p, o) <= ENCOSTA)) soltas += 1
    }
  }
  return soltas
}

/** Quantos cômodos o olho alcança de outro com todas as portas fechadas (a boca do corredor, sem parede, não conta). */
function frestas(casa: CasaQuebrada, walls: readonly Wall[]): number {
  const { grade: g, planta } = casa
  const donoDaCasa = new Map<number, number>()
  planta.comodos.forEach((c, k) => c.casas.forEach((i) => donoDaCasa.set(i, k)))
  // Os cômodos ligados por passagem sem parede são um lugar só para o olho.
  const grupo = planta.comodos.map((_, k) => k)
  const raiz = (k: number): number => (grupo[k] === k ? k : raiz(grupo[k]))
  const comParede = new Set([...planta.paredes, ...planta.portas.flatMap((p) => p.arestas)])
  for (const [i, k] of donoDaCasa) {
    for (const [vizinha, chave] of [[(i % g.colunas) + 1 < g.colunas ? i + 1 : -1, i * 2], [i + g.colunas, i * 2 + 1]] as const) {
      const outro = donoDaCasa.get(vizinha)
      if (outro !== undefined && outro !== k && !comParede.has(chave)) grupo[raiz(outro)] = raiz(k)
    }
  }
  /** O cômodo do ponto: a sobra depois da última casa inteira é do cômodo da beira. */
  const comodoEm = (p: RegionPoint): number | undefined => {
    const q = doMundoAoQuadro(g.quadro, p)
    const c = Math.max(0, Math.min(g.colunas - 1, Math.floor((q.x - g.quadro.origem.x) / g.lado)))
    const l = Math.max(0, Math.min(g.linhas - 1, Math.floor((q.y - g.quadro.origem.y) / g.lado)))
    return donoDaCasa.get(l * g.colunas + c)
  }
  const trechos = walls.map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 }))
  /** Os cômodos de fora que o olho alcança dali. */
  const alcancaDe = (k: number, olho: RegionPoint): Set<number> => {
    const visto = new Set<number>()
    for (const p of computeVisibility(olho, trechos, 40 * g.lado)) {
      const d = Math.hypot(p.x - olho.x, p.y - olho.y)
      if (d <= VOLTA_DO_RAIO) continue
      const t = (d - VOLTA_DO_RAIO) / d
      const outro = comodoEm({ x: olho.x + (p.x - olho.x) * t, y: olho.y + (p.y - olho.y) * t })
      if (outro !== undefined && raiz(outro) !== raiz(k)) visto.add(outro)
    }
    return visto
  }
  let n = 0
  planta.comodos.forEach((c, k) => {
    // Duas casas do cômodo como olho: a do meio e a última, a que fica junto da sobra.
    for (const i of [c.casas[Math.floor(c.casas.length / 2)], c.casas[c.casas.length - 1]]) {
      const olho = centroDaCasa(g, i)
      // Na casa girada, um raio mirado EXATO na emenda de duas paredes pode passar entre elas pelo arredondamento: some
      // com o olho 3 px ao lado. A fresta de verdade continua lá.
      const visto = alcancaDe(k, olho)
      for (const [x, y] of visto.size === 0 ? [] : [[3.1, 1.7], [-1.9, -2.7]]) {
        const deNovo = alcancaDe(k, { x: olho.x + x, y: olho.y + y })
        for (const outro of visto) if (!deNovo.has(outro)) visto.delete(outro)
      }
      n += visto.size
    }
  })
  return n
}

/** As duas paredes correm na mesma reta. */
const naReta = (a: Wall, b: Wall): boolean => {
  const n = Math.hypot(a.x2 - a.x1, a.y2 - a.y1)
  const fora = (x: number, y: number): number => Math.abs((x - a.x1) * (a.y2 - a.y1) - (y - a.y1) * (a.x2 - a.x1)) / n
  return Math.max(fora(b.x1, b.y1), fora(b.x2, b.y2)) <= ENCOSTA
}

const centroDaCasa = (g: GradeDaSala, i: number): RegionPoint => doQuadroAoMundo(g.quadro, noQuadro(g, (i % g.colunas) + 0.5, Math.floor(i / g.colunas) + 0.5))

describe('as paredes da planta fecham', () => {
  it.each(partesDasSementes(CASAS, CASAS_POR_PARTE))('casas de tamanho quebrado, $nome: nenhuma ponta solta, nenhuma fresta para o olho, e o conserto fecha a casa de antes', { timeout: 300_000 }, ({ de, ate }) => {
    const pedidas = ate - de + 1
    let casas = 0
    let quebradas = 0
    const nasce = { soltas: 0, frestas: 0, noVao: 0, casas: [] as string[] }
    const conserto = { semBotao: 0, soltas: 0, frestas: 0, mudouAInteira: 0, travada: 0, aumentada: 0, encolhida: 0, puxada: 0 }
    /** A porta de fora que anda para cima do fim de uma parede de dentro: o aviso diz, e na casa boa fica calado. */
    const naPorta = { postas: 0, caladas: 0, falsas: 0 }
    // Duas sementes por casa pedida: a casa pequena demais para dividir não conta.
    for (let k = (de - 1) * 2; casas < pedidas && k < ate * 2; k += 1) {
      const casa = casaQuebrada(k)
      if (casa === null) continue
      casas += 1
      const s = pontasSoltas(casa.walls)
      const f = frestas(casa, casa.walls)
      nasce.soltas += s
      nasce.frestas += f
      nasce.noVao += casa.noVao
      if (s + f > 0) nasce.casas.push(casa.nome)

      if (estadoDasParedes({ ...casa.mapa, walls: [...casa.walls] }, 'sala').naPorta > 0) naPorta.falsas += 1
      const rua = casa.mapa.walls.find((w) => w.door !== null)
      const batida = rua === undefined ? undefined : casa.walls.flatMap((w) => (w.planta === undefined || w.door !== null ? [] : [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }])).find((p) => casa.mapa.walls.some((w) => w.door === null && naReta(rua, w) && distancia(p, w) <= ENCOSTA && Math.min(Math.hypot(p.x - w.x1, p.y - w.y1), Math.hypot(p.x - w.x2, p.y - w.y2)) > casa.grade.lado))
      if (rua !== undefined && batida !== undefined) {
        naPorta.postas += 1
        const [dx, dy] = [batida.x - (rua.x1 + rua.x2) / 2, batida.y - (rua.y1 + rua.y2) / 2]
        const andou = casa.walls.map((w) => (w === rua ? { ...w, x1: w.x1 + dx, x2: w.x2 + dx, y1: w.y1 + dy, y2: w.y2 + dy } : w))
        if (estadoDasParedes({ ...casa.mapa, walls: andou }, 'sala').naPorta === 0) naPorta.caladas += 1
      }

      // A CASA DE ANTES: a mesma, com as pontas da sobra de volta à última casa inteira, como a planta punha até hoje.
      const { quadro } = casa.grade
      const fim = noQuadro(casa.grade, casa.grade.colunas, casa.grade.linhas)
      const naGrade = (x: number, y: number): RegionPoint => {
        const p = doMundoAoQuadro(quadro, { x, y })
        return doQuadroAoMundo(quadro, { x: Math.min(p.x, fim.x), y: Math.min(p.y, fim.y) })
      }
      const antes = casa.walls.map((w) => {
        if (w.planta === undefined) return w
        const a = naGrade(w.x1, w.y1)
        const b = naGrade(w.x2, w.y2)
        return { ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      })
      const mapa = { ...casa.mapa, walls: antes }
      const aberta = pontasSoltas(antes) > 0
      if (aberta) quebradas += 1
      if (temFresta(mapa, 'sala') !== aberta) conserto.semBotao += 1
      const fechada = fecharAsParedes(mapa, 'sala')
      if (!aberta && fechada !== mapa) conserto.mudouAInteira += 1
      conserto.soltas += pontasSoltas(fechada.walls)
      conserto.frestas += frestas(casa, fechada.walls)

      // A parede travada ou invisível é escolha do mestre: o botão não a estica.
      const presa = { ...mapa, walls: antes.map((w, n) => (w.planta === undefined ? w : { ...w, ...(n % 2 === 0 ? { locked: true } : { hidden: true }) })) }
      if (fecharAsParedes(presa, 'sala') !== presa) conserto.travada += 1

      // A casa que cresceu 2,3 casas para baixo depois de dividida: as paredes de dentro vão atrás.
      const baixo = Math.max(...casa.mapa.regions[0].points.map((p) => p.y))
      if (casa.grade.quadro.giro !== 0) continue
      const desce = <P extends { y: number }>(p: P): P => (Math.abs(p.y - baixo) < 0.01 ? { ...p, y: p.y + 2.3 * casa.grade.lado } : p)
      const maior = {
        ...casa.mapa,
        regions: casa.mapa.regions.map((r) => ({ ...r, points: r.points.map(desce) })),
        walls: casa.walls.map((w) => (w.planta !== undefined ? w : { ...w, y1: desce({ y: w.y1 }).y, y2: desce({ y: w.y2 }).y })),
      }
      conserto.aumentada += pontasSoltas(fecharAsParedes(maior, 'sala').walls)

      conserto.encolhida += erradasAoEncolher(casa, ENCOLHE[k % ENCOLHE.length])
      // A parede que o mestre puxou 1 casa para a rua volta à de fora, inteira.
      const direita = Math.max(...casa.mapa.regions[0].points.map((p) => p.x))
      const alvo = casa.walls.find((w) => w.planta !== undefined && w.door === null && Math.abs(w.x2 - direita) < 1 && w.x1 < w.x2 - casa.grade.lado / 2)
      if (alvo === undefined) continue
      const puxado = { ...casa.mapa, walls: casa.walls.map((w) => (w === alvo ? { ...w, x2: w.x2 + casa.grade.lado } : w)) }
      const voltou = fecharAsParedes(puxado, 'sala').walls.find((w) => w.id === alvo.id)
      if (voltou === undefined || Math.abs(voltou.x2 - alvo.x2) > ENCOSTA || voltou.x1 !== alvo.x1) conserto.puxada += 1
    }
    expect(casas).toBe(pedidas)
    expect(quebradas).toBeGreaterThan(pedidas * 0.8)
    expect(nasce).toEqual({ soltas: 0, frestas: 0, noVao: 0, casas: [] })
    expect(naPorta.postas).toBeGreaterThan(pedidas / 4)
    expect(naPorta).toEqual({ postas: naPorta.postas, caladas: 0, falsas: 0 })
    expect(conserto).toEqual({ semBotao: 0, soltas: 0, frestas: 0, mudouAInteira: 0, travada: 0, aumentada: 0, encolhida: 0, puxada: 0 })
  })
})

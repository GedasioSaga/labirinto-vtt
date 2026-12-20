/**
 * A GENTE NA CASA PLANEJADA (Cidade viva, parte 5, P5). A Casa de família de 18x12 e de 31x15 com a 1ª planta aplicada
 * (paredes de verdade, portas e móveis, `regras/interior/planta/casaPlanejada.fixture.ts`), 8 figurantes com o Senta
 * ligado e o passo de verdade (`passoDaGente`, a cada 400 ms) por 120 s de jogo. Só lê `lib/vida/`. Confere, no molde
 * do robô do sentar (`senta.robo.test.ts`):
 * - ninguém preso: a reserva de assento acaba em até 30 s e o levantar em até 1 s;
 * - ninguém dentro de parede: o figurante nunca fica a menos de 0,1 casa de uma parede sem porta;
 * - alguém senta nos primeiros 30 s em pelo menos 95% das casas.
 * Com as portas como a planta pôs (quartos e banheiro fechados), a gente nasce só onde se chega da porta da frente e
 * reserva só o assento que alcança (`regras/vida/alcanceDaSala.ts`); a porta que fecha no meio do jogo não tira
 * ninguém do lugar (o 2º caso).
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Wall } from '../../../types/map'
import { SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import { SEM_OCUPACAO, type OcupacaoDosAssentos } from '../../../regras/vida/assentos'
import { doMundoAoQuadro } from '../../../regras/interior/gradeDaSala'
import { casaPlanejada } from '../../../regras/interior/planta/casaPlanejada.fixture'
import { distanciaAoTraco } from '../../caminhamento/malha'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { alcanceDaCena, assentosDaCena, trechoDe } from '../assentosDaCena'
import { type Figurante, PASSO_DA_GENTE_MS, type Ponto } from '../tipos'
import { passoDaGente } from './passo'

const SEMENTES = 20
const FIGURANTES = 8
const META_S = 30
const JOGO_S = 120
const RESERVA_MAXIMA_MS = 30_000
const LEVANTAR_MAXIMO_MS = 1_000
const LONGE_DA_PAREDE_CASAS = 0.1
const ALGUEM_SENTA = 0.95
/** Presos por porta fechada: eram 34 em 40 casas (P5, 18/12/2026); a gente agora sabe de porta fechada. */
const PRESOS_PELA_PORTA_FECHADA_ATE = 0
/**
 * A catraca da CADEIRA CERCADA (P5, 18/12/2026: 1; só pode baixar). Em 20/12/2026 eram 4 e 3: nenhum cercado, todos
 * a caminho de um assento perto em linha reta e a 35 casas a pé, do outro lado de uma parede (mais de 30 s andando). A
 * escolha passou a sortear entre os 3 mais perto A PÉ (`senta.aPe.test.ts`) e deu 0 nos 3 casos.
 */
const PRESOS_DA_CADEIRA_CERCADA_ATE = 0
/** Casas de mapa além da casa (a sala de prova começa em 3, 2). */
const FOLGA_DO_MAPA = 5

/** O preso pela porta fechada e o da cadeira cercada trazem estes textos na falha. */
const PRESO_PELA_PORTA = 'preso pela porta fechada'
const PRESO_NA_CADEIRA_CERCADA = 'preso (cadeira cercada)'

/**
 * Que preso é este, pela regra do alcance (`regras/vida/alcanceDaSala.ts`): a chegada fora do trecho de onde ele está
 * (ou trecho que não se sabe) é a PORTA FECHADA; a chegada no trecho dele, que o passo não alcança, é a CADEIRA CERCADA
 * pelos móveis. O nome do cômodo na falha não decide: o corredor "de porta fechada" tem a porta fechada de outro cômodo.
 */
function tipoDoPreso(map: MapData, salaId: string, onde: Ponto, chegada: Ponto): string {
  const trecho = trechoDe(alcanceDaCena(map, salaId), onde)
  return trecho === undefined || !trecho(chegada) ? PRESO_PELA_PORTA : PRESO_NA_CADEIRA_CERCADA
}

interface Contas {
  casas: number
  comAlguemSentado: number
  sentaram: number
  figurantes: number
  falhas: string[]
}

function rodar(nome: string, W: number, H: number, semente: number, c: Contas, abrirAsPortas: boolean): void {
  const casa = casaPlanejada(nome, W, H, { aresta: 2, casa: Math.floor(W / 2) }, semente % 2 === 0 ? 'medieval' : 'moderno', 'medio', semente)
  if (casa === null) {
    c.falhas.push(`${nome} semente ${semente}: sem planta`)
    return
  }
  const G = casa.mapa.grid
  const salaId = casa.grade.salaId
  const map: MapData = {
    ...createEmptyMap('m', 'Vila', W + FOLGA_DO_MAPA, H + FOLGA_DO_MAPA, G),
    ...casa.mapa,
    walls: casa.mapa.walls.map((w) => (abrirAsPortas && w.planta !== undefined && w.door !== null ? { ...w, door: { ...w.door, open: true } } : w)),
    gente: [{ id: 'g', sala: salaId, quantidade: FIGURANTES, senta: { ...SENTA_LIGADO } }],
  }
  const paredes: Wall[] = map.walls.filter((w) => w.blocksMove && w.door === null)
  const motor = motorImediato()
  const sorte = mulberry32(semente)
  let figurantes: readonly Figurante[] = []
  let proximoId = 1
  let ocupacao: OcupacaoDosAssentos = SEM_OCUPACAO
  const vistos = new Set<number>()
  const sentaram = new Set<number>()
  const reservaDesde = new Map<number, { chave: string; desde: number }>()
  const levantaDesde = new Map<number, number>()
  const jaFalhou = new Set<string>()
  const falhar = (msg: string): void => {
    if (jaFalhou.has(msg)) return
    jaFalhou.add(msg)
    c.falhas.push(`${nome} semente ${semente}: ${msg}`)
  }
  // O cômodo de cada móvel da planta, para dizer onde está o assento de quem ficou preso.
  const usoDoMovel = new Map<string, string>()
  for (const cm of casa.aplicada.comodos) for (const id of cm.moveis) usoDoMovel.set(id, casa.planta.comodos[cm.indice].comodo.uso)
  const portaDoComodo = (chave: string): string => {
    const uso = usoDoMovel.get(chave.split('#')[0]) ?? '?'
    const k = casa.planta.comodos.findIndex((cm) => cm.comodo.uso === uso)
    const fechada = casa.planta.portas.some((p) => p.comodos.includes(k) && !p.aberta)
    return `${uso}${fechada ? ', porta fechada' : ''}`
  }
  const g = casa.grade
  const ondeEsta = (x: number, y: number): string => {
    const q = doMundoAoQuadro(g.quadro, { x, y })
    const i = Math.floor((q.y - g.quadro.origem.y) / g.lado) * g.colunas + Math.floor((q.x - g.quadro.origem.x) / g.lado)
    const cm = casa.planta.comodos.find((k) => k.casas.includes(i))
    const fechada = cm !== undefined && casa.planta.portas.some((p) => p.comodos.includes(casa.planta.comodos.indexOf(cm)) && !p.aberta)
    return `${cm?.comodo.uso ?? 'fora'}${fechada ? ' de porta fechada' : ''}`
  }
  for (let agora = PASSO_DA_GENTE_MS; agora <= JOGO_S * 1000; agora += PASSO_DA_GENTE_MS) {
    const passo = passoDaGente({ sceneId: 'c', map, figurantes, proximoId, agora, dtMs: agora === PASSO_DA_GENTE_MS ? 0 : PASSO_DA_GENTE_MS, sorte, motor, assentos: { daSala: (s) => assentosDaCena(map, s), ocupacao } })
    figurantes = passo.figurantes
    proximoId = passo.proximoId
    ocupacao = passo.ocupacao
    for (const f of figurantes) {
      vistos.add(f.id)
      const s = f.sentadoEm
      if (s === undefined || s.fase !== 'sentado') {
        const perto = paredes.find((w) => distanciaAoTraco(f.x, f.y, w.x1, w.y1, w.x2, w.y2) < LONGE_DA_PAREDE_CASAS * G)
        if (perto !== undefined && s === undefined) falhar(`${f.id} dentro da parede ${perto.id}`)
      }
      if (s === undefined) {
        reservaDesde.delete(f.id)
        levantaDesde.delete(f.id)
        continue
      }
      if (s.fase === 'indo') {
        const r = reservaDesde.get(f.id)
        if (r === undefined || r.chave !== s.chave) reservaDesde.set(f.id, { chave: s.chave, desde: agora })
        else if (agora - r.desde > RESERVA_MAXIMA_MS) falhar(`${f.id} ${tipoDoPreso(map, salaId, f, s.chegada)} a caminho de ${s.chave} (${portaDoComodo(s.chave)}), parado no ${ondeEsta(f.x, f.y)}`)
      } else reservaDesde.delete(f.id)
      if (s.fase === 'levanta') {
        const desde = levantaDesde.get(f.id) ?? agora
        levantaDesde.set(f.id, desde)
        if (agora - desde > LEVANTAR_MAXIMO_MS) falhar(`${f.id} não consegue levantar de ${s.chave}`)
      } else levantaDesde.delete(f.id)
      if (s.fase === 'sentado' && agora <= META_S * 1000) sentaram.add(f.id)
    }
  }
  c.casas += 1
  c.figurantes += vistos.size
  c.sentaram += sentaram.size
  if (sentaram.size > 0) c.comAlguemSentado += 1
}

/** O 2º caso: as portas da planta abertas até `FECHA_EM_S`, depois todas fechadas com a gente andando. */
const SEMENTES_DO_FECHAR = 10
const FECHA_EM_S = 30
const DEPOIS_DE_FECHAR_S = 60
/** O maior pulo de um tique (casas): a fuga a 4 casas/s mais o empurrão; acima disso é teleporte. */
const PULO_MAXIMO_CASAS = 2.5

interface ContasDoFechar {
  casas: number
  /** Quem estava fora do pedaço da porta da frente quando as portas fecharam (ficou num cômodo fechado). */
  fechadosDentro: number
  /** Destinos novos escolhidos depois de fechar. */
  destinos: number
  falhas: string[]
}

/** As portas da planta abertas ou fechadas (a da frente, da sala de prova, não é da planta e fica como veio). */
function comAsPortasDaPlanta(walls: readonly Wall[], aberta: boolean): Wall[] {
  return walls.map((w) => (w.planta !== undefined && w.door !== null ? { ...w, door: { ...w.door, open: aberta } } : w))
}

/** O lado de `p` em relação à reta de `a` a `b`: -1, 0 ou 1. */
const ladoDa = (a: Ponto, b: Ponto, p: Ponto): number => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))

/** O passo de `de` a `para` passa de um lado ao outro da parede (encostar na linha não conta). */
function atravessa(de: Ponto, para: Ponto, w: Wall): boolean {
  const c = { x: w.x1, y: w.y1 }
  const d = { x: w.x2, y: w.y2 }
  return ladoDa(c, d, de) * ladoDa(c, d, para) < 0 && ladoDa(de, para, c) * ladoDa(de, para, d) < 0
}

function rodarFechando(nome: string, W: number, H: number, semente: number, c: ContasDoFechar): void {
  const casa = casaPlanejada(nome, W, H, { aresta: 2, casa: Math.floor(W / 2) }, semente % 2 === 0 ? 'medieval' : 'moderno', 'medio', semente)
  if (casa === null) {
    c.falhas.push(`${nome} semente ${semente}: sem planta`)
    return
  }
  const G = casa.mapa.grid
  const salaId = casa.grade.salaId
  let map: MapData = {
    ...createEmptyMap('m', 'Vila', W + FOLGA_DO_MAPA, H + FOLGA_DO_MAPA, G),
    ...casa.mapa,
    walls: comAsPortasDaPlanta(casa.mapa.walls, true),
    gente: [{ id: 'g', sala: salaId, quantidade: FIGURANTES, senta: { ...SENTA_LIGADO } }],
  }
  const fechadas = comAsPortasDaPlanta(casa.mapa.walls, false)
  const barreiras = fechadas.filter((w) => (w.door === null ? w.blocksMove : !w.door.open))
  const motor = motorImediato()
  const sorte = mulberry32(semente)
  let figurantes: readonly Figurante[] = []
  let proximoId = 1
  let ocupacao: OcupacaoDosAssentos = SEM_OCUPACAO
  const ondeEstava = new Map<number, Ponto>()
  const alvoDe = new Map<number, string>()
  const reservaDesde = new Map<number, { chave: string; desde: number }>()
  const falhar = (msg: string): void => {
    const linha = `${nome} semente ${semente}: ${msg}`
    if (!c.falhas.includes(linha)) c.falhas.push(linha)
  }
  for (let agora = PASSO_DA_GENTE_MS; agora <= (FECHA_EM_S + DEPOIS_DE_FECHAR_S) * 1000; agora += PASSO_DA_GENTE_MS) {
    const fechou = agora > FECHA_EM_S * 1000
    if (fechou && map.walls !== fechadas) {
      map = { ...map, walls: fechadas }
      const alcance = alcanceDaCena(map, salaId)
      for (const f of figurantes) {
        const onde = f.sentadoEm === undefined || f.sentadoEm.fase === 'indo' ? f : f.sentadoEm.chegada
        if (alcance !== null && !alcance.chega(onde)) c.fechadosDentro += 1
      }
    }
    const passo = passoDaGente({ sceneId: 'c', map, figurantes, proximoId, agora, dtMs: agora === PASSO_DA_GENTE_MS ? 0 : PASSO_DA_GENTE_MS, sorte, motor, assentos: { daSala: (s) => assentosDaCena(map, s), ocupacao } })
    figurantes = passo.figurantes
    proximoId = passo.proximoId
    ocupacao = passo.ocupacao
    const alcance = alcanceDaCena(map, salaId)
    for (const f of figurantes) {
      const de = ondeEstava.get(f.id)
      ondeEstava.set(f.id, { x: f.x, y: f.y })
      const alvo = f.alvo === null ? '' : `${f.alvo.x},${f.alvo.y}`
      const alvoNovo = alvo !== '' && alvo !== alvoDe.get(f.id)
      alvoDe.set(f.id, alvo)
      if (!fechou) continue
      if (de !== undefined) {
        if (Math.hypot(f.x - de.x, f.y - de.y) > PULO_MAXIMO_CASAS * G) falhar(`${f.id} pulou ${(Math.hypot(f.x - de.x, f.y - de.y) / G).toFixed(1)} casas num tique`)
        const cruzada = barreiras.find((w) => atravessa(de, f, w))
        if (cruzada !== undefined) falhar(`${f.id} atravessou ${cruzada.door === null ? 'a parede' : 'a porta fechada'} ${cruzada.id}`)
      }
      if (alvoNovo && f.alvo !== null) {
        c.destinos += 1
        const trecho = trechoDe(alcance, f)
        if (trecho !== undefined && !trecho(f.alvo)) falhar(`${f.id} escolheu destino fora do trecho que alcança`)
      }
      const s = f.sentadoEm
      if (s === undefined || s.fase !== 'indo') {
        reservaDesde.delete(f.id)
        continue
      }
      const r = reservaDesde.get(f.id)
      if (r === undefined || r.chave !== s.chave) reservaDesde.set(f.id, { chave: s.chave, desde: agora })
      else if (agora - r.desde > RESERVA_MAXIMA_MS) falhar(`${f.id} ${tipoDoPreso(map, salaId, f, s.chegada)} a caminho de ${s.chave}`)
    }
  }
  c.casas += 1
}

describe('lib/vida/gente: a gente de fundo na casa planejada (Cidade viva, parte 5, P5)', () => {
  it(`${SEMENTES} casas de 18x12 e de 31x15 com a planta: ninguém preso nem na parede; alguém senta em 30 s`, () => {
    const novas = (): Contas => ({ casas: 0, comAlguemSentado: 0, sentaram: 0, figurantes: 0, falhas: [] })
    const comoVeio = novas()
    const abertas = novas()
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      for (const [nome, W, H] of [['18x12', 18, 12], ['31x15', 31, 15]] as const) {
        rodar(nome, W, H, semente, comoVeio, false)
        rodar(nome, W, H, semente, abertas, true)
      }
    }
    const parte = (c: Contas): number => (c.casas === 0 ? 0 : c.comAlguemSentado / c.casas)
    const linha = (rotulo: string, c: Contas): string => `[gente na planta, ${rotulo}] ${c.casas} casas: alguém sentou em ${META_S} s em ${c.comAlguemSentado} (${(parte(c) * 100).toFixed(0)}%); ${c.sentaram}/${c.figurantes} figurantes sentaram; falhas ${c.falhas.length}`
    console.info([linha('portas como a planta pôs', comoVeio), ...comoVeio.falhas.slice(0, 3), linha('portas abertas', abertas), ...abertas.falhas.slice(0, 3)].join('\n'))
    // Com as portas como a planta pôs, a área é a casa inteira, mas ninguém nasce no quarto de porta fechada nem reserva
    // assento do outro lado dela: nenhum preso por porta fechada (eram 34).
    const pelaPorta = comoVeio.falhas.filter((f) => f.includes(PRESO_PELA_PORTA))
    expect(pelaPorta.length, pelaPorta.join('\n')).toBeLessThanOrEqual(PRESOS_PELA_PORTA_FECHADA_ATE)
    expect(comoVeio.falhas.length - pelaPorta.length, comoVeio.falhas.join('\n')).toBeLessThanOrEqual(PRESOS_DA_CADEIRA_CERCADA_ATE)
    expect(parte(comoVeio)).toBeGreaterThanOrEqual(ALGUEM_SENTA)
    // Com as portas abertas sobra a cadeira cercada (do arranjo dos móveis, outro dono).
    expect(abertas.falhas.length, abertas.falhas.join('\n')).toBeLessThanOrEqual(PRESOS_DA_CADEIRA_CERCADA_ATE)
    expect(parte(abertas)).toBeGreaterThanOrEqual(ALGUEM_SENTA)
  }, 600_000)

  it(`${SEMENTES_DO_FECHAR} casas de cada tamanho: as portas fecham com a gente dentro; ninguém pula nem atravessa, todo destino novo é alcançável`, () => {
    const c: ContasDoFechar = { casas: 0, fechadosDentro: 0, destinos: 0, falhas: [] }
    for (let semente = 1; semente <= SEMENTES_DO_FECHAR; semente += 1) {
      // `as const` só fixa a tupla [nome, W, H] (não é conversão de tipo), como no 1º caso.
      for (const [nome, W, H] of [['18x12', 18, 12], ['31x15', 31, 15]] as const) rodarFechando(nome, W, H, semente, c)
    }
    console.info([`[gente na planta, portas fecham aos ${FECHA_EM_S} s] ${c.casas} casas: ${c.fechadosDentro} ficaram num cômodo fechado; ${c.destinos} destinos novos depois; falhas ${c.falhas.length}`, ...c.falhas.slice(0, 3)].join('\n'))
    // O caso tem de acontecer: alguém estava num cômodo quando a porta dele fechou.
    expect(c.fechadosDentro).toBeGreaterThan(0)
    expect(c.destinos).toBeGreaterThan(0)
    const cercadas = c.falhas.filter((f) => f.includes(PRESO_NA_CADEIRA_CERCADA))
    expect(c.falhas.filter((f) => !cercadas.includes(f)), c.falhas.join('\n')).toEqual([])
    expect(cercadas.length, cercadas.join('\n')).toBeLessThanOrEqual(PRESOS_DA_CADEIRA_CERCADA_ATE)
  }, 600_000)
})

/**
 * O ROBÔ DO SENTAR (Cidade viva, parte 1, C3). 200 sementes, cada uma com uma taverna mobiliada pelo Mobiliar
 * (`mobiliarSala`, modelo Taverna, a vez = a semente), 24 figurantes com o Senta ligado (os números de fábrica) e o passo
 * de verdade (`passoDaGente`, a gente a cada 400 ms, o motor dos NPCs), por 60 s de jogo. A cada passo confere:
 * - ninguém em assento já ocupado (nem reservado por outro), e a ocupação que sai bate com os figurantes;
 * - ninguém sentado dentro de parede (a menos de 0,1 casa dela, ou com parede entre a chegada e o lugar) ou de móvel
 *   (outro que não a própria peça e a mesa que ela olha);
 * - ninguém preso: a reserva acaba em até 30 s, o levantar em até 1 s, e quem levantou sai da chegada em até 20 s;
 * - quem senta olha para a mesa (o olhar bate na pegada dela a até 2 casas) quando o assento tem mesa.
 * Meta (nos primeiros 30 s): pelo menos 60% dos figurantes ficam sentados em algum momento. Imprime os números.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Wall } from '../../../types/map'
import { SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import type { LinhaDoDia } from '../../../types/mapa/diaDaFicha'
import { type Assento, SEM_OCUPACAO, type OcupacaoDosAssentos } from '../../../regras/vida/assentos'
import { mobiliarSala } from '../../../regras/interior/aplicar'
import { distanciaAoTraco } from '../../caminhamento/malha'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { segmentsIntersect } from '../../collision'
import { mulberry32 } from '../../dados3d/acaso'
import { ehMovelDoChao } from '../../doMobilia/catalogo'
import { createEmptyMap } from '../../mapFactory'
import { ficha, parede, porta, sala } from '../../perigoPlanta.fixture'
import { assentosDaCena } from '../assentosDaCena'
import { comFichasMovidas, type FichaComVida, passoDasFichasComVida } from '../fichas'
import { type Figurante, PASSO_DA_GENTE_MS, virar } from '../tipos'
import { passoDaGente } from './passo'
import { comFichasSentadas } from './senta'

const G = 50
const SEMENTES = 200
const META_S = 30
const JOGO_S = 60
const RESERVA_MAXIMA_MS = 30_000
const LEVANTAR_MAXIMO_MS = 1_000
const SAIR_DA_CHEGADA_MS = 20_000
const LONGE_DA_PAREDE_CASAS = 0.1

/** A taverna de 14x10 casas, com a porta embaixo (casas 6 a 7), mobiliada pelo Mobiliar na vez `semente`. */
function taverna(semente: number): MapData {
  const W = 14 * G
  const H = 10 * G
  const base: MapData = {
    ...createEmptyMap('m', 'Vila', 16, 12, G),
    regions: [sala('taverna', 'Taverna', 0, 0, W, H)],
    walls: [parede('cima', 0, 0, W, 0), parede('dir', W, 0, W, H), parede('baixo1', W, H, 7 * G, H), parede('porta', 7 * G, H, 6 * G, H, porta(false)), parede('baixo2', 6 * G, H, 0, H), parede('esq', 0, H, 0, 0)],
  }
  let n = 0
  const mobiliada = mobiliarSala(base, { salaId: 'taverna', modeloId: 'taverna', modo: 'trocar', vez: semente }, () => `m${(n += 1)}`).map
  return { ...mobiliada, gente: [{ id: 'g', sala: 'taverna', quantidade: 24, senta: { ...SENTA_LIGADO } }] }
}

/** O ponto `p` está na pegada da peça (o retângulo girado, menos `folga` px de cada lado). */
function naPeca(prop: Prop, p: { x: number; y: number }, folga: number): boolean {
  const r = ((prop.rotation ?? 0) * Math.PI) / 180
  const dx = p.x - prop.x
  const dy = p.y - prop.y
  const u = dx * Math.cos(r) + dy * Math.sin(r)
  const v = -dx * Math.sin(r) + dy * Math.cos(r)
  return Math.abs(u) < prop.width / 2 - folga && Math.abs(v) < prop.height / 2 - folga
}

/** O olhar sai de `p` em `ang` e entra na pegada da mesa (com 1 px de folga) a até 2 casas. */
function olhaPara(mesa: Prop, p: { x: number; y: number }, ang: number): boolean {
  for (let d = 0; d <= 2 * G; d += G / 20) if (naPeca(mesa, { x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d }, -1)) return true
  return false
}

interface Contas {
  figurantes: number
  sentaram: number
  sentadosVistos: number
  comMesa: number
  olhamAMesa: number
  /** Quem andou até a chegada e sentou (não nasceu sentado), e quem levantou e saiu do lugar. */
  andaramESentaram: number
  levantaram: number
  falhas: string[]
}

function rodar(semente: number, c: Contas): void {
  const map = taverna(semente)
  const assentos = assentosDaCena(map, 'taverna')
  const porChave = new Map<string, Assento>(assentos.map((a) => [a.chave, a]))
  const porId = new Map(map.props.map((p) => [p.id, p]))
  const paredes: Wall[] = map.walls.filter((w) => w.blocksMove && w.door === null)
  const moveis = map.props.filter((p) => p.mobilia !== undefined && !ehMovelDoChao(p.mobilia))
  const motor = motorImediato()
  const sorte = mulberry32(semente)
  let figurantes: readonly Figurante[] = []
  let proximoId = 1
  let ocupacao: OcupacaoDosAssentos = SEM_OCUPACAO
  const vistos = new Set<number>()
  const sentaram = new Set<number>()
  const reservaDesde = new Map<number, { chave: string; desde: number }>()
  const levantaDesde = new Map<number, number>()
  const saiuDaCadeira = new Map<number, { x: number; y: number; em: number }>()
  const foramAndando = new Set<number>()
  const falhar = (msg: string): void => {
    if (c.falhas.length < 20) c.falhas.push(`semente ${semente}: ${msg}`)
  }
  for (let agora = PASSO_DA_GENTE_MS; agora <= JOGO_S * 1000; agora += PASSO_DA_GENTE_MS) {
    const passo = passoDaGente({ sceneId: 'c', map, figurantes, proximoId, agora, dtMs: agora === PASSO_DA_GENTE_MS ? 0 : PASSO_DA_GENTE_MS, sorte, motor, assentos: { daSala: (s) => assentosDaCena(map, s), ocupacao } })
    figurantes = passo.figurantes
    proximoId = passo.proximoId
    ocupacao = passo.ocupacao
    const dono = new Map<string, number>()
    for (const f of figurantes) {
      if (agora <= META_S * 1000) vistos.add(f.id)
      const s = f.sentadoEm
      if (s === undefined) {
        reservaDesde.delete(f.id)
        levantaDesde.delete(f.id)
        continue
      }
      // Ninguém em assento já ocupado, e a ocupação bate com quem tem o assento.
      if (dono.has(s.chave)) falhar(`${f.id} e ${dono.get(s.chave)} no mesmo assento ${s.chave}`)
      dono.set(s.chave, f.id)
      const ocupante = ocupacao.get(s.chave)
      if (ocupante === undefined || ocupante.tipo !== 'figurante' || ocupante.id !== f.id) falhar(`a ocupação de ${s.chave} não diz ${f.id}`)
      const assento = porChave.get(s.chave)
      if (assento === undefined) {
        falhar(`${f.id} num assento que não existe (${s.chave})`)
        continue
      }
      if (s.fase === 'senta') foramAndando.add(f.id)
      if (s.fase === 'indo') {
        const r = reservaDesde.get(f.id)
        if (r === undefined || r.chave !== s.chave) reservaDesde.set(f.id, { chave: s.chave, desde: agora })
        else if (agora - r.desde > RESERVA_MAXIMA_MS) falhar(`${f.id} preso a caminho de ${s.chave}`)
      } else reservaDesde.delete(f.id)
      if (s.fase === 'levanta') {
        const desde = levantaDesde.get(f.id) ?? agora
        levantaDesde.set(f.id, desde)
        if (agora - desde > LEVANTAR_MAXIMO_MS) falhar(`${f.id} não consegue levantar de ${s.chave}`)
      } else levantaDesde.delete(f.id)
      if (s.fase !== 'sentado') continue
      if (agora <= META_S * 1000) sentaram.add(f.id)
      if (foramAndando.delete(f.id)) c.andaramESentaram += 1
      saiuDaCadeira.set(f.id, { x: s.chegada.x, y: s.chegada.y, em: Number.POSITIVE_INFINITY })
      c.sentadosVistos += 1
      // Dentro de parede: perto demais dela, ou com parede entre a chegada e o lugar.
      if (paredes.some((w) => distanciaAoTraco(f.x, f.y, w.x1, w.y1, w.x2, w.y2) < LONGE_DA_PAREDE_CASAS * G || segmentsIntersect(s.chegada, s.ponto, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })))
        falhar(`${f.id} sentado dentro de parede em ${s.chave}`)
      // Dentro de móvel: de outro que não a própria peça e a mesa que ela olha.
      const dentro = moveis.find((m) => m.id !== assento.objeto && m.id !== assento.mesa && naPeca(m, f, 1))
      if (dentro !== undefined) falhar(`${f.id} sentado dentro de ${dentro.mobilia ?? dentro.id} em ${s.chave}`)
      if (Math.abs(virar(f.ang, assento.olha)) > 0.05) falhar(`${f.id} não olha para onde o assento olha`)
      if (assento.mesa !== undefined) {
        c.comMesa += 1
        const mesa = porId.get(assento.mesa)
        if (mesa !== undefined && olhaPara(mesa, f, f.ang)) c.olhamAMesa += 1
        else falhar(`${f.id} em ${s.chave} não olha para a mesa ${assento.mesa}`)
      }
    }
    // Quem levantou sai da chegada.
    for (const f of figurantes) {
      const saida = saiuDaCadeira.get(f.id)
      if (saida === undefined || f.sentadoEm !== undefined) continue
      if (saida.em === Number.POSITIVE_INFINITY) {
        saida.em = agora
        c.levantaram += 1
      }
      if (Math.hypot(f.x - saida.x, f.y - saida.y) > 0.3 * G) saiuDaCadeira.delete(f.id)
      else if (agora - saida.em > SAIR_DA_CHEGADA_MS) {
        falhar(`${f.id} preso na chegada depois de levantar`)
        saiuDaCadeira.delete(f.id)
      }
    }
    for (const [chave, q] of ocupacao) if (q.tipo === 'figurante' && dono.get(chave) !== q.id) falhar(`a ocupação guarda ${chave} para ${q.id}, que não está nele`)
  }
  c.figurantes += vistos.size
  c.sentaram += sentaram.size
}

describe('lib/vida/gente/senta: o robô do sentar (Cidade viva, C3)', () => {
  it('200 tavernas do Mobiliar: ninguém divide assento, senta em parede ou móvel, fica preso; olha a mesa; 60% sentam em 30 s', () => {
    const c: Contas = { figurantes: 0, sentaram: 0, sentadosVistos: 0, comMesa: 0, olhamAMesa: 0, andaramESentaram: 0, levantaram: 0, falhas: [] }
    for (let semente = 1; semente <= SEMENTES; semente += 1) rodar(semente, c)
    const parte = c.figurantes === 0 ? 0 : c.sentaram / c.figurantes
    // O número que o relatório leva (o robô imprime, como o da travessia).
    console.info(`[robô do sentar] ${SEMENTES} sementes: ${c.sentaram}/${c.figurantes} figurantes sentaram em ${META_S} s (${(parte * 100).toFixed(1)}%); ${c.olhamAMesa}/${c.comMesa} olhares sentados à mesa; ${c.andaramESentaram} andaram e sentaram; ${c.levantaram} levantaram; falhas ${c.falhas.length}`)
    expect(c.falhas).toEqual([])
    // O caminho inteiro roda (não só quem nasce sentado): andar até a chegada, deslizar, sentar, levantar e sair.
    expect(c.andaramESentaram).toBeGreaterThan(SEMENTES)
    expect(c.levantaram).toBeGreaterThan(SEMENTES)
    expect(parte).toBeGreaterThanOrEqual(0.6)
  }, 900_000)
})

/**
 * C5: a ficha com vida cujo dia aponta para a mesa senta no assento livre dela, e tem a prioridade. Todos os assentos
 * da mesa começam com um figurante sentado; ela anda da porta, toma um, senta olhando a mesa, e quem estava ali levanta.
 */
describe('lib/vida/fichas: a ficha com vida senta à mesa do dia dela (Cidade viva, C5)', () => {
  it('ela toma o assento do figurante, senta olhando a mesa, e ninguém mais fica naquele lugar', () => {
    const base = taverna(1)
    // A folga do motor para a ficha de uma casa (`folgaDaParede`), o corpo que `fichas.ts` pede.
    const corpoDaFicha = 0.4
    const daMesa = assentosDaCena(base, 'taverna', corpoDaFicha).filter((a) => a.mesa !== undefined)
    const mesaId = daMesa[0]?.mesa
    if (mesaId === undefined) throw new Error('a taverna da semente 1 sem assento de mesa para a ficha')
    const lugaresDaMesa = assentosDaCena(base, 'taverna').filter((a) => a.mesa === mesaId)
    const sentados: Figurante[] = lugaresDaMesa.map((a, i) => ({ id: i + 1, area: 'g', x: a.ponto.x, y: a.ponto.y, ang: a.olha, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 600_000, desisteEm: 0, sentadoEm: { chave: a.chave, ponto: a.ponto, chegada: a.chegada, olha: a.olha, ficaMs: 600_000, fase: 'sentado', desde: 0 } }))
    const linha: LinhaDoDia = { faz: 'conversa', onde: { t: 'movel', id: mesaId, x: Math.round(daMesa[0]?.chegada.x ?? 0), y: Math.round(daMesa[0]?.chegada.y ?? 0) } }
    const dona = ficha('dona', 6.5 * G, 9 * G)
    let map: MapData = { ...base, gente: [{ id: 'g', sala: 'taverna', quantidade: sentados.length, senta: { ...SENTA_LIGADO, quantos: 100 } }], tokens: [{ ...dona, vida: { sala: 'taverna', jeito: 'morador', dia: { dia: linha, tarde: linha, noite: linha } } }] }
    const motor = motorImediato()
    const sorte = mulberry32(5)
    let fichas: ReadonlyMap<string, FichaComVida> = new Map()
    let figurantes: readonly Figurante[] = sentados
    let ocupacao: OcupacaoDosAssentos = new Map(sentados.flatMap((f) => (f.sentadoEm === undefined ? [] : [[f.sentadoEm.chave, { tipo: 'figurante', id: f.id }]])))
    for (let agora = PASSO_DA_GENTE_MS; agora <= 30_000; agora += PASSO_DA_GENTE_MS) {
      const tique = passoDasFichasComVida({ sceneId: 'c', map, fichas, agora, dtMs: PASSO_DA_GENTE_MS, sorte, motor, paradas: new Set(), assentos: (s, corpo) => assentosDaCena(map, s, corpo) })
      fichas = tique.fichas
      map = comFichasMovidas(map, tique.movimentos)
      const seguradas: Array<readonly [string, string]> = []
      for (const [id, f] of fichas) if (f.assento !== undefined) seguradas.push([f.assento.chave, id])
      const passo = passoDaGente({ sceneId: 'c', map, figurantes, proximoId: sentados.length + 1, agora, dtMs: PASSO_DA_GENTE_MS, sorte, motor, assentos: { daSala: (s) => assentosDaCena(map, s), ocupacao: comFichasSentadas(ocupacao, seguradas) } })
      figurantes = passo.figurantes
      ocupacao = passo.ocupacao
    }
    const estado = fichas.get('dona')
    const token = map.tokens.find((t) => t.id === 'dona')
    const lugar = estado?.assento
    expect(lugar, 'ela segura um assento da mesa').toBeDefined()
    if (lugar === undefined || token === undefined || estado === undefined) return
    expect(daMesa.map((a) => a.chave)).toContain(lugar.chave)
    expect([estado.noLugar, Math.hypot(token.x - lugar.ponto.x, token.y - lugar.ponto.y) < 1, estado.ang], 'sentada no lugar, olhando a mesa').toEqual([true, true, lugar.olha])
    expect(ocupacao.get(lugar.chave), 'a ocupação diz que é dela').toEqual({ tipo: 'ficha', id: 'dona' })
    expect(figurantes.filter((f) => f.sentadoEm?.chave === lugar.chave), 'nenhum figurante naquele lugar').toEqual([])
    // Os outros figurantes da mesa seguem sentados (só o do lugar dela levantou).
    expect(figurantes.filter((f) => f.sentadoEm?.fase === 'sentado').length).toBe(sentados.length - 1)
  })
})

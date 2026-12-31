import type { MapData, RegionPoint, Token } from '../types/map'
import { abrigoDoMestre, cobertasDoPisoDeCima, comACaverna, salaSecaDoMestre, type AbrigoDoAmbiente } from '../lib/abrigoDoAmbiente'
import { intensidadeDaChuvaDeFogo } from '../lib/ambiente'
import { pisoDe } from '../lib/pisoDaEntidade'
import { editandoUmPiso, mapaDoPiso } from '../lib/pisos'
import { pointInPolygonInclusive } from '../lib/roomNesting'
import { noEscuroDaCaverna } from './caverna/escuro'

/**
 * CHUVA DE FOGO: a REGRA (mecânica 7, 15/12/2026; veio de `lib/` na volta 2
 * do conselho): o movimento das pedras, o abrigo, o dano a céu aberto e a Sala
 * que acende. A leitura do dado e os padrões moram em `lib/ambiente.ts`; o
 * desenho, em `pixi/ambiente/chuvaDeFogo.ts`. Puro e sem estado: a mesma conta no mestre e
 * no jogador, pelo relógio de parede, então a mesma pedra cai no mesmo lugar e
 * na mesma hora nas duas telas.
 *
 * - O mundo é coberto por LADRILHOS que se repetem; cada um tem
 *   `vagasPorLadrilho` vagas. Cada vaga vive em ciclos: a pedra cai
 *   (`quedaS`), bate e deixa a marca de queimado (`marcaS`) e descansa.
 * - O ponto da batida sai do sorteio da vaga e do número do ciclo. A
 *   intensidade é a chance de a vaga ter pedra naquele ciclo.
 * - O ABRIGO: a pedra cuja batida cai em sala seca ou coberta não nasce.
 * - A QUEDA é para baixo na tela, acelerando; o VENTO inclina: a pedra começa
 *   do lado de onde ele vem e anda junto com ele.
 */
/**
 * A volta do relógio do Ambiente (s): o desenho conta o tempo de parede módulo isto (a precisão do float no shader),
 * e quem procura uma pedra num instante (o vigia do "Acende") usa o mesmo número.
 */
export const VOLTA_DO_RELOGIO_DO_AMBIENTE_S = 3600

export const AJUSTE_DA_CHUVA_DE_FOGO = {
  /** O ladrilho de mundo, em casas. */
  ladrilhoEmCasas: [14, 10],
  /** Vagas por ladrilho (na intensidade 100 todas têm pedra a cada ciclo). Volta 2: 12 → 40 (a tempestade lia como brasa solta). */
  vagasPorLadrilho: 40,
  /** A identidade da vaga: até `vagasNoLadrilhoNoMaximo` por ladrilho e `ladrilhosPorLinha` numa linha de ladrilhos, sem repetir. */
  vagasNoLadrilhoNoMaximo: 64,
  ladrilhosPorLinha: 4096,
  /** O teto de vagas na tela: de longe, cada ladrilho fica com menos. */
  tetoDeVagas: 640,
  /** Quanto dura a queda, do menor ao maior sorteio (s). */
  quedaS: [0.75, 1.1],
  /** Quanto a marca de queimado fica no chão depois da batida (s). As faíscas duram `faiscaS`. */
  marcaS: 2,
  faiscaS: 0.5,
  /** O descanso da vaga entre um ciclo e outro, do menor ao maior sorteio (s). */
  descansoS: [0.2, 1.2],
  /** O tamanho de cada pedra, do menor ao maior sorteio (1 = o do desenho). */
  tamanho: [0.75, 1.25],
  /** Quanto a pedra anda na tela durante a queda, sem vento (casas, para baixo). */
  alturaEmCasas: 4.5,
  /** Quanto o vento máximo a empurra (casas). */
  ventoEmCasas: 3.5,
  /** A queda nunca encurta abaixo disto, mesmo com o vento soprando para cima (casas). */
  quedaMinimaEmCasas: 1.5,
  /** Uma margem de vista para a pedra que começa fora e cai dentro (casas). */
  folgaEmCasas: 6,
} as const

export interface EntradaDaChuvaDeFogo {
  /** De 0 a 1 (`intensidadeDaChuvaDeFogo`). */
  intensidade: number
  /** O vento em px de tela por unidade (`vetorDoVento`, comprimento de 0 a 1). */
  vento: readonly [number, number]
  grid: number
  /** O tamanho do mapa em px de mundo: pedra nenhuma bate fora dele. */
  largura: number
  altura: number
}

export interface VistaDaChuva {
  x: number
  y: number
  largura: number
  altura: number
}

export interface PedraDeFogo {
  /** A vaga (o mesmo número no mestre e no jogador) e o ciclo dela: juntos, a identidade da pedra. */
  vaga: number
  ciclo: number
  /** 'caindo' no ar; 'chao' depois da batida (faíscas e marca). */
  fase: 'caindo' | 'chao'
  /** De 0 a 1 dentro da queda; no chão, os segundos desde a batida. */
  progresso: number
  desdeABatida: number
  /** Onde a pedra está agora e onde bate (px de mundo). */
  x: number
  y: number
  alvoX: number
  alvoY: number
  /** Para onde ela anda (unitário) e quanto anda na queda inteira (px). */
  dirX: number
  dirY: number
  queda: number
  /** De 0,75 a 1,25: o tamanho desta pedra. */
  tamanho: number
  /** Um sorteio próprio, de 0 a 1 (faíscas, giro da marca). */
  semente: number
}

/** Um sorteio de 0 a 1 de três inteiros (o mesmo em qualquer máquina). */
export function sorteioDoFogo(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

function entre(faixa: readonly [number, number], s: number): number {
  return faixa[0] + (faixa[1] - faixa[0]) * s
}

/** O caminho da queda (px): de lado com o vento, para baixo com a altura (o vento para cima encurta, sem inverter). */
export function caminhoDaQueda(vento: readonly [number, number], grid: number): { dx: number; dy: number } {
  const { alturaEmCasas, ventoEmCasas, quedaMinimaEmCasas } = AJUSTE_DA_CHUVA_DE_FOGO
  const dx = vento[0] * ventoEmCasas * grid
  const dy = Math.max(quedaMinimaEmCasas, alturaEmCasas + vento[1] * ventoEmCasas * 0.5) * grid
  return { dx, dy }
}

/**
 * O teste do abrigo para as pedras: a batida dentro de sala seca ou coberta
 * não acontece. Cada polígono leva a caixa dele, para a conta só olhar perto.
 */
export function criarTesteDoAbrigo(abrigo: AbrigoDoAmbiente): (p: RegionPoint) => boolean {
  const { caverna } = abrigo
  const salas = [...abrigo.secas, ...(abrigo.cobertas ?? [])]
    .filter((s) => s.length >= 3)
    .map((pontos) => {
      let x0 = Infinity
      let y0 = Infinity
      let x1 = -Infinity
      let y1 = -Infinity
      for (const p of pontos) {
        x0 = Math.min(x0, p.x)
        y0 = Math.min(y0, p.y)
        x1 = Math.max(x1, p.x)
        y1 = Math.max(y1, p.y)
      }
      return { pontos, x0, y0, x1, y1 }
    })
  const naCaverna = (p: RegionPoint): boolean => caverna !== undefined && noEscuroDaCaverna(caverna, p.x, p.y)
  if (salas.length === 0) return naCaverna
  return (p) => naCaverna(p) || salas.some((s) => p.x >= s.x0 && p.x <= s.x1 && p.y >= s.y0 && p.y <= s.y1 && pointInPolygonInclusive(p, s.pontos, 0))
}

/** O abrigo do mestre no piso `piso`: as salas secas dele e o chão do piso de cima (o mesmo que o desenho usa). */
export function abrigoDoMestreNoPiso(map: MapData, piso: number): AbrigoDoAmbiente {
  const doPiso = mapaDoPiso(map, piso)
  const deCima = editandoUmPiso(map, 0) ? mapaDoPiso(map, piso + 1) : null
  return comACaverna(abrigoDoMestre(doPiso, deCima === null ? [] : cobertasDoPisoDeCima(deCima, doPiso)), map, piso)
}

/** Quanto de vida a chuva tira por turno de quem está a céu aberto; 0 = não tira (chuva ou "Dano" desligados). */
export function danoDaChuvaDeFogo(map: Pick<MapData, 'ambiente'>): number {
  const dano = map.ambiente?.chuvaDeFogo?.dano
  if (intensidadeDaChuvaDeFogo(map) <= 0 || dano === undefined || !dano.ligado) return 0
  return dano.porTurno
}

/**
 * "DANO A CÉU ABERTO": quanto a ficha perde no começo da vez. É o dano da
 * chuva de fogo (`danoDaChuvaDeFogo`: 0 com a chuva ou a chave desligadas)
 * quando o meio dela está fora de sala seca e do teto do piso de cima; 0 abrigada.
 */
export function danoDoCeuNaFicha(map: MapData, token: Pick<Token, 'x' | 'y' | 'piso'>): number {
  const dano = danoDaChuvaDeFogo(map)
  if (dano <= 0) return 0
  return criarTesteDoAbrigo(abrigoDoMestreNoPiso(map, pisoDe(token)))({ x: token.x, y: token.y }) ? 0 : dano
}

/**
 * "ACENDE O CHÃO": a Sala a céu aberto (sem teto nem cômodo, sem perigo
 * ainda) onde uma pedra acabou de bater no instante `t`, no piso `piso`.
 * `null` = nenhuma pedra caiu numa. O fogo vai pelo caminho da zona de perigo,
 * presa à Sala; o chão fora de Sala não tem onde prender o fogo.
 */
export function salaQueAcende(map: MapData, piso: number, t: number, intensidade: number, vento: readonly [number, number]): { salaId: string; nome: string } | null {
  if (intensidade <= 0 || !(map.grid > 0)) return null
  const doPiso = mapaDoPiso(map, piso)
  const ocupadas = new Set((map.perigos ?? []).flatMap((p) => [...p.salas, ...(p.cinzas ?? [])]))
  const abertas = doPiso.regions.filter((r) => r.room !== undefined && r.points.length >= 3 && !salaSecaDoMestre(r) && !ocupadas.has(r.id))
  if (abertas.length === 0) return null
  const largura = map.width * map.grid
  const altura = map.height * map.grid
  const pedras = pedrasNoInstante(t, { intensidade, vento, grid: map.grid, largura, altura }, { x: 0, y: 0, largura, altura }, criarTesteDoAbrigo(abrigoDoMestreNoPiso(map, piso)))
  for (const pedra of pedras) {
    if (pedra.fase !== 'chao') continue
    const sala = abertas.find((r) => pointInPolygonInclusive({ x: pedra.alvoX, y: pedra.alvoY }, r.points, 0))
    if (sala !== undefined) return { salaId: sala.id, nome: sala.room?.name.trim() || 'uma Sala' }
  }
  return null
}

/** Os ladrilhos que encostam na vista (com a folga) e quantas vagas cada um usa. */
function ladrilhosDaVista(e: EntradaDaChuvaDeFogo, vista: VistaDaChuva): { tx0: number; ty0: number; tx1: number; ty1: number; vagas: number; lw: number; lh: number } {
  const [casasX, casasY] = AJUSTE_DA_CHUVA_DE_FOGO.ladrilhoEmCasas
  const lw = casasX * e.grid
  const lh = casasY * e.grid
  const folga = AJUSTE_DA_CHUVA_DE_FOGO.folgaEmCasas * e.grid
  const tx0 = Math.max(0, Math.floor((vista.x - folga) / lw))
  const ty0 = Math.max(0, Math.floor((vista.y - folga) / lh))
  const tx1 = Math.min(Math.ceil(e.largura / lw), Math.ceil((vista.x + vista.largura + folga) / lw))
  const ty1 = Math.min(Math.ceil(e.altura / lh), Math.ceil((vista.y + vista.altura + folga) / lh))
  const ladrilhos = Math.max(1, (tx1 - tx0) * (ty1 - ty0))
  const { vagasPorLadrilho, vagasNoLadrilhoNoMaximo, tetoDeVagas } = AJUSTE_DA_CHUVA_DE_FOGO
  const vagas = Math.max(1, Math.min(vagasPorLadrilho, vagasNoLadrilhoNoMaximo, Math.floor(tetoDeVagas / ladrilhos)))
  return { tx0, ty0, tx1, ty1, vagas, lw, lh }
}

/**
 * As pedras no instante `t` (s do relógio de parede), na vista. `saida` é
 * reaproveitada (o desenho chama a cada quadro sem criar lista nova).
 */
export function pedrasNoInstante(t: number, e: EntradaDaChuvaDeFogo, vista: VistaDaChuva, abrigada: (p: RegionPoint) => boolean, saida: PedraDeFogo[] = []): PedraDeFogo[] {
  let n = 0
  if (e.intensidade <= 0 || e.grid <= 0) {
    saida.length = 0
    return saida
  }
  const { quedaS, marcaS, descansoS, tamanho, ladrilhosPorLinha, vagasNoLadrilhoNoMaximo } = AJUSTE_DA_CHUVA_DE_FOGO
  const { tx0, ty0, tx1, ty1, vagas, lw, lh } = ladrilhosDaVista(e, vista)
  const { dx, dy } = caminhoDaQueda(e.vento, e.grid)
  const queda = Math.hypot(dx, dy)
  const dirX = dx / queda
  const dirY = dy / queda
  const ponto = { x: 0, y: 0 }
  for (let ty = ty0; ty < ty1; ty += 1) {
    for (let tx = tx0; tx < tx1; tx += 1) {
      for (let i = 0; i < vagas; i += 1) {
        const vaga = (ty * ladrilhosPorLinha + tx) * vagasNoLadrilhoNoMaximo + i
        const periodo = quedaS[1] + marcaS + entre(descansoS, sorteioDoFogo(vaga, 0, 1))
        const local = t + sorteioDoFogo(vaga, 0, 2) * periodo
        const ciclo = Math.floor(local / periodo)
        const u = local - ciclo * periodo
        if (sorteioDoFogo(vaga, ciclo, 3) >= e.intensidade) continue
        const duracao = entre(quedaS, sorteioDoFogo(vaga, ciclo, 4))
        if (u >= duracao + marcaS) continue
        ponto.x = tx * lw + sorteioDoFogo(vaga, ciclo, 5) * lw
        ponto.y = ty * lh + sorteioDoFogo(vaga, ciclo, 6) * lh
        if (ponto.x >= e.largura || ponto.y >= e.altura || abrigada(ponto)) continue
        const caindo = u < duracao
        const p = caindo ? u / duracao : 1
        // A gravidade: falta (1 - p²) do caminho, então a pedra acelera até bater.
        const falta = 1 - p * p
        const pedra: PedraDeFogo = saida[n] ?? ({} as PedraDeFogo) // preenchida campo a campo logo abaixo
        pedra.vaga = vaga
        pedra.ciclo = ciclo
        pedra.fase = caindo ? 'caindo' : 'chao'
        pedra.progresso = p
        pedra.desdeABatida = caindo ? 0 : u - duracao
        pedra.alvoX = ponto.x
        pedra.alvoY = ponto.y
        pedra.x = ponto.x - dx * falta
        pedra.y = ponto.y - dy * falta
        pedra.dirX = dirX
        pedra.dirY = dirY
        pedra.queda = queda
        pedra.tamanho = entre(tamanho, sorteioDoFogo(vaga, ciclo, 7))
        pedra.semente = sorteioDoFogo(vaga, ciclo, 8)
        saida[n] = pedra
        n += 1
      }
    }
  }
  saida.length = n
  return saida
}

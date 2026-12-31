import type { MapData, Periodo, Token } from '../../../types/map'
import { AREA_DE_GENTE_LIGADA_PADRAO, type AreaDeGente } from '../../../types/mapa/vida'
import { comprimentoDe } from '../../caminhamento/busca'
import { raioDaFicha } from '../../caminhamento/daFicha'
import { folgaDaParede } from '../../caminhamento/malha'
import type { MotorDosNpcs } from '../../caminhamento/tiqueDosNpcs'
import { faixaDoBarranco } from '../../caminhamento/faixaDoBarranco'
import { passoNaPonte, type TravessiaDaPonte } from '../../caminhamento/travessia'
import { pontesDaRua } from '../../../regras/relevo/genteNaPonte'
import { mapaDoPiso } from '../../pisos'
import { PASSAGEM_DA_GENTE_PADRAO } from '../../../types/mapa/genteDeFundo'
import { type ChaoDaGente, chaoDaGente, trechoDe } from '../assentosDaCena'
import { type AceitaPonto, comOPedaco, cruzaBarreira, dentroDaSala, noPedaco, passoPassa, type SalaDaVida } from '../sala'
import { festaDoLugar } from '../../../regras/populacao/enfeites/festaViva'
import type { RuaViva } from '../../../regras/populacao/rua/ruaViva'
import { SEM_OCUPACAO, type OcupacaoDosAssentos } from '../../../regras/vida/assentos'
import { type AreasEmEvento, fazerDaArea, quantosCadaArea, sentaDaArea } from './area'
import { chegadaNaRua, chegadaNaSala, naBeiraDoMapa, naPortaDaSala, saidaDaqui } from './beira'
import { alvoDoFazer, type FazerDoPasso } from './fazer'
import { type SaidaDeBaixo, saidaDeBaixo } from './sairDeBaixo'
import {
  assentoAoNascer,
  type AssentosDoPasso,
  type AssentosNoPasso,
  assentosNoComeco,
  chegouAoAssento,
  escolherSentar,
  levantarNaHora,
  nascidoSentado,
  noAssento,
  ocupacaoDoFim,
  passoNoAssento,
  subirAoPalco,
} from './senta'
import {
  CORPO_DO_FIGURANTE,
  ESPERA_NO_PONTO_MIN_MS,
  ESPERA_NO_PONTO_SORTEIO_MS,
  type Figurante,
  MAIOR_PASSO_DA_VIDA_MS,
  type Ponto,
  type Sorte,
  TETO_DE_GENTE_NA_RUA,
  TETO_DE_GENTE_POR_CENA,
  VELOCIDADE_DA_FUGA,
  VELOCIDADE_DO_FIGURANTE,
  virar,
} from '../tipos'
import { semQuemVaiNoTunel } from '../../../regras/ferrovia/naCena'

/**
 * O PASSO DA GENTE DE FUNDO (R0.1), o `Gente.passo` do protótipo
 * (`docs/design/imersao/rotina/gente.js`) no modo "passeia": cada figurante anda até um
 * ponto sorteado da sala da área dele, espera ali e sorteia outro. Quem está perto
 * empurra: as fichas forte, os outros figurantes de leve, achados por uma grade de casas
 * (nunca todos contra todos). O passo nunca sai da sala nem cruza parede, mesa, balcão, banca ou
 * água (`chaoDaGente`, em `assentosDaCena.ts`).
 * O caminho sai do motor dos NPCs (`lib/caminhamento/`, a agenda), preso à sala pela
 * máscara e sem abrir porta. Cidade viva, parte 5: ele nasce só onde se chega da porta do
 * contorno da área e escolhe destino e assento só no trecho que alcança de onde está
 * (`regras/vida/alcanceDaSala.ts`, pelo cache `assentosDaCena.ts`); a porta que fecha com
 * ele dentro não o tira do lugar.
 * B8 (os eventos da cidade): na área com zona, quem falta e quem sobra à vista de um jogador chega e vai a pé pela porta ou
 * pela beira da sala (`beira.ts`), em vez de esperar que ninguém olhe.
 * B5 (a rua pintada): a área anda nas casas da rua (`SalaDaVida.rua`), parte da gente está só de passagem e sai pela beira do mapa
 * ou por uma porta que dá para a rua, e quem falta chega a pé por outra, uns poucos por segundo. Quem um jogador vê nunca some no
 * meio da rua: sem saída que sirva, ele fica. Quem sobra na rua sai a pé mesmo que só o mestre olhe, cada um no seu momento. O que cai
 * em cima de alguém não o prende (`sairDeBaixo.ts`).
 *
 * Puro: o mapa, o relógio e a sorte entram por parâmetro; sai a lista nova (a de
 * entrada não muda). A cena tem teto de `TETO_DE_GENTE_POR_CENA` nas Salas e `TETO_DE_GENTE_NA_RUA` nas ruas, repartidos por
 * `quantosCadaArea`.
 */

export interface EntradaDaGente {
  sceneId: string
  /** O mapa da cena no começo do tique. */
  map: MapData
  figurantes: readonly Figurante[]
  /** O id do próximo figurante que nascer. */
  proximoId: number
  /** Agora, em ms do relógio dos NPCs. */
  agora: number
  /** Quanto tempo o tique anda, em ms (até `MAIOR_PASSO_DA_VIDA_MS`). */
  dtMs: number
  sorte: Sorte
  motor: MotorDosNpcs
  /** R1.1: a hora da cena (`horaDaCena`); a área quer o % dela. Ausente = Dia. */
  periodo?: Periodo
  /**
   * R1.1, NINGUÉM NASCE À VISTA: o ponto (px, no piso) está à vista de algum jogador? Ninguém nasce nele, e quem sobra
   * (a hora mudou, a área diminuiu) só sai fora da vista. Ausente = ninguém olha.
   */
  aVista?: (ponto: Ponto, piso: number) => boolean
  /**
   * Cidade viva, C3: os assentos da cena (o cache `lib/vida/assentosDaCena.ts`) e a ocupação que vem de fora (as fichas
   * com vida). Ausente = ninguém senta (a área com o Senta ligado faz só o que ela faz).
   */
  assentos?: AssentosDoPasso
  /** B8: as áreas em feira e em festa agora (`areasEmEvento` de `area.ts`). Ausente = nenhuma. */
  emEvento?: AreasEmEvento
}

export interface PassoDaGente {
  figurantes: Figurante[]
  proximoId: number
  /** A ocupação dos assentos depois do passo (a de fora mais a dos figurantes): a store guarda para a ficha com vida. */
  ocupacao: OcupacaoDosAssentos
}

const SEM_ASSENTOS: AssentosDoPasso = { daSala: () => [], ocupacao: SEM_OCUPACAO }

/** O tique anda em pedaços deste tamanho: o empurrão e a parede são conferidos a cada um. */
const SUBPASSO_MS = 100
/** Mais perto que isto do canto, em casas, ele passa ao seguinte. */
const PERTO_DO_CANTO = 0.2
/** Fichas empurram até a borda delas mais isto, em casas (o `0.84` do protótipo para a ficha de uma casa). */
const ALCANCE_DA_FICHA = 0.34
const FORCA_DA_FICHA = 3
/** Figurante empurra figurante até isto, em casas, de leve. */
const ALCANCE_DO_FIGURANTE = 0.5
const FORCA_DO_FIGURANTE = 1.6
/** Teto do empurrão, em casas por segundo. */
const EMPURRAO_MAXIMO = 1.5
/** Quanto ele vira, em radianos por segundo. */
const GIRO_POR_SEGUNDO = 7
/** Esperas, em ms: nasce já lá (até 6 s), sem ponto livre (3 s), sem caminho (2 s), no ponto (2 a 9 s). */
const ESPERA_AO_NASCER_MS = 6000
const ESPERA_SEM_PONTO_MS = 3000
const ESPERA_SEM_CAMINHO_MS = 2000
/** Desiste do alvo depois de 2,5 vezes o tempo do caminho, mais 4 s (o `presoEm` do protótipo). */
const FOLGA_DO_CAMINHO = 2.5
const FOLGA_FIXA_MS = 4000
/** B8, quem sobra à vista: sai até isto depois, cada um no seu momento, e tenta outra beira se não chegou à primeira. */
const ESPERA_AO_IR_EMBORA_MS = 4000
const TENTAR_OUTRA_BEIRA_MS = 600
/** Quem sobra na rua vai embora até isto depois, cada um no seu momento: de uma vez, ela esvaziava diante do mestre. */
const ESVAZIAR_A_RUA_MS = 20_000
/** Quantos chegam pela beira de uma Sala num passo. */
const CHEGAM_POR_PASSO = 2
/** A rua enche em mais ou menos isto, um a um: de uma vez, a multidão entrava e andava em bloco. */
const ENCHER_A_RUA_MS = 30_000
/** A rua com menos gente que isto repõe quem saiu no ritmo de quem tem isto. */
const RITMO_MINIMO_DA_RUA = 12
/** Chave da célula na grade do empurrão. */
const LARGURA_DA_GRADE = 65536

/** O nome do pedido de caminho do figurante na agenda do motor. */
export function chaveDoFigurante(sceneId: string, id: number): string {
  return `gente:${sceneId}:${id}`
}

interface AreaViva {
  readonly area: AreaDeGente
  readonly sala: SalaDaVida
  readonly chao: ChaoDaGente
}

/** Quantos estão nas Salas e quantos nas ruas: cada lugar tem o seu teto. Quem sobra e ainda não saiu ocupa a vaga de quem falta noutra área. */
class Lotacao {
  private rua = 0
  private salas = 0

  entrou({ sala }: AreaViva): void {
    if (sala.rua === undefined) this.salas += 1
    else this.rua += 1
  }

  cheia({ sala }: AreaViva): boolean {
    return sala.rua === undefined ? this.salas >= TETO_DE_GENTE_POR_CENA : this.rua >= TETO_DE_GENTE_NA_RUA
  }
}

/** As áreas que valem: ligadas e com uma Sala de verdade ou uma rua com casas. */
function areasQueValem(map: MapData): Map<string, AreaViva> {
  const out = new Map<string, AreaViva>()
  for (const area of map.gente ?? []) {
    if (!(area.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO) || out.has(area.id)) continue
    const chao = chaoDaGente(map, area.sala)
    if (chao !== null) out.set(area.id, { area, sala: comOPedaco(chao.sala, area.pedaco), chao })
  }
  return out
}

/** Corre do susto agora. */
function fugindo(e: EntradaDaGente, f: Figurante): boolean {
  return f.fogeAte !== undefined && f.fogeAte > e.agora
}

/** O que a área faz agora: a feira ou a festa, enquanto está ligada e tem o que mostrar ali, ou o que ela diz. */
function fazerNoPasso(e: EntradaDaGente, area: AreaDeGente): FazerDoPasso {
  if (e.emEvento?.festa.has(area.id) === true && festaDoLugar(e.map, area.sala) !== null) return 'festa'
  return e.emEvento?.feira.has(area.id) === true ? 'feira' : fazerDaArea(area)
}

/**
 * B8: sobrou à vista de um jogador, ou na rua. Larga o que ia fazer e, num momento seu, vai embora; quem está sentado levanta antes. Na rua
 * ele segue no que faz até esse momento: ela não para inteira de uma vez.
 */
function comecarAIr(e: EntradaDaGente, f: Figurante, naRua: boolean): void {
  if (fugindo(e, f)) return
  if (naRua && f.vaiEmbora === undefined) {
    f.vaiEm ??= e.agora + e.sorte() * ESVAZIAR_A_RUA_MS
    if (e.agora < f.vaiEm) return
  }
  const sai = naRua ? e.agora : e.agora + e.sorte() * ESPERA_AO_IR_EMBORA_MS
  if (f.vaiEmbora === undefined) {
    f.vaiEmbora = 'sai'
    if (f.sentadoEm?.fase === 'indo') levantarNaHora(f)
    if (!noAssento(f)) {
      f.alvo = null
      f.caminho = null
      f.aguardando = false
      e.motor.agenda.cancelar(chaveDoFigurante(e.sceneId, f.id))
    }
    f.esperaAte = Math.min(f.esperaAte, sai)
  }
  // Sentou no meio disto: a espera virou a da cadeira inteira.
  if (f.vaiEmbora === 'sai' && f.esperaAte > e.agora + ESPERA_AO_IR_EMBORA_MS) f.esperaAte = sai
}

/** Deixou de sobrar (o evento voltou, a hora mudou): fica e escolhe o que fazer. */
function desistirDeIr(f: Figurante): void {
  if (f.vaiEm !== undefined) f.vaiEm = undefined
  if (f.vaiEmbora === undefined) return
  f.vaiEmbora = undefined
  if (!noAssento(f)) {
    f.alvo = null
    f.caminho = null
  }
}

/**
 * Quem fica: área viva, até o que ela quer nesta hora (`quantosCadaArea`) e até o teto da cena. Na Sala, quem sobra da hora sai
 * fora da vista; na área com zona, quem sobra à vista vai embora a pé (B8) e sai ao chegar à beira. Na rua ele sempre vai a pé, porque
 * o mestre a vê inteira; sem saída que ele alcance, some no momento dele, fora da vista. Área apagada ou
 * desligada leva todos na hora, e o barranco riscado por baixo de alguém, esse alguém: ele nasce de novo onde se chega.
 * Quem sai larga o pedido de caminho. Na rua, quem estava numa casa que deixou de ser rua (apagada, ou
 * coberta por uma construção) sai na hora, e quem está de passagem sai ao chegar à saída (ou se ficou preso debaixo de algo). Na
 * Sala, quem ficou preso debaixo de algo só sai quando ninguém o vê.
 * A jogadora pode ter chegado à saída antes dele: à vista dela, longe da beira do mapa e das portas da Sala, ele não some e volta a passear.
 */
function quemFica(e: EntradaDaGente, areas: ReadonlyMap<string, AreaViva>, quer: ReadonlyMap<string, number>, lotacao: Lotacao): Figurante[] {
  const porArea = new Map<string, number>()
  const ficam: Figurante[] = []
  for (const f of e.figurantes) {
    const viva = areas.get(f.area)
    const n = porArea.get(f.area) ?? 0
    const demais = viva !== undefined && n >= (quer.get(f.area) ?? 0)
    const chegou = f.vaiEmbora === 'chegou'
    const podeSair = chegou && viva !== undefined && podeSairDaqui(e, f, viva.sala)
    const someDaqui = viva?.sala.rua === undefined || f.vaiEmbora === 'sem-saida'
    const presoNaSala = viva !== undefined && viva.sala.rua === undefined && chegou && f.dePassagem === true
    const sobra = presoNaSala ? !(e.aVista?.(f, viva.sala.piso) ?? false) : demais && (podeSair || (someDaqui && !(e.aVista?.(f, viva.sala.piso) ?? false)))
    const naPonte = viva?.sala.rua !== undefined && f.ponte?.nela === true && pontesDaRua(e.map, viva.sala.rua, viva.sala.piso).some((p) => p.id === f.ponte?.id)
    const saiuDaRua = viva?.sala.rua !== undefined && !naPonte && ((f.dePassagem === true && podeSair) || !viva.sala.rua.dentro(f))
    if (viva === undefined || sobra || saiuDaRua || lotacao.cheia(viva) || faixaDoBarranco(e.map, viva.sala.piso, 0)?.naTerra(f) === true) {
      e.motor.agenda.cancelar(chaveDoFigurante(e.sceneId, f.id))
      continue
    }
    porArea.set(f.area, n + 1)
    lotacao.entrou(viva)
    const fica = { ...f }
    if (chegou && !podeSair && !presoNaSala) {
      fica.vaiEmbora = undefined
      fica.dePassagem = undefined
      fica.esperaAte = e.agora
    }
    const naRua = viva.sala.rua !== undefined
    if (demais && (naRua || viva.area.zona !== undefined)) comecarAIr(e, fica, naRua)
    else if (!demais && fica.dePassagem !== true) desistirDeIr(fica)
    ficam.push(fica)
  }
  return ficam
}

/** Quem chegou à saída some aqui? Se ninguém o vê ou se está na beira do mapa; na Sala, também numa porta dela; na rua, também se ficou preso debaixo de algo. */
function podeSairDaqui(e: EntradaDaGente, f: Figurante, sala: SalaDaVida): boolean {
  if (naBeiraDoMapa(e.map, f) || !(e.aVista?.(f, sala.piso) ?? false)) return true
  return sala.rua === undefined ? naPortaDaSala(e.map, sala, folgaDoFigurante(e.map.grid), f) : !sala.rua.alcance.chega(f)
}

/** Tentativas de achar um ponto fora da vista para quem nasce. */
const TENTATIVAS_DE_NASCER = 8

/** O que a Sala e a rua usam igual para pôr quem falta numa área, neste passo. */
interface Nascimento {
  readonly quer: number
  readonly tem: number
  readonly folga: number
  /** Onde se NASCE: o ponto ligado à porta do contorno da sala (sem porta, ao maior pedaço). */
  readonly daPorta: AceitaPonto
  readonly aVista: (p: Ponto) => boolean
  readonly cheia: () => boolean
  /** Chega a pé, por `ponto`. */
  readonly chegaPor: (ponto: Ponto) => void
  /** Cidade viva, C3: com o Senta, parte nasce já sentada, num lugar fora da vista; `false` = não desta vez. */
  readonly nasceSentado: () => boolean
  /** Nasce no lugar do que a área faz, se ninguém o vê; `false` = nenhuma das `tentativas` serviu. */
  readonly nasceNoLugar: (tentativas: number) => boolean
}

function nascerNaSala(e: EntradaDaGente, { area, chao }: AreaViva, n: Nascimento): void {
  let chegaram = 0
  for (let tem = n.tem; tem < n.quer && !n.cheia(); tem += 1) {
    if (n.nasceSentado() || n.nasceNoLugar(TENTATIVAS_DE_NASCER)) continue
    // Pela beira da Sala toda: o pedaço pintado no meio dela não tem porta nem borda, e quem chega vai a pé até ele.
    const beira = area.zona === undefined || chegaram >= CHEGAM_POR_PASSO ? null : chegadaNaSala(e.map, chao.sala, n.folga, e.sorte, n.daPorta, n.aVista)
    if (beira === null) return
    n.chegaPor(beira)
    chegaram += 1
  }
}

/** B5: na rua vazia cada um sorteia UM lugar, e só quem ninguém vê já nasce lá. Quem falta chega a pé, no ritmo da rua: ela enche aos poucos. */
function nascerNaRua(e: EntradaDaGente, sala: SalaDaVida, rua: RuaViva, n: Nascimento): void {
  let faltam = n.quer - n.tem
  if (n.tem === 0) for (let k = n.quer; k > 0 && !n.cheia(); k -= 1) if (n.nasceSentado() || n.nasceNoLugar(1)) faltam -= 1
  const noRitmo = Math.floor((Math.min(e.dtMs, MAIOR_PASSO_DA_VIDA_MS) * Math.max(n.quer, RITMO_MINIMO_DA_RUA)) / ENCHER_A_RUA_MS + e.sorte())
  for (let k = Math.min(noRitmo, faltam); k > 0 && !n.cheia(); k -= 1) {
    const ponto = chegadaNaRua(sala, rua, n.folga, e.sorte, n.daPorta, n.aVista)
    if (ponto === null) return
    n.chegaPor(ponto)
  }
}

/**
 * Quem falta nasce já lá (espera um pouco antes de andar), no lugar do que a área faz e fora da vista de todo jogador,
 * até o teto da cena. Área assustada não ganha ninguém até a volta. Só nasce onde se chega da porta do contorno da
 * área, com as portas como estão: nunca no quarto de porta fechada da casa planejada. Na área com zona (B8), se todo lugar
 * está à vista de um jogador, chega a pé pela beira da sala, uns poucos por passo. A rua tem o jeito dela (`nascerNaRua`).
 */
function nascer(e: EntradaDaGente, ficam: Figurante[], areas: ReadonlyMap<string, AreaViva>, cada: ReadonlyMap<string, number>, assentos: AssentosNoPasso, lotacao: Lotacao): number {
  let proximoId = e.proximoId
  const folga = folgaDoFigurante(e.map.grid)
  for (const viva of areas.values()) {
    const { area, sala } = viva
    const daArea = ficam.filter((f) => f.area === area.id)
    if (daArea.some((f) => fugindo(e, f))) continue
    const quer = cada.get(area.id) ?? 0
    if (daArea.length >= quer || lotacao.cheia(viva)) continue
    const daPorta: AceitaPonto = (p) => viva.chao.alcance.chega(p)
    const aVista = (p: Ponto): boolean => e.aVista?.(p, sala.piso) ?? false
    const entra = (ponto: Ponto, olha: number | undefined, esperaMs: number): Figurante => {
      const f = novoFigurante(e, proximoId, area.id, ponto, olha, esperaMs)
      ficam.push(f)
      lotacao.entrou(viva)
      proximoId += 1
      return f
    }
    const n: Nascimento = {
      quer, tem: daArea.length, folga, daPorta, aVista,
      cheia: () => lotacao.cheia(viva),
      chegaPor: (ponto) => void entra(ponto, undefined, 0),
      nasceSentado: () => {
        const assento = assentoAoNascer(area, sala.sala.id, quer, assentos, e.sorte, (p) => aVista(p) || !noPedaco(sala, p))
        if (assento === null) return false
        nascidoSentado(entra(assento.ponto, assento.olha, 0), assento, area, assentos, e.sorte, e.agora)
        return true
      },
      nasceNoLugar: (tentativas) => {
        for (let k = 0; k < tentativas; k += 1) {
          const alvo = alvoDoFazer(e.map, sala, fazerNoPasso(e, area), folga, e.sorte, proximoId + k, daPorta)
          if (alvo === null || aVista(alvo.ponto)) continue
          entra(alvo.ponto, alvo.olha, alvo.esperaMs ?? ESPERA_AO_NASCER_MS)
          return true
        }
        return false
      },
    }
    if (sala.rua === undefined) nascerNaSala(e, viva, n)
    else nascerNaRua(e, sala, sala.rua, n)
  }
  return proximoId
}

/** Um figurante que nasce parado em `ponto`, olhando para `olha` (ausente = sorteado), e espera até `esperaMs` sorteados. */
function novoFigurante(e: EntradaDaGente, id: number, area: string, ponto: Ponto, olha: number | undefined, esperaMs: number): Figurante {
  return {
    id,
    area,
    x: ponto.x,
    y: ponto.y,
    ang: olha ?? e.sorte() * Math.PI * 2,
    angAlvo: olha ?? null,
    vel: VELOCIDADE_DO_FIGURANTE * (0.8 + e.sorte() * 0.4),
    alvo: null,
    caminho: null,
    proximo: 0,
    aguardando: false,
    esperaAte: e.agora + e.sorte() * esperaMs,
    desisteEm: 0,
  }
}

function folgaDoFigurante(grid: number): number {
  return folgaDaParede(CORPO_DO_FIGURANTE * grid, grid)
}

/** Os figurantes por célula da grade (uma casa): o empurrão olha só as 9 em volta. */
function gradeDe(figurantes: readonly Figurante[], grid: number): Map<number, Figurante[]> {
  const grade = new Map<number, Figurante[]>()
  for (const f of figurantes) {
    const chave = Math.floor(f.x / grid) + Math.floor(f.y / grid) * LARGURA_DA_GRADE
    const lista = grade.get(chave)
    if (lista === undefined) grade.set(chave, [f])
    else lista.push(f)
  }
  return grade
}

/** O empurrão em `f`, em casas por segundo: das fichas do piso (forte) e dos figurantes perto (de leve). */
function empurrao(f: Figurante, fichas: readonly Token[], grade: ReadonlyMap<number, readonly Figurante[]>, grid: number): Ponto {
  let ex = 0
  let ey = 0
  for (const t of fichas) {
    const dx = (f.x - t.x) / grid
    const dy = (f.y - t.y) / grid
    const alcance = raioDaFicha(t, grid) / grid + ALCANCE_DA_FICHA
    const d = Math.hypot(dx, dy)
    if (d >= alcance || d < 1e-3) continue
    ex += (dx / d) * (alcance - d) * FORCA_DA_FICHA
    ey += (dy / d) * (alcance - d) * FORCA_DA_FICHA
  }
  const cx = Math.floor(f.x / grid)
  const cy = Math.floor(f.y / grid)
  for (let j = cy - 1; j <= cy + 1; j += 1) {
    for (let i = cx - 1; i <= cx + 1; i += 1) {
      for (const o of grade.get(i + j * LARGURA_DA_GRADE) ?? []) {
        if (o === f) continue
        const dx = (f.x - o.x) / grid
        const dy = (f.y - o.y) / grid
        const d = Math.hypot(dx, dy)
        if (d >= ALCANCE_DO_FIGURANTE || d < 1e-3) continue
        ex += (dx / d) * (ALCANCE_DO_FIGURANTE - d) * FORCA_DO_FIGURANTE
        ey += (dy / d) * (ALCANCE_DO_FIGURANTE - d) * FORCA_DO_FIGURANTE
      }
    }
  }
  const limitar = (v: number) => Math.max(-EMPURRAO_MAXIMO, Math.min(EMPURRAO_MAXIMO, v))
  return { x: limitar(ex), y: limitar(ey) }
}

/** Tenta andar (dx, dy) px; parede ou borda da sala na frente: tenta só um dos eixos (o `tentar` do protótipo). */
function tentar(f: Figurante, sala: SalaDaVida, dx: number, dy: number, corpo: number): boolean {
  const de = { x: f.x, y: f.y }
  const opcoes: Ponto[] = [{ x: f.x + dx, y: f.y + dy }]
  if (Math.abs(dx) > 1e-4) opcoes.push({ x: f.x + dx, y: f.y })
  if (Math.abs(dy) > 1e-4) opcoes.push({ x: f.x, y: f.y + dy })
  for (const para of opcoes) {
    if (!passoPassa(sala, de, para, corpo)) continue
    f.x = para.x
    f.y = para.y
    return true
  }
  return false
}

/** Pede o caminho até o alvo, preso à sala e sem abrir porta; pega a resposta se ela já saiu. */
function pedirCaminho(e: EntradaDaGente, f: Figurante, sala: SalaDaVida, orcamento: { resta: number }): void {
  const { agenda } = e.motor
  const chave = chaveDoFigurante(e.sceneId, f.id)
  if (!f.aguardando) {
    if (f.alvo === null) return
    const mapa = { walls: sala.paredes, grid: e.map.grid, width: e.map.width, height: e.map.height }
    agenda.pedir(chave, mapa, CORPO_DO_FIGURANTE * e.map.grid, {
      de: { x: f.x, y: f.y },
      para: f.alvo,
      fichas: [],
      mascara: (x, y) => dentroDaSala(sala, { x, y }),
      portaFechadaBarra: true,
      // A perna do motor guarda o corpo, como o `tentar` deste passo: sem isso ela raspava o batente da porta de 1 casa.
      corpoNaPerna: CORPO_DO_FIGURANTE * e.map.grid,
    })
    f.aguardando = true
  }
  if (orcamento.resta > 0) orcamento.resta -= agenda.rodar(orcamento.resta)
  const resposta = agenda.pegar(chave)
  if (resposta === undefined) {
    // O pedido sumiu da agenda (cancelado, o motor trocou): pede de novo no próximo tique.
    if (!agenda.pendente(chave)) f.aguardando = false
    return
  }
  f.aguardando = false
  if (resposta.tipo !== 'caminho' || f.alvo === null) {
    f.alvo = null
    f.esperaAte = e.agora + ESPERA_SEM_CAMINHO_MS
    return
  }
  f.caminho = resposta.pontos.map((p) => ({ x: p.x, y: p.y }))
  f.proximo = 0
  const segundos = comprimentoDe([{ x: f.x, y: f.y }, ...f.caminho]) / (f.vel * e.map.grid)
  f.desisteEm = e.agora + segundos * 1000 * FOLGA_DO_CAMINHO + FOLGA_FIXA_MS
}

/** Chegou (ou desistiu): espera no ponto e sorteia outro depois; com um assento a caminho, começa a sentar. */
function pararNoPonto(e: EntradaDaGente, f: Figurante, assentos: AssentosNoPasso, quando: number): void {
  if (chegouAoAssento(f, assentos, quando, e.map.grid)) return
  if (f.vaiEmbora === 'sai') {
    const beira = f.alvo
    if (beira !== null && Math.hypot(beira.x - f.x, beira.y - f.y) < PERTO_DO_CANTO * 2 * e.map.grid) f.vaiEmbora = 'chegou'
    f.alvo = null
    f.caminho = null
    f.proximo = 0
    f.esperaAte = e.agora + TENTAR_OUTRA_BEIRA_MS
    return
  }
  if (f.ponte !== undefined) {
    // Na ponta da ponte ele segue sem parar; quem desistiu no caminho escolhe outro passeio.
    const naPonta = f.alvo !== null && Math.hypot(f.alvo.x - f.x, f.alvo.y - f.y) < PERTO_DO_CANTO * 2 * e.map.grid
    f.ponte = naPonta ? { ...f.ponte, nela: true } : undefined
    f.alvo = null
    f.caminho = null
    f.proximo = 0
    return
  }
  f.alvo = null
  f.caminho = null
  f.proximo = 0
  const espera = f.esperaNoAlvoMs ?? ESPERA_NO_PONTO_MIN_MS + e.sorte() * ESPERA_NO_PONTO_SORTEIO_MS
  f.esperaAte = e.agora + espera * (0.7 + e.sorte() * 0.6)
  // R1.1: quem assiste, trabalha ou faz fila vira para o que veio fazer.
  if (f.olhaNoAlvo !== undefined) f.angAlvo = f.olhaNoAlvo
  // Fugindo: fica no canto até o susto passar, e só então volta a passear.
  if (f.fogeAte !== undefined && fugindo(e, f)) f.esperaAte = f.fogeAte
}

/** Vai e vem na rua: quem ia escolher outro destino, passeando ou trabalhando, só estava de passagem. Quem foge não sai. */
function decidirPassagem(e: EntradaDaGente, f: Figurante, area: AreaDeGente, sala: SalaDaVida): void {
  if (sala.rua === undefined || sala.rua.saidas.length === 0 || f.vaiEmbora !== undefined || fugindo(e, f)) return
  const { ligada, chance } = area.passagem ?? PASSAGEM_DA_GENTE_PADRAO
  if (!ligada || e.sorte() * 100 >= chance) return
  f.dePassagem = true
  f.vaiEmbora = 'sai'
}

/** Quantos dos passeios de quem está na rua de uma ponte acabam do outro lado dela. */
const CHANCE_DA_PONTE = 0.35

/** PONTE DO RELEVO: a rua dos dois lados dela é uma só, e parte dos passeios atravessa. Rua sem ponte não gasta sorteio. */
function decidirPonte(e: EntradaDaGente, f: Figurante, sala: SalaDaVida, trecho: AceitaPonto | undefined): void {
  if (sala.rua === undefined || sala.pedaco !== undefined || f.vaiEmbora !== undefined || fugindo(e, f)) return
  const idas = pontesDaRua(e.map, sala.rua, sala.piso)
    .flatMap(({ id, a, b }) => [{ id, entra: a, sai: b }, { id, entra: b, sai: a }])
    .filter(({ entra }) => trecho === undefined || trecho(entra))
  if (idas.length === 0 || e.sorte() >= CHANCE_DA_PONTE) return
  const { id, entra, sai } = idas[Math.floor(e.sorte() * idas.length)] ?? idas[0]
  f.ponte = { id, sai, nela: false }
  f.alvo = { x: entra.x, y: entra.y }
  f.olhaNoAlvo = undefined
  f.esperaNoAlvoMs = undefined
  f.caminho = null
}

/** Em cima da ponte, reto até o outro lado: as paredes e as casas da rua são as de quem está embaixo. */
function atravessar(e: EntradaDaGente, f: Figurante, { sai }: TravessiaDaPonte, dt: number): void {
  const rumo = Math.atan2(sai.y - f.y, sai.x - f.x)
  const { para, chegou } = passoNaPonte(f, sai, (fugindo(e, f) ? VELOCIDADE_DA_FUGA : f.vel) * e.map.grid * dt)
  f.x = para.x
  f.y = para.y
  f.angAlvo = rumo
  f.ang += Math.max(-GIRO_POR_SEGUNDO * dt, Math.min(GIRO_POR_SEGUNDO * dt, virar(f.ang, rumo)))
  if (chegou) f.ponte = undefined
}

/** Está debaixo de algo: larga o caminho velho, que saía dali por dentro do móvel. Sem chão livre por perto, vai embora já. */
function acharSaidaDeBaixo(e: EntradaDaGente, f: Figurante, viva: AreaViva | undefined): SaidaDeBaixo | null {
  if (viva === undefined || noAssento(f) || f.ponte?.nela === true) return null
  const saida = saidaDeBaixo(e.map, viva.chao, f, CORPO_DO_FIGURANTE * e.map.grid, folgaDoFigurante(e.map.grid))
  if (viva.sala.rua === undefined && f.dePassagem === true && saida?.para !== null) {
    // Na Sala só o preso está "de passagem": tiraram o que o prendia, e ele volta a passear.
    f.dePassagem = undefined
    f.vaiEmbora = undefined
  }
  if (saida === null) return null
  f.caminho = null
  f.aguardando = false
  e.motor.agenda.cancelar(chaveDoFigurante(e.sceneId, f.id))
  if (saida.para === null) {
    f.dePassagem = true
    f.vaiEmbora = 'chegou'
  }
  return saida
}

/** Um pedaço da saída de baixo, sem esperar; `true` = chegou ao chão livre. */
function sairUmPedaco(e: EntradaDaGente, f: Figurante, { sala, para }: SaidaDeBaixo, dt: number): boolean {
  if (para === null) return false
  const g = e.map.grid
  const [dx, dy] = [para.x - f.x, para.y - f.y]
  const d = Math.hypot(dx, dy)
  const anda = Math.min(d, (fugindo(e, f) ? VELOCIDADE_DA_FUGA : f.vel) * g * dt)
  if (anda > 0) {
    f.angAlvo = Math.atan2(dy, dx)
    f.ang += Math.max(-GIRO_POR_SEGUNDO * dt, Math.min(GIRO_POR_SEGUNDO * dt, virar(f.ang, f.angAlvo)))
    tentar(f, sala, (dx / d) * anda, (dy / d) * anda, CORPO_DO_FIGURANTE * g)
  }
  return anda === d
}

/** O que o pedaço do passo sabe além do figurante: os assentos, quantos a área tem e o instante do fim do pedaço. */
interface PedacoDoPasso {
  readonly assentos: AssentosNoPasso
  readonly presentes: number
  readonly quando: number
}

/** Um pedaço do passo de `f`: na cadeira, só o assento; senão empurrão, giro e, sem espera, um trecho do caminho. */
function andarUmPedaco(e: EntradaDaGente, f: Figurante, { area, sala, chao }: AreaViva, fichas: readonly Token[], grade: ReadonlyMap<number, readonly Figurante[]>, dt: number, orcamento: { resta: number }, pedaco: PedacoDoPasso): void {
  if (noAssento(f)) {
    if (f.angAlvo !== null) f.ang += Math.max(-GIRO_POR_SEGUNDO * dt, Math.min(GIRO_POR_SEGUNDO * dt, virar(f.ang, f.angAlvo)))
    passoNoAssento(f, pedaco.assentos, pedaco.quando)
    return
  }
  const g = e.map.grid
  const corpo = CORPO_DO_FIGURANTE * g
  const em = empurrao(f, fichas, grade, g)
  if (em.x !== 0 || em.y !== 0) tentar(f, sala, em.x * dt * g, em.y * dt * g, corpo)
  if (f.angAlvo !== null) f.ang += Math.max(-GIRO_POR_SEGUNDO * dt, Math.min(GIRO_POR_SEGUNDO * dt, virar(f.ang, f.angAlvo)))
  if (e.agora < f.esperaAte || f.vaiEmbora === 'chegou') return
  if (f.alvo === null) {
    // Parte 5: o destino e o assento saem só do trecho que ele alcança de onde está (a porta fechada é barreira).
    const trecho = trechoDe(chao.alcance, f)
    const fazer = fazerNoPasso(e, area)
    const trechoDoPedaco = trecho === undefined || sala.pedaco === undefined ? trecho : (p: Ponto): boolean => noPedaco(sala, p) && trecho(p)
    f.ponte = undefined
    decidirPassagem(e, f, area, sala)
    if (fazer === 'passeia') decidirPonte(e, f, sala, trecho)
    // C3: com o Senta, a escolha pode ser um assento (o alvo vira a chegada dele); quem foge não senta. O assento
    // "perto" é perto A PÉ (a busca só roda se ele chega a comparar assentos).
    const beira = f.vaiEmbora !== 'sai' ? null : saidaDaqui(e.map, chao.sala, folgaDoFigurante(g), e.sorte, trecho, (p) => e.aVista?.(p, sala.piso) ?? false, f.dePassagem === true ? f : undefined)
    if (f.vaiEmbora === 'sai' && beira === null) {
      // Quem só passava e não acha saída segue passeando; quem sobra espera ali até ninguém olhar.
      f.vaiEmbora = f.dePassagem === true ? undefined : 'sem-saida'
      f.dePassagem = undefined
    }
    if (f.ponte !== undefined) {
      // Já escolheu a ponte: vai até a ponta dela.
    } else if (beira !== null) {
      f.alvo = beira
      f.olhaNoAlvo = undefined
      f.esperaNoAlvoMs = undefined
      f.caminho = null
    } else if (!fugindo(e, f) && !(fazer === 'festa' && subirAoPalco(f, sala.sala.id, pedaco.assentos, e.sorte, pedaco.quando, trecho))) escolherSentar(f, area, sala.sala.id, pedaco.presentes, pedaco.assentos, e.sorte, pedaco.quando, trechoDoPedaco, chao.alcance.aPe(f))
    if (f.alvo === null) {
      const alvo = alvoDoFazer(e.map, sala, fazer, folgaDoFigurante(g), e.sorte, f.id, trecho, f)
      f.alvo = alvo === null ? null : alvo.ponto
      f.olhaNoAlvo = alvo?.olha
      f.esperaNoAlvoMs = alvo?.esperaMs
      f.caminho = null
      if (f.alvo === null) {
        f.esperaAte = e.agora + ESPERA_SEM_PONTO_MS
        return
      }
    }
  }
  if (f.caminho === null) {
    pedirCaminho(e, f, sala, orcamento)
    if (f.caminho === null) return
  }
  let resta = (fugindo(e, f) ? VELOCIDADE_DA_FUGA : f.vel) * g * dt
  while (resta > 0) {
    const canto = f.caminho[f.proximo]
    if (canto === undefined || e.agora > f.desisteEm) {
      pararNoPonto(e, f, pedaco.assentos, pedaco.quando)
      return
    }
    const dx = canto.x - f.x
    const dy = canto.y - f.y
    const d = Math.hypot(dx, dy)
    if (d < PERTO_DO_CANTO * g) {
      f.proximo += 1
      continue
    }
    const anda = Math.min(resta, d)
    f.angAlvo = Math.atan2(dy, dx)
    if (!tentar(f, sala, (dx / d) * anda, (dy / d) * anda, corpo)) {
      // Barrado (empurrado para fora do caminho, porta fechada no meio): pede outro caminho.
      f.caminho = null
      return
    }
    resta -= anda
  }
}

/** Um tique da gente de uma cena: quem sobra sai, quem falta nasce, e cada um anda `dtMs`. */
export function passoDaGente(e: EntradaDaGente): PassoDaGente {
  const areas = areasQueValem(e.map)
  const quer = quantosCadaArea(e.map, e.periodo ?? 'dia')
  const lotacao = new Lotacao()
  const figurantes = quemFica(e, areas, quer, lotacao)
  const salaQueSenta = (areaId: string, musico: boolean): string | null => {
    const viva = areas.get(areaId)
    return viva !== undefined && (musico ? fazerNoPasso(e, viva.area) === 'festa' : sentaDaArea(viva.area).ligado) ? viva.sala.sala.id : null
  }
  const musicos = (salaId: string) => festaDoLugar(e.map, salaId)?.musicos ?? []
  const trechoDoFigurante = (f: Figurante): AceitaPonto | undefined => {
    const viva = areas.get(f.area)
    return viva === undefined ? undefined : trechoDe(viva.chao.alcance, f)
  }
  const assentos = assentosNoComeco(figurantes, salaQueSenta, { ...(e.assentos ?? SEM_ASSENTOS), musicos }, trechoDoFigurante)
  const proximoId = nascer(e, figurantes, areas, quer, assentos, lotacao)
  if (figurantes.length === 0) return { figurantes, proximoId, ocupacao: ocupacaoDoFim(assentos) }
  const presentes = new Map<string, number>()
  for (const f of figurantes) presentes.set(f.area, (presentes.get(f.area) ?? 0) + 1)
  const orcamento = { resta: e.motor.orcamentoDoTique }
  const fichasPorPiso = new Map<number, readonly Token[]>()
  const fichasDoPiso = (piso: number): readonly Token[] => {
    // Quem vai por baixo, no túnel do trem, não é visto nem abre caminho na rua de cima.
    const achadas = fichasPorPiso.get(piso) ?? semQuemVaiNoTunel(mapaDoPiso(e.map, piso)).tokens
    fichasPorPiso.set(piso, achadas)
    return achadas
  }
  const total = Math.min(Math.max(e.dtMs, 0), MAIOR_PASSO_DA_VIDA_MS)
  // O jogador vê o figurante deslizar em reta de um tique ao outro: a reta do tique inteiro também não cruza parede.
  const inicio = figurantes.map((f) => ({ x: f.x, y: f.y }))
  const travado = figurantes.map(() => false)
  const deBaixo = figurantes.map((f) => acharSaidaDeBaixo(e, f, areas.get(f.area)))
  for (let feito = 0; feito < total; feito += SUBPASSO_MS) {
    const dt = Math.min(SUBPASSO_MS, total - feito) / 1000
    // As células são as do começo do pedaço (quem anda nele não troca de célula na grade); as posições são as de agora.
    const grade = gradeDe(figurantes, e.map.grid)
    figurantes.forEach((f, i) => {
      const viva = areas.get(f.area)
      const de = inicio[i]
      if (viva === undefined || de === undefined || travado[i]) return
      if (f.ponte?.nela === true) {
        atravessar(e, f, f.ponte, dt)
        inicio[i] = { x: f.x, y: f.y }
        return
      }
      const saida = deBaixo[i] ?? null
      if (saida !== null) {
        // Sair de baixo cruza o contorno do que caiu nele: a reta do tique conta a partir dali.
        if (sairUmPedaco(e, f, saida, dt)) deBaixo[i] = null
        inicio[i] = { x: f.x, y: f.y }
        return
      }
      const antes = { x: f.x, y: f.y }
      const naCadeira = noAssento(f)
      const quando = e.agora - total + feito + dt * 1000
      andarUmPedaco(e, f, viva, fichasDoPiso(viva.sala.piso), grade, dt, orcamento, { assentos, presentes: presentes.get(f.area) ?? 0, quando })
      if (naCadeira || noAssento(f)) {
        // C3: o deslize entra na cadeira (que pode barrar o passo); a reta do tique conta a partir de onde ele sai dela.
        inicio[i] = { x: f.x, y: f.y }
        return
      }
      if (!cruzaBarreira(viva.sala, de, f)) return
      // Contornou a ponta de uma parede dentro do tique: para no pedaço anterior e segue no próximo tique.
      f.x = antes.x
      f.y = antes.y
      travado[i] = true
    })
  }
  return { figurantes, proximoId, ocupacao: ocupacaoDoFim(assentos) }
}

/**
 * A VISTA do jogador-leitor: tudo o que o mestre manda ao socket dela (o recorte de `filterMapForPlayer`, os remendos,
 * as recusas, as respostas, o puzzle aberto), juntado como a página dela junta (`applyViewPatch`), e dito em texto curto.
 * Só lê o fio: nunca o map.json, a cola nem o roteiro. Os ids do fio viram apelidos (p1 porta, n1 pino, o1 objeto): o
 * agente-jogador não vê id interno, que às vezes entrega a solução pelo nome.
 */
import { applyViewPatch, type PlayerViewContent, type ViewPatch } from '../../../src/net/viewPatch'
import { parseObjetoHostMessage, textoDaRecusaDoObjeto } from '../../../src/net/protocoloDoObjeto'
import { parsePuzzleHostMessage, textoDaRecusaDoPuzzle } from '../../../src/net/protocoloDoPuzzle'
import type { TokenMoveRejection } from '../../../src/lib/moveValidation'
import { DOOR_NOTICE_TEXT } from '../../../src/player/doorNotice'
import { leverNoticeText } from '../../../src/player/leverNotice'
import type { VistaDoPuzzle } from '../../../src/puzzles/tipos'
import { gasEm } from '../../../src/regras/gas'
import type { MapData, Pin, RegionPoint, Token } from '../../../src/types/map'
import { textoDoPuzzle } from './textoDoPuzzle'

export type TipoDeAlvo = 'porta' | 'pino' | 'objeto'
export interface Alvo {
  tipo: TipoDeAlvo
  id: string
  x: number
  y: number
}

/** A tela cheia (snapshot ou delta) como o mestre manda; `explored` e o resto seguem opacos, como na página dela. */
type TelaCheia = PlayerViewContent & { type: 'snapshot' | 'delta'; rev: number }
type Remendo = ViewPatch & { type: 'patch'; rev: number; base: number }

const campo = (o: object, nome: string): unknown => Reflect.get(o, nome)
const texto = (o: object, nome: string): string | null => {
  const v = campo(o, nome)
  return typeof v === 'string' ? v : null
}

// O fio vem do mestre deste mesmo repositório (`filterMapForPlayer` + `diffView`); a página da jogadora confia nele do
// mesmo jeito (`player/conexao/despachoDaTela.ts`). Confiro a forma de topo; o miolo do mapa é o MapData do recorte.
function ehTelaCheia(o: object): o is TelaCheia {
  const mapa = campo(o, 'map')
  return (campo(o, 'type') === 'snapshot' || campo(o, 'type') === 'delta') && typeof campo(o, 'rev') === 'number' && typeof mapa === 'object' && mapa !== null && Array.isArray(campo(mapa, 'walls')) && Array.isArray(campo(o, 'vision')) && Array.isArray(campo(o, 'ownTokens'))
}
function ehRemendo(o: object): o is Remendo {
  return campo(o, 'type') === 'patch' && typeof campo(o, 'rev') === 'number' && typeof campo(o, 'base') === 'number'
}

function dentro(px: number, py: number, pontos: readonly RegionPoint[]): boolean {
  let sim = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) sim = !sim
  }
  return sim
}

function distanciaAoSegmento(px: number, py: number, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy))
}

const ROSA = ['leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste', 'norte', 'nordeste']
/** "3 casas a nordeste" (y cresce para o sul, como no mapa). */
function onde(dx: number, dy: number): string {
  const casas = Math.round(Math.hypot(dx, dy))
  if (casas === 0) return 'encostado'
  const setor = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return `${casas} ${casas === 1 ? 'casa' : 'casas'} a ${ROSA[(setor + 8) % 8]}`
}

/** "manivelaDeValvula" vira "manivela de valvula": o que o desenho mostra, não um nome secreto. */
const humano = (mobilia: string): string => mobilia.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase()

const NOME_DO_PERIGO: Record<string, string> = { fogo: 'fogo', fumaca: 'fumaça', vapor: 'vapor', agua: 'água' }
const RECUSA_DO_PEDIDO: Record<string, string> = { pending: 'Seu pedido já está com o mestre', far: 'Chegue mais perto da porta', not_visible: 'Você não vê essa porta daqui', not_locked: 'A porta não está trancada' }
const RECUSA_DO_PEGAR: Record<string, string> = { pending: 'Seu pedido já está com o mestre', far: 'Chegue mais perto', unavailable: 'Não dá para pegar isso agora' }
/**
 * A recusa do passo, nas frases da tela do jogador (`src/player/moveNotice.ts`, `MOVE_NOTICE_TEXT`). Cópia e não import:
 * aquele módulo puxa a conexão inteira do jogador. O `Record<TokenMoveRejection, …>` faz o tsc cobrar motivo novo aqui.
 */
const FRASE_DO_PASSO: Record<TokenMoveRejection, string> = {
  wall: 'Parede no caminho',
  outside_floor: 'Fora do chão',
  not_owner: 'Essa ficha não é sua',
  locked: 'O mestre segurou sua ficha',
  congelado: 'Congelado pelo mestre',
  outside_map: 'Fora do mapa',
  unknown_token: 'Essa ficha não está mais aqui',
  occupied: 'Lugar ocupado',
  agua: 'A água barra a passagem',
  fora_da_agua: 'O bote não sai da água',
  a_bordo: 'A bordo: desça para andar',
  objeto: 'Objeto no caminho',
  abismo: 'Abismo no caminho',
}
const MOTIVO_DO_PASSO: Record<string, string> = { ...FRASE_DO_PASSO, paused: 'O mestre pausou a sua cena' }
const frasePorChave = (tabela: Record<string, string>, chave: string | null): string | null => (chave === null ? null : (Object.entries(tabela).find(([k]) => k === chave)?.[1] ?? null))

/** Quantas linhas de cada lista a vista mostra (as mais perto). */
const POR_LISTA = 12
/** Até onde (em casas) o gás em volta dela é dito. */
const RAIO_DO_GAS = 6

export class Vista {
  tela: PlayerViewContent | null = null
  puzzle: VistaDoPuzzle | null = null
  /** A última mensagem que chegou (ms), para o arreio esperar o fio assentar. */
  ultimaEm = 0
  /** Respostas do passo (`token.move.accepted|rejected`) por `reqId`. */
  readonly passos = new Map<string, { ok: boolean; x: number; y: number; motivo: string | null }>()
  /** Pinos já lidos (pelo gesto ler): o texto deles aparece na vista daí em diante. */
  readonly lidos = new Set<string>()
  private rev = -1
  private avisos: string[] = []
  private readonly apelidos = new Map<string, string>()
  private readonly donos = new Map<string, Alvo>()
  private readonly contagem: Record<string, number> = { p: 0, n: 0, o: 0 }

  receber(bruto: unknown): void {
    if (typeof bruto !== 'object' || bruto === null) return
    this.ultimaEm = Date.now()
    if (ehTelaCheia(bruto)) {
      this.tela = { map: bruto.map, vision: bruto.vision, explored: bruto.explored, ownTokens: bruto.ownTokens, concealed: bruto.concealed }
      this.rev = bruto.rev
      return
    }
    if (ehRemendo(bruto)) {
      if (this.tela === null || bruto.base !== this.rev) return // a página pede a tela de novo (view.resync); a próxima cheia acerta
      const nova = applyViewPatch(this.tela, bruto)
      if (nova !== null) (this.tela = nova), (this.rev = bruto.rev)
      return
    }
    const puzzle = parsePuzzleHostMessage(bruto)
    if (puzzle !== null) return this.doPuzzle(puzzle)
    const objeto = parseObjetoHostMessage(bruto)
    if (objeto !== null) {
      if (objeto.type === 'objeto.recusado') this.avisos.push(textoDaRecusaDoObjeto(objeto.motivo))
      else if (objeto.type === 'objeto.jogo') this.avisos.push(`O objeto abriu um minijogo de tela («${objeto.nome}»): o arreio não joga minijogo de destreza.`)
      else if (objeto.type === 'objeto.desfecho') this.avisos.push('O minijogo do objeto terminou.')
      return
    }
    this.doResto(bruto)
  }

  private doPuzzle(m: NonNullable<ReturnType<typeof parsePuzzleHostMessage>>): void {
    if (m.type === 'puzzle.vista') this.puzzle = m.vista
    else if (m.type === 'puzzle.recusado') this.avisos.push(textoDaRecusaDoPuzzle(m.motivo))
    else if (m.type === 'puzzle.castigo') this.avisos.push('Errou: o puzzle castiga.')
    else if (m.type === 'puzzle.resolvido') this.avisos.push('O puzzle foi resolvido.')
    else if (m.type === 'puzzle.fechado') (this.puzzle = null), this.avisos.push('O puzzle fechou.')
  }

  private doResto(o: object): void {
    const tipo = texto(o, 'type')
    const reqId = texto(o, 'reqId')
    const x = campo(o, 'x')
    const y = campo(o, 'y')
    if (tipo === 'token.move.accepted' && reqId !== null && typeof x === 'number' && typeof y === 'number') this.passos.set(reqId, { ok: true, x, y, motivo: null })
    else if (tipo === 'token.move.rejected' && reqId !== null) this.passos.set(reqId, { ok: false, x: 0, y: 0, motivo: frasePorChave(MOTIVO_DO_PASSO, texto(o, 'reason')) ?? 'o mestre recusou o passo' })
    else if (tipo === 'door.toggle.rejected') this.avisos.push(frasePorChave(DOOR_NOTICE_TEXT, texto(o, 'reason')) ?? 'A porta não se mexe')
    else if (tipo === 'door.request.rejected') this.avisos.push(frasePorChave(RECUSA_DO_PEDIDO, texto(o, 'reason')) ?? 'Não deu para pedir')
    else if (tipo === 'door.request.answer') this.avisos.push(`O mestre respondeu ao pedido da porta${texto(o, 'said') !== null ? `: "${texto(o, 'said')}"` : '.'}`)
    else if (tipo === 'pin.lever.answer') this.avisos.push(leverNoticeText('pulled'))
    else if (tipo === 'pin.lever.rejected') {
      const frase = texto(o, 'frase')
      const motivo = texto(o, 'reason')
      this.avisos.push(motivo === 'stuck' && frase !== null && frase.trim() !== '' ? frase.trim() : leverNoticeText(motivo === 'far' || motivo === 'stuck' ? motivo : 'unavailable'))
    } else if (tipo === 'pin.take.answer') this.avisos.push(texto(o, 'answer') === 'taken' ? `Você pegou ${texto(o, 'nome') ?? 'o item'}.` : 'O mestre não deixou pegar.')
    else if (tipo === 'pin.take.rejected') this.avisos.push(frasePorChave(RECUSA_DO_PEGAR, texto(o, 'reason')) ?? 'Não deu para pegar')
    else if (tipo === 'hazard.entered') this.avisos.push(`Você entrou em ${NOME_DO_PERIGO[texto(o, 'kind') ?? ''] ?? 'perigo'}.`)
    else if (tipo === 'clue.added') this.avisos.push('Anotado no caderno.')
    else if (tipo === 'item.usar.result') this.avisos.push(campo(o, 'ok') === true ? 'Usou o item.' : 'Não deu para usar o item.')
    else if (tipo === 'scene.changed') this.avisos.push('A cena mudou.')
  }

  /** Os avisos desde a última vez (e esvazia). */
  tirarAvisos(): string[] {
    return this.avisos.splice(0)
  }

  eu(): Token | null {
    const t = this.tela
    if (t === null) return null
    return t.map.tokens.find((k) => t.ownTokens.includes(k.id)) ?? null
  }

  private apelido(tipo: TipoDeAlvo, id: string, x: number, y: number): string {
    const chave = `${tipo}:${id}`
    const ja = this.apelidos.get(chave)
    if (ja !== undefined) {
      this.donos.set(ja, { tipo, id, x, y })
      return ja
    }
    const letra = tipo === 'porta' ? 'p' : tipo === 'pino' ? 'n' : 'o'
    this.contagem[letra] += 1
    const novo = `${letra}${this.contagem[letra]}`
    this.apelidos.set(chave, novo)
    this.donos.set(novo, { tipo, id, x, y })
    return novo
  }

  /** O que um apelido aponta agora (a posição do recorte de agora). */
  alvo(apelido: string): Alvo | null {
    this.listar()
    return this.donos.get(apelido) ?? null
  }

  /** O apelido de um id do recorte, se ela já o viu (para o teste do arreio, que conhece o mapa que montou). */
  apelidoDe(tipo: TipoDeAlvo, id: string): string | null {
    return this.apelidos.get(`${tipo}:${id}`) ?? null
  }

  /**
   * O ponto está na visão dela? A porta (no meio da parede) e o que fica encostado nela caem na beira do anel: vale
   * também o ponto puxado 0,45 casa na direção dela.
   */
  private aVista(x: number, y: number): boolean {
    const t = this.tela
    const eu = this.eu()
    if (t === null) return false
    const pontos = [{ x, y }]
    const d = eu === null ? 0 : Math.hypot(eu.x - x, eu.y - y)
    if (eu !== null && d > 0) pontos.push({ x: x + ((eu.x - x) / d) * 0.45 * t.map.grid, y: y + ((eu.y - y) / d) * 0.45 * t.map.grid })
    return t.vision.some((anel) => pontos.some((p) => dentro(p.x, p.y, anel)))
  }

  /** Cada coisa do recorte com o apelido, a distância e a linha de texto. */
  private listar(): { tipo: TipoDeAlvo | 'agua'; apelido: string; dist: number; linha: string; alavanca: boolean }[] {
    const t = this.tela
    const eu = this.eu()
    if (t === null || eu === null) return []
    const g = t.map.grid
    const saida: { tipo: TipoDeAlvo | 'agua'; apelido: string; dist: number; linha: string; alavanca: boolean }[] = []
    const por = (tipo: TipoDeAlvo | 'agua', apelido: string, x: number, y: number, descricao: string, alavanca = false): void => {
      const dx = (x - eu.x) / g
      const dy = (y - eu.y) / g
      saida.push({ tipo, apelido, dist: Math.hypot(dx, dy), linha: `${apelido} ${descricao}, ${onde(dx, dy)}${this.aVista(x, y) ? '' : ' (lembrado)'}`, alavanca })
    }
    for (const w of t.map.walls) {
      if (!w.door) continue
      const x = (w.x1 + w.x2) / 2
      const y = (w.y1 + w.y2) / 2
      const fechadura = w.door.fechadura === undefined ? '' : `, fechadura (${w.door.fechadura.tipo})`
      por('porta', this.apelido('porta', w.id, x, y), x, y, `${w.door.kind === 'gate' ? 'grade' : 'porta'} ${w.door.open ? 'aberta' : 'fechada'}${fechadura}`)
    }
    for (const p of t.map.pins) por('pino', this.apelido('pino', p.id, p.x, p.y), p.x, p.y, this.linhaDoPino(p), p.kind === 'alavanca')
    for (const o of t.map.props) {
      if (o.id === eu.id) continue
      const nome = o.item !== undefined ? `item «${o.item.nome}»` : humano(o.mobilia ?? 'objeto')
      por('objeto', this.apelido('objeto', o.id, o.x, o.y), o.x, o.y, nome)
    }
    for (const a of t.map.aguas ?? []) {
      let melhor = Infinity
      let ponto = a.pontos[0]
      for (let i = 1; i < a.pontos.length; i += 1) {
        const d = distanciaAoSegmento(eu.x, eu.y, a.pontos[i - 1], a.pontos[i])
        if (d < melhor) (melhor = d), (ponto = Math.hypot(a.pontos[i].x - eu.x, a.pontos[i].y - eu.y) < Math.hypot(a.pontos[i - 1].x - eu.x, a.pontos[i - 1].y - eu.y) ? a.pontos[i] : a.pontos[i - 1])
      }
      if (ponto === undefined) continue
      const nivel = a.nivel === 'alta' ? 'alta' : 'baixa'
      saida.push({ tipo: 'agua', apelido: '', dist: melhor / g, linha: `água (${a.tipo}) ${nivel}${a.barra === true && nivel === 'alta' ? ', cobre a passagem' : ''}, a ${Math.round(melhor / g)} casas (perto de ${onde((ponto.x - eu.x) / g, (ponto.y - eu.y) / g)})`, alavanca: false })
    }
    return saida.sort((a, b) => a.dist - b.dist)
  }

  private linhaDoPino(p: Pin): string {
    const nome = typeof p.nome === 'string' && p.nome.trim() !== '' ? ` «${p.nome.trim()}»` : ''
    const tipo = p.kind === 'alavanca' ? 'alavanca' : p.kind === 'viagem' ? 'passagem' : p.kind === 'minigame' ? 'selo de puzzle' : p.item !== undefined ? 'item' : 'placa'
    const item = p.item !== undefined ? ` (pega: «${p.item.nome}»)` : ''
    const leitura = p.longe === true ? ', longe demais para ler' : p.description.trim() === '' ? '' : this.lidos.has(p.id) ? `: "${p.description.trim()}"` : ', tem texto (ler)'
    return `${tipo}${nome}${item}${leitura}`
  }

  /** O apelido da coisa mais perto do tipo pedido (porta, pino com texto, alavanca, objeto), ou null. */
  maisPerto(tipo: 'porta' | 'pino' | 'alavanca' | 'objeto'): string | null {
    const lista = this.listar()
    const achado = lista.find((c) => (tipo === 'alavanca' ? c.alavanca : tipo === 'pino' ? c.tipo === 'pino' && c.linha.includes('tem texto') : c.tipo === tipo))
    return achado?.apelido ?? null
  }

  /** Ela está no gás? E o gás mais perto, em volta (casa a casa, pela regra do app `gasEm`). */
  private gas(eu: Token, mapa: MapData): string | null {
    if (mapa.gas === undefined) return null
    const g = mapa.grid
    const piso = eu.piso ?? 0
    if (gasEm(mapa.gas, eu, piso) !== null) return 'Você está no gás.'
    let melhor: { dx: number; dy: number } | null = null
    for (let dy = -RAIO_DO_GAS; dy <= RAIO_DO_GAS; dy += 1)
      for (let dx = -RAIO_DO_GAS; dx <= RAIO_DO_GAS; dx += 1) {
        const ponto = { x: eu.x + dx * g, y: eu.y + dy * g }
        if (!this.aVista(ponto.x, ponto.y) || gasEm(mapa.gas, ponto, piso) === null) continue
        if (melhor === null || Math.hypot(dx, dy) < Math.hypot(melhor.dx, melhor.dy)) melhor = { dx, dy }
      }
    return melhor === null ? null : `Gás à vista: ${onde(melhor.dx, melhor.dy)}.`
  }

  /** A vista em texto curto: onde ela está, as salas à vista, as portas, os pinos, os objetos, a água, o gás, a mochila. */
  descrever(): string {
    const t = this.tela
    const eu = this.eu()
    if (t === null || eu === null) return 'Ainda sem vista (esperando o mestre).'
    const g = t.map.grid
    const linhas = [`Você (${eu.name}): casa (${Math.floor(eu.x / g)}, ${Math.floor(eu.y / g)}).`]
    const salas = t.map.regions.filter((r) => r.room?.name !== undefined && r.room.name.trim() !== '' && r.points.some((p) => this.aVista(p.x, p.y) || dentro(eu.x, eu.y, r.points))).map((r) => r.room?.name ?? '')
    if (salas.length > 0) linhas.push(`Salas à vista: ${[...new Set(salas)].slice(0, POR_LISTA).join('; ')}.`)
    const lista = this.listar()
    const bloco = (titulo: string, tipo: TipoDeAlvo | 'agua'): void => {
      const daqui = lista.filter((c) => c.tipo === tipo).slice(0, POR_LISTA)
      if (daqui.length > 0) linhas.push(`${titulo}:`, ...daqui.map((c) => `  ${c.linha}`))
    }
    bloco('Portas', 'porta')
    bloco('Pinos', 'pino')
    bloco('Objetos', 'objeto')
    bloco('Água', 'agua')
    const gas = this.gas(eu, t.map)
    if (gas !== null) linhas.push(gas)
    linhas.push(this.mochila(eu))
    if (this.puzzle !== null) linhas.push(textoDoPuzzle(this.puzzle))
    return linhas.join('\n')
  }

  mochila(eu: Token | null = this.eu()): string {
    const itens = eu?.mochila ?? []
    return itens.length === 0 ? 'Mochila: vazia.' : `Mochila: ${itens.map((it, i) => `m${i + 1} ${it.nome}`).join('; ')}.`
  }

  /** As casas (índice y * largura + x) dentro da visão de agora: a parte do mapa vista, somada pelo arreio. */
  casasAVista(largura: number): number[] {
    const t = this.tela
    if (t === null) return []
    const g = t.map.grid
    const saida: number[] = []
    for (const anel of t.vision) {
      if (anel.length < 3) continue
      const xs = anel.map((p) => p.x)
      const ys = anel.map((p) => p.y)
      for (let cy = Math.floor(Math.min(...ys) / g); cy <= Math.floor(Math.max(...ys) / g); cy += 1)
        for (let cx = Math.floor(Math.min(...xs) / g); cx <= Math.floor(Math.max(...xs) / g); cx += 1) if (dentro((cx + 0.5) * g, (cy + 0.5) * g, anel)) saida.push(cy * largura + cx)
    }
    return saida
  }
}

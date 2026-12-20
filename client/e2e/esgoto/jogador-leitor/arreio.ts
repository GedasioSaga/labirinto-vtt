/**
 * O ARREIO DO JOGADOR-LEITOR (plano 10 do esgoto, seção 7): a mesa de mentira com o mestre (o app inteiro, modo Tauri)
 * e a jogadora (o player.html inteiro), pela LAN de mentira (`helpers/lanDeMentira.ts`). A cada gesto:
 *   1. o gesto vira a MESMA mensagem que a página dela manda ao mestre (`token.move`, `door.toggle`, `pin.lever`,
 *      `objeto.acionar`, `puzzle.acao`...), entregue pelo mesmo caminho do socket dela; o host aplica as regras dele
 *      (`validateTokenMove`, a automação, a fechadura, o puzzle) e responde;
 *   2. o mestre-robô (`robo.ts`) responde o que o app pergunta ao mestre, pelos botões do mestre;
 *   3. a saída é SÓ o que chegou ao socket dela (`vista.ts`), em texto curto;
 *   4. uma linha vai ao registro (JSON por linha): casas, palavras lidas, gestos, parte do mapa vista.
 * O gesto NÃO passa pelos botões da tela dela (o cartão do pino, o "Puxar a alavanca"): passa pelo leitor e pelas
 * regras do host, que são as mesmas para o toque dela.
 */
import { expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { deserializeMap } from '../../../src/lib/mapFile'
import { abrirPacote } from '../../../src/net/pacoteComprimido'
import type { AcaoNoPuzzle } from '../../../src/puzzles/tipos'
import type { MapData } from '../../../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from '../../helpers/lanDeMentira'
import { caminhoAte } from './caminho'
import { COMO_JOGAR, lerGesto, PASSO_DA_DIRECAO, type Gesto } from './gestos'
import { Dado, MestreRobo } from './robo'
import { Vista, type TipoDeAlvo } from './vista'

const CLIENTE = 'c-leitora'
const JOGADORA = 'Bia'
const FICHA = 'Lara'
const ID_DA_FICHA = 'lara'
const ESPERA = 15_000

/** Quanto o passo espera a resposta do host antes de dizer que o mestre não respondeu. */
const ESPERA_DO_PASSO_MS = 3_000

const dormir = (ms: number): Promise<void> => new Promise((fim) => setTimeout(fim, ms))
const primeiraLinha = (erro: unknown): string => (erro instanceof Error ? erro.message.split('\n')[0] : String(erro))
const palavras = (texto: string): number => texto.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length

/** O disco do esgoto grande: os arquivos gravados, com a ficha dela (sem ficha de personagem) ao lado da escada do Castelo. */
export function discoDoEsgoto(pasta: string): Record<string, string> {
  const mapa = deserializeMap(readFileSync(resolve(pasta, 'map.json'), 'utf8'))
  const escada = mapa.pins.find((p) => p.id === 'pino-castelo-19')
  if (escada === undefined) throw new Error('sem a escada do Castelo (o começo da rota)')
  const g = mapa.grid
  const x = (Math.floor(escada.x / g) + 1.5) * g
  const y = (Math.floor(escada.y / g) + 1.5) * g
  const comEla = { ...mapa, tokens: [...mapa.tokens, { id: ID_DA_FICHA, characterId: null, name: FICHA, x, y, size: 1, image: null, color: '#4a90d9', mochila: [] }] }
  return { 'C:/appdata/maps/map_esgoto_grande/map.json': JSON.stringify(comEla), 'C:/appdata/maps/map_esgoto_grande/adventure.json': readFileSync(resolve(pasta, 'adventure.json'), 'utf8') }
}

/** As casas de chão do mapa (centro dentro de alguma sala): o todo da "parte do mapa vista". Só vai ao registro. */
function casasDeSala(mapa: MapData): number {
  let total = 0
  const g = mapa.grid
  for (let y = 0; y < mapa.height; y += 1)
    for (let x = 0; x < mapa.width; x += 1) {
      const px = (x + 0.5) * g
      const py = (y + 0.5) * g
      if (mapa.regions.some((r) => dentroDe(px, py, r.points))) total += 1
    }
  return Math.max(1, total)
}
function dentroDe(px: number, py: number, pontos: readonly { x: number; y: number }[]): boolean {
  let sim = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) sim = !sim
  }
  return sim
}

/** A mensagem como a página dela recebe: o envelope `{gz}` (só no link público) é aberto como o app abre. */
async function lerMensagem(texto: string): Promise<unknown> {
  const msg: unknown = JSON.parse(texto)
  if (typeof msg !== 'object' || msg === null || !('gz' in msg) || typeof msg.gz !== 'string') return msg
  const aberto = await abrirPacote(msg.gz)
  return aberto === null ? null : JSON.parse(aberto)
}

type Enviado = Parameters<WebSocketRoute['send']>[0]

/** Os sockets da LAN de mentira com uma espia: o que o mestre manda à jogadora também cai na vista, na mesma ordem. */
class SocketsComEspia extends Map<string, WebSocketRoute> {
  private fila: Promise<void> = Promise.resolve()
  constructor(private readonly clientId: string, private readonly vista: Vista) {
    super()
  }
  override set(id: string, ws: WebSocketRoute): this {
    if (id === this.clientId) {
      const enviar = ws.send.bind(ws)
      ws.send = (m: Enviado) => {
        const texto = typeof m === 'string' ? m : String(m)
        this.fila = this.fila.then(async () => this.vista.receber(await lerMensagem(texto))).catch(() => undefined)
        enviar(m)
      }
    }
    return super.set(id, ws)
  }
}

export interface OpcoesDoArreio {
  mestre: Page
  browser: Browser
  baseURL: string
  /** O disco de mentira do mestre (caminho → texto), com a ficha `lara` no mapa. */
  disco: Record<string, string>
  aventura: string
  codigo: string
  /** O arquivo do registro (uma linha JSON por gesto); começa vazio. */
  registro: string
  semente: number
}

export async function abrirArreio(op: OpcoesDoArreio): Promise<Arreio> {
  const arquivoDoMapa = Object.keys(op.disco).find((c) => c.endsWith('/map.json'))
  if (arquivoDoMapa === undefined) throw new Error('o disco não tem map.json')
  const mapa = deserializeMap(op.disco[arquivoDoMapa])
  // O mapa grande leva mais de 20 s para pintar com o vite frio (20/12: "waitForSelector('canvas')" estourou na 1472).
  op.mestre.setDefaultTimeout(90_000)
  op.mestre.setDefaultNavigationTimeout(180_000)
  const vista = new Vista()
  const rede = await mestreAbreAMesa(op.mestre, { arquivos: op.disco, aventura: op.aventura, codigo: op.codigo, guardaAsGravacoes: false })
  op.mestre.setDefaultTimeout(20_000)
  rede.sockets = new SocketsComEspia(CLIENTE, vista)
  // A mesa do mapa grande demora a assentar com a máquina ocupada: a jogadora entra depois de uma pausa, e uma vez de
  // novo se a página dela disser "não respondeu" (medido em 20/12, com outros testes rodando; sem o mestre travado).
  await dormir(3_000)
  const entrar = () => jogadoraEntra(op.browser, op.baseURL, rede, { clientId: CLIENTE, nome: JOGADORA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await entrar().catch(async (erro: unknown) => {
    console.log(`[arreio] a jogadora não entrou na primeira vez (${erro instanceof Error ? erro.message.split('\n')[0] : String(erro)}); de novo em 5 s`)
    await fecharAsJogadoras()
    await dormir(5_000)
    await entrar()
  })
  await expect.poll(() => op.mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(JOGADORA)
  await mestreAtribui(op.mestre, JOGADORA, FICHA)
  await expect.poll(() => vista.eu() !== null, { timeout: ESPERA, message: 'a ficha dela chega ao recorte' }).toBe(true)
  await dormir(1_000)
  mkdirSync(dirname(op.registro), { recursive: true })
  writeFileSync(op.registro, '')
  return new Arreio(op, rede, vista, new MestreRobo(new Dado(op.semente)), casasDeSala(mapa), mapa.width)
}

export class Arreio {
  private n = 0
  /** Por que o mestre saiu do ar (página fechada, travada, sem a mesa); null = no ar. Uma vez caído, fica caído. */
  private quedaDoMestre: string | null = null
  private casasTotal = 0
  private palavrasTotal = 0
  private reqs = 0
  private readonly vistas = new Set<number>()

  constructor(
    private readonly op: OpcoesDoArreio,
    private readonly rede: RedeDeMentira,
    private readonly vista: Vista,
    private readonly robo: MestreRobo,
    private readonly totalDeCasas: number,
    private readonly largura: number,
  ) {}

  /** O cabeçalho COMO JOGAR e a primeira vista. */
  boasVindas(): string {
    return `${COMO_JOGAR}\n\n${this.vista.descrever()}`
  }

  maisPerto(tipo: 'porta' | 'pino' | 'alavanca' | 'objeto'): string | null {
    return this.vista.maisPerto(tipo)
  }

  apelidoDe(tipo: TipoDeAlvo, id: string): string | null {
    return this.vista.apelidoDe(tipo, id)
  }

  async fechar(): Promise<void> {
    await fecharAsJogadoras()
  }

  /**
   * A mensagem dela ao mestre, pelo mesmo caminho do socket dela (`lanDeMentira.ts`, `ws.onMessage`). A falha não é
   * mais engolida: na 1ª rodada cega (20/12) o mestre parou de responder e cada gesto saiu como "não dá para seguir".
   */
  private async enviar(msg: { type: string } & Record<string, unknown>): Promise<void> {
    const texto = JSON.stringify(msg)
    this.rede.pedidos.push(msg.type)
    this.rede.fila = this.rede.fila
      .then(async () => {
        const entregou = await this.rede.mestre.evaluate(({ c, t }) => {
          const emitir = window.__apEmitirTauri
          if (emitir === undefined) return false
          emitir('net:message', { clientId: c, msg: JSON.parse(t) })
          return true
        }, { c: CLIENTE, t: texto })
        if (!entregou) this.quedaDoMestre ??= 'a página do mestre perdeu o canal da mesa'
      })
      .catch((erro: unknown) => {
        this.quedaDoMestre ??= primeiraLinha(erro)
      })
    await this.rede.fila
  }

  /** O mestre segue no ar? Página aberta, canal da mesa e mapa na tela, em até 5 s (a página travada também é queda). */
  private async conferirOMestre(): Promise<void> {
    if (this.quedaDoMestre !== null) return
    if (this.op.mestre.isClosed()) {
      this.quedaDoMestre = 'a página do mestre fechou'
      return
    }
    const pulso = this.op.mestre
      .evaluate(() => typeof window.__apEmitirTauri === 'function' && document.querySelector('canvas') !== null)
      .catch((erro: unknown) => primeiraLinha(erro))
    const resposta = await Promise.race([pulso, dormir(5_000).then(() => 'a página do mestre não responde há 5 s')])
    if (resposta === false) this.quedaDoMestre = 'a página do mestre saiu da mesa (sem o canal ou sem o mapa)'
    else if (typeof resposta === 'string') this.quedaDoMestre = resposta
  }

  /** Espera o fio assentar: nada novo por 350 ms (no máximo `teto`). */
  private async assentar(teto = 4_000): Promise<void> {
    const inicio = Date.now()
    await dormir(350)
    while (Date.now() - inicio < teto && Date.now() - this.vista.ultimaEm < 350) await dormir(100)
  }

  /** Um passo de uma casa, validado pelo host; `motivo` null = chegou ao centro pedido. */
  private async passo(x: number, y: number): Promise<string | null> {
    const eu = this.vista.eu()
    if (eu === null) return 'sua ficha sumiu da vista'
    this.reqs += 1
    const reqId = `leitor-${this.reqs}`
    await this.enviar({ type: 'token.move', reqId, tokenId: eu.id, x, y })
    if (this.quedaDoMestre !== null) return 'o mestre não recebeu o passo'
    for (let i = 0; i < ESPERA_DO_PASSO_MS / 50; i += 1) {
      const r = this.vista.passos.get(reqId)
      if (r !== undefined) {
        this.vista.passos.delete(reqId)
        if (!r.ok) return r.motivo ?? 'o mestre recusou o passo'
        return Math.abs(r.x - x) < 1 && Math.abs(r.y - y) < 1 ? null : 'parou antes, onde o mestre deixou'
      }
      await dormir(50)
    }
    return `o mestre não respondeu ao passo em ${ESPERA_DO_PASSO_MS / 1000} s`
  }

  private async andarPelos(pontos: { x: number; y: number }[]): Promise<{ andou: number; motivo: string | null }> {
    let andou = 0
    for (const p of pontos) {
      const motivo = await this.passo(p.x, p.y)
      if (motivo !== null) return { andou, motivo }
      andou += 1
    }
    return { andou, motivo: null }
  }

  private async noPuzzle(acao: AcaoNoPuzzle): Promise<string | null> {
    const aberto = this.vista.puzzle
    if (aberto === null) return 'Nenhum puzzle aberto (examine um selo antes).'
    await this.enviar({ type: 'puzzle.acao', desafioId: aberto.desafioId, rev: aberto.rev, acao })
    for (let i = 0; i < 40 && this.vista.puzzle !== null && this.vista.puzzle.rev === aberto.rev; i += 1) await dormir(50)
    return null
  }

  /** Um gesto: leva ao mestre, deixa o robô responder, espera o fio e devolve o que ela recebeu. */
  async executar(textoDoGesto: string): Promise<string> {
    const gesto = lerGesto(textoDoGesto)
    this.n += 1
    const casasAntes = this.casasTotal
    const palavrasAntes = this.palavrasTotal
    const vistaAntes = this.vista.descrever()
    await this.conferirOMestre()
    const caiuAntes = this.quedaDoMestre !== null
    const resultado = caiuAntes ? '' : await this.fazer(gesto)
    const robo = await this.robo.atender(this.op.mestre, { gesto: textoDoGesto, mochila: (this.vista.eu()?.mochila ?? []).map((m) => m.nome) })
    if (!caiuAntes) await this.assentar()
    const queda = this.quedaDoMestre
    for (const c of this.vista.casasAVista(this.largura)) this.vistas.add(c)
    const avisos = this.vista.tirarAvisos()
    const linha = {
      n: this.n,
      hora: new Date().toISOString(),
      gesto: textoDoGesto.trim(),
      tipo: gesto.tipo,
      casas: this.casasTotal - casasAntes,
      casasTotal: this.casasTotal,
      palavras: this.palavrasTotal - palavrasAntes,
      palavrasTotal: this.palavrasTotal,
      gestosTotal: this.n,
      visto: Math.round((1000 * this.vistas.size) / this.totalDeCasas) / 10,
      avisos,
      robo,
      relogioDoRobo: this.robo.relogio,
      mestre: queda === null ? 'no ar' : `caiu: ${queda}`,
    }
    appendFileSync(this.op.registro, `${JSON.stringify(linha)}\n`)
    if (queda !== null) {
      console.log(`[jogador-leitor] A MESA CAIU no gesto ${this.n}: ${queda}`)
      return `A MESA CAIU: ${queda}. O gesto não chegou ao mestre e nada do que vier daqui vale; avise quem roda o arreio.`
    }
    if (gesto.tipo === 'olhar') return this.vista.descrever()
    if (gesto.tipo === 'mochila' || gesto.tipo === 'ajuda' || gesto.tipo === 'invalido') return [resultado, ...avisos].join('\n')
    const vistaDepois = this.vista.descrever()
    // A vista igual não se repete (a 1ª rodada cega recebeu a vista inteira 30 vezes): só o que aconteceu e "Nada mudou".
    if (vistaDepois === vistaAntes) return [resultado, ...avisos, 'Nada mudou.'].filter((l) => l !== '').join('\n')
    return [resultado, ...avisos, '', vistaDepois].filter((l, i) => i > 0 || l !== '').join('\n')
  }

  private async fazer(gesto: Gesto): Promise<string> {
    const eu = this.vista.eu()
    const tela = this.vista.tela
    if (gesto.tipo === 'invalido') return `Não entendi "${gesto.texto}". Digite "ajuda" para ver os gestos.`
    if (gesto.tipo === 'ajuda') return COMO_JOGAR
    if (gesto.tipo === 'olhar' || gesto.tipo === 'fim') return ''
    if (gesto.tipo === 'mochila') return this.vista.mochila()
    if (eu === null || tela === null) return 'Sem a sua ficha na vista agora.'
    const g = tela.map.grid
    if (gesto.tipo === 'andar') {
      const [dx, dy] = PASSO_DA_DIRECAO[gesto.direcao]
      const pontos = Array.from({ length: gesto.casas }, (_, i) => ({ x: (Math.floor(eu.x / g) + dx * (i + 1) + 0.5) * g, y: (Math.floor(eu.y / g) + dy * (i + 1) + 0.5) * g }))
      const { andou, motivo } = await this.andarPelos(pontos)
      this.casasTotal += andou
      return `Andou ${andou} de ${gesto.casas} ${gesto.casas === 1 ? 'casa' : 'casas'} para ${gesto.direcao}${motivo === null ? '' : `: ${motivo}`}.`
    }
    if (gesto.tipo === 'encaixar') {
      const vaga = this.vista.puzzle?.mochila[Number(gesto.peca.slice(1)) - 1]
      const encaixe = this.vista.puzzle?.encaixes[gesto.encaixe - 1]
      if (vaga === undefined || encaixe === undefined) return 'Não há essa peça ou esse encaixe no puzzle aberto.'
      return (await this.noPuzzle({ tipo: 'por', encaixeId: encaixe.id, vagaId: vaga.vagaId })) ?? `Pôs ${vaga.nome} no encaixe ${gesto.encaixe}.`
    }
    if (gesto.tipo === 'tirar') {
      const encaixe = this.vista.puzzle?.encaixes[gesto.encaixe - 1]
      return encaixe === undefined ? 'Não há esse encaixe.' : ((await this.noPuzzle({ tipo: 'tirar', encaixeId: encaixe.id })) ?? `Tirou do encaixe ${gesto.encaixe}.`)
    }
    if (gesto.tipo === 'girarAnel') return (await this.noPuzzle({ tipo: 'girar', roda: gesto.anel - 1, passo: gesto.passo })) ?? `Girou o anel ${gesto.anel}.`
    if (gesto.tipo === 'apertar') return (await this.noPuzzle({ tipo: 'apertar', botao: gesto.botao - 1 })) ?? `Apertou o ${gesto.botao}.`
    if (gesto.tipo === 'tentar') return (await this.noPuzzle({ tipo: 'tentar' })) ?? 'Conferiu.'
    if (gesto.tipo === 'digitar') return this.digitar(gesto.numeros)
    if (gesto.tipo === 'sair') {
      const aberto = this.vista.puzzle
      if (aberto === null) return 'Nenhum puzzle aberto.'
      await this.enviar({ type: 'puzzle.sair', desafioId: aberto.desafioId })
      return 'Fechou o puzzle.'
    }
    const alvo = this.vista.alvo(gesto.alvo)
    if (alvo === null) return `Não vejo "${gesto.alvo}" (olhe de novo: os apelidos são os da vista).`
    if (gesto.tipo === 'andarAte') {
      const caminho = caminhoAte(tela.map, eu, alvo)
      if (caminho === null) return `Não achei caminho até ${gesto.alvo} pelo que você já viu.`
      const { andou, motivo } = await this.andarPelos(caminho)
      this.casasTotal += andou
      return motivo === null ? `Andou ${andou} ${andou === 1 ? 'casa' : 'casas'} até ${gesto.alvo}.` : `Andou ${andou} de ${caminho.length} casas e parou: ${motivo}.`
    }
    if (gesto.tipo === 'abrir' || gesto.tipo === 'usarChave' || gesto.tipo === 'forcar') {
      if (alvo.tipo !== 'porta') return `${gesto.alvo} não é porta.`
      if (gesto.tipo === 'abrir') await this.enviar({ type: 'door.toggle', wallId: alvo.id })
      else if (gesto.tipo === 'usarChave') await this.enviar({ type: 'door.useKey', wallId: alvo.id })
      else await this.enviar({ type: 'door.request', wallId: alvo.id, how: 'force' })
      return gesto.tipo === 'abrir' ? `Tocou a porta ${gesto.alvo}.` : gesto.tipo === 'usarChave' ? `Tentou a chave na porta ${gesto.alvo}.` : `Pediu ao mestre para forçar a porta ${gesto.alvo}.`
    }
    if (gesto.tipo === 'ler') return this.ler(gesto.alvo, alvo.id)
    if (gesto.tipo === 'pegar') {
      if (alvo.tipo === 'porta') return 'Porta não se pega.'
      await this.enviar({ type: 'pin.take', pinId: alvo.id })
      return `Estendeu a mão para ${gesto.alvo}.`
    }
    if (gesto.tipo === 'puxar' || (gesto.tipo === 'girar' && alvo.tipo === 'pino')) {
      if (alvo.tipo !== 'pino') return `${gesto.alvo} não é pino (para objeto, use girar).`
      await this.enviar({ type: 'pin.lever', pinId: alvo.id })
      return `Puxou ${gesto.alvo}.`
    }
    if (gesto.tipo === 'girar') {
      if (alvo.tipo !== 'objeto') return `${gesto.alvo} não é objeto.`
      await this.enviar({ type: 'objeto.acionar', propId: alvo.id })
      return `Mexeu em ${gesto.alvo}.`
    }
    if (alvo.tipo !== 'pino') return `${gesto.alvo} não é selo.`
    await this.enviar({ type: 'puzzle.entrar', desafioId: alvo.id, tokenId: eu.id })
    for (let i = 0; i < 40 && this.vista.puzzle === null; i += 1) await dormir(50)
    return `Examinou ${gesto.alvo}.`
  }

  private async ler(apelido: string, pinId: string): Promise<string> {
    const pino = this.vista.tela?.map.pins.find((p) => p.id === pinId)
    if (pino === undefined) return `${apelido} sumiu da vista.`
    if (pino.longe === true) return `${apelido}: longe demais para ler.`
    await this.enviar({ type: 'clue.read', pinId })
    const corpo = pino.description.trim()
    if (!this.vista.lidos.has(pinId)) this.palavrasTotal += palavras(`${pino.nome ?? ''} ${corpo}`)
    this.vista.lidos.add(pinId)
    const nome = typeof pino.nome === 'string' && pino.nome.trim() !== '' ? `«${pino.nome.trim()}»` : apelido
    return corpo === '' ? `${nome}: sem texto.` : `${nome}: "${corpo}"`
  }

  /** Os números nas rodas, roda a roda pelo menor giro, e confere (o mesmo que girar cada roda na tela e apertar). */
  private async digitar(numeros: number[]): Promise<string> {
    const combinacao = this.vista.puzzle?.combinacao
    if (combinacao === undefined || combinacao.forma !== 'numeros') return 'O puzzle aberto não tem rodas de números.'
    if (numeros.length !== combinacao.rodas.length) return `As rodas são ${combinacao.rodas.length}.`
    for (let roda = 0; roda < numeros.length; roda += 1) {
      const agora = this.vista.puzzle?.combinacao
      const atual = agora !== undefined && agora.forma === 'numeros' ? agora.rodas[roda] : 0
      const frente = (numeros[roda] - atual + 10) % 10
      const passo: 1 | -1 = frente <= 5 ? 1 : -1
      for (let i = 0; i < (passo === 1 ? frente : 10 - frente); i += 1) await this.noPuzzle({ tipo: 'girar', roda, passo })
    }
    return (await this.noPuzzle({ tipo: 'tentar' })) ?? `Pôs ${numeros.join(' ')} e conferiu.`
  }
}

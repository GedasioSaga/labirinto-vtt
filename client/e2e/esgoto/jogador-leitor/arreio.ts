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
import { tokenReachesDoor } from '../../../src/lib/doorReach'
import { deserializeMap } from '../../../src/lib/mapFile'
import { alcancePeloObjeto } from '../../../src/lib/obstaculosDeObjeto'
import { fichaAlcancaObjeto } from '../../../src/net/objetoNoHost'
import { abrirPacote } from '../../../src/net/pacoteComprimido'
import type { AcaoNoPuzzle } from '../../../src/puzzles/tipos'
import { alcancaPino } from '../../../src/regras/alcance'
import type { MapData, Token } from '../../../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from '../../helpers/lanDeMentira'
import { caminhoAte } from './caminho'
import { COMO_JOGAR, lerGesto, PASSO_DA_DIRECAO, type Gesto } from './gestos'
import { Dado, MestreRobo } from './robo'
import { descreverATela, lerATela, segurarOViteAnotando, tirarATarefaLonga, VigiaDoMestre, vigiar, type TelaDoMestre } from './vigiaDoMestre'
import { Vista, type Alvo, type TipoDeAlvo } from './vista'

const CLIENTE = 'c-leitora'
const JOGADORA = 'Bia'
const FICHA = 'Lara'
const ID_DA_FICHA = 'lara'
const ESPERA = 15_000

/** Quanto o passo espera a resposta do host antes de dizer que o mestre não respondeu. */
const ESPERA_DO_PASSO_MS = 3_000
/** Quanto o pulso espera a página do mestre (ocupada, sem o mapa, sem o canal) antes de chamar de queda. */
const ESPERA_DA_QUEDA_MS = 20_000
/** Daqui para cima, a espera do pulso vai ao registro como "ocupada". */
const OCUPADA_MS = 5_000
/** O print do mestre no instante da queda: até 300 KB. */
const FOTO_MAX_BYTES = 300_000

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
  /** O HMR do vite chega às páginas (só para reproduzir a queda de 20/12); padrão: segurado (`vigiaDoMestre.ts`). */
  soltarOVite?: boolean
}

export async function abrirArreio(op: OpcoesDoArreio): Promise<Arreio> {
  const arquivoDoMapa = Object.keys(op.disco).find((c) => c.endsWith('/map.json'))
  if (arquivoDoMapa === undefined) throw new Error('o disco não tem map.json')
  const mapa = deserializeMap(op.disco[arquivoDoMapa])
  const soltar = op.soltarOVite === true
  const vigia = new VigiaDoMestre()
  await vigiar(op.mestre, vigia, soltar)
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
  const entrar = () =>
    jogadoraEntra(op.browser, op.baseURL, rede, { clientId: CLIENTE, nome: JOGADORA, viewport: { width: 1280, height: 800 }, espera: ESPERA, antesDeAbrir: (p) => segurarOViteAnotando(p, vigia, 'jogadora', soltar) })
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
  // Daqui em diante, documento novo no mestre é recarga; a marca do documento da mesa fica guardada para o pulso.
  vigia.mesaAbriu()
  const daMesa = await op.mestre.evaluate(lerATela)
  vigia.anotar('mesa', `a mesa abriu: ${descreverATela(daMesa)}`)
  return new Arreio(op, rede, vista, new MestreRobo(new Dado(op.semente)), casasDeSala(mapa), mapa.width, vigia, daMesa.carga)
}

/** A ficha alcança o alvo pela régua do toque do host (porta, pino, objeto), no recorte dela. */
function alcancaOAlvo(mapa: MapData, eu: Token, alvo: Alvo): boolean {
  const g = mapa.grid
  const pelosObjetos = alcancePeloObjeto(mapa)
  if (alvo.tipo === 'porta') {
    const parede = mapa.walls.find((w) => w.id === alvo.id)
    return parede !== undefined && tokenReachesDoor(eu, parede, g)
  }
  if (alvo.tipo === 'pino') {
    const pino = mapa.pins.find((p) => p.id === alvo.id)
    return pino !== undefined && alcancaPino(eu, pino, g, pelosObjetos)
  }
  const objeto = mapa.props.find((p) => p.id === alvo.id)
  return objeto !== undefined && fichaAlcancaObjeto(eu, objeto, g, pelosObjetos)
}

/** Casas entre a ficha e o alvo (a maior das duas distâncias em casas, a régua do "andar até"). */
function casasAte(mapa: MapData, eu: Token, alvo: Alvo): number {
  const g = mapa.grid
  return Math.max(Math.abs(Math.floor(eu.x / g) - Math.floor(alvo.x / g)), Math.abs(Math.floor(eu.y / g) - Math.floor(alvo.y / g)))
}

export class Arreio {
  private n = 0
  /** Por que o mestre saiu do ar (página fechada, travada, sem a mesa); null = no ar. Uma vez caído, fica caído. */
  private quedaDoMestre: string | null = null
  private casasTotal = 0
  private palavrasTotal = 0
  private reqs = 0
  private readonly vistas = new Set<number>()
  /** O que o pulso viu no mestre sem ser queda (ocupado, noutra tela, diálogo fechado); vai ao registro. */
  private avisoDoMestre: string | null = null
  /** O print do mestre tirado neste gesto (queda ou tela sem o mapa). */
  private fotoDoGesto: string | null = null
  /** Onde o host deixou a ficha no último passo aceito (o recorte dela chega depois, no remendo). */
  private ultimoPasso: { x: number; y: number } | null = null

  constructor(
    private readonly op: OpcoesDoArreio,
    private readonly rede: RedeDeMentira,
    private readonly vista: Vista,
    private readonly robo: MestreRobo,
    private readonly totalDeCasas: number,
    private readonly largura: number,
    private readonly vigia: VigiaDoMestre,
    /** A marca do documento em que a mesa abriu; outra marca = a página recarregou. */
    private readonly cargaDaMesa: number | null,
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
        if (!entregou) this.cair('a página do mestre perdeu o canal da mesa')
      })
      .catch((erro: unknown) => this.cair(primeiraLinha(erro)))
    await this.rede.fila
  }

  /** A queda é uma vez só; a recarga vista pelo vigia diz o porquê melhor que o erro do `evaluate`. */
  private cair(motivo: string): void {
    this.quedaDoMestre ??= this.vigia.recarga === null ? motivo : `a página do mestre recarregou (${this.vigia.recarga}); o app voltou ao começo, sem a mesa`
  }

  /**
   * O mestre segue no ar? Até 20 s antes de chamar de queda, separando os casos: página fechada ou quebrada,
   * recarregada (outra marca de documento), sem resposta (ocupada), sem o canal da mesa, ou viva sem o mapa (noutra
   * tela: não é queda; o diálogo com "Fechar" à vista é fechado, como o mestre faria).
   */
  private async conferirOMestre(): Promise<void> {
    if (this.quedaDoMestre !== null) return
    if (this.op.mestre.isClosed()) return this.cair('a página do mestre fechou')
    if (this.vigia.quebra !== null) return this.cair(this.vigia.quebra)
    if (this.vigia.recarga !== null) return this.cair('a página do mestre recarregou')
    const inicio = Date.now()
    let ultima: TelaDoMestre | null = null
    let fechou: string | null = null
    while (Date.now() - inicio < ESPERA_DA_QUEDA_MS) {
      const resto = ESPERA_DA_QUEDA_MS - (Date.now() - inicio)
      const lida = await Promise.race([this.op.mestre.evaluate(lerATela).catch((erro: unknown) => primeiraLinha(erro)), dormir(resto).then(() => null)])
      if (lida === null) break
      if (typeof lida === 'string') {
        // "Execution context was destroyed": a página está trocando de documento; o vigia diz se foi recarga.
        if (this.op.mestre.isClosed()) return this.cair('a página do mestre fechou')
        this.vigia.anotar('pulso', `o mestre não deixou ler a tela: ${lida}`)
        await dormir(500)
        continue
      }
      ultima = lida
      if (this.cargaDaMesa !== null && lida.carga !== this.cargaDaMesa) {
        this.vigia.recarga ??= `a marca do documento mudou; tela agora: ${descreverATela(lida)}`
        return this.cair('a página do mestre recarregou')
      }
      const ms = Date.now() - inicio
      if (lida.canal && lida.canvas) {
        const avisos = [ms > OCUPADA_MS ? `o mestre ficou ocupado ${Math.round(ms / 1000)} s` : '', fechou === null ? '' : `o arreio fechou o diálogo «${fechou}» do mestre`]
        this.avisoDoMestre = avisos.filter((a) => a !== '').join('; ') || null
        return
      }
      if (lida.canal && !lida.canvas && fechou === null && lida.dialogos.length > 0) fechou = await this.fecharODialogo()
      await dormir(500)
    }
    const s = Math.round(ESPERA_DA_QUEDA_MS / 1000)
    if (ultima === null) return this.cair(`a página do mestre não responde há ${s} s (ocupada; maior tarefa longa no registro)`)
    if (!ultima.canal) return this.cair(`a página do mestre perdeu o canal da mesa há ${s} s; tela: ${descreverATela(ultima)}`)
    this.avisoDoMestre = `o mestre está noutra tela há ${s} s: ${descreverATela(ultima)}`
    console.log(`[jogador-leitor] gesto ${this.n}: ${this.avisoDoMestre}`)
  }

  /** O pulso deste gesto achou o mestre vivo, mas sem o mapa (não é queda). */
  private mestreNoutraTela(): boolean {
    return this.avisoDoMestre?.startsWith('o mestre está noutra tela') === true
  }

  /** O diálogo do mestre com "Fechar" à vista: fecha e devolve o nome dele; null = não havia botão. */
  private async fecharODialogo(): Promise<string | null> {
    const dialogo = this.op.mestre.getByRole('dialog').filter({ has: this.op.mestre.getByRole('button', { name: 'Fechar', exact: true }) }).first()
    if (!(await dialogo.isVisible().catch(() => false))) return null
    const nome = (await dialogo.getAttribute('aria-label').catch(() => null)) ?? 'sem nome'
    await dialogo.getByRole('button', { name: 'Fechar', exact: true }).first().click({ timeout: 3_000 }).catch(() => undefined)
    this.vigia.anotar('pulso', `o arreio fechou o diálogo «${nome}» do mestre`)
    return nome
  }

  /** O print do mestre agora, em %TEMP%\jogador-leitor (ao lado do registro), até 300 KB; null = não deu. */
  private async fotografar(motivo: string): Promise<string | null> {
    if (this.op.mestre.isClosed()) return null
    const arquivo = resolve(dirname(this.op.registro), `mestre-gesto-${this.n}-${Date.now()}.jpg`)
    // A qualidade desce até caber; o arquivo da tentativa seguinte grava por cima.
    for (const quality of [60, 35, 15]) {
      const foto = await this.op.mestre.screenshot({ path: arquivo, type: 'jpeg', quality, timeout: 10_000 }).catch(() => null)
      if (foto === null) return null
      if (foto.byteLength <= FOTO_MAX_BYTES) break
    }
    console.log(`[jogador-leitor] print do mestre (${motivo}): ${arquivo}`)
    return arquivo
  }

  /** A maior tarefa longa da página do mestre desde o gesto anterior (ms); null = página fora ou sem a medida. */
  private async tarefaLonga(): Promise<number | null> {
    if (this.op.mestre.isClosed()) return null
    const lida = this.op.mestre.evaluate(tirarATarefaLonga).catch(() => null)
    return Promise.race([lida, dormir(3_000).then(() => null)])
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
        this.ultimoPasso = { x: r.x, y: r.y }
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
    const jaCaido = this.quedaDoMestre !== null
    this.avisoDoMestre = null
    this.fotoDoGesto = null
    await this.conferirOMestre()
    const caiuAntes = this.quedaDoMestre !== null
    const resultado = caiuAntes ? '' : await this.fazer(gesto)
    const robo = await this.robo.atender(this.op.mestre, { gesto: textoDoGesto, mochila: (this.vista.eu()?.mochila ?? []).map((m) => m.nome) })
    if (!caiuAntes) await this.assentar()
    if (this.vigia.recarga !== null || this.vigia.quebra !== null) this.cair(this.vigia.quebra ?? 'a página do mestre recarregou')
    const queda = this.quedaDoMestre
    // Um print por estado novo: a queda (uma vez) ou o mestre noutra tela.
    const noutraTela = this.mestreNoutraTela()
    if ((queda !== null && !jaCaido) || (queda === null && noutraTela)) this.fotoDoGesto = await this.fotografar(queda ?? 'noutra tela')
    const maiorTarefaLongaMs = queda === null ? await this.tarefaLonga() : null
    const { eventos: eventosDoMestre, perdidos } = this.vigia.tirar()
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
      avisoDoMestre: this.avisoDoMestre,
      maiorTarefaLongaMs,
      eventosDoMestre,
      eventosPerdidos: perdidos,
      fotoDoMestre: this.fotoDoGesto,
    }
    appendFileSync(this.op.registro, `${JSON.stringify(linha)}\n`)
    if (queda !== null) {
      console.log(`[jogador-leitor] A MESA CAIU no gesto ${this.n}: ${queda}`)
      return `A MESA CAIU: ${queda}. O gesto não chegou ao mestre e nada do que vier daqui vale; avise quem roda o arreio.`
    }
    // Para ela, só que a tela do mestre saiu do mapa (o nome do diálogo do mestre pode entregar segredo): o resto no registro.
    const doArreio = noutraTela ? ['[arreio] a tela do mestre está fora do mapa agora; anotado no registro para quem roda o arreio.'] : []
    if (gesto.tipo === 'olhar') return [...doArreio, this.vista.descrever()].join('\n')
    if (gesto.tipo === 'mochila' || gesto.tipo === 'ajuda' || gesto.tipo === 'invalido') return [resultado, ...avisos, ...doArreio].join('\n')
    const vistaDepois = this.vista.descrever()
    // A vista igual não se repete (a 1ª rodada cega recebeu a vista inteira 30 vezes): só o que aconteceu e "Nada mudou".
    if (vistaDepois === vistaAntes) return [resultado, ...avisos, ...doArreio, 'Nada mudou.'].filter((l) => l !== '').join('\n')
    return [resultado, ...avisos, ...doArreio, '', vistaDepois].filter((l, i) => i > 0 || l !== '').join('\n')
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
      this.ultimoPasso = null
      const { andou, motivo } = await this.andarPelos(caminho)
      this.casasTotal += andou
      return this.ondeParou(gesto.alvo, andou, caminho.length, motivo)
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

  /**
   * O fim do "andar até": ao alcance do toque (a régua do host: porta, pino, objeto) ou a quantas casas parou. Na 2ª
   * rodada cega ela andou "até o3", ouviu "Andou 2 casas até o3." e não sabia se já alcançava o painel.
   */
  private ondeParou(apelido: string, andou: number, total: number, motivo: string | null): string {
    const eu = this.vista.eu()
    const tela = this.vista.tela
    const alvo = this.vista.alvo(apelido)
    const casas = (n: number): string => `${n} ${n === 1 ? 'casa' : 'casas'}`
    if (eu === null || tela === null || alvo === null) return motivo === null ? `Andou ${casas(andou)} até ${apelido}.` : `Andou ${andou} de ${casas(total)} e parou: ${motivo}.`
    const ficha = { ...eu, ...(this.ultimoPasso ?? {}) }
    if (alcancaOAlvo(tela.map, ficha, alvo)) {
      if (motivo !== null) return `Andou ${andou} de ${casas(total)} e parou: ${motivo}. ${apelido} está ao alcance do toque.`
      return andou === 0 ? `Já estava encostada: ${apelido} está ao alcance do toque.` : `Andou ${casas(andou)} até ${apelido}; ${apelido} está ao alcance do toque.`
    }
    const longe = `parou a ${casas(casasAte(tela.map, ficha, alvo))} de ${apelido}, fora do alcance do toque`
    return motivo === null ? `Andou ${casas(andou)} e ${longe}.` : `Andou ${andou} de ${casas(total)} e ${longe}: ${motivo}.`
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

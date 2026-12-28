/**
 * O FUNDO PINTADO (27/12/2026): o rio, o campo, a cidade... de um mapa inteiro, sem ladrilho. O plano sabe pintar qualquer
 * pedaço (`lib/vista/fundos/grandes/`); aqui se decide QUAIS:
 * - longe, uma imagem só do mapa inteiro com a margem em volta, que acaba numa bruma da cor média dela;
 * - de perto, blocos pequenos do que está na tela, pintados aos poucos, do meio para fora, no nível de nitidez que o zoom pede.
 *   Enquanto um bloco não chega, a imagem de longe segura o lugar dele.
 * Os blocos que saem da tela são soltos: o fundo inteiro cabe em 34 MB de placa.
 *
 * O "Exportar imagem" tem mais pontos que a imagem de longe, e os blocos são só os do pedaço à vista: ele pinta uma imagem
 * dele (`prepararImagem`), solta logo depois.
 */
import { CanvasSource, Container, Sprite, Texture } from 'pixi.js'
import { passarAHora } from '../../lib/vista/fundos/horaDoFundo'
import { PONTOS_POR_CASA, suave, tela, type Ctx } from '../../lib/vista/fundos/pincel'
import { folgaDoPlano, type Caixa, type PlanoPintado } from '../../lib/vista/fundos/grandes/plano'
import { PLANOS } from '../../lib/vista/fundos/grandes/planos'
import { FICHA_DO_FUNDO } from '../../regras/fundoDaCena'
import type { IdDoFundo } from '../../types/mapa/vista'
import { ladoDoDesenho, lugarDoPintado, type DesenhoNoPalco, type PedidoDoDesenho, type QuadroDoFundo } from './desenhoNoPalco'

export const ehPintado = (fundo: IdDoFundo): boolean => PLANOS[fundo] !== undefined

/** A imagem do mapa inteiro: 16,8 MB. */
const LADO_DE_LONGE = 2048
/** Bloco pequeno sobra pouco fora da tela: 0,26 MB cada. */
const LADO_DO_BLOCO = 256
/** O primeiro é o de um desenho encolhido pelo "Tamanho": a imagem de longe dele cobre mais casas e sai com menos pontos em cada uma. */
const PONTOS_DO_NIVEL = [3.5, 6, 11, 17, 26, 40] as const
/** Uma tela de 1920 x 1080 pede até 54 no zoom em que cada nível está no ponto. 64 blocos = 16,8 MB: com a imagem de longe, 34 MB. */
const BLOCOS_GUARDADOS = 64
/** Uma imagem ainda serve esticada até aqui, a de longe e a dos blocos. */
const ESTICA_ATE = 1.3
/** Rodando a roda do mouse os níveis passam correndo: o bloco só começa com o zoom parado este tanto (ms). */
const ZOOM_PARADO_MS = 90
const APARECER_MS = 160
/** Uma folha grande sai em faixas desta área, em casas (na imagem de longe de um mapa de 200 x 200 são 8), e nunca mais baixas que isto, em px. */
const CASAS_DA_FAIXA = 20_000
const PASSO_DA_FAIXA = 16

/** A bruma da beira do desenho: a textura (1 MB) e quantas casas ela leva para fechar. */
const LADO_DA_BRUMA = 512
const CASAS_DA_BRUMA = 14

/**
 * Quem arrasta para muito longe do mapa vê o desenho sumir numa bruma da cor média dele, e nunca uma borda. Antes eram cópias
 * espelhadas em volta: a cidade e o túnel mostravam o avesso deles mesmos.
 */
function pintarBruma(longe: HTMLCanvasElement, total: number): { textura: Texture; cor: number } | null {
  const amostra = tela(32, 32)
  const t = tela(LADO_DA_BRUMA, LADO_DA_BRUMA)
  if (amostra === null || t === null) return null
  amostra.x.imageSmoothingQuality = 'high'
  amostra.x.drawImage(longe, 0, 0, 32, 32)
  const soma = [0, 0, 0]
  const pontos = amostra.x.getImageData(0, 0, 32, 32).data
  for (let i = 0; i < pontos.length; i += 4) for (let c = 0; c < 3; c += 1) soma[c] += pontos[i + c]
  const media = soma.map((v) => Math.round(v / (32 * 32)))
  const imagem = t.x.createImageData(LADO_DA_BRUMA, LADO_DA_BRUMA)
  const casas = total / LADO_DA_BRUMA
  for (let j = 0; j < LADO_DA_BRUMA; j += 1) for (let i = 0; i < LADO_DA_BRUMA; i += 1) {
    const o = (j * LADO_DA_BRUMA + i) * 4
    // Dois pontos antes da beira já está fechada: a emenda com a cor lisa de fora não aparece.
    const daBeira = Math.max(0, Math.min(i, j, LADO_DA_BRUMA - 1 - i, LADO_DA_BRUMA - 1 - j) - 2) * casas
    for (let c = 0; c < 3; c += 1) imagem.data[o + c] = media[c]
    imagem.data[o + 3] = suave(CASAS_DA_BRUMA, 0, daBeira) * 255
  }
  t.x.putImageData(imagem, 0, 0)
  return { textura: new Texture({ source: new CanvasSource({ resource: t.c, scaleMode: 'linear' }) }), cor: media.reduce((n, c) => (n << 8) | c, 0) }
}

interface Bloco {
  readonly textura: Texture
  readonly sprites: readonly [Sprite, Sprite]
  readonly nivel: number
  visto: number
}
interface Falta {
  readonly chave: string
  readonly nivel: number
  readonly i: number
  readonly j: number
}

const casasDoBloco = (nivel: number): number => LADO_DO_BLOCO / PONTOS_DO_NIVEL[nivel]

/** O que cabe na tela, em blocos deste nível, preso ao desenho. */
function blocosNaTela(nivel: number, lugar: { x: number; y: number; escala: number }, larg: number, alt: number, ini: number, fim: number) {
  const casas = casasDoBloco(nivel)
  const faixa = (origem: number, daTela: number) => {
    const de = Math.max(ini, -origem / lugar.escala)
    const ate = Math.min(fim, (daTela - origem) / lugar.escala)
    return [Math.floor(de / casas), Math.ceil(ate / casas)] as const
  }
  const [i0, i1] = faixa(lugar.x, larg)
  const [j0, j1] = faixa(lugar.y, alt)
  return { i0, i1, j0, j1, quantos: Math.max(0, i1 - i0) * Math.max(0, j1 - j0), casas }
}

export interface OpcoesDoPintado {
  /** O pedido ainda vale? */
  readonly vale: () => boolean
  /** Chegou um bloco: a tela precisa de um quadro novo. */
  readonly aoMudar: () => void
  /** Pontos da tela por px: num monitor a 150%, o mesmo zoom pede um desenho mais nítido. */
  readonly densidade: () => number
}

export async function criarFundoPintado(pedido: PedidoDoDesenho, { vale, aoMudar, densidade }: OpcoesDoPintado): Promise<DesenhoNoPalco | null> {
  const criar = PLANOS[pedido.fundo]
  if (criar === undefined) return null
  const { hora, jaEscuro = false, desfoque = 0 } = pedido
  const lado = ladoDoDesenho(pedido.lado, pedido.tamanho)
  const plano: PlanoPintado = await criar(lado, pedido.cor ?? FICHA_DO_FUNDO[pedido.fundo].cor, pedido.tamanho)
  const comHora = FICHA_DO_FUNDO[pedido.fundo].semHora === undefined

  /**
   * O navegador guarda as pinceladas e só as pinta de verdade quando alguém pede a imagem: dezenas de milhares de copas
   * guardadas travavam a tela por meio segundo na chegada do fundo. Aqui cada faixa é pintada de verdade antes da seguinte.
   */
  async function pintarEmFaixas(x: Ctx, res: number, c: Caixa): Promise<void> {
    const alta = x.canvas.height
    const faixa = Math.max(1, Math.floor(((CASAS_DA_FAIXA / c.w) * res) / PASSO_DA_FAIXA)) * PASSO_DA_FAIXA
    if (faixa >= alta) return plano.pintarRegiao(x, res, c)
    for (let de = 0; de < alta; de += faixa) {
      const z = { x: c.x, y: c.y + de / res, w: c.w, h: Math.min(faixa, alta - de) / res }
      x.save()
      x.beginPath()
      x.rect(z.x, z.y, z.w, z.h)
      x.clip()
      await plano.pintarRegiao(x, res, z)
      x.restore()
      // Ler um ponto é o pedido que faz pintar já.
      x.getImageData(0, 0, 1, 1)
    }
  }

  /** Pinta uma caixa numa folha do tamanho dela, com a hora, as luzes e o desfoque. */
  async function folha(z: Caixa, res: number, largura: number): Promise<HTMLCanvasElement | null> {
    const borrao = (desfoque * res) / PONTOS_POR_CASA
    // O borrão lê os vizinhos: a folha sai maior, e só o miolo dela fica.
    const sobra = borrao > 0.2 ? Math.ceil(borrao * 3) : 0
    const t = tela(largura + sobra * 2, largura + sobra * 2)
    if (t === null) return null
    const c = { x: z.x - sobra / res, y: z.y - sobra / res, w: z.w + (sobra * 2) / res, h: z.h + (sobra * 2) / res }
    const noLugar = (x: Ctx) => { x.scale(res, res); x.translate(-c.x, -c.y) }
    noLugar(t.x)
    await pintarEmFaixas(t.x, res, c)
    if (comHora && !jaEscuro) passarAHora(t.x, t.c.width, t.c.height, hora)
    if (comHora && hora !== 'dia') plano.acender?.(t.x, c, hora === 'noite' ? 1 : 0.4)
    if (sobra === 0) return t.c
    const s = tela(largura, largura)
    if (s === null) return t.c
    s.x.filter = `blur(${borrao}px)`
    s.x.drawImage(t.c, -sobra, -sobra)
    return s.c
  }

  const total = lado + plano.folga * 2
  const resDeLonge = LADO_DE_LONGE / total
  const longe = await folha({ x: -plano.folga, y: -plano.folga, w: total, h: total }, resDeLonge, LADO_DE_LONGE)
  if (longe === null || !vale()) return null
  const texturaDeLonge = new Texture({ source: new CanvasSource({ resource: longe, scaleMode: 'linear' }) })

  const bruma = pintarBruma(longe, total)

  const montar = (porTras: boolean) => {
    const no = new Container()
    const visao = new Container()
    const por = (dentro: Container, textura: Texture, x: number, y: number, w: number, h: number, cor = 0xffffff): void => {
      const s = dentro.addChild(new Sprite(textura))
      s.setSize(w, h)
      s.position.set(x, y)
      s.tint = cor
    }
    const ini = -plano.folga
    por(visao, texturaDeLonge, ini, ini, total, total)
    const deBlocos = new Container()
    const daBruma = new Container()
    if (bruma !== null) {
      por(daBruma, bruma.textura, ini, ini, total, total)
      // Fora do desenho, só a cor dela, até bem além de onde a câmera vai. Quatro faixas que não se sobrepõem.
      const [fim, longeDaqui] = [ini + total, total * 8]
      const comprida = total + longeDaqui * 2
      por(daBruma, Texture.WHITE, ini - longeDaqui, ini - longeDaqui, comprida, longeDaqui, bruma.cor)
      por(daBruma, Texture.WHITE, ini - longeDaqui, fim, comprida, longeDaqui, bruma.cor)
      por(daBruma, Texture.WHITE, ini - longeDaqui, ini, longeDaqui, total, bruma.cor)
      por(daBruma, Texture.WHITE, fim, ini, longeDaqui, total, bruma.cor)
    }
    no.addChild(...(porTras ? [daBruma, deBlocos, visao] : [visao, deBlocos, daBruma]))
    return { no, visao, deBlocos }
  }
  const copias = [montar(false), montar(true)] as const
  const blocos = new Map<string, Bloco>()
  let faltam: Falta[] = []
  let nivelNaTela = -1
  let volta = 0
  let naTela = ''
  let mudouONivelEm = 0
  let pintando = false
  let destruido = false
  /** O pedaço do "Exportar imagem", na nitidez dela. Só a cópia de baixo do mundo o tem: a jogadora não exporta. */
  let daImagem: Sprite | null = null

  function soltarDaImagem(qual: Sprite | null): void {
    if (qual === null || qual.destroyed) return
    if (daImagem === qual) daImagem = null
    qual.destroy({ texture: true, textureSource: true })
  }

  function soltarBloco(chave: string, b: Bloco): void {
    for (const s of b.sprites) s.destroy()
    b.textura.destroy(true)
    blocos.delete(chave)
  }

  /** Só o nível do zoom de agora aparece; o de antes fica até o novo cobrir a tela. */
  function arrumar(): void {
    const completo = faltam.length === 0 && !pintando
    for (const b of blocos.values()) for (const s of b.sprites) s.visible = nivelNaTela >= 0 && (b.nivel === nivelNaTela || !completo)
    podar()
  }

  function podar(): void {
    if (blocos.size <= BLOCOS_GUARDADOS) return
    const velhos = [...blocos].filter(([, b]) => b.visto < volta).sort((a, b) => a[1].visto - b[1].visto)
    for (const [chave, b] of velhos.slice(0, blocos.size - BLOCOS_GUARDADOS)) soltarBloco(chave, b)
  }

  /** O bloco entra por cima da imagem de longe sem piscar. */
  function aparecer(sprites: readonly Sprite[]): void {
    const desde = performance.now()
    const passo = () => {
      if (destruido) return
      const f = Math.min(1, (performance.now() - desde) / APARECER_MS)
      for (const s of sprites) if (!s.destroyed) s.alpha = f
      aoMudar()
      if (f < 1) requestAnimationFrame(passo)
    }
    passo()
  }

  async function pintarOsQueFaltam(): Promise<void> {
    if (pintando) return
    pintando = true
    try {
      for (;;) {
        while (performance.now() - mudouONivelEm < ZOOM_PARADO_MS) await new Promise((pronto) => setTimeout(pronto, ZOOM_PARADO_MS))
        const proximo = faltam.shift()
        if (proximo === undefined || destruido) break
        const { chave, nivel, i, j } = proximo
        if (blocos.has(chave) || nivel !== nivelNaTela) continue
        const casas = casasDoBloco(nivel)
        const imagem = await folha({ x: i * casas, y: j * casas, w: casas, h: casas }, PONTOS_DO_NIVEL[nivel], LADO_DO_BLOCO)
        if (imagem === null || destruido) break
        const textura = new Texture({ source: new CanvasSource({ resource: imagem, scaleMode: 'linear' }) })
        const criarSprite = (deBlocos: Container): Sprite => {
          const s = new Sprite(textura)
          s.scale.set(1 / PONTOS_DO_NIVEL[nivel])
          s.position.set(i * casas, j * casas)
          s.alpha = 0
          // O nível de agora fica por cima do de antes; na cópia que pinta por trás, isso é entrar primeiro.
          return deBlocos === copias[1].deBlocos ? deBlocos.addChildAt(s, 0) : deBlocos.addChild(s)
        }
        const sprites = [criarSprite(copias[0].deBlocos), criarSprite(copias[1].deBlocos)] as const
        blocos.set(chave, { textura, sprites, nivel, visto: volta })
        podar()
        aparecer(sprites)
      }
    } catch (erro: unknown) {
      // Fica a imagem de longe: o mapa não pode cair por causa do fundo.
      console.error('[fundo] um pedaço do fundo da cena falhou', erro)
    } finally {
      pintando = false
      // O último acabou de entrar: o nível de antes só sai quando ele já se vê inteiro.
      setTimeout(() => {
        if (destruido) return
        arrumar()
        aoMudar()
      }, APARECER_MS)
    }
  }

  function escolherNivel(lugar: { x: number; y: number; escala: number }, larg: number, alt: number): number {
    const pedidos = lugar.escala * densidade()
    if (pedidos < resDeLonge * ESTICA_ATE) return -1
    // O primeiro nível nítido o bastante para este zoom; se ele não cabe na conta dos blocos, o de baixo, enquanto ganhar da imagem de longe.
    const nitido = PONTOS_DO_NIVEL.findIndex((pontos) => pontos * ESTICA_ATE >= pedidos)
    for (let nivel = nitido < 0 ? PONTOS_DO_NIVEL.length - 1 : nitido; nivel >= 0 && PONTOS_DO_NIVEL[nivel] > resDeLonge; nivel -= 1) {
      if (blocosNaTela(nivel, lugar, larg, alt, -plano.folga, lado + plano.folga).quantos <= BLOCOS_GUARDADOS) return nivel
    }
    return -1
  }

  /** Confere o que a tela pede. Roda antes de cada quadro, então mexer nos nós fica para depois dele. */
  function conferir(lugar: { x: number; y: number; escala: number }, larg: number, alt: number): void {
    const nivel = escolherNivel(lugar, larg, alt)
    const f = nivel < 0 ? null : blocosNaTela(nivel, lugar, larg, alt, -plano.folga, lado + plano.folga)
    const agora = f === null ? '' : [nivel, f.i0, f.i1, f.j0, f.j1].join('|')
    if (agora === naTela) return
    naTela = agora
    volta += 1
    if (nivel !== nivelNaTela) mudouONivelEm = performance.now()
    nivelNaTela = nivel
    faltam = []
    if (f !== null) {
      const [ci, cj] = [(f.i0 + f.i1 - 1) / 2, (f.j0 + f.j1 - 1) / 2]
      for (let j = f.j0; j < f.j1; j += 1) for (let i = f.i0; i < f.i1; i += 1) {
        const chave = `${nivel}|${i}|${j}`
        const pronto = blocos.get(chave)
        if (pronto !== undefined) pronto.visto = volta
        else faltam.push({ chave, nivel, i, j })
      }
      faltam.sort((a, b) => Math.hypot(a.i - ci, a.j - cj) - Math.hypot(b.i - ci, b.j - cj))
    }
    setTimeout(() => {
      if (destruido) return
      arrumar()
      aoMudar()
      if (faltam.length > 0) void pintarOsQueFaltam()
    }, 0)
  }

  const chaveDoPlano = ({ fundo, cor, hora: h, jaEscuro: j = false, desfoque: d = 0, lado: l, tamanho }: PedidoDoDesenho): string => {
    const doDesenho = ladoDoDesenho(l, tamanho)
    // O túnel é igual a qualquer hora: trocar de dia para noite não pinta tudo de novo.
    const daHora = FICHA_DO_FUNDO[fundo].semHora === undefined ? [h, j] : []
    return [fundo, cor, ...daHora, d, doDesenho, folgaDoPlano(doDesenho, tamanho)].join('|')
  }
  const chave = chaveDoPlano(pedido)

  return {
    nos: [copias[0].no, copias[1].no],
    escuroDeFabrica: 0,
    aceitar: (novo) => chaveDoPlano(novo) === chave,
    tingir(copia, tinta) {
      copias[copia].no.tint = tinta.reduce((cor, c) => (cor << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0)
    },
    sincronizar(quadro: QuadroDoFundo) {
      const lugar = lugarDoPintado(quadro, lado)
      for (const { no } of copias) {
        no.position.set(lugar.x, lugar.y)
        no.scale.set(lugar.escala)
      }
      const aDaImagem = quadro.dePassagem && daImagem !== null
      if (daImagem !== null) daImagem.visible = aDaImagem
      copias[0].deBlocos.visible = !aDaImagem
      if (!quadro.dePassagem) conferir(lugar, quadro.tela.width, quadro.tela.height)
    },
    async prepararImagem(quadro: QuadroDoFundo) {
      const { x, y, escala } = lugarDoPintado(quadro, lado)
      if (escala <= resDeLonge * ESTICA_ATE) return () => undefined
      const largura = Math.ceil(Math.max(quadro.tela.width, quadro.tela.height))
      const z = { x: -x / escala, y: -y / escala, w: largura / escala, h: largura / escala }
      const imagem = await folha(z, escala, largura)
      if (imagem === null || destruido) return () => undefined
      const s = new Sprite(new Texture({ source: new CanvasSource({ resource: imagem, scaleMode: 'linear' }) }))
      s.scale.set(1 / escala)
      s.position.set(z.x, z.y)
      s.visible = false
      soltarDaImagem(daImagem)
      daImagem = copias[0].visao.addChild(s)
      return () => soltarDaImagem(s)
    },
    destruir() {
      destruido = true
      soltarDaImagem(daImagem)
      for (const [k, b] of blocos) soltarBloco(k, b)
      for (const { no } of copias) no.destroy({ children: true })
      texturaDeLonge.destroy(true)
      bruma?.textura.destroy(true)
    },
  }
}

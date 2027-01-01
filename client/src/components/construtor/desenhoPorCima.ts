/**
 * O QUE SE DESENHA POR CIMA DO MAPA NO CONSTRUTOR: a resposta de cada gesto no mesmo quadro do mouse. A conta do worker leva um instante; o
 * traço, a alça, a casa na mão e o que já foi pedido (`esperando`) aparecem antes dela. É tela do mestre: não entra no mapa nem vai à jogadora.
 */
import { caixaDosPontos, comprimento, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { tracoDaForma } from '../../regras/cidade/mar/campo'
import { curva } from '../../regras/cidade/mar/curvas'
import { MURALHA_PADRAO } from '../../regras/cidade/muralha'
import { OBRAS, PREDIOS, SOLTAS, ZONAS, AREAS, tipoDeRua } from '../../regras/construtor/catalogo'
import { encaixe } from '../../regras/construtor/casas'
import { MATERIAIS_DA_MAO } from '../../regras/construtor/chaoNaMao'
import type { GestoDoConstrutor, Onde } from '../../regras/construtor/gestos'
import { circulo } from '../../regras/construtor/indice'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, linhaDoMuro, portaDaCasa } from '../../regras/construtor/lugares'
import { lugarPertoDoMuro, noLugarDoMuro } from '../../regras/construtor/noMuro'
import type { OQueVaiNoMuro } from '../../regras/construtor/muroNaMao'
import { estaTrancada, pontosQueSePuxam, type Alca } from '../../regras/construtor/naTela'
import { COLUNAS, type Olhar, type QuarteiraoVisto } from '../../regras/construtor/olhar'
import { linhasDaGrade } from '../../regras/construtor/ruas'
import type { AguaDaCidade, Casa, ChaoDaRua, Escolhido, Muro, Obra } from '../../regras/construtor/tipos'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { genteDoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { npcDoMapa, rodaDoNpc } from '../../stores/construtor/genteDaTela'
import { contornoDoGesto, DE_LINHA, raioDaAgua } from '../../stores/construtor/gestosDaTela'
import { ehArea, useMaoDoConstrutor, type FormaDoTraco, type OQueNasce } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { formaDaMao, type Acao, type Fantasma, type MaoNoMapa } from './maoNoMapa'
import { desenharQuantos, desenharVista } from './vistas/desenharVista'

const [LATAO, CREME, RUIM, BOM] = ['#f3ba66', '#fff3da', '#f0897f', '#b9d98a']
const [TINTA, DISCO, BORDA] = ['#1c1608', 'rgba(35, 27, 18, 0.96)', 'rgba(20, 14, 8, 0.85)']
const CORES_DO_CHAO: Readonly<Record<ChaoDaRua, string>> = { 'terra-batida': '#b79a72', cascalho: '#a99d8b', paralelepipedo: '#9c978d', lajotas: '#b9b2a4', asfalto: '#5e6064' }
const TELHADO_DE_RASCUNHO = '#b0755a'
/** Mais que isto escolhido, o traço de cada um afina e só a caixa do grupo fala alto. */
const MUITOS = 60
/** Quanto da rua, de cada lado, os lotes ocupam no rascunho. */
const LOTES = 13
const AGUA = '#5d93ad'
const PEDRA_DO_MURO = '#8f8a80'

const GENTE = '#f6e3a0'
const corDoChao = (material: string): string => MATERIAIS_DA_MAO.find((m) => m.id === material)?.cor ?? CREME
const corDe = (tipo: OQueNasce): string => (ehArea(tipo) ? AREAS[tipo].cor : ZONAS[tipo].cor)
const fechar = (p: readonly Ponto[]): readonly Ponto[] => [...p, p[0]]

export interface VistaDoMapa {
  readonly x: number
  readonly y: number
  /** Pixels da tela por casa da grade. */
  readonly escala: number
  readonly dpr: number
}

/** A mancha de um quarteirão numa imagem de meias casas: mil quadradinhos por quadro pesariam. */
const imagens = new WeakMap<QuarteiraoVisto, { readonly cor: string; readonly imagem: HTMLCanvasElement; readonly canto: Ponto }>()
function imagemDo(q: QuarteiraoVisto, cor: string): { readonly imagem: HTMLCanvasElement; readonly canto: Ponto } | null {
  const pronta = imagens.get(q)
  if (pronta?.cor === cor) return pronta
  const [x0, y0] = [Math.floor(q.caixa[0] * 2), Math.floor(q.caixa[1] * 2)]
  const imagem = document.createElement('canvas')
  imagem.width = Math.ceil(q.caixa[2] * 2) - x0
  imagem.height = Math.ceil(q.caixa[3] * 2) - y0
  const ctx = imagem.getContext('2d')
  if (ctx === null) return null
  ctx.fillStyle = cor
  for (const k of q.chaves) ctx.fillRect((k % COLUNAS) - x0, Math.floor(k / COLUNAS) - y0, 1, 1)
  const nova = { cor, imagem, canto: [x0 / 2, y0 / 2] as const } // as const: o canto é um ponto, não uma lista
  imagens.set(q, nova)
  return nova
}

export function desenharPorCima(ctx: CanvasRenderingContext2D, vista: VistaDoMapa, olhar: Olhar | null, mao: MaoNoMapa): void {
  const { canvas } = ctx
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(vista.escala * vista.dpr, 0, 0, vista.escala * vista.dpr, vista.x * vista.dpr, vista.y * vista.dpr)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const px = 1 / vista.escala
  const estado = useMaoDoConstrutor.getState()
  const { selecao, esperando, recado, npc: npcEscolhido } = useConstrutorStore.getState()

  const caminho = (p: readonly Ponto[], fecha = false): void => {
    ctx.beginPath()
    p.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    if (fecha) ctx.closePath()
  }
  /** Traço claro com borda escura: aparece no mar, no telhado e na grama. */
  const contornar = (cor: string, largo = 2, tracejado: readonly number[] = []): void => {
    ctx.setLineDash(tracejado.map((v) => v * px))
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.7)'
    ctx.lineWidth = (largo + 2.2) * px
    ctx.stroke()
    ctx.strokeStyle = cor
    ctx.lineWidth = largo * px
    ctx.stroke()
    ctx.setLineDash([])
  }
  const encher = (cor: string, quanto: number): void => {
    ctx.fillStyle = cor
    ctx.globalAlpha = quanto
    ctx.fill()
    ctx.globalAlpha = 1
  }
  const riscar = (cor: string, largo: number, quanto = 1): void => {
    ctx.globalAlpha = quanto
    ctx.strokeStyle = cor
    ctx.lineWidth = largo
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  const roda = (x: number, y: number, r: number): void => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }
  /** Texto do mesmo tamanho em qualquer distância. */
  const rotulo = (x: number, y: number, frase: string, cor: string, noMeio = false): void => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(px, px)
    ctx.font = "600 13px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
    const l = ctx.measureText(frase).width
    const dx = noMeio ? -l / 2 : 0
    ctx.fillStyle = 'rgba(23, 19, 14, 0.92)'
    ctx.beginPath()
    ctx.roundRect(dx - 9, -17, l + 18, 25, 7)
    ctx.fill()
    ctx.fillStyle = cor
    ctx.fillText(frase, dx, 0)
    ctx.restore()
  }
  const oQuarteirao = (q: QuarteiraoVisto | null, cor: string): void => {
    const desenho = q === null ? null : imagemDo(q, cor)
    if (desenho === null) return
    ctx.globalAlpha = 0.36
    ctx.drawImage(desenho.imagem, desenho.canto[0], desenho.canto[1], desenho.imagem.width / 2, desenho.imagem.height / 2)
    ctx.globalAlpha = 1
  }

  /** O traço que se vê de cada coisa, e se ele fecha. */
  function tracoDe({ tabela, id }: Escolhido): { readonly p: readonly Ponto[]; readonly fecha: boolean; readonly largo: number } | null {
    if (olhar === null) return null
    if (tabela === 'ruas' || tabela === 'obras') {
      const r = olhar.pega(tabela, id)
      return r === null ? null : { p: linhaDaRua(r), fecha: false, largo: r.largura }
    }
    if (tabela === 'muros') {
      const m = olhar.pega(tabela, id)
      return m === null ? null : { p: linhaDoMuro(m), fecha: false, largo: m.largura }
    }
    if (tabela === 'aguas') {
      const a = olhar.pega(tabela, id)
      return a === null ? null : { p: tracoDaForma(a), fecha: a.raio === undefined, largo: (a.raio ?? 0) * 2 }
    }
    const p = olhar.pontosDe({ tabela, id })
    return p.length < 3 ? null : { p, fecha: true, largo: 0 }
  }
  function marcar(item: Escolhido, cor: string, largo: number): void {
    const { tabela, id } = item
    if (olhar === null) return
    if (tabela === 'plantas') {
      const planta = olhar.pega('plantas', id)
      if (planta === null) return
      roda(planta.x, planta.y, Math.max(planta.r, 5 * px))
      contornar(cor, largo)
      return
    }
    if (tabela === 'zonas' && !olhar.bairros.has(id)) {
      // Bairro só pintado não tem beira: acendem as casas dele.
      ctx.beginPath()
      for (const casa of olhar.dados.tabelas.casas) {
        if (casa.zona !== id) continue
        cantosDaCasa(casa).forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
        ctx.closePath()
      }
      encher(cor, 0.4)
      return
    }
    const traco = tracoDe(item)
    if (traco === null) return
    caminho(traco.p, traco.fecha)
    if (traco.largo > 0) {
      // A beira dos dois lados: a rua aparece acesa sem sumir embaixo da cor.
      riscar(cor, traco.largo + 4 * px, 0.32)
      contornar(cor, 1.4, [6, 5])
      return
    }
    if (tabela === 'zonas' && cor === LATAO) encher(LATAO, 0.1)
    contornar(cor, largo)
  }

  function escolhidos(): void {
    if (olhar === null) return
    if (selecao.quarteirao !== null) {
      const dono = olhar.donoDoChao(...selecao.quarteirao)
      if (dono !== null) marcar({ tabela: 'zonas', id: dono.id }, CREME, 1.2)
      oQuarteirao(olhar.quarteirao(...selecao.quarteirao), LATAO)
    }
    const { itens } = selecao
    for (const item of itens) {
      marcar(item, LATAO, itens.length > MUITOS ? 1.2 : 2.2)
      if (itens.length > MUITOS || !estaTrancada(olhar, item)) continue
      const casa = item.tabela === 'casas' ? olhar.pega('casas', item.id) : null
      if (casa !== null) cadeado(casa.x, casa.y)
      else {
        const p = tracoDe(item)?.p ?? []
        if (p.length > 0) cadeado(...p[Math.floor(p.length / 2)])
      }
    }
    const caixa = itens.length > 1 ? olhar.caixaDe(itens) : null
    if (caixa === null) return
    const [x0, y0, x1, y1] = [caixa[0] - 3 * px, caixa[1] - 3 * px, caixa[2] + 3 * px, caixa[3] + 3 * px]
    caminho([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true)
    contornar(LATAO, 1.2, [7, 6])
  }
  function cadeado(x: number, y: number): void {
    const u = 7 * px
    ctx.beginPath()
    ctx.arc(x, y - u * 0.5, u * 0.55, Math.PI, 0)
    ctx.strokeStyle = CREME
    ctx.lineWidth = 2 * px
    ctx.stroke()
    ctx.fillStyle = CREME
    ctx.fillRect(x - u * 0.8, y - u * 0.5, u * 1.6, u * 1.2)
  }

  // -------------------------------------------------------------- manchas e traços

  /** A forma do pincel, do quarteirão ou do contorno, na cor do que vai nascer ou sair. */
  function mancha(onde: Onde, cor: string, tirando: boolean): void {
    if (onde.como === 'quarteirao') return oQuarteirao(olhar?.quarteirao(...onde.em) ?? null, cor)
    if (onde.como === 'pincel') {
      caminho(onde.linha.length > 1 ? onde.linha : [onde.linha[0], onde.linha[0]])
      // Um véu claro por baixo: sem ele o verde das casas simples some em cima do capim.
      if (!tirando) riscar(CREME, onde.raio * 2 + 5 * px, 0.3)
      return riscar(cor, onde.raio * 2, 0.3)
    }
    caminho(onde.como === 'mao' ? onde.linha : onde.contorno, true)
    encher(cor, 0.34)
    return contornar(tirando ? RUIM : CREME, 2)
  }
  function fita(linha: readonly Ponto[], tipo: string | undefined, largura: number | undefined, nascem: string | null): void {
    const { chao, largura: daRua } = tipoDeRua(tipo)
    const largo = largura ?? daRua
    caminho(linha)
    if (nascem !== null) {
      ctx.lineCap = 'butt'
      riscar(nascem, largo + LOTES, 0.34)
      ctx.lineCap = 'round'
    }
    riscar(CORES_DO_CHAO[chao], largo)
    contornar(CREME, 1.2, [5, 5])
  }
  // -------------------------------------------------------------- a água, o cais e o muro

  function aAgua(a: Pick<AguaDaCidade, 'p' | 'raio' | 'faz' | 'beira'>): void {
    caminho(tracoDaForma(a), a.raio === undefined)
    if (a.raio !== undefined) {
      // A beira de pedra do canal aparece no rascunho.
      if (a.beira === 'cais') riscar(CORES_DO_CHAO.lajotas, a.raio * 2 + 1.6, 0.9)
      riscar(AGUA, a.raio * 2, 0.9)
    } else encher(a.faz === 'terra' ? corDoChao('areia') : AGUA, 0.5)
    contornar(CREME, 1.2, [5, 5])
  }
  function aObra(o: Pick<Obra, 'p' | 'reta' | 'largura' | 'chao'>): void {
    caminho(linhaDaRua(o))
    riscar(CORES_DO_CHAO[o.chao], o.largura, 0.92)
    contornar(CREME, 1.2, [5, 5])
  }
  function oMuro(m: Pick<Muro, 'p' | 'fechada' | 'largura'>): void {
    caminho(linhaDoMuro(m))
    riscar(PEDRA_DO_MURO, m.largura, 0.92)
    contornar(CREME, 1.2, [5, 5])
  }
  /** O traço da gaveta Água e muros, na cor e na largura do que vai nascer. */
  function aPecaDaAgua(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
    const { peca, largo } = estado.agua
    const p = contornoDoGesto(forma, pontos, 32)
    if (peca === 'rio' || peca === 'canal') return aAgua({ p, raio: largo[peca] / 2, faz: 'agua', beira: peca === 'canal' ? 'cais' : 'praia' })
    if (peca === 'muro') return oMuro({ p, fechada: !DE_LINHA.has(forma), largura: largo.muro })
    if (peca === 'quebramar' || peca === 'pier' || peca === 'cais') return aObra({ p, reta: false, largura: largo[peca], chao: OBRAS[peca].chao })
    return mancha(ondeDo(forma, pontos), peca === 'terra' ? corDoChao('areia') : AGUA, false)
  }
  /** O que muda no muro escolhido: a pedra com a medida nova, e cada torre, portão e canhão no lugar novo. */
  function asPartesDoMuro(muro: Muro, partes: Partial<Muro>): void {
    if ('p' in partes || 'largura' in partes || 'fechada' in partes) oMuro({ ...muro, ...partes })
    const postos: readonly (readonly [OQueVaiNoMuro, Ponto])[] = [
      ...(partes.postas ?? []).map((l): readonly [OQueVaiNoMuro, Ponto] => ['torre', noLugarDoMuro(muro, l).em]),
      ...(partes.portoes ?? []).map((l): readonly [OQueVaiNoMuro, Ponto] => ['portao', noLugarDoMuro(muro, l).em]),
      ...(partes.canhoes ?? []).map(({ em }): readonly [OQueVaiNoMuro, Ponto] => ['canhao', noLugarDoMuro(muro, em).em]),
    ]
    for (const [oQue, [x, y]] of postos) naPedra(oQue, x, y, true)
  }

  function corDoTraco(): { readonly cor: string; readonly tirando: boolean } {
    const { gaveta, zonas, verde, chao, gente } = estado
    const tirando = gaveta === 'apagar' || (gaveta === 'gente' && gente.faz === 'tira') || (gaveta === 'chao' && chao.faz === 'tira') || (gaveta === 'verde' && verde.faz === 'tira') || (gaveta === 'zonas' && (zonas.modo === 'tirar' || zonas.modo === 'diminuir'))
    if (tirando) return { cor: RUIM, tirando }
    if (gaveta === 'gente') return { cor: GENTE, tirando }
    if (gaveta === 'chao') return { cor: corDoChao(chao.material), tirando }
    if (gaveta === 'agua') return { cor: estado.agua.peca === 'terra' ? corDoChao('areia') : AGUA, tirando }
    if (gaveta === 'verde') return { cor: verde.faz === 'devolve' ? CREME : BOM, tirando }
    const noBairro = zonas.zona === 0 ? null : (olhar?.pega('zonas', zonas.zona) ?? null)
    return { cor: zonas.modo === 'refazer' ? CREME : corDe(noBairro?.tipo ?? zonas.tipo), tirando }
  }
  const raioDaGaveta = (): number => (estado.gaveta === 'verde' ? estado.verde.raio : estado.gaveta === 'gente' ? estado.gente.raio : estado.gaveta === 'chao' ? estado.chao.raio : estado.gaveta === 'agua' ? raioDaAgua() : estado.gaveta === 'apagar' ? estado.apagar.raio : estado.zonas.raio)
  const ondeDo = (forma: FormaDoTraco, pontos: readonly Ponto[]): Onde =>
    forma === 'pincel' ? { como: 'pincel', linha: pontos, raio: raioDaGaveta() } : forma === 'quarteirao' ? { como: 'quarteirao', em: pontos[0] } : { como: 'forma', contorno: contornoDoGesto(forma, pontos, 32) }

  function riscando({ forma, pontos: postos, solto, espera }: Extract<Acao, { tipo: 'traco' }>): void {
    const pontos = solto === null ? postos : [...postos, solto]
    const { gaveta, ruas } = estado
    if (pontos.length < 2 && forma !== 'pincel' && forma !== 'quarteirao') {
      if (espera) bolinha(...postos[0], CREME)
      return
    }
    const [a, b] = [pontos[0], pontos[pontos.length - 1]]
    if (gaveta === 'ruas') {
      const nascem = ruas.nascem === null ? null : ZONAS[ruas.nascem].cor
      const largura = ruas.largura || undefined
      if (forma === 'grade') for (const linha of linhasDaGrade(a, b, ruas.quarteirao)) fita(linha, ruas.tipo, largura, null)
      else {
        const linha = forma === 'circulo' ? fechar(circulo(a[0], a[1], comprimento(b[0] - a[0], b[1] - a[1]), 32)) : forma === 'curva' ? curva(pontos) : pontos
        fita(linha, ruas.tipo, largura, nascem)
        aMedida(linha)
      }
    } else if (gaveta === 'agua' && (DE_LINHA.has(forma) || forma === 'circulo' || forma === 'retangulo' || pontos.length > 2)) {
      aPecaDaAgua(forma, pontos)
      if (DE_LINHA.has(forma)) aMedida(pontos)
    } else if (forma === 'poligono' && pontos.length < 3) {
      caminho(pontos)
      contornar(CREME, 1.6)
    } else {
      const { cor, tirando } = corDoTraco()
      mancha(ondeDo(forma, pontos), cor, tirando)
    }
    if (espera) for (const p of postos) bolinha(...p, CREME)
  }

  /** Quantos quadrados o traço já tem, ao lado do mouse. */
  function aMedida(linha: readonly Ponto[]): void {
    const medida = linha.reduce((soma, [x, y], i) => (i === 0 ? 0 : soma + comprimento(x - linha[i - 1][0], y - linha[i - 1][1])), 0)
    if (medida > 4 && mao.onde !== null) rotulo(mao.onde.x + 16 * px, mao.onde.y - 14 * px, `${Math.round(medida)} quadrados`, CREME)
  }

  /** O que já foi pedido e ainda está na conta continua na tela até o mapa novo chegar por baixo. */
  function rascunho(g: GestoDoConstrutor): void {
    if (g.tipo === 'desenharBairro') return mancha(g.traco, corDe(g.jeito.tipo), false)
    if (g.tipo === 'somarAoBairro') return mancha(g.traco, g.mais ? CREME : RUIM, !g.mais)
    if (g.tipo === 'desenharArea') return mancha(g.onde, corDe(g.area), false)
    if (g.tipo === 'encherQuarteirao') return mancha(g.onde, corDe(g.jeito.tipo), false)
    if (g.tipo === 'pintarBeira') return mancha(g.onde, g.jeito === null ? RUIM : corDe(g.jeito.tipo), g.jeito === null)
    if (g.tipo === 'refazerQuarteirao') return mancha(g.onde, CREME, false)
    if (g.tipo === 'plantar') return mancha(g.onde, BOM, false)
    if (g.tipo === 'arrancar' || g.tipo === 'limparQuarteirao') return mancha(g.onde, RUIM, true)
    if (g.tipo === 'pintarGente') return mancha(g.onde, g.quanto > 0 ? GENTE : RUIM, g.quanto < 0)
    if (g.tipo === 'devolver') return mancha(g.onde, CREME, false)
    if (g.tipo === 'porChao') return mancha(g.onde, corDoChao(g.material), false)
    if (g.tipo === 'tirarChao') return mancha(g.onde, RUIM, true)
    if (g.tipo === 'desenharAgua') return aAgua({ p: g.linha, faz: g.qual === 'terra' ? 'terra' : 'agua', beira: g.jeito?.beira ?? 'praia', ...(g.jeito?.raio === undefined ? {} : { raio: g.jeito.raio }) })
    if (g.tipo === 'porObra') return aObra({ p: g.linha, reta: g.reta ?? g.feitio !== 'quebramar', largura: g.largura ?? OBRAS[g.feitio].largura, chao: OBRAS[g.feitio].chao })
    if (g.tipo === 'porMuro') return oMuro({ p: g.linha, fechada: g.jeito?.fechada ?? false, largura: g.jeito?.largura ?? MURALHA_PADRAO.largura })
    if (g.tipo === 'mudarAgua') {
      const agua = olhar?.pega('aguas', g.id) ?? null
      return agua === null || (g.partes.raio === undefined && g.partes.beira === undefined) ? undefined : aAgua({ ...agua, ...g.partes })
    }
    if (g.tipo === 'mudarObra') {
      const obra = olhar?.pega('obras', g.id) ?? null
      return obra === null || (g.partes.largura === undefined && g.partes.chao === undefined && g.partes.reta === undefined) ? undefined : aObra({ ...obra, ...g.partes })
    }
    if (g.tipo === 'mudarMuro') {
      const muro = olhar?.pega('muros', g.id) ?? null
      return muro === null ? undefined : asPartesDoMuro(muro, g.partes)
    }
    if (g.tipo === 'puxarRua') return fita(g.linha, g.jeito.tipo, g.jeito.largura, g.jeito.nascem === undefined ? null : ZONAS[g.jeito.nascem.tipo].cor)
    if (g.tipo === 'puxarRuas') return g.linhas.forEach((linha) => fita(linha, g.jeito.tipo, g.jeito.largura, null))
    if (g.tipo === 'porCasa') {
      const { w, d } = PREDIOS.find((p) => p.id === g.predio) ?? PREDIOS[0]
      const lugar = g.solta === true || olhar === null ? { x: g.em[0], y: g.em[1], giro: g.giro ?? 0 } : encaixe(olhar, g.em[0], g.em[1], w, d, g.giro)
      return aCasa({ ...lugar, w, d }, null)
    }
    if (g.tipo === 'moverCasa') {
      const casa = olhar?.pega('casas', g.id) ?? null
      return casa === null ? undefined : aCasa({ ...casa, x: g.em[0], y: g.em[1], giro: g.giro ?? casa.giro }, null)
    }
    if (g.tipo === 'porPeca') return aPeca(g.qual, g.em[0], g.em[1], g.giro ?? 0)
    if (g.tipo === 'mover') return deslocado(g.selecao, g.dx, g.dy)
    if (g.tipo === 'girar') return girado(g.selecao, g.meio, g.giro)
    if (g.tipo === 'puxarPonto') return puxando({ tabela: g.tabela, id: g.id }, g.k, g.em, false)
    if (g.tipo === 'porPonto') return puxando({ tabela: g.tabela, id: g.id }, g.k, g.em, true)
    return undefined
  }

  /** A forma nova por cima da velha, com um ponto puxado. */
  function puxando(item: Escolhido, k: number, para: Ponto, novo: boolean): void {
    const pontos = olhar === null ? null : pontosQueSePuxam(olhar, item)
    if (olhar === null || pontos === null) return
    const p = novo ? [...pontos.p.slice(0, k), para, ...pontos.p.slice(k)] : pontos.p.map((v, i) => (i === k ? para : v))
    if (item.tabela === 'zonas') {
      const zona = olhar.bairros.get(item.id)?.zona
      if (zona === undefined) return
      caminho(contornoDoBairro({ ...zona, p }), true)
      encher(ZONAS[zona.tipo].cor, 0.26)
    } else if (item.tabela === 'ruas') {
      const rua = olhar.pega('ruas', item.id)
      if (rua === null) return
      caminho(linhaDaRua({ ...rua, p: pontos.anel ? fechar(p) : p }))
      riscar(CORES_DO_CHAO[rua.chao], rua.largura, 0.8)
    } else if (item.tabela === 'aguas') {
      const agua = olhar.pega('aguas', item.id)
      return agua === null ? undefined : aAgua({ ...agua, p })
    } else if (item.tabela === 'obras') {
      const obra = olhar.pega('obras', item.id)
      return obra === null ? undefined : aObra({ ...obra, p })
    } else if (item.tabela === 'muros') {
      const muro = olhar.pega('muros', item.id)
      return muro === null ? undefined : oMuro({ ...muro, p })
    } else {
      caminho(p, pontos.fechada)
      if (pontos.fechada) encher(CREME, 0.3)
    }
    contornar(CREME, 1.5)
  }
  function deslocado(itens: readonly Escolhido[], dx: number, dy: number): void {
    ctx.save()
    ctx.translate(dx, dy)
    for (const item of itens) marcar(item, CREME, 1.8)
    ctx.restore()
  }
  function girado(itens: readonly Escolhido[], [x, y]: Ponto, giro: number): void {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(giro)
    ctx.translate(-x, -y)
    for (const item of itens) marcar(item, CREME, 1.8)
    ctx.restore()
  }

  // -------------------------------------------------------------- a casa no ar

  function aCasa(casa: Extract<Fantasma, { tipo: 'casa' }>['casa'], motivo: string | null): void {
    const P = cantosDaCasa(casa)
    caminho(P.map(([x, y]): Ponto => [x + 0.8, y + 1.1]), true)
    encher('rgba(12, 8, 4, 1)', 0.3)
    caminho(P, true)
    encher(motivo === null ? (casa.telhado?.cor ?? TELHADO_DE_RASCUNHO) : '#d66054', motivo === null ? 0.86 : 0.62)
    const deitada = casa.telhado === undefined ? casa.w >= casa.d : !casa.telhado.atraves
    const meia = (deitada ? casa.w : casa.d) / 2
    const [ux, uy] = deitada ? [Math.cos(casa.giro), Math.sin(casa.giro)] : [-Math.sin(casa.giro), Math.cos(casa.giro)]
    caminho([[casa.x - ux * meia, casa.y - uy * meia], [casa.x + ux * meia, casa.y + uy * meia]])
    riscar('rgba(255, 240, 214, 0.6)', 0.18)
    caminho(P, true)
    contornar(motivo === null ? CREME : RUIM, 2)
    seta(...portaDaCasa(casa), casa.giro, 0.4)
    if (motivo !== null) rotulo(casa.x, Math.min(...P.map((v) => v[1])) - 14 * px, `Não cabe: ${motivo}`, RUIM, true)
  }
  function aPeca(id: string, x: number, y: number, giro: number): void {
    const raio = SOLTAS.find((s) => s.id === id)?.raio ?? 1
    roda(x, y, raio)
    encher(CREME, 0.3)
    contornar(CREME, 1.8)
    seta(x, y, giro, raio)
  }
  /** Para onde a frente olha. */
  function seta(x: number, y: number, giro: number, longe: number): void {
    const [dx, dy] = [-Math.sin(giro), Math.cos(giro)]
    const [a, b, u] = [longe + 4 * px, longe + 15 * px, 5 * px]
    caminho([[x + dx * a - dy * u, y + dy * a + dx * u], [x + dx * b, y + dy * b], [x + dx * a + dy * u, y + dy * a - dx * u]], true)
    encher(LATAO, 1)
    contornar(LATAO, 0.5)
  }

  // -------------------------------------------------------------- o NPC solto

  function oNpc(id: string | null, cor: string, largo: number): void {
    const npc = npcDoMapa(id)
    if (npc === null) return
    const { x, y, r } = rodaDoNpc(npc)
    roda(x, y, r + 3 * px)
    contornar(cor, largo)
  }
  function oNpcNoAr(id: string, [x, y]: Ponto): void {
    const npc = npcDoMapa(id)
    if (npc === null) return
    roda(x, y, rodaDoNpc(npc).r)
    encher(npc.color ?? LATAO, 0.72)
    contornar(CREME, 2)
  }

  // -------------------------------------------------------------- as alças

  function bolinha(x: number, y: number, cor: string, r = 5): void {
    roda(x, y, r * px)
    encher(cor, 1)
    riscar(BORDA, 1.6 * px)
  }
  function disco(x: number, y: number, aqui: boolean): void {
    roda(x, y, (aqui ? 13.5 : 12) * px)
    encher(aqui ? LATAO : DISCO, 1)
    riscar(aqui ? TINTA : LATAO, 1.4 * px)
    ctx.strokeStyle = aqui ? TINTA : CREME
    ctx.fillStyle = ctx.strokeStyle
    ctx.lineWidth = 1.6 * px
  }
  /** A pontinha de uma seta, virada para `rumo`. */
  function ponta(x: number, y: number, rumo: number): void {
    const u = 3.4 * px
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    caminho([[x + co * u, y + si * u], [x - si * u * 0.8, y + co * u * 0.8], [x + si * u * 0.8, y - co * u * 0.8]], true)
    ctx.fill()
  }
  /** A marca da torre, do portão ou do canhão no muro. A presa fica apagada: ela não sai dali sozinha. */
  function naPedra(oQue: OQueVaiNoMuro, x: number, y: number, aqui: boolean, presa = false): void {
    const r = (aqui ? 10 : 8) * px
    ctx.globalAlpha = presa && !aqui ? 0.6 : 1
    roda(x, y, r)
    ctx.fillStyle = aqui ? LATAO : DISCO
    ctx.fill()
    ctx.strokeStyle = aqui ? TINTA : CREME
    ctx.lineWidth = 1.3 * px
    ctx.stroke()
    const u = r * 0.45
    ctx.beginPath()
    if (oQue === 'torre') ctx.rect(x - u, y - u, u * 2, u * 2)
    else if (oQue === 'portao') {
      ctx.moveTo(x - u, y + u)
      ctx.lineTo(x - u, y)
      ctx.arc(x, y, u, Math.PI, 0)
      ctx.lineTo(x + u, y + u)
    } else {
      ctx.arc(x - u * 0.5, y + u * 0.4, u * 0.55, 0, Math.PI * 2)
      ctx.moveTo(x - u * 0.3, y)
      ctx.lineTo(x + u * 1.2, y - u * 0.9)
    }
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  function umaAlca(a: Alca, aqui: boolean): void {
    const { x, y } = a
    if (a.tipo === 'noMuro') naPedra(a.peca.oQue, x, y, aqui, a.peca.presa)
    else if (a.tipo === 'ponto') bolinha(x, y, aqui ? LATAO : CREME, aqui ? 7.5 : 6)
    else if (a.tipo === 'novo') {
      const u = (aqui ? 7.5 : 4.4) * px
      caminho([[x, y - u], [x + u, y], [x, y + u], [x - u, y]], true)
      encher(aqui ? LATAO : CREME, aqui ? 1 : 0.62)
      riscar(BORDA, 1.4 * px)
      if (!aqui) return
      const m = 3 * px
      caminho([[x - m, y], [x + m, y]])
      riscar(TINTA, 1.6 * px)
      caminho([[x, y - m], [x, y + m]])
      riscar(TINTA, 1.6 * px)
    } else if (a.tipo === 'lado' || a.tipo === 'tam') {
      const u = (aqui ? 6 : 4.6) * px
      caminho([[x - u, y - u], [x + u, y - u], [x + u, y + u], [x - u, y + u]], true)
      encher(aqui ? LATAO : CREME, 1)
      riscar(BORDA, 1.6 * px)
    } else if (a.tipo === 'girar') {
      if (a.presa) {
        // A da casa fica na frente dela, presa por um fio curto.
        const l = comprimento(x - a.meio[0], y - a.meio[1]) || 1
        caminho([[x - ((x - a.meio[0]) / l) * 20 * px, y - ((y - a.meio[1]) / l) * 20 * px], [x, y]])
        contornar(LATAO, 1.6)
      }
      disco(x, y, aqui)
      ctx.beginPath()
      ctx.arc(x, y, 4.8 * px, -0.5, 4.2)
      ctx.stroke()
      ponta(x + Math.cos(-0.5) * 4.8 * px, y + Math.sin(-0.5) * 4.8 * px, -0.5 - Math.PI / 2)
    } else {
      disco(x, y, aqui)
      const u = 5.6 * px
      ctx.beginPath()
      ctx.moveTo(x - u, y)
      ctx.lineTo(x + u, y)
      ctx.moveTo(x, y - u)
      ctx.lineTo(x, y + u)
      ctx.stroke()
      for (let k = 0; k < 4; k += 1) ponta(x + Math.cos((k * Math.PI) / 2) * u, y + Math.sin((k * Math.PI) / 2) * u, (k * Math.PI) / 2)
    }
  }
  const mesmaAlca = (a: Alca, b: Alca | null): boolean => b !== null && a.tipo === b.tipo && comprimento(a.x - b.x, a.y - b.y) < px

  // -------------------------------------------------------------- a ordem do que se vê

  const aVista: Caixa = [-vista.x / vista.escala, -vista.y / vista.escala, (canvas.width / vista.dpr - vista.x) / vista.escala, (canvas.height / vista.dpr - vista.y) / vista.escala]
  const conta = olhar === null || (estado.vista === null && estado.gaveta !== 'gente') ? null : genteDoConstrutor(useMapStore.getState().map)
  if (olhar !== null && estado.vista !== null) desenharVista(ctx, aVista, olhar, conta, estado.vista)
  if (olhar !== null && estado.gaveta === 'gente') desenharQuantos(ctx, aVista, px, olhar, conta)
  esperando.forEach(rascunho)
  if (estado.costa !== null) mancha({ como: 'forma', contorno: estado.costa.traco }, estado.costa.faz === 'terra' ? corDoChao('areia') : AGUA, false)
  escolhidos()
  const { acao } = mao
  if (acao?.tipo === 'npc' && acao.andou) oNpcNoAr(acao.id, acao.em)
  else {
    oNpc(npcEscolhido, LATAO, 2.4)
    if (acao === null && mao.npc !== npcEscolhido) oNpc(mao.npc, CREME, 1.6)
  }
  if (acao === null && mao.perto !== null) {
    if (mao.perto.quarteirao !== null) oQuarteirao(olhar?.quarteirao(...mao.perto.quarteirao) ?? null, CREME)
    for (const item of mao.perto.itens) if (!selecao.itens.some((s) => s.tabela === item.tabela && s.id === item.id)) marcar(item, CREME, 1.4)
  }
  if (acao?.tipo === 'caixa' && acao.andou && mao.onde !== null) {
    const [{ x: ax, y: ay }, { x: bx, y: by }] = [acao.de, mao.onde]
    caminho([[ax, ay], [bx, ay], [bx, by], [ax, by]], true)
    encher(LATAO, 0.14)
    contornar(LATAO, 1.4, [6, 5])
  }
  if (acao?.tipo === 'ponto' && acao.andou) puxando({ tabela: acao.tabela, id: acao.id }, acao.k, acao.para, acao.novo)
  if (acao?.tipo === 'noMuro' && acao.andou) {
    const muro = olhar?.pega('muros', acao.id) ?? null
    if (muro !== null) naPedra(acao.peca.oQue, ...noLugarDoMuro(muro, lugarPertoDoMuro(muro, acao.em).lugar).em, true)
  }
  if (acao?.tipo === 'tam' && acao.tam !== null) {
    const planta = olhar?.pega('plantas', acao.id) ?? null
    if (planta !== null) {
      const r = (planta.r / planta.tam) * acao.tam
      roda(planta.x, planta.y, r)
      contornar(CREME, 1.8)
      rotulo(planta.x, planta.y - r - 12 * px, `${Math.round(acao.tam * 100)}%`, CREME, true)
    }
  }
  if (acao?.tipo === 'traco') riscando(acao)
  else if (acao === null && mao.alca === null && mao.onde !== null) {
    const forma = formaDaMao()
    const { cor, tirando } = corDoTraco()
    if (forma === 'pincel') mancha(ondeDo(forma, [[mao.onde.x, mao.onde.y]]), cor, tirando)
    else if (forma === 'quarteirao') oQuarteirao(mao.quarteirao, cor)
    else if (estado.gaveta === 'gente' && estado.gente.faz === 'npc' && estado.pedido === null && mao.npc === null) {
      roda(mao.onde.x, mao.onde.y, rodaDoNpc({ x: 0, y: 0, size: 1 }).r)
      encher(LATAO, 0.3)
      contornar(CREME, 1.8)
    }
  }
  if (estado.pedido?.tipo === 'trecho' && estado.pedido.de !== null) bolinha(...estado.pedido.de, RUIM, 6)
  if (acao?.tipo === 'mover' && acao.andou && mao.fantasma === null && mao.onde !== null) deslocado(selecao.itens, mao.onde.x - acao.de.x, mao.onde.y - acao.de.y)
  if (acao?.tipo === 'girar') {
    const [item] = selecao.itens
    const casa: Casa | null = !acao.emGrupo && item?.tabela === 'casas' ? (olhar?.pega('casas', item.id) ?? null) : null
    if (casa !== null) aCasa({ ...casa, giro: casa.giro + acao.giro }, null)
    else girado(selecao.itens, acao.meio, acao.giro)
    rotulo(acao.meio[0], acao.meio[1] - 18 * px, `${Math.round((acao.giro * 180) / Math.PI)} graus`, CREME, true)
  }
  if (mao.fantasma?.tipo === 'casa') aCasa(mao.fantasma.casa, mao.fantasma.motivo)
  else if (mao.fantasma?.tipo === 'peca') aPeca(mao.fantasma.peca, mao.fantasma.x, mao.fantasma.y, mao.fantasma.giro)
  // Com a gaveta pondo coisa no muro, as marcas dizem onde já há uma.
  if (acao === null) {
    for (const a of mao.alcas()) if (estado.pedido?.tipo !== 'noMuro' || a.tipo === 'noMuro') umaAlca(a, mesmaAlca(a, mao.alca))
  } else if (acao.tipo === 'ponto') {
    // O ponto puxado vai com o mouse, e os losangos voltam quando ele solta: a linha debaixo deles já é outra.
    for (const a of mao.alcas()) if (a.tipo === 'ponto' && (acao.novo || a.k !== acao.k)) umaAlca(a, false)
    bolinha(acao.para[0], acao.para[1], LATAO, 7.5)
  }
  // A recusa acende o que segurou o gesto.
  if (recado?.onde !== null && recado?.onde !== undefined) marcar(recado.onde, RUIM, 3)
}

/** A caixa do que está escolhido, em casas da grade: é ao lado dela que a barrinha fica. */
export function caixaDaEscolha(olhar: Olhar): readonly [number, number, number, number] | null {
  const { selecao } = useConstrutorStore.getState()
  if (selecao.quarteirao !== null) return olhar.quarteirao(...selecao.quarteirao)?.caixa ?? null
  const pontos = selecao.itens.flatMap((s) => olhar.pontosDe(s))
  return pontos.length === 0 ? null : caixaDosPontos(pontos)
}

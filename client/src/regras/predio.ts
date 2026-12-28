import { pisoDe } from '../lib/pisoDaEntidade'
import { pertoDoSegmento, pointInPolygonInclusive, pointOnPolygonBorder } from '../lib/roomNesting'
import { roomHasRoof } from '../lib/roomOps'
import type { MapData, Region, RegionPoint, Token, Wall } from '../types/map'
import {
  ANDARES_DO_JEITO,
  ANDARES_MINIMOS_DO_PREDIO,
  EFEITOS_DOS_PREDIOS_PADRAO,
  type AlturaDoAndar,
  type EfeitosDosPredios,
  type PredioDaSala,
} from '../types/mapa/predios'
import { MAX_ANDARES_DO_RETRATO } from './vistaDoPredio'

/*
 * O PRÉDIO NA TELA (Cidade viva, parte 1, A1: `docs/planos/cidade-viva/PARTE-1-PREDIO-E-ASSENTO.md`, decisões 3 e 4).
 * A regra pura da fachada: entra a sala com `predio` e o mapa que quem chama tem, sai o que desenhar e onde. O mestre e a
 * jogadora usam as MESMAS funções, cada um com o seu mapa: a porta secreta chega à jogadora como parede comum (sem
 * `door`, `lib/fogFilter.ts`) e, no mestre, é recusada aqui; então nenhum dos dois põe a secreta na fachada.
 *
 * O molde é o protótipo aprovado (`docs/design/imersao/populacao/predio.js`: `pecas`, `caixaDe`; `mapa.js`: a ordem e o
 * `cobre`). Vista 3/4 de cima: o chão da sala fica no lugar do mapa, a fachada sul sobe da parede de baixo e o telhado vai
 * junto lá em cima. Tudo o que sai daqui está em CASAS (o mapa guarda px; `grade` = `MapData.grid`, px por casa), com y
 * crescendo para o sul, como na tela.
 *
 * NÃO confundir com `vistaDoPredio.ts`: aquele é o RETRATO do prédio (os andares de mapa que a jogadora conhece). Daqui
 * ele só empresta o teto de andares, um só para os dois (`MAX_ANDARES_DO_RETRATO`, decisão 9 do `PLANO.md`).
 */

/** Quanto o telhado passa da parede de cada lado, em casas (o `BEIRAL` do protótipo). */
export const BEIRAL_EM_CASAS = 0.25

/** A altura de um andar em casas: Baixa, Média e Alta do protótipo (`livro.js`, `ALTURAS`). */
export const CASAS_POR_ANDAR: Readonly<Record<AlturaDoAndar, number>> = { baixa: 0.6, media: 0.8, alta: 1 }

/** A torre do templo (o protótipo): 2,6 casas de largura e de fundo, colada na base, e 2,6 andares acima do corpo. */
export const LARGURA_DA_TORRE_EM_CASAS = 2.6
export const FUNDO_DA_TORRE_EM_CASAS = 2.6
export const ANDARES_DA_TORRE_ACIMA_DO_CORPO = 2.6
/** A ponta (o sino e a cruz) que passa acima do telhado da torre, em casas: entra na caixa. */
export const PONTA_DA_TORRE_EM_CASAS = 0.9

/**
 * Folga, em px de mundo, para a porta contar como da face: a mesma de `lib/telhado/portasDeFora.ts` e do vão de
 * `lib/fogFilter.ts` (a porta pode estar até 2 px fora da linha da sala).
 */
const TOLERANCIA_DA_FACE_PX = 2
/** Abaixo disto a componente sul da normal é zero: a face em pé (leste ou oeste) não é face sul. */
export const SUL_MINIMO = 1e-9

/** Um ponto em casas. */
export interface PontoEmCasas {
  x: number
  y: number
}

/** Uma peça do prédio: o retângulo do chão em casas e quanto ela sobe. O corpo sempre; a torre só no templo. */
export interface PecaDoPredio {
  tipo: 'corpo' | 'torre'
  x0: number
  y0: number
  x1: number
  y1: number
  /** Em casas: andares vezes a altura do andar (0 com a altura desligada na cena: só o telhado, como a sala de hoje). */
  altura: number
}

/**
 * Uma face sul do contorno: a aresta `aresta` de `Region.points` (de `points[aresta]` a `points[aresta + 1]`, a mesma
 * convenção de `Wall.regionEdgeIndex`), com a normal para fora apontando para o sul. `de` fica a oeste de `ate`. É onde a
 * fachada sobe: a sala em L tem duas, a girada as duas de baixo e a redonda a metade de baixo.
 */
export interface FaceSul {
  aresta: number
  de: PontoEmCasas
  ate: PontoEmCasas
}

/** Uma porta da fachada: a parede com porta comum numa face sul, e o trecho dela em x, em casas. */
export interface PortaDaFachada {
  parede: Wall
  /** O índice da aresta de `Region.points` em que ela está (o mesmo de `FaceSul.aresta`). */
  aresta: number
  deX: number
  ateX: number
}

/** O retângulo que o prédio fechado ocupa na tela, em casas: do beiral da esquerda ao da direita, do topo à base. */
export interface CaixaNaTela {
  x: number
  y: number
  largura: number
  altura: number
}

/** Tudo o que o desenho precisa de um prédio, em casas. */
export interface PredioNaTela {
  salaId: string
  /** Inteiro, de `ANDARES_MINIMOS_DO_PREDIO` a `MAX_ANDARES_DO_RETRATO`. */
  andares: number
  /** Casas por andar (0 = altura desligada na cena). */
  alturaDoAndar: number
  /** O contorno da sala em casas (o chão; a ficha dentro dele não fica atrás do prédio). */
  contorno: PontoEmCasas[]
  pecas: PecaDoPredio[]
  faces: FaceSul[]
  portas: PortaDaFachada[]
  caixa: CaixaNaTela
  /** O y do pé mais ao sul, em casas: a chave da ordem de desenho (`ordemPelaBase`). */
  base: number
}

/** A ficha como a regra a lê: o centro em px e o tamanho em casas (`Token.size`). */
export type FichaParaOVeu = Pick<Token, 'id' | 'x' | 'y' | 'size'>

/**
 * Casas por andar do prédio: a altura da sala (`PredioDaSala.alturaDoAndar`) ou, sem ela, a da cena. Com a altura
 * desligada na cena, 0 para todos (o interruptor da cena vence o valor da sala).
 */
export function casasPorAndar(predio: Pick<PredioDaSala, 'alturaDoAndar'>, efeitos: EfeitosDosPredios | undefined): number {
  const altura = efeitos?.altura ?? EFEITOS_DOS_PREDIOS_PADRAO.altura
  if (!altura.ligado) return 0
  return CASAS_POR_ANDAR[predio.alturaDoAndar ?? altura.valor]
}

/** Os andares que o desenho usa: inteiro entre o mínimo e o teto do retrato; número torto = os andares do jeito. */
export function andaresNoDesenho(predio: Pick<PredioDaSala, 'andares' | 'jeito'>): number {
  const bruto = Number.isFinite(predio.andares) ? Math.round(predio.andares) : ANDARES_DO_JEITO[predio.jeito]
  return Math.min(MAX_ANDARES_DO_RETRATO, Math.max(ANDARES_MINIMOS_DO_PREDIO, bruto))
}

/**
 * (1) AS PEÇAS: o corpo (o retângulo que contém o contorno, em casas, subindo `andares * casasPorAndar`) e, no templo
 * com altura ligada, a torre colada na base, centrada em `centroDaTorreX` (o meio da porta da fachada; `null` = o meio do
 * corpo). A torre fica dentro do corpo em x e nunca é mais larga nem mais funda que ele.
 */
export function pecasDoPredio(
  corpo: Pick<PecaDoPredio, 'x0' | 'y0' | 'x1' | 'y1'>,
  predio: Pick<PredioDaSala, 'andares' | 'jeito' | 'alturaDoAndar'>,
  efeitos: EfeitosDosPredios | undefined,
  centroDaTorreX: number | null,
): PecaDoPredio[] {
  const porAndar = casasPorAndar(predio, efeitos)
  const altura = andaresNoDesenho(predio) * porAndar
  const pecas: PecaDoPredio[] = [{ tipo: 'corpo', x0: corpo.x0, y0: corpo.y0, x1: corpo.x1, y1: corpo.y1, altura }]
  if (predio.jeito !== 'templo' || porAndar === 0) return pecas
  const largura = Math.min(LARGURA_DA_TORRE_EM_CASAS, corpo.x1 - corpo.x0)
  const fundo = Math.min(FUNDO_DA_TORRE_EM_CASAS, corpo.y1 - corpo.y0)
  const meioDoCorpo = (corpo.x0 + corpo.x1) / 2
  const centro = Math.min(corpo.x1 - largura / 2, Math.max(corpo.x0 + largura / 2, centroDaTorreX ?? meioDoCorpo))
  pecas.push({
    tipo: 'torre',
    x0: centro - largura / 2,
    y0: corpo.y1 - fundo,
    x1: centro + largura / 2,
    y1: corpo.y1,
    altura: altura + ANDARES_DA_TORRE_ACIMA_DO_CORPO * porAndar,
  })
  return pecas
}

/** A área com sinal (y para o sul): positiva = os pontos giram no sentido do relógio na tela. */
function areaComSinal(pontos: readonly RegionPoint[]): number {
  let soma = 0
  for (let i = 0; i < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    soma += a.x * b.y - b.x * a.y
  }
  return soma / 2
}

/** Uma aresta do contorno, na convenção de `FaceSul.aresta`, com a normal unitária para fora (y para o sul). */
export interface ArestaDoContorno {
  aresta: number
  a: RegionPoint
  b: RegionPoint
  normal: { x: number; y: number }
}

/** As arestas do contorno com a normal para fora, em px, nos dois sentidos de giro. Menos de 3 pontos ou área zero: nenhuma. */
export function arestasDoContorno(pontos: readonly RegionPoint[]): ArestaDoContorno[] {
  if (pontos.length < 3) return []
  const area = areaComSinal(pontos)
  if (!Number.isFinite(area) || area === 0) return []
  // Com a área positiva (horário na tela), a normal para fora da aresta a→b é (dy, -dx); com a negativa, (-dy, dx).
  const giro = area > 0 ? 1 : -1
  const arestas: ArestaDoContorno[] = []
  for (let i = 0; i < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const comprimento = Math.hypot(dx, dy)
    if (comprimento > 0) arestas.push({ aresta: i, a, b, normal: { x: (giro * dy) / comprimento, y: (-giro * dx) / comprimento } })
  }
  return arestas
}

/**
 * (2) AS FACES SUL do contorno (`Region.points`, em px), em casas e na ordem das arestas: as arestas cuja normal para fora
 * aponta para o sul. Vale para qualquer polígono simples, nos dois sentidos de giro. Menos de 3 pontos, área zero ou grade
 * inválida: nenhuma.
 */
export function facesSul(pontos: readonly RegionPoint[], grade: number): FaceSul[] {
  if (!(grade > 0)) return []
  const faces: FaceSul[] = []
  for (const { aresta, a, b, normal } of arestasDoContorno(pontos)) {
    if (normal.y <= SUL_MINIMO) continue
    const [oeste, leste] = a.x <= b.x ? [a, b] : [b, a]
    faces.push({ aresta, de: { x: oeste.x / grade, y: oeste.y / grade }, ate: { x: leste.x / grade, y: leste.y / grade } })
  }
  return faces
}

/** A parede inteira (pontas e meio) encostada na aresta, com a folga da face. */
function paredeNaAresta(parede: Wall, a: RegionPoint, b: RegionPoint): boolean {
  const meio = { x: (parede.x1 + parede.x2) / 2, y: (parede.y1 + parede.y2) / 2 }
  return [{ x: parede.x1, y: parede.y1 }, meio, { x: parede.x2, y: parede.y2 }].every((p) => pertoDoSegmento(p, a, b, TOLERANCIA_DA_FACE_PX))
}

/**
 * (5) AS PORTAS DA FACHADA, na ordem de `walls`: a parede com porta NÃO secreta, no piso da sala, com o traço inteiro numa
 * face sul do contorno. A porta secreta nunca entra (no mestre ela tem `door.secret`; na jogadora ela já chega sem
 * `door`). Porta de face norte, leste ou oeste também não: a fachada é só a do sul.
 */
export function portasDaFachada(sala: Pick<Region, 'points' | 'piso'>, walls: readonly Wall[], grade: number): PortaDaFachada[] {
  const faces = facesSul(sala.points, grade)
  if (faces.length === 0) return []
  const pisoDaSala = pisoDe(sala)
  const portas: PortaDaFachada[] = []
  for (const parede of walls) {
    if (parede.door === null || parede.door.secret === true || pisoDe(parede) !== pisoDaSala) continue
    if (!(Math.hypot(parede.x2 - parede.x1, parede.y2 - parede.y1) > 0)) continue
    const face = faces.find((f) => paredeNaAresta(parede, sala.points[f.aresta], sala.points[(f.aresta + 1) % sala.points.length]))
    if (face === undefined) continue
    portas.push({ parede, aresta: face.aresta, deX: Math.min(parede.x1, parede.x2) / grade, ateX: Math.max(parede.x1, parede.x2) / grade })
  }
  return portas
}

/** A peça passa por cima do ponto na tela: subindo do chão dela até a altura (e o beiral), alguma parte do chão cai nele. */
function erguidaSobre(chao: readonly PontoEmCasas[], altura: number, p: PontoEmCasas): boolean {
  if (pointInPolygonInclusive(p, chao, 0)) return true
  return chao.some((a, i) => {
    const b = chao[(i + 1) % chao.length]
    if (a.x === b.x || p.x < Math.min(a.x, b.x) || p.x > Math.max(a.x, b.x)) return false
    const y = a.y + ((b.y - a.y) * (p.x - a.x)) / (b.x - a.x)
    return y >= p.y && y <= p.y + altura + BEIRAL_EM_CASAS
  })
}

/**
 * A PORTA QUE O PRÉDIO EM PÉ COBRE; a camada de portas sobre o telhado a mostraria pousada nas telhas ou na fachada dele.
 * `'fundos'`: é dele, numa face que dá para o norte. `'atras'`: é de outra casa, e ele passa por cima do meio dela. `null`: está à
 * vista, como a da frente e as dos lados dele. A conta é pela parede erguida, e não pela caixa: o vão da planta em L não cobre nada.
 */
export function portaCoberta(predio: Pick<PredioNaTela, 'alturaDoAndar' | 'caixa' | 'contorno' | 'pecas'>, parede: Wall, grade: number): 'fundos' | 'atras' | null {
  if (!(grade > 0) || predio.alturaDoAndar === 0) return null
  const meio = { x: (parede.x1 + parede.x2) / 2 / grade, y: (parede.y1 + parede.y2) / 2 / grade }
  const { caixa } = predio
  if (meio.x < caixa.x || meio.x > caixa.x + caixa.largura || meio.y < caixa.y || meio.y > caixa.y + caixa.altura) return null
  const contorno = predio.contorno.map((p) => ({ x: p.x * grade, y: p.y * grade }))
  const dele = arestasDoContorno(contorno).filter(({ a, b }) => paredeNaAresta(parede, a, b))
  if (dele.length > 0) return dele.some(({ normal }) => normal.y < -SUL_MINIMO) ? 'fundos' : null
  const cobre = predio.pecas.some(({ tipo, x0, y0, x1, y1, altura }) =>
    erguidaSobre(tipo === 'corpo' ? predio.contorno : [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], altura, meio),
  )
  return cobre ? 'atras' : null
}

/**
 * (3) A CAIXA NA TELA, em casas: em x, o corpo mais o beiral dos dois lados; em y, do topo mais alto (o pé de cada peça
 * menos a altura dela, o beiral e, na torre, a ponta) até a base do corpo. Sem peça, a caixa vazia na origem.
 */
export function caixaNaTela(pecas: readonly PecaDoPredio[]): CaixaNaTela {
  const corpo = pecas.find((p) => p.tipo === 'corpo')
  if (corpo === undefined) return { x: 0, y: 0, largura: 0, altura: 0 }
  let topo = Infinity
  for (const peca of pecas) topo = Math.min(topo, peca.y0 - peca.altura - BEIRAL_EM_CASAS - (peca.tipo === 'torre' ? PONTA_DA_TORRE_EM_CASAS : 0))
  const x = corpo.x0 - BEIRAL_EM_CASAS
  return { x, y: topo, largura: corpo.x1 + BEIRAL_EM_CASAS - x, altura: corpo.y1 - topo }
}

/**
 * (4) A ORDEM DE DESENHO pela base: quem tem o pé mais ao norte vem antes, e o mais ao sul desenha por cima. O empate
 * fica na ordem de chegada (a ordenação do JS é estável). Genérica de propósito: o desenho (A2) mistura prédios e fichas
 * na mesma lista; pondo os prédios antes das fichas, a ficha na mesma linha da base desenha por cima do prédio.
 */
export function ordemPelaBase<T extends { readonly base: number }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => a.base - b.base)
}

/**
 * O prédio de uma sala, em casas, ou `null` quando ela não é prédio: sem `predio`, sem teto (`roomHasRoof`: o prédio só
 * vale com o teto ligado), com menos de 3 pontos ou com grade inválida. A torre do templo centra na porta da fachada mais
 * perto do meio do corpo (empate: a primeira); sem porta da fachada, no meio do corpo.
 */
export function predioDaSala(sala: Region, walls: readonly Wall[], grade: number, efeitos?: EfeitosDosPredios): PredioNaTela | null {
  const predio = sala.room?.predio
  if (predio === undefined || !roomHasRoof(sala.room) || sala.points.length < 3 || !(grade > 0)) return null
  const contorno = sala.points.map((p) => ({ x: p.x / grade, y: p.y / grade }))
  const xs = contorno.map((p) => p.x)
  const ys = contorno.map((p) => p.y)
  const corpo = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  if (![corpo.x0, corpo.y0, corpo.x1, corpo.y1].every(Number.isFinite)) return null
  const portas = portasDaFachada(sala, walls, grade)
  const meio = (corpo.x0 + corpo.x1) / 2
  let centroDaTorre: number | null = null
  for (const porta of portas) {
    const centro = (porta.deX + porta.ateX) / 2
    if (centroDaTorre === null || Math.abs(centro - meio) < Math.abs(centroDaTorre - meio)) centroDaTorre = centro
  }
  const pecas = pecasDoPredio(corpo, predio, efeitos, centroDaTorre)
  return {
    salaId: sala.id,
    andares: andaresNoDesenho(predio),
    alturaDoAndar: casasPorAndar(predio, efeitos),
    contorno,
    pecas,
    faces: facesSul(sala.points, grade),
    portas,
    caixa: caixaNaTela(pecas),
    base: corpo.y1,
  }
}

/**
 * Os prédios do mapa que quem chama tem (o inteiro do mestre ou o recorte da jogadora), já na ordem de desenho pela base.
 * Os efeitos da cena vêm de `MapData.predios` (ausente = os padrões de `EFEITOS_DOS_PREDIOS_PADRAO`).
 */
export function prediosDoMapa(map: Pick<MapData, 'regions' | 'walls' | 'grid' | 'predios'>): PredioNaTela[] {
  const predios: PredioNaTela[] = []
  for (const sala of map.regions) {
    const predio = predioDaSala(sala, map.walls, map.grid, map.predios)
    if (predio !== null) predios.push(predio)
  }
  return ordemPelaBase(predios)
}

/**
 * (6) QUEM TAPA QUEM: os ids das fichas que ficam atrás da caixa do prédio, na ordem de `fichas` (o véu translúcido; só a
 * lista, o desenho é da A2). A ficha é um disco (centro em px, raio de `size / 2` casas, como em
 * `lib/mobilia/construcaoComFichaAtras.ts`) e fica atrás quando o disco encosta na caixa, o pé dele (o y mais ao sul) fica
 * ao norte da base do prédio e o centro não está dentro do chão da sala (de dentro, quem abre é o corte, A3).
 * Quem chama filtra antes: o prédio aberto pelo corte não tapa ninguém, e a jogadora passa só as fichas do pacote dela
 * (senão o prédio translúcido entregaria a ficha escondida). Número estragado (NaN) não conta.
 */
export function fichasAtras(predio: Pick<PredioNaTela, 'caixa' | 'base' | 'contorno'>, fichas: readonly FichaParaOVeu[], grade: number): string[] {
  if (!(grade > 0)) return []
  const { caixa } = predio
  const ids: string[] = []
  for (const ficha of fichas) {
    const x = ficha.x / grade
    const y = ficha.y / grade
    const raio = ficha.size / 2
    if (![x, y, raio].every(Number.isFinite)) continue
    if (y + raio >= predio.base) continue
    const encosta = x + raio > caixa.x && x - raio < caixa.x + caixa.largura && y + raio > caixa.y && y - raio < caixa.y + caixa.altura
    if (!encosta) continue
    const centro = { x, y }
    const dentro = pointInPolygonInclusive(centro, predio.contorno, 0) && !pointOnPolygonBorder(centro, predio.contorno, 0)
    if (!dentro) ids.push(ficha.id)
  }
  return ids
}

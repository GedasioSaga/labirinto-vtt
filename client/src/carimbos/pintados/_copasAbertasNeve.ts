/**
 * A COPA ABERTA NO INVERNO (não é carimbo): a árvore de tufos separados de `_copasAbertas.ts`, os mesmos oito desenhos, com
 * um monte de neve em cada tufo e um fio dela no lado da luz dos galhos.
 *
 * A neve é a da copa grande (`_copasGrandesNeve.ts`): quem a segura é a folha, então a beira sai rendada e o relevo mostra
 * as folhas que estão embaixo. Aqui cada tufo tem o monte dele, puxado para a luz, e o verde só sobra na beira de baixo:
 * com folhas inteiras espalhadas por cima, o tufo lia como flor de algodão. A casca é a da árvore nua
 * (`_arvoresNuas.ts`), com o veio no comprido: em faixas lisas e roxas, o galho lia como plástico.
 *
 * Pinta-se na tela da copa grande, de cima para baixo: os tufos, do mais alto ao mais baixo, a neve dos galhos e a galhada.
 */
import { misturar, passoSuave, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { madeira, texturaDoGalho, type CoresDoGalho, type Galho, type Madeira } from './_arvoresNuas'
import { esqueletoDaArvore, porVao, type Esqueleto } from './_copasAbertas'
import type { Ramo } from './_copasAbertasGalhos'
import { FOLHA, folhasDoTufo, type FolhaDoTufo, type TufoPosto } from './_copasAbertasTufo'
import type { Arvore, FolhaPosta, Lobulo } from './_copasGrandes'
import { placasDeNeve, type NeveDaCopa } from './_copasGrandesNeve'
import { escondida, pecaDaTela, pintarFolha, pintarPeca, sombrear, sombrearForma, type PinturaNaTela, type SombraNaTela, type Tela } from './_copasGrandesTela'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- o que muda de uma versão para outra ----------

/** Um ponto do tufo, para decidir se ali há neve. */
export interface LugarNoTufo {
  readonly tufo: TufoPosto
  /** 1 no alto do monte, 0 na beira dele. */
  readonly altura: number
  /** De -1 (a beira de baixo, à direita) a 1 (a beira da luz). */
  readonly paraALuz: number
  /** O lugar na copa: de -1 a 1, o quanto está do lado de onde o vento trouxe a neve. Ele gira com a árvore. */
  readonly noVento: number
}

export interface CoresDoInverno {
  /** Da folha: do fundo entre elas à que pega sol, e o tom para onde puxa a do lado do sol. */
  readonly folhas: readonly Rgb[]
  readonly quente: Rgb
  readonly casca: CoresDoGalho
  readonly neve: NeveDaCopa['tons']
  /** O chão na sombra, dentro do vão. */
  readonly vao: Rgb
}

export interface CopaNoInverno {
  readonly raio: number
  /** Quantos planos pular: as três versões postas no mesmo giro não saem gêmeas. */
  readonly salto: number
  readonly cores: CoresDoInverno
  /** Acima de 0 a folha está coberta. */
  readonly segura: (o: LugarNoTufo) => number
}

// ---------- o monte de neve de um tufo ----------

interface Monte {
  readonly forma: Forma
  readonly textura: Textura
  /** As folhas que furam a neve. */
  readonly furam: readonly FolhaDoTufo[]
}

/** O raio da copa em que as medidas da neve foram tomadas (px): a de 5,5 casas. */
const RAIO_DAS_MEDIDAS = 154
/** A altura do rolo da beira (px). */
const ROLO = 4.6
/** Fora da janela do monte (px): longe o bastante para não fazer sombra. */
const LONGE = 9
/** Com menos do que isto das folhas cobertas o tufo fica sem neve: sobrava uma pétala branca no meio do verde. */
const MINIMO = 0.18
/** Entre as folhas do tufo a neve se apoia numa camada de folhas que não se vê: quantas vezes mais cheia ela é, e a que distância (px) das outras. Sem ela a beira eram cinco ou seis pontas compridas, e o monte lia como flor. */
const CHEIA_EMBAIXO = 3
const VAO_ENTRE_FOLHAS = 4
/** A folha dessa camada tem o número dela a partir daqui. */
const DE_BAIXO = 5000
/** O tamanho da neve contra o da folha que a segura, na do tufo e na de baixo. */
const NA_FOLHA = 1.05
const NA_DE_BAIXO = 0.8
/** A média dos raios do tufo (px) a partir da qual o monte dele é grande. */
const MONTE_GRANDE = 32
/** A folha segura a neve mais perto do pé (fração da meia folha), no monte pequeno e no grande: é dali que o monte fecha, e só a ponta dela sai na beira. Do meio, a beira do grande saía lisa como algodão; e no pequeno, com as pontas todas de fora, ele lia como estrela. */
const PARA_O_PE = [0.3, 0.6] as const
/** Abaixo do corte: nem o acaso cobre a folha. Os cacos soltos, bons na massa da copa grande, aqui liam como pétalas. */
const SEM_NEVE = -1
/** Na beira do monte a neve é o recorte das folhas; desta altura para dentro ela fecha. */
const FECHA = 0.32
const NA_BEIRA = 0.18

/** O relevo do tufo: um lombo largo e dois menores ao comprido dele. Com um só, o monte lia como almofada. */
function lombos(t: TufoPosto, semente: number): Lobulo[] {
  const sorte = sorteioDaPeca(semente, 13100 + t.numero * 7)
  const co = Math.cos(t.eixo)
  const si = Math.sin(t.eixo)
  const lombo = (u: number, v: number, raio: number, andar: Lobulo['andar']): Lobulo => ({ x: u * co - v * si, y: u * si + v * co, raio, andar })
  const lado = sorte(1, 1) < 0.5 ? 1 : -1
  return [
    lombo(-0.44 * t.rx, lado * 0.16 * t.ry, t.ry * (0.76 + 0.1 * sorte(1, 2)), 1),
    lombo(0.42 * t.rx, -lado * 0.14 * t.ry, t.ry * (0.72 + 0.1 * sorte(1, 3)), 1),
    lombo(0, 0, t.ry, 2),
  ]
}

function ehGrande(t: TufoPosto): boolean {
  return (t.rx + t.ry) / 2 >= MONTE_GRANDE
}

/** A neve em cima de uma folha, medida do meio do tufo e presa dentro da copa. */
function folhaComNeve(f: FolhaDoTufo, t: TufoPosto, raio: number, tamanho: number, semente: number): FolhaPosta {
  const { folha } = f
  const co = Math.cos(folha.rumo)
  const si = Math.sin(folha.rumo)
  const meia = (folha.comprimento * tamanho) / 2
  const passa = Math.max(0, Math.hypot(f.x + co * meia, f.y + si * meia) - raio + 1, Math.hypot(f.x - co * meia, f.y - si * meia) - raio + 1)
  const doMeio = Math.hypot(f.x, f.y)
  const x = f.x - (f.x / doMeio) * passa - t.x
  const y = f.y - (f.y / doMeio) * passa - t.y
  const paraOPe = meia * PARA_O_PE[ehGrande(t) ? 1 : 0]
  return {
    folha: { ...folha, x: x - co * meia, y: y - si * meia, comprimento: meia * 2, largura: folha.largura * tamanho },
    x: x - co * paraOPe,
    y: y - si * paraOPe,
    tom: 0,
    noSol: false,
    naBeira: false,
    semente,
  }
}

/** Só no monte grande, e nem em todos, uma folha fura a neve: no pequeno ela lia como miolo de flor. */
const SEM_FOLHA = 0.35
/** Quanta neve tem de sobrar em volta dela toda (px): na beira do monte o branco virava um aro. */
const EM_VOLTA = 4
/** Ela sai mais do lado de baixo do monte; isto é o quanto o acaso muda a escolha, em raios do tufo. */
const SORTE_DO_LUGAR = 0.7
/** O tom mais claro dela: clara, ela sumia no branco. */
const TOM_DE_QUEM_FURA = 2.4

function queFuram(monte: Forma, t: TufoPosto, folhas: readonly FolhaDoTufo[], semente: number): FolhaDoTufo[] {
  const sorte = sorteioDaPeca(semente, 13400 + t.numero * 11)
  if (!ehGrande(t) || sorte(0, 1) < SEM_FOLHA) return []
  const cercada = ({ x, y, folha }: FolhaDoTufo): boolean => {
    const [ax, ay] = [(Math.cos(folha.rumo) * folha.comprimento) / 2, (Math.sin(folha.rumo) * folha.comprimento) / 2]
    const [bx, by] = [(-Math.sin(folha.rumo) * folha.largura) / 2, (Math.cos(folha.rumo) * folha.largura) / 2]
    return [[ax, ay], [-ax, -ay], [bx, by], [-bx, -by]].every(([dx, dy]) => monte.d(x + dx, y + dy) < -EM_VOLTA)
  }
  const paraALuz = (f: FolhaDoTufo): number => ((f.x - t.x) * LUZ_X + (f.y - t.y) * LUZ_Y) / t.ry + SORTE_DO_LUGAR * sorte(f.semente, 3)
  return folhas
    .filter(cercada)
    .sort((a, b) => paraALuz(a) - paraALuz(b))
    .slice(0, 1)
    .map((f) => ({ ...f, tom: Math.min(f.tom, TOM_DE_QUEM_FURA), noSol: false }))
}

/** Até que distância (px) do monte alguém pergunta por ele, a sombra larga e a folha que espia, e o passo (px) com que a janela dele é procurada. */
const PERTO_DO_MONTE = 5.5
const PASSO_DA_JANELA = 2

/** A janela justa do monte na copa. A grade dele tem a folga da folha mais comprida, e andar nessa folga custava mais do que pintar a neve. */
function janelaDoMonte({ d }: Forma, alcance: number, t: TufoPosto): Forma['b'] {
  let [x0, y0, x1, y1] = [0, 0, 0, 0]
  for (let y = -alcance; y <= alcance; y += PASSO_DA_JANELA) {
    for (let x = -alcance; x <= alcance; x += PASSO_DA_JANELA) {
      if (d(x, y) > PERTO_DO_MONTE) continue
      x0 = Math.min(x0, x - PASSO_DA_JANELA)
      y0 = Math.min(y0, y - PASSO_DA_JANELA)
      x1 = Math.max(x1, x + PASSO_DA_JANELA)
      y1 = Math.max(y1, y + PASSO_DA_JANELA)
    }
  }
  return [t.x + x0, t.y + y0, t.x + x1, t.y + y1]
}

/** De onde o vento trouxe a neve (radianos, na árvore sem giro). */
const VENTO = -2.2

/** O monte de um tufo; `undefined` = ali não há neve. */
function monteDoTufo({ semente, giro }: ContextoDoCarimbo, copa: CopaNoInverno, t: TufoPosto, folhas: readonly FolhaDoTufo[]): Monte | undefined {
  const { raio } = copa
  const deBaixo = folhasDoTufo({ semente: semente + DE_BAIXO, raio, cheio: CHEIA_EMBAIXO }, t, []).filter((o) => folhas.every((f) => Math.hypot(f.x - o.x, f.y - o.y) > VAO_ENTRE_FOLHAS))
  const comNeve = [...folhas.map((f) => folhaComNeve(f, t, raio, NA_FOLHA, f.semente)), ...deBaixo.map((f) => folhaComNeve(f, t, raio, NA_DE_BAIXO, f.semente + DE_BAIXO))]
  // Uma grade pequena, com o meio no do tufo: a da copa inteira, uma por tufo, tinha cinco vezes mais pontos.
  const alcance = Math.max(t.rx, t.ry) + FOLHA * raio
  const doTufo: Arvore = { raio: alcance, lobulos: lombos(t, semente), daMassa: [comNeve], sobOsGalhos: [], doFundo: [], galhos: [], tronco: [0, 0], rasgos: [], vao: undefined }
  const meio = (t.rx + t.ry) / 2
  const vx = Math.cos(giro + VENTO) / raio
  const vy = Math.sin(giro + VENTO) / raio
  const { forma, textura } = placasDeNeve(doTufo, semente * 20 + t.numero, raio / RAIO_DAS_MEDIDAS, {
    tons: copa.cores.neve,
    rolo: ROLO,
    segura: (x, y, altura) => {
      const quanto = copa.segura({ tufo: t, altura, paraALuz: (x * LUZ_X + y * LUZ_Y) / meio, noVento: (x + t.x) * vx + (y + t.y) * vy })
      return quanto > 0 ? Math.min(NA_BEIRA + Math.max(0, altura - FECHA), quanto) : SEM_NEVE
    },
  })
  if (comNeve.filter((f) => forma.d(f.x, f.y) < 0).length < MINIMO * comNeve.length) return undefined
  const b = janelaDoMonte(forma, alcance, t)
  const monte: Forma = { b, d: (x, y) => (x < b[0] || y < b[1] || x > b[2] || y > b[3] ? LONGE : forma.d(x - t.x, y - t.y)) }
  return { forma: monte, textura: (u, v, x, y, p, s, escala) => textura(u, v, x - t.x, y - t.y, p, s, escala), furam: queFuram(monte, t, folhas, semente) }
}

// ---------- a neve na tela ----------

/** Quanta luz sobra num ponto da tela: a mesma conta com que ela pinta. */
function luzEm({ daLuz: { canto, lado, porPx }, luz }: Tela, x: number, y: number): number {
  const u = Math.min(lado - 2, Math.max(0, (x - canto) * porPx - 0.5))
  const v = Math.min(lado - 2, Math.max(0, (y - canto) * porPx - 0.5))
  const i = Math.floor(u)
  const j = Math.floor(v)
  const o = j * lado + i
  const alto = luz[o] + (luz[o + 1] - luz[o]) * (u - i)
  const baixo = luz[o + lado] + (luz[o + lado + 1] - luz[o + lado]) * (u - i)
  return alto + (baixo - alto) * (v - j)
}

/** Quanto do azul a neve toma por fração de luz que perdeu. */
const AZULA = 2.1
/** A linha azul que solta o monte do chão nevado: até onde vai para dentro (px) e quanto azul leva. */
const LINHA = 1.4
const AZUL_DA_LINHA = 0.5

/** Pinta a neve. Na sombra ela azula em vez de escurecer: a tela multiplica a cor pela luz, e a neve sairia cinza. */
function pintarNeve(c: ContextoDoCarimbo, tela: Tela, { forma, textura }: Pick<Monte, 'forma' | 'textura'>, [, , , sombra, funda]: NeveDaCopa['tons'], semente: number): void {
  const naTela: Textura = (u, v, x, y, p, s, escala) => {
    textura(u, v, x, y, p, s, escala)
    const luz = Math.max(0.2, luzEm(tela, x, y))
    const naSombra = Math.min(1, (1 - luz) * AZULA)
    const naBeira = AZUL_DA_LINHA * Math.max(0, 1 + Math.min(0, forma.d(x, y)) / LINHA)
    for (let k = 0; k < 3; k += 1) {
      const cor = s[k] + (sombra[k] - s[k]) * naSombra
      s[k] = (cor + (funda[k] - cor) * Math.max(naBeira, naSombra - 0.72)) / luz
    }
  }
  pintarPeca(tela, c.peca(forma, { classe: 'liso', rgb: [0, 0, 0] }, { bisel: 0, contorno: 0.05, semente, textura: naTela }))
}

// ---------- a galhada ----------

/** A pele da forquilha (px). */
const EMENDA = 9

function galhoDoRamo({ pontos, raios }: Ramo): Galho {
  const ultimo = pontos.length - 1
  const rumos = pontos.map((_, i) => {
    const [ax, ay] = pontos[Math.max(0, i - 1)]
    const [bx, by] = pontos[Math.min(ultimo, i + 1)]
    return Math.atan2(by - ay, bx - ax)
  })
  return { pontos, raios, rumos, de: 0 }
}

/** Só o galho deste raio (px) para cima segura neve, e só a esta distância do meio do tronco: mais perto, os fios se juntavam numa estrela. */
const RAIO_COM_NEVE = 2.6
const LONGE_DO_TRONCO = 13
/** Quanto o fio sai do lombo do galho para o lado da luz, em raios do galho. */
const PARA_O_LADO = 0.52
/** A grossura dele, no mais fino e no mais cheio, em raios do galho; abaixo de `FIO_MINIMO` (px) ele falha. */
const FINO = 0.12
const CHEIO = 0.6
const FIO_MINIMO = 0.8

/** A neve pousada num galho: montinhos compridos e tortos no lado da luz. Em fita lisa, de ponta a ponta, ela lia como reflexo. */
function fiosDeNeve({ pontos, raios }: Ramo, numero: number, tronco: Ponto, semente: number): Galho[] {
  const fios: Galho[] = []
  let doFio: Ponto[] = []
  let grossura: number[] = []
  const fechar = (): void => {
    if (doFio.length > 2) fios.push(galhoDoRamo({ pontos: doFio, raios: grossura }))
    doFio = []
    grossura = []
  }
  // Dois pontos do fio para cada um do galho.
  for (let k = 0; k < (pontos.length - 1) * 2; k += 1) {
    const i = Math.floor(k / 2)
    const [ax, ay] = pontos[i]
    const [bx, by] = pontos[i + 1]
    const x = ax + (bx - ax) * (k / 2 - i)
    const y = ay + (by - ay) * (k / 2 - i)
    const raio = raios[i] + (raios[i + 1] - raios[i]) * (k / 2 - i)
    const pousa = passoSuave(0.3, 0.52, 0.5 + ruido(k * 0.24 + numero * 17.3, semente * 3.7 + 9))
    const quanta = raio * pousa * (FINO + (CHEIO - FINO) * (0.5 + ruido(k * 0.7 + numero * 31.1, semente * 5.9 + 3)))
    if (raio < RAIO_COM_NEVE || quanta < FIO_MINIMO || Math.hypot(x - tronco[0], y - tronco[1]) < LONGE_DO_TRONCO) {
      fechar()
      continue
    }
    const longe = Math.hypot(bx - ax, by - ay)
    const nx = (ay - by) / longe
    const ny = (bx - ax) / longe
    const sai = PARA_O_LADO * raio * Math.min(1, Math.max(-1, 1.4 * (nx * LUZ_X + ny * LUZ_Y)))
    doFio.push([x + nx * sai, y + ny * sai])
    grossura.push(quanta)
  }
  fechar()
  return fios
}

/** Quanto (px) o branco do fio escorrega para a luz: o que sobra embaixo é o degrau azulado. */
const DEGRAU = 1.9
const SOMBRA_DO_FIO: SombraNaTela = { dist: 1.8, forca: 0.36, suave: 1.5 }

/** A quina do galho: até onde vai para dentro (px), quanto escurece do lado da sombra e quanto clareia do lado da luz. */
const QUINA = 1.8
const QUINA_NA_SOMBRA = 0.38
const QUINA_NA_LUZ = 0.14
const MEIO_PASSO = 0.35

/** A casca com a quina e a sombra já na conta. O escuro dela para no tom mais fundo da escada: abaixo dele o motor levanta o ponto para uma cor só, a mesma da folha, e a beira do galho saía com um fio verde. */
function cascaNaTela(tela: Tela, casca: Textura, { forma }: Madeira, fundo: Rgb): Textura {
  return (u, v, x, y, p, s, escala) => {
    casca(u, v, x, y, p, s, escala)
    const luz = Math.max(0.2, luzEm(tela, x, y))
    const naBeira = 1 + forma.d(x, y) / QUINA
    let claro = luz
    if (naBeira > 0) {
      const gx = forma.d(x + MEIO_PASSO, y) - forma.d(x - MEIO_PASSO, y)
      const gy = forma.d(x, y + MEIO_PASSO) - forma.d(x, y - MEIO_PASSO)
      const paraALuz = (gx * LUZ_X + gy * LUZ_Y) / (Math.hypot(gx, gy) || 1)
      claro *= 1 + Math.min(1, naBeira) * paraALuz * (paraALuz < 0 ? QUINA_NA_SOMBRA : QUINA_NA_LUZ)
    }
    for (let k = 0; k < 3; k += 1) s[k] = Math.max(fundo[k], s[k] * claro) / luz
  }
}

function pintarGalhada(c: ContextoDoCarimbo, tela: Tela, { ramos, tronco }: Esqueleto, { casca, neve }: CoresDoInverno): void {
  const fios = ramos.slice(1).flatMap((r, i) => fiosDeNeve(r, i, tronco, c.semente))
  if (fios.length > 0) {
    const { forma } = madeira(fios, 3)
    const textura: Textura = (_u, _v, x, y, _p, s) => {
      const cor = misturar(neve[1], neve[3], passoSuave(-0.9, 0.5, forma.d(x - LUZ_X * DEGRAU, y - LUZ_Y * DEGRAU)))
      s[0] = cor[0]
      s[1] = cor[1]
      s[2] = cor[2]
    }
    pintarNeve(c, tela, { forma, textura }, neve, 31)
    sombrearForma(tela, forma, SOMBRA_DO_FIO)
  }
  const madeiras = madeira(ramos.map(galhoDoRamo), EMENDA)
  const no = { x: tronco[0], y: tronco[1], raio: Math.max(...ramos[0].raios) * 1.3 }
  const textura = cascaNaTela(tela, texturaDoGalho(madeiras, casca, no), madeiras, casca.escada[0])
  pintarPeca(tela, c.peca(madeiras.forma, { classe: 'liso', rgb: casca.escada[2] }, { textura, bisel: 0, contorno: 0, semente: 30 }))
}

// ---------- o tufo ----------

const DA_FOLHA: PinturaNaTela = { bisel: 1.3, contorno: 0.13, dobra: 0.075, nervura: 0.05, pe: 0.17 }
/** Quanto o sol puxa a folha para o tom quente. */
const DO_SOL = 0.3
const SOMBRA_DA_FOLHA: SombraNaTela = { dist: 2.2, forca: 0.22, suave: 1.5 }
const SOMBRA_DA_NEVE: SombraNaTela = { dist: 4, forca: 0.34, suave: 2.4 }
/** A sombra larga do tufo nos galhos e nos tufos de baixo, por andar. */
const SOMBRA_DO_TUFO: readonly [SombraNaTela, SombraNaTela, SombraNaTela] = [
  { dist: 6, forca: 0.3, suave: 5 },
  { dist: 10, forca: 0.36, suave: 6 },
  { dist: 12, forca: 0.38, suave: 6 },
]
/** A massa escura por baixo das folhas e o corpo que faz a sombra larga, em frações dos raios do tufo. */
const MASSA = 0.58
const CORPO = 0.7
/** Do lado da luz, a folha que só espiaria por baixo da neve não entra: até onde vai esse lado (de -1 a 1) e a que distância da neve (px). */
const LADO_DA_LUZ = -0.12
const ENCOSTA_NA_NEVE = 4

/** O corpo do tufo como uma folha gorda: a sombra da folha só anda na faixa dela, e a de uma forma, na copa inteira. */
function corpoDoTufo(t: TufoPosto): Folha {
  const meio = t.rx * CORPO
  return { x: t.x - Math.cos(t.eixo) * meio, y: t.y - Math.sin(t.eixo) * meio, rumo: t.eixo, comprimento: meio * 2, largura: t.ry * CORPO * 2, curva: 0, bojo: 0, cheia: 0.9 }
}

/** A sombra larga do monte nas folhas e nos galhos de baixo: a conta de `sombrearForma`, só na janela dele. Aquela anda na copa inteira, uma vez por monte. */
function sombrearMonte({ daLuz: { canto, lado, porPx }, luz }: Tela, { b, d }: Forma, { dist, forca, suave }: SombraNaTela): void {
  const daBorda = 0.5 / suave
  const dx = LUZ_X * dist
  const dy = LUZ_Y * dist
  const celula = (v: number): number => Math.min(lado - 1, Math.max(0, Math.floor((v - canto) * porPx)))
  const [i0, j0, i1, j1] = [celula(b[0] - dx), celula(b[1] - dy), celula(b[2] - dx), celula(b[3] - dy)]
  for (let j = j0; j <= j1; j += 1) {
    const y = canto + (j + 0.5) / porPx + dy
    for (let i = i0; i <= i1; i += 1) {
      const k = 0.5 - d(canto + (i + 0.5) / porPx + dx, y) * daBorda
      if (k > 0) luz[j * lado + i] *= 1 - forca * passoSuave(0, 1, k)
    }
  }
}

function espia(t: TufoPosto, f: FolhaDoTufo, monte: Monte): boolean {
  return ((f.x - t.x) * LUZ_X + (f.y - t.y) * LUZ_Y) / t.ry > LADO_DA_LUZ && monte.forma.d(f.x, f.y) < ENCOSTA_NA_NEVE
}

function pintarFolhas(tela: Tela, folhas: readonly FolhaDoTufo[], { folhas: escada, quente }: CoresDoInverno): void {
  for (let i = folhas.length - 1; i >= 0; i -= 1) {
    const { folha, tom, noSol } = folhas[i]
    if (escondida(tela, folha)) continue
    const cor = tomDaEscada(escada, tom)
    pintarFolha(tela, folha, noSol ? misturar(cor, quente, DO_SOL) : cor, DA_FOLHA)
    sombrear(tela, folha, SOMBRA_DA_FOLHA)
  }
}

function pintarTufo(c: ContextoDoCarimbo, tela: Tela, t: TufoPosto, folhas: readonly FolhaDoTufo[], monte: Monte | undefined, cores: CoresDoInverno): void {
  if (monte !== undefined) {
    pintarFolhas(tela, monte.furam, cores)
    pintarNeve(c, tela, monte, cores.neve, 5 + t.numero)
    sombrearMonte(tela, monte.forma, SOMBRA_DA_NEVE)
  }
  pintarFolhas(tela, monte === undefined ? folhas : folhas.filter((f) => !espia(t, f, monte)), cores)
  sombrear(tela, corpoDoTufo(t), SOMBRA_DO_TUFO[t.andar])
  pintarPeca(tela, c.peca(elipseGirada(t.x, t.y, t.rx * MASSA, t.ry * MASSA, t.eixo), { classe: 'folha', rgb: cores.folhas[0] }, { bisel: 0, contorno: 0, semente: 10 + t.numero }))
}

// ---------- a árvore ----------

/** Abaixo de 1 o esqueleto traz os gravetos. Só com os braços lisos, a galhada lia como polvo. */
const COM_GRAVETOS = 0.99

/** Põe a árvore na cena: o chão do vão e, por cima, uma peça só. */
export function porCopaNoInverno(c: ContextoDoCarimbo, cena: Cena, copa: CopaNoInverno): void {
  const { raio, cores } = copa
  const e = esqueletoDaArvore(c, { raio, salto: copa.salto, cheio: COM_GRAVETOS })
  const { tufos } = e
  porVao(c, cena, e, cores.vao)
  const deCadaTufo = tufos.map((t) => {
    const folhas = folhasDoTufo({ semente: c.semente, raio, cheio: 1 }, t, tufos.slice(t.numero + 1))
    return { t, folhas, monte: monteDoTufo(c, copa, t, folhas) }
  })
  cena.partes.push(
    pecaDaTela(c, raio, 1, (tela) => {
      for (const { t, folhas, monte } of [...deCadaTufo].reverse()) pintarTufo(c, tela, t, folhas, monte, cores)
      pintarGalhada(c, tela, e, cores)
    }),
  )
}

/**
 * A NEVE DA COPA GRANDE (não é carimbo): as placas que assentam na massa de folhas.
 *
 * Quem segura a neve é a folha: as cobertas que se encostam viram uma placa só, então a beira sai rendada, do recorte
 * das próprias folhas, e as que ficam sozinhas na passagem são os cacos. A luz sai do relevo, lóbulo por lóbulo, medido
 * numa grade de 1 px, em cinco tons. A copa redonda assenta a mesma neve, gomo por gomo (`_copasRedondasNeve.ts`).
 */
import { misturar, passoSuave, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { Arvore, FolhaPosta, Lobulo } from './_copasGrandes'
import { formaDaFolha, LUZ_X, LUZ_Y, sorteioDaPeca, type Folha } from './_folha'

/** Uma medida em cada ponto da copa. */
type Campo = (x: number, y: number) => number

export interface NeveDaCopa {
  /** Acima de 0 a folha está coberta; pouco abaixo, uma ou outra ainda está. Recebe a altura da massa, de 0 a 1. */
  readonly segura: (x: number, y: number, altura: number) => number
  /** Do lado da luz ao fundo do vinco. */
  readonly tons: readonly [Rgb, Rgb, Rgb, Rgb, Rgb]
  /** A altura do rolo da beira (px): a neve velha é rasa. */
  readonly rolo: number
}

export interface PlacasDeNeve {
  readonly forma: Forma
  readonly textura: Textura
  /** As folhas que furam a neve perto da beira. */
  readonly furam: readonly FolhaPosta[]
}

// ---------- a altura da massa ----------

const ALTO_DO_ANDAR = [0.74, 0.88, 1] as const
/** A faixa em que o vinco entre dois lóbulos arredonda. */
const VINCO = 0.08

/** 1 no alto do lóbulo mais alto, 0 na beira de cada um, abaixo de 0 fora deles. */
function alturaDaMassa(lobulos: readonly Lobulo[]): Campo {
  const montes = lobulos.map((l) => ({ x: l.x + LUZ_X * l.raio * 0.1, y: l.y + LUZ_Y * l.raio * 0.1, inverso: 1 / (l.raio * 1.08) ** 2, alto: ALTO_DO_ANDAR[l.andar] }))
  return (x, y) => {
    let maior = -9
    let segundo = -9
    for (const m of montes) {
      const dx = x - m.x
      const dy = y - m.y
      const h = m.alto * (1 - (dx * dx + dy * dy) * m.inverso)
      if (h > maior) {
        segundo = maior
        maior = h
      } else if (h > segundo) segundo = h
    }
    const perto = Math.max(VINCO - (maior - segundo), 0) / VINCO
    return maior + (perto * perto * VINCO) / 4
  }
}

// ---------- a grade ----------

/** Uma grade de 1 px com o meio da copa no centro. */
interface Grade {
  readonly meio: number
  readonly lado: number
}

function novoCampo({ lado }: Grade): Float32Array {
  return new Float32Array(lado * lado)
}

function ler({ meio, lado }: Grade, valores: Float32Array, x: number, y: number): number {
  const gx = x + meio - 0.5
  const gy = y + meio - 0.5
  const i = Math.min(lado - 2, Math.max(0, Math.floor(gx)))
  const j = Math.min(lado - 2, Math.max(0, Math.floor(gy)))
  const fx = gx - i
  const o = j * lado + i
  const emCima = valores[o] * (1 - fx) + valores[o + 1] * fx
  const embaixo = valores[o + lado] * (1 - fx) + valores[o + lado + 1] * fx
  return emCima + (embaixo - emCima) * (gy - j)
}

/** Passa por cada célula a até 3 px da caixa da forma. */
function emVolta({ meio, lado }: Grade, forma: Forma, fazer: (celula: number, d: number) => void): void {
  const celula = (v: number): number => Math.min(lado - 1, Math.max(0, Math.round(v + meio)))
  const [i0, j0, i1, j1] = [celula(forma.b[0] - 3), celula(forma.b[1] - 3), celula(forma.b[2] + 3), celula(forma.b[3] + 3)]
  for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) fazer(j * lado + i, forma.d(i + 0.5 - meio, j + 0.5 - meio))
}

// ---------- quem está coberta ----------

/** Quanto o acaso empurra a beira das placas, e quanto anda por px (na copa de 5,5 casas). */
const DO_ACASO = 0.24
const PASSO_DO_ACASO = 0.021
/** Até onde, abaixo do corte, uma folha ainda pode estar coberta, e a chance: são os cacos. */
const DOS_CACOS = 0.16
const CHANCE_DO_CACO = 0.16
/** Até onde, acima do corte, uma folha pode furar a neve, e a chance. */
const DAS_QUE_FURAM = 0.2
const CHANCE_DE_FURAR = 0.14
/** Daqui para cima uma folha coberta pode abrir um furinho, e a chance. */
const DOS_FUROS = 0.04
const CHANCE_DO_FURO = 0.1
/** Dois pontos escuros na neve ficam pelo menos a isto um do outro (px): lado a lado eles liam como olhos. */
const ENTRE_OS_ESCUROS = 46

/** Um acaso de 0 a 1 para cada par (folha, pergunta): sempre o mesmo. */
type Sorte = (i: number, k: number) => number

/** Uma folha com neve; `quanto` é o quanto ela passou do corte, e perto de 0 está a beira da placa. */
export interface Coberta {
  readonly f: FolhaPosta
  readonly quanto: number
}

export interface NaNeve {
  readonly cobertas: readonly Coberta[]
  /** As folhas que saem por cima da neve, e o recorte dos furinhos que deixam ver a de baixo. */
  readonly furam: readonly FolhaPosta[]
  readonly furos: readonly Folha[]
}

/** A mesma folha, menor, com o meio no mesmo lugar. */
function encolhida(f: Folha, quanto: number): Folha {
  const puxa = f.comprimento * (1 - quanto) * 0.5
  return { ...f, x: f.x + Math.cos(f.rumo) * puxa, y: f.y + Math.sin(f.rumo) * puxa, comprimento: f.comprimento * quanto, largura: f.largura * quanto }
}

function quemFicaCoberta(folhas: readonly FolhaPosta[], segura: Campo, porte: number, sorte: Sorte): NaNeve {
  const cobertas: Coberta[] = []
  const furam: FolhaPosta[] = []
  const furos: Folha[] = []
  const escuros: Ponto[] = []
  for (const f of folhas) {
    const quanto = segura(f.x, f.y)
    if (quanto <= -DOS_CACOS || (quanto <= 0 && sorte(f.semente, 1) > CHANCE_DO_CACO)) continue
    cobertas.push({ f, quanto })
    const fura = quanto > 0 && quanto < DAS_QUE_FURAM && sorte(f.semente, 2) < CHANCE_DE_FURAR
    const abre = !fura && quanto > DOS_FUROS && sorte(f.semente, 3) < CHANCE_DO_FURO
    if (!(fura || abre) || escuros.some(([x, y]) => Math.hypot(f.x - x, f.y - y) <= ENTRE_OS_ESCUROS * porte)) continue
    escuros.push([f.x, f.y])
    if (fura) furam.push(f)
    else furos.push(encolhida(f.folha, 0.4 + 0.55 * sorte(f.semente, 5)))
  }
  return { cobertas, furam, furos }
}

// ---------- as placas ----------

/** Daqui para cima um disco fecha os vãos que sobram entre as folhas; e daqui para cima o recorte da folha já não aparece. */
const INTEIRA = 0.07
const MIOLO = 0.26
/** O raio desse disco (px): menor, e a neve ficava salpicada de pontinhos escuros. */
const DO_DISCO = 10
/** Quanta neve tem de sobrar em volta do furinho (px): perto da beira ele virava argola. */
const SOBRA = 6
/** A faixa em que duas folhas cobertas fundem (px). */
const FUNDE = 2.2
/** Uma parte das folhas ainda marca a neve por cima. */
const MARCAM = 0.4

function disco(x: number, y: number, raio: number): Forma {
  return { b: [x - raio, y - raio, x + raio, y + raio], d: (px, py) => Math.sqrt((px - x) * (px - x) + (py - y) * (py - y)) - raio }
}

/** Há neve nas duas pontas e nos dois lados da folha, que o furinho vai recortar. */
function temNeveEmVolta(grade: Grade, distancia: Float32Array, f: Folha): boolean {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  // Em frações do comprimento.
  const cantos: readonly Ponto[] = [[0, 0], [1, 0], [0.45, 0.32], [0.45, -0.32]]
  return cantos.every(([t, v]) => ler(grade, distancia, f.x + (co * t - si * v) * f.comprimento, f.y + (si * t + co * v) * f.comprimento) < -SOBRA)
}

/** Junta as folhas cobertas: a distância de cada célula à beira da neve (negativa = dentro) e a marca das folhas nela. */
function juntarPlacas(grade: Grade, { cobertas, furos }: NaNeve, porte: number, sorte: Sorte): { distancia: Float32Array; marcas: Float32Array } {
  const distancia = novoCampo(grade).fill(FUNDE + 2)
  const marcas = novoCampo(grade)
  for (const { f, quanto } of cobertas) {
    const marca = sorte(f.semente, 4) < MARCAM
    if (marca || quanto < MIOLO) {
      emVolta(grade, formaDaFolha(encolhida({ ...f.folha, cheia: 0.42 }, quanto > 0 ? 1 : 0.82)), (o, d) => {
        if (marca) marcas[o] = Math.max(marcas[o], Math.min(1, Math.max(0, -d / 2.6)))
        const perto = Math.max(FUNDE - Math.abs(d - distancia[o]), 0) / FUNDE
        distancia[o] = Math.min(d, distancia[o]) - (perto * perto * FUNDE) / 4
      })
    }
    if (quanto > INTEIRA) {
      emVolta(grade, disco(f.x, f.y, DO_DISCO * porte), (o, d) => {
        distancia[o] = Math.min(distancia[o], d)
      })
    }
  }
  for (const furo of furos.filter((f) => temNeveEmVolta(grade, distancia, f))) {
    emVolta(grade, formaDaFolha(furo), (o, d) => {
      distancia[o] = Math.max(distancia[o], -d)
    })
  }
  return { distancia, marcas }
}

// ---------- a luz ----------

/** Quanto do relevo da massa a neve mostra, e a altura da marca de uma folha (px). */
const DO_RELEVO = 25
const DA_MARCA = 1.7

/** A luz de cada célula com neve, de 0 (o fundo do vinco) a 1, tirada da inclinação do relevo. */
function luzDaNeve(grade: Grade, { distancia, marcas }: { distancia: Float32Array; marcas: Float32Array }, altura: Campo, rolo: number): Float32Array {
  const { meio, lado } = grade
  const relevo = novoCampo(grade)
  for (let j = 0, o = 0; j < lado; j += 1) {
    for (let i = 0; i < lado; i += 1, o += 1) {
      if (distancia[o] > 2) continue
      const daBeira = Math.min(1, Math.max(0, -distancia[o] / rolo))
      relevo[o] = altura(i + 0.5 - meio, j + 0.5 - meio) + marcas[o] * DA_MARCA + rolo * 0.8 * Math.sqrt(1 - (1 - daBeira) ** 2)
    }
  }
  const luz = novoCampo(grade)
  for (let j = 1; j < lado - 1; j += 1) {
    for (let i = 1; i < lado - 1; i += 1) {
      const o = j * lado + i
      if (distancia[o] > 1) continue
      const dx = (relevo[o + 1] - relevo[o - 1]) / 2
      const dy = (relevo[o + lado] - relevo[o - lado]) / 2
      luz[o] = (dx * 0.62 + dy * 0.48 + 0.62) / Math.sqrt(dx * dx + dy * dy + 1)
    }
  }
  return luz
}

/** Um degrau de cada vez, com a passagem curta. */
function tomDaNeve([brilho, neve, meia, sombra, funda]: NeveDaCopa['tons'], luz: number): Rgb {
  if (luz < 0.28) return misturar(funda, sombra, passoSuave(0.1, 0.18, luz))
  if (luz < 0.5) return misturar(sombra, meia, passoSuave(0.38, 0.45, luz))
  if (luz < 0.68) return misturar(meia, neve, passoSuave(0.56, 0.63, luz))
  return misturar(neve, brilho, passoSuave(0.74, 0.8, luz))
}

/** A cor pronta para cada luz de 0 a 1: feita ponto a ponto, a conta pesava mais que o resto da neve. */
const DEGRAUS = 200
function tabelaDeTons(tons: NeveDaCopa['tons']): Float32Array {
  const tabela = new Float32Array(DEGRAUS * 3)
  for (let i = 0; i < DEGRAUS; i += 1) tabela.set(tomDaNeve(tons, i / DEGRAUS), i * 3)
  return tabela
}

// ---------- a neve ----------

export function placasDeNeve(arvore: Arvore, semente: number, porte: number, neve: NeveDaCopa): PlacasDeNeve {
  const sorte = sorteioDaPeca(semente, 12100)
  const altura = alturaDaMassa(arvore.lobulos)
  const passo = PASSO_DO_ACASO / porte
  const segura: Campo = (x, y) => neve.segura(x, y, altura(x, y)) + DO_ACASO * 2 * ruido(x * passo + semente * 3.7 + 11, y * passo + 47)
  return neveNasFolhas(arvore, quemFicaCoberta(arvore.daMassa.flat(), segura, porte, sorte), semente, porte, neve)
}

/** A neve que assenta nestas folhas, para quem já sabe quais estão cobertas (a copa redonda, gomo por gomo). */
export function neveNasFolhas({ raio, lobulos }: Pick<Arvore, 'raio' | 'lobulos'>, naNeve: NaNeve, semente: number, porte: number, neve: Pick<NeveDaCopa, 'tons' | 'rolo'>): PlacasDeNeve {
  const meio = Math.ceil(raio) + 2
  const grade: Grade = { meio, lado: meio * 2 }
  const altura = alturaDaMassa(lobulos)
  const placas = juntarPlacas(grade, naNeve, porte, sorteioDaPeca(semente, 12100))
  const luzes = luzDaNeve(grade, placas, (x, y) => altura(x, y) * DO_RELEVO * porte, neve.rolo)
  const tons = tabelaDeTons(neve.tons)
  return {
    furam: naNeve.furam,
    forma: { b: [-raio, -raio, raio, raio], d: (x, y) => ler(grade, placas.distancia, x, y) },
    textura: (_u, _v, x, y, p, s) => {
      const luz = ler(grade, luzes, x, y) + ruido(x * 0.2 + p.su, y * 0.2 + p.sv) * 0.1
      const o = Math.min(DEGRAUS - 1, Math.max(0, Math.round(luz * DEGRAUS))) * 3
      s[0] = tons[o]
      s[1] = tons[o + 1]
      s[2] = tons[o + 2]
    },
  }
}

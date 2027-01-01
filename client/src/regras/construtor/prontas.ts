/**
 * O COMEÇO: o terreno vazio (costa à esquerda, rio que desce até ela, mata em volta) e, para quem não quer começar do zero, a cidade
 * pronta. A pronta é feita com os mesmos gestos do mestre, por isso tudo nela se edita do mesmo jeito.
 */
import { comprimento, sorte, type Ponto } from '../cidade/contas'
import { aguaEm } from '../cidade/mar/campo'
import { Cidade } from './cidade'
import { fazerAosPoucos, valorDe } from './fazer'
import { pontosCurtos } from './indice'
import { Mesa, Recusa } from './mesa'
import { darForma } from './noBairro'
import { porRua } from './ruas'
import { porArea, porMuro, porObra, semearMata } from './terreno'
import type { EstiloDaCasa, Feito, TipoDeLote } from './tipos'
import { manchaDoContorno, pintarZona } from './zonas'

const [LARGURA, ALTURA] = [720, 540]
/** O meio da clareira entre a costa e o rio: é ali que a cidade começa. */
const COMECO: Ponto = [196, 262]

export type TamanhoDaCidade = 'vila' | 'cidade' | 'enorme'
export const TAMANHOS_DE_CIDADE: readonly (readonly [id: TamanhoDaCidade, nome: string, quantas: string])[] = [['vila', 'Vila', 'umas 130 casas'], ['cidade', 'Cidade murada', 'umas 450 casas'], ['enorme', 'Capital', 'umas 3.000 casas']]

/** Roda até o fim um trabalho feito aos pedaços e devolve o que ele devolve. */
export function ateOFim<V>(passos: Generator<undefined, V, undefined>): V {
  for (;;) {
    const passo = passos.next()
    if (passo.done === true) return passo.value
  }
}

/** A linha que passa da moldura: sem isto a beira do mapa ganharia praia. */
const passarDaMoldura = (p: readonly Ponto[]): readonly Ponto[] => {
  const fora = (v: number, limite: number): number => (v < 2.5 ? -30 : v > limite - 2.5 ? limite + 30 : v)
  return p.map(([x, y]): Ponto => [fora(x, LARGURA), fora(y, ALTURA)])
}
const LEITO_DO_RIO: readonly Ponto[] = [[470, 70], [400, 128], [318, 158], [262, 196], [176, 330], [116, 372], [60, 392]]
/** O rio contorna a clareira por cima e por baixo dela: este ponto entra antes do quinto. */
const VOLTA_DA_CLAREIRA: Ponto = [286, 268]

/** A mesma semente, o mesmo terreno. */
export const terrenoVazio = (semente = 7): Cidade => ateOFim(terrenoAosPoucos(semente))
export function* terrenoAosPoucos(semente = 7): Generator<undefined, Cidade, undefined> {
  const mesa = new Mesa(LARGURA, ALTURA, semente)
  const c = new Cidade(mesa)
  const q = (k: number): number => sorte(semente, 501, k)
  mesa.abre('Começar')
  const costa: Ponto[] = []
  for (let y = -20, k = 0; y <= ALTURA + 20; y += 36, k += 1) costa.push([88 + Math.sin(y * 0.014 + q(1) * 6) * 24 + (q(10 + k) - 0.5) * 22, y])
  const leito = LEITO_DO_RIO.map(([x, y], k): Ponto => [x + (q(30 + k) - 0.5) * 26, y + (q(40 + k) - 0.5) * 22])
  const rio: readonly Ponto[] = [[LARGURA * 0.72 + q(2) * 60, -14], ...leito.slice(0, 4), VOLTA_DA_CLAREIRA, ...leito.slice(4)]
  mesa.poe('aguas', { id: 0, qual: 'mar', faz: 'agua', p: pontosCurtos(passarDaMoldura([[-30, -30], ...costa, [-30, ALTURA + 30]])), folga: 0, beira: 'praia', ordem: 1 })
  mesa.poe('aguas', { id: 0, qual: 'rio', faz: 'agua', p: pontosCurtos(rio), raio: 6, beira: 'praia', ordem: 2 })
  yield
  c.campo()
  yield
  yield* semearMata(c, COMECO)
  mesa.fecha()
  mesa.feitos = []
  c.atualizarLotes()
  c.foco = COMECO
  return c
}

/** O gesto de dentro da receita que não couber é só pulado: o resto da cidade continua. */
function tentar(gesto: () => Feito<number>): number | null {
  try {
    return valorDe(gesto())
  } catch (erro) {
    if (erro instanceof Recusa) return null
    throw erro
  }
}

interface Receita {
  readonly raios: readonly number[]
  readonly saidas: number
  /** O raio da muralha. Ausente = sem muralha. */
  readonly muro?: number
  readonly longe: number
  /** O último anel de casas densas. */
  readonly densasAte: number
  /** Tem a cidade nova, em grade, a leste. */
  readonly leste: boolean
}
const RECEITAS: Readonly<Record<TamanhoDaCidade, Receita>> = {
  vila: { raios: [19, 41, 63], saidas: 6, longe: 92, densasAte: 3, leste: false },
  cidade: { raios: [20, 43, 66, 89, 112, 135], saidas: 9, muro: 124, longe: 196, densasAte: 3, leste: false },
  enorme: { raios: [20, 43, 66, 89, 112, 135, 158, 181], saidas: 12, muro: 124, longe: 214, densasAte: 9, leste: true },
}
/** A cidade é um pouco mais larga que alta. */
const ACHATADA = 0.92
const VOLTA = Math.PI * 2

/** A cidade pronta, num gesto só: um Ctrl+Z devolve o terreno vazio. Os lotes ficam à espera de casa. */
export const cidadePronta = (c: Cidade, semente: number, tamanho: TamanhoDaCidade, estilo: EstiloDaCasa = 'medieval'): void => ateOFim(cidadeAosPoucos(c, semente, tamanho, estilo))
export function cidadeAosPoucos(c: Cidade, semente: number, tamanho: TamanhoDaCidade, estilo: EstiloDaCasa = 'medieval'): Generator<undefined, void, undefined> {
  const meio: Ponto = tamanho === 'vila' ? [COMECO[0] - 8, COMECO[1]] : [COMECO[0] + 4, COMECO[1] - 6]
  return fazerAosPoucos(c, 'Começar com uma cidade pronta', meio, new CidadePelaReceita(c, semente, RECEITAS[tamanho], estilo, meio).passos())
}

/** Cada bairro ganha a forma do gomo dele depois de a cidade toda estar de pé. */
interface Gomo {
  readonly zona: number
  readonly contorno: readonly Ponto[]
}

class CidadePelaReceita {
  private readonly c: Cidade
  private readonly semente: number
  private readonly receita: Receita
  private readonly estilo: EstiloDaCasa
  private readonly meio: Ponto
  /** O rumo de cada rua que sai do meio, em radianos. */
  private readonly saidas: readonly number[]
  private readonly treme: readonly number[]
  private readonly gomos: Gomo[] = []

  constructor(c: Cidade, semente: number, receita: Receita, estilo: EstiloDaCasa, meio: Ponto) {
    this.c = c
    this.semente = semente
    this.receita = receita
    this.estilo = estilo
    this.meio = meio
    this.saidas = Array.from({ length: receita.saidas }, (_, k) => ((k + 0.5 + (this.q(1, k) - 0.5) * 0.35) / receita.saidas) * VOLTA)
    this.treme = receita.raios.map((_, i) => this.q(2, i) * 6)
  }

  *passos(): Generator<undefined, void, undefined> {
    yield* this.asSaidas()
    yield* this.osAneis()
    if (this.receita.leste) yield* this.aGradeDoLeste()
    yield* this.asTravessas()
    this.aPraca()
    yield* this.osBairros()
    if (this.receita.leste) yield* this.osBairrosDoLeste()
    yield
    this.aMuralha()
    yield
    // Todo bairro da cidade pronta já nasce com contorno: puxar, mover e refazer valem nele como num desenhado à mão.
    for (const { zona, contorno } of this.gomos) {
      tentar(() => darForma(this.c, zona, { contorno, comAsRuas: true }))
      yield
    }
    this.asLavouras()
    yield
    this.oPorto()
  }

  private q(...k: readonly number[]): number {
    return sorte(this.semente, 601, ...k)
  }

  private seco([x, y]: Ponto, folga = 5): boolean {
    return aguaEm(this.c.campo(), x, y) < -folga
  }

  private rua(p: readonly Ponto[], tipo: string, reta = false): void {
    tentar(() => porRua(this.c, p, { tipo, reta }))
  }

  private noRaio(a: number, r: number): Ponto {
    return [this.meio[0] + Math.cos(a) * r, this.meio[1] + Math.sin(a) * r * ACHATADA]
  }

  private noAnel(i: number, a: number): Ponto {
    return this.noRaio(a, this.receita.raios[i] * (1 + 0.07 * Math.sin(a * 2 + this.treme[i]) + 0.045 * Math.sin(a * 3 + this.treme[i] * 2)))
  }

  /** Entre que rumos fica o gomo `k`: da saída dele até a seguinte. */
  private gomo(k: number): readonly [de: number, ate: number] {
    const ultima = k + 1 === this.saidas.length
    return [this.saidas[k], this.saidas[ultima ? 0 : k + 1] + (ultima ? VOLTA : 0)]
  }

  private *asSaidas(): Generator<undefined, void, undefined> {
    for (const [k, a] of this.saidas.entries()) {
      const p: Ponto[] = []
      for (let r = this.receita.raios[0] - 2; r < this.receita.longe; r += 24) {
        const torto = a + (this.q(3, k, Math.round(r)) - 0.5) * 0.12
        const v = this.noRaio(torto, r)
        if (this.seco(v, 4) || r <= 40) p.push(v)
        // O rio se atravessa com ponte; no mar a rua acaba.
        else if (!this.seco(this.noRaio(torto, r + 24), 4)) break
      }
      if (p.length > 1) this.rua(p, k % 2 === 1 ? 'pedra' : 'avenida')
      yield
    }
  }

  /** Os anéis só em terra: cada trecho seco de uma volta é uma rua. */
  private *osAneis(): Generator<undefined, void, undefined> {
    for (const i of this.receita.raios.keys()) {
      const tipo = i > 0 ? 'pedra' : 'avenida'
      const n = 24 + i * 8
      yield
      const volta = Array.from({ length: n }, (_, k) => this.noAnel(i, (k / n) * VOLTA))
      const molhado = volta.findIndex((v) => !this.seco(v))
      if (molhado < 0) {
        this.rua([...volta.filter((_, k) => k % 2 === 0), volta[0]], tipo)
        continue
      }
      let trecho: Ponto[] = []
      const fechar = (): void => {
        if (trecho.length > 3) this.rua(trecho, tipo)
        trecho = []
      }
      for (let k = 0; k <= n; k += 1) {
        const v = volta[(molhado + k) % n]
        if (this.seco(v)) trecho.push(v)
        else fechar()
      }
      fechar()
    }
  }

  /** Travessas no meio dos quarteirões grandes, para ninguém morar sem rua. */
  private *asTravessas(): Generator<undefined, void, undefined> {
    for (let i = 2; i < this.receita.raios.length; i += 1) {
      for (const k of this.saidas.keys()) {
        const [a, b] = this.gomo(k)
        const partes = Math.max(1, Math.round(((b - a) * this.receita.raios[i]) / 46))
        for (let m = 1; m < partes; m += 1) {
          const t = a + ((b - a) * m) / partes
          const p = [this.noAnel(i - 1, t), this.noAnel(i, t + (this.q(4, i, k, m) - 0.5) * 0.06)]
          if (p.every((v) => this.seco(v, 3))) this.rua(p, 'cascalho', true)
          yield
        }
      }
    }
  }

  private aPraca(): void {
    const [cx, cy] = this.meio
    const contorno = Array.from({ length: 24 }, (_, k) => this.noAnel(0, (k / 24) * VOLTA)).map(([x, y]): Ponto => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8])
    tentar(() => porArea(this.c, 'praca', { contorno }, { barracas: true, arvores: true, meio: this.estilo === 'imperio' ? 'estatua' : 'chafariz' }))
  }

  private bairro(tipo: TipoDeLote, contorno: readonly Ponto[]): void {
    const zona = tentar(() => pintarZona(this.c, manchaDoContorno(contorno), { tipo, estilo: this.estilo }))
    if (zona !== null) this.gomos.push({ zona, contorno })
  }

  private *osBairros(): Generator<undefined, void, undefined> {
    const porAnel = [...this.receita.raios, this.receita.longe + 14]
    for (const [i, fora] of porAnel.entries()) {
      const dentro = i > 0 ? porAnel[i - 1] : 17
      const tipos = this.saidas.map((_, k) => this.tipoDoGomo(i, k, (dentro + fora) / 2))
      // Vizinhos do mesmo tipo são um bairro só: sozinho, um gomo tem meia dúzia de casas.
      for (let k = 0; k < tipos.length; k += 1) {
        const de = k
        while (k + 1 < tipos.length && k - de < 2 && tipos[k + 1] === tipos[de]) k += 1
        const [[a], [, b]] = [this.gomo(de), this.gomo(k)]
        const passos = 8 * (k - de + 1)
        const arco = (raio: number): Ponto[] => Array.from({ length: passos + 1 }, (_, s) => this.noRaio(a + ((b - a) * s) / passos, raio))
        this.bairro(tipos[de], [...arco(fora + 1), ...arco(dentro - 1).reverse()])
        yield
      }
    }
  }

  /** O que nasce onde: o comércio em volta da praça, o templo de um lado, os nobres do outro, a gente simples por fora. */
  private tipoDoGomo(anel: number, k: number, r: number): TipoDeLote {
    const [a, b] = this.gomo(k)
    const meio = (a + b) / 2
    const nobre = this.q(5) * VOLTA
    const oficina = nobre + Math.PI * (0.8 + this.q(6) * 0.4)
    const afasta = (rumo: number): number => Math.abs(Math.atan2(Math.sin(meio - rumo), Math.cos(meio - rumo)))
    const [x, y] = this.noRaio(meio, r)
    if (anel === 0) return 'comercio'
    if (anel > 1 && aguaEm(this.c.campo(), x - 26, y) > 0) return 'porto'
    if (anel < 4 && afasta(nobre) < 0.5) return 'nobre'
    if (anel === 1 && k === Math.floor(this.q(7) * this.saidas.length)) return 'templo'
    if (anel > 1 && afasta(oficina) < 0.45) return 'oficina'
    return anel < this.receita.densasAte ? 'densas' : 'simples'
  }

  /** A muralha corre no meio do caminho entre dois anéis de rua: assim ela só cruza as saídas. */
  private aMuralha(): void {
    const { raios, muro } = this.receita
    if (muro === undefined) return
    const i = raios.findIndex((r) => r > muro)
    const volta = Array.from({ length: 24 }, (_, k): Ponto => {
      const [dentro, fora] = [this.noAnel(i - 1, (k / 24) * VOLTA), this.noAnel(i, (k / 24) * VOLTA)]
      return [(dentro[0] + fora[0]) / 2, (dentro[1] + fora[1]) / 2]
    })
    tentar(() => porMuro(this.c, volta, { fechada: true, largura: 2.4 }))
  }

  private *aGradeDoLeste(): Generator<undefined, void, undefined> {
    const [x0, y0, x1, y1] = [this.meio[0] + LESTE[0], this.meio[1] + LESTE[1], this.meio[0] + LESTE[2], this.meio[1] + LESTE[3]]
    for (let x = x0; x <= x1; x += QUARTEIRAO_X) {
      this.rua([[x, y0], [x, y1]], 'pedra', true)
      yield
    }
    for (let y = y0; y <= y1; y += QUARTEIRAO_Y) {
      this.rua([[x0, y], [x1, y]], 'pedra', true)
      yield
    }
  }

  /** Bairros de dois quarteirões por quatro. O limite passa no meio do quarteirão: os dois lados da rua são do mesmo. */
  private *osBairrosDoLeste(): Generator<undefined, void, undefined> {
    const [cx, cy] = this.meio
    const corte = (k: number, n: number, de: number, ate: number, passo: number, meio: number): number => (k === 0 ? de - 10 : k === n ? ate + 14 : de + passo * k - meio)
    const coluna = (k: number): number => cx + corte(k, COLUNAS, LESTE[0], LESTE[2], QUARTEIRAO_X * 2, QUARTEIRAO_X / 2)
    const linha = (k: number): number => cy + corte(k, LINHAS, LESTE[1], LESTE[3], QUARTEIRAO_Y * 4, QUARTEIRAO_Y / 2)
    for (let i = 0; i < COLUNAS; i += 1) {
      for (let j = 0; j < LINHAS; j += 1) {
        const v = this.q(13, i, j)
        const tipo = i === 1 && j === 2 ? 'comercio' : v < 0.84 ? 'densas' : v < 0.9 ? 'simples' : v < 0.95 ? 'nobre' : 'oficina'
        const [px, py] = [cx + LESTE[0] + QUARTEIRAO_X * 2 * i + 4, cy + LESTE[1] + QUARTEIRAO_Y * (4 * j + 1) + 3.5]
        const [qx, qy] = [px + QUARTEIRAO_X - 8, py + QUARTEIRAO_Y - 7]
        if (tipo === 'comercio' || tipo === 'nobre' || this.q(14, i, j) < 0.12) {
          tentar(() => porArea(this.c, 'praca', { contorno: [[px, py], [qx, py], [qx, qy], [px, qy]] }, { barracas: tipo === 'comercio', arvores: true, meio: tipo === 'nobre' ? 'estatua' : 'poco' }))
        }
        const [x0, x1, y0, y1] = [coluna(i), coluna(i + 1), linha(j), linha(j + 1)]
        this.bairro(tipo, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
        yield
      }
    }
  }

  private asLavouras(): void {
    const { largura, altura, t } = this.c.mesa
    const noCampo = ([u, v]: Ponto): boolean => u > 12 && v > 12 && u < largura - 12 && v < altura - 12 && this.seco([u, v]) && this.c.ruas.perto([u - 4, v - 4, u + 4, v + 4]).length === 0
    for (let k = 0, postas = 0; k < 40 && postas < 9; k += 1) {
      const a = this.q(8, k) * VOLTA
      const r = this.receita.longe + 22 + this.q(9, k) * 46
      const [x, y] = [this.meio[0] + Math.cos(a) * r, this.meio[1] + Math.sin(a) * r * 0.85]
      const [w, h, giro] = [22 + this.q(10, k) * 16, 14 + this.q(11, k) * 10, this.q(12, k) * 3.1]
      const cantos: readonly Ponto[] = [[-w, -h], [w, -h * 0.8], [w * 0.9, h], [-w * 0.94, h * 0.9]]
      const p = cantos.map(([u, v]): Ponto => [x + (u * Math.cos(giro) - v * Math.sin(giro)) / 2, y + (u * Math.sin(giro) + v * Math.cos(giro)) / 2])
      if (!p.every(noCampo) || [...t.areas.values()].some((o) => comprimento(o.p[0][0] - x, o.p[0][1] - y) < 34)) continue
      if (tentar(() => porArea(this.c, 'plantacao', { contorno: p }, { lavoura: RODIZIO[postas % RODIZIO.length], giro })) !== null) postas += 1
    }
  }

  /** O quebra-mar abraça a enseada e dois píeres saem da praia. */
  private oPorto(): void {
    const campo = this.c.campo()
    const margem = (y: number): number => {
      let x = 10
      while (x < 200 && aguaEm(campo, x, y) > 0) x += 1
      return x
    }
    const [a, b] = [this.meio[1] - 40, this.meio[1] + 34]
    const daPraia = margem(a)
    tentar(() => porObra(this.c, 'quebramar', [[daPraia + 3, a], [daPraia - 22, a - 2], [daPraia - 42, a + 16], [daPraia - 46, a + 38]]))
    tentar(() => porObra(this.c, 'pier', [[margem(b) + 2, b], [margem(b) - 20, b + 1]]))
    tentar(() => porObra(this.c, 'pier', [[margem(b - 18) + 2, b - 18], [margem(b - 18) - 17, b - 18]]))
  }
}

/** A cidade nova da capital, a leste: onde ela fica (contado do meio da cidade), o tamanho do quarteirão e quantos bairros. */
const LESTE = [214, -236, 508, 268] as const // as const: os quatro lados, na ordem
const [QUARTEIRAO_X, QUARTEIRAO_Y] = [42, 21]
const [COLUNAS, LINHAS] = [4, 6]
const RODIZIO = ['trigo', 'verdura', 'arada', 'pasto']

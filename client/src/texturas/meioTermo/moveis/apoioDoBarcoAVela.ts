/**
 * APOIO DO BARCO A VELA (22/12/2026, família "Barco a vela e embarque" do item 16 do goal): o que o barco de um mastro, a
 * jangada e os degraus de embarque dividem. A tora vista de topo, o rolo de corda, a vela enrolada, o pano rasgado e a
 * sombra do que está no alto do mastro caindo dentro do barco.
 *
 * A madeira aqui está EM USO, não naufragada: guarda o pardo quente da ficha (`madeiraDeBarco`), e é mais quente que a do
 * barco naufragado (`apoioDoBarcoENavio.ts`), de onde vêm os degraus de tom, a tábua solta e a corda esticada.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../ruido'
import { poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Projecao } from './motor'
import { G, type ContextoDoMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { inclinacaoDoRolo, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { campo, degrauDoPlano, emGrade, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { tomDaDobra } from './mastroDeCima'

const VOLTA = Math.PI * 2

/** Px entre dois nós da grade das formas miúdas e tortas: a conta delas (arco e senos) se repetia cinco vezes por pixel. */
const GRADE_FINA = 0.5

/** Quanto a madeira em uso cede ao pardo do mar: quase nada, o casco é encerado e a jangada é nova. */
const CEDE_AO_MAR = 0.16

export const madeiraDeBarco = (m: MaterialDaPeca): TonsDaMadeira => madeiraDeMar(m, CEDE_AO_MAR)

// ---------- o lombo roliço ----------

/** Os planos do lombo de uma tora falquejada: degraus de luz, e não um tubo liso. */
const PLANOS = 2.5
const FORCA_DO_LOMBO = 0.8

/** Quantos degraus da escada a luz soma (ou tira) no lugar `q` (-1 a 1) do lombo. */
export function degrauDoLombo(luz: Ponto, q: number): number {
  const plano = Math.round(q * PLANOS) / PLANOS
  return FORCA_DO_LOMBO * degrauDoPlano(luz, 0, inclinacaoDoRolo(0.55 * plano + 0.34 * q))
}

// ---------- a vara ----------

/** Um pau roliço e fino, deitado ou no ar: a verga, a retranca, o gurupés, a cana do leme. */
export interface Vara extends Lugar {
  /** Meio comprimento (px) e a grossura em cada lugar, de -1 (a ponta de -a) a 1. */
  readonly a: number
  readonly raio: (t: number) => number
  readonly sem: number
  readonly tom?: number
  readonly projeta?: Projecao
}

export function porVara(c: ContextoDoMovel, cena: Cena, { escada }: TonsDaMadeira, v: Vara): Forma {
  const { a, raio, sem, tom = 3.3 } = v
  // A grossura vem de uma tabela: o motor pergunta por ela cinco vezes por pixel.
  const n = Math.ceil(2 * a) + 2
  const raios = Float32Array.from({ length: n }, (_, i) => raio(limitar(i / a - 1, -1, 1)))
  const em = (x: number): number => raios[limitar(Math.round(x + a), 0, n - 1)]
  const maior = Math.max(...raios)
  const forma = levada({ b: [-a, -maior, a, maior], d: (x, y) => Math.max(Math.abs(y) - em(x), Math.abs(x) - a + (y * y) / (em(x) * 2.2)) }, v)
  const luz = luzNaCoisa(c.giro, v.ang)
  cena.partes.push(
    c.peca(forma, liso(escada[3]), {
      bisel: 0.9,
      contorno: 0.2,
      semente: 1 + sem,
      projeta: v.projeta,
      textura: pintarNoLugar(v, (x, y, s) => porTom(s, escada, tom + 0.9 * degrauDoLombo(luz, y / em(x)) + 0.75 * veio(x, y, sem))),
    }),
  )
  return forma
}

// ---------- a tora vista de topo ----------

/** Px entre dois anéis do cerne, e a meia largura do risco de cada um. */
const PASSO_DO_CERNE = 3.1
const MEIO_ANEL = 0.52

/**
 * O topo serrado de uma tora em pé: o cabeço, o poste do cais, o mastro da jangada. A espiral do cerne, duas rachas do sol
 * e a quina gasta em volta. É torto: círculo certo, a meia casa, lia como botão.
 */
export function porTopoDeTora(c: ContextoDoMovel, cena: Cena, { escada }: TonsDaMadeira, [cx, cy]: Ponto, r: number, sem: number, projeta?: Projecao): void {
  const raio = (a: number): number => r * (0.96 + 0.045 * Math.sin(2 * a + sem) + 0.03 * Math.sin(3 * a + sem * 2.3))
  const forma = emGrade([cx - r * 1.04, cy - r * 1.04, cx + r * 1.04, cy + r * 1.04], GRADE_FINA, (x, y) => Math.hypot(x - cx, y - cy) - raio(Math.atan2(y - cy, x - cx)))
  const rachas = [0.4, 2.9].map((a, i) => a + 1.6 * hash(i, sem, 2401))
  cena.partes.push(
    c.peca(forma, liso(escada[4]), {
      bisel: Math.min(1.8, r * 0.26),
      contorno: 0.24,
      semente: sem,
      projeta,
      textura: (_u, _v, x, y, _p, s) => {
        const [dx, dy] = [x - cx, y - cy]
        const longe = Math.hypot(dx, dy)
        const a = Math.atan2(dy, dx)
        const q = longe / raio(a)
        const f = longe / PASSO_DO_CERNE - a / VOLTA + 0.4 * ruido(dx * 0.2 + sem, dy * 0.2)
        const doAnel = Math.abs(f - Math.round(f)) * PASSO_DO_CERNE
        let t = 4.6 + 0.7 * ruido(a * 4 + sem, q * 2.2) - 1.1 * passoSuave(MEIO_ANEL + 0.45, MEIO_ANEL - 0.3, doAnel) - 1.5 * passoSuave(0.8, 1, q)
        for (const racha of rachas) {
          const aoLado = Math.abs(dx * Math.sin(racha) - dy * Math.cos(racha))
          if (q > 0.25 && dx * Math.cos(racha) + dy * Math.sin(racha) > 0) t -= 1.9 * passoSuave(0.8 * q + 0.2, 0.25 * q, aoLado)
        }
        porTom(s, escada, t)
      },
    }),
  )
}

// ---------- o rolo de corda ----------

const CORDA_CLARA = rgb('#d0bb8c')
const CORDA_MEIA = rgb('#b49c6d')
const CORDA_FUNDA = rgb('#7f6847')
/** Px de corda por volta da torção. */
const PASSO_DA_TORCAO = 4.2

export interface RoloDeCorda extends Lugar {
  /** O raio de fora e o do vão do meio (px); vão 0 = tem um poste no meio, que cobre. */
  readonly raio: number
  readonly vao: number
  /** A grossura da corda (px). */
  readonly fio: number
  readonly sem: number
  /** Px do chão até o alto dele; 0 = está dentro de outra coisa e não faz sombra no chão. */
  readonly alto: number
  readonly projeta: Projecao
}

/** A corda aduchada: uma espiral só, de corda torcida, frouxa de um lado. */
export function porRoloDeCorda(c: ContextoDoMovel, cena: Cena, { x: cx, y: cy, ang, raio, vao, fio, sem, alto, projeta }: RoloDeCorda): void {
  const frouxo = (a: number): number => 1 + 0.035 * Math.sin(2 * a + sem) + 0.022 * Math.sin(3 * a + sem * 1.7)
  const fora = raio * 1.06
  const forma = emGrade([cx - fora, cy - fora, cx + fora, cy + fora], GRADE_FINA, (x, y) => {
    const longe = Math.hypot(x - cx, y - cy)
    return Math.max(longe - raio * frouxo(Math.atan2(y - cy, x - cx)), vao - longe)
  })
  if (alto > 0) cena.sombras.push(contato(forma, 0.3), { forma, z: alto })
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  cena.partes.push(
    c.peca(forma, liso(CORDA_MEIA), {
      bisel: fio * 0.4,
      contorno: 0.2,
      semente: sem,
      projeta,
      textura: (_u, _v, x, y, _p, s) => {
        const [dx, dy] = [x - cx, y - cy]
        const longe = Math.max(0.5, Math.hypot(dx, dy))
        const a = Math.atan2(dy, dx) - ang
        const volta = (raio * frouxo(a + ang) - longe) / fio + a / VOLTA + 0.2 * ruido(1.4 * Math.cos(a) + sem, 1.4 * Math.sin(a) + 5)
        const q = 2 * (volta - Math.floor(volta)) - 1
        // Um número par de voltas da torção em cada espira: a corda não emenda torta onde o ângulo dá a volta.
        const torcoes = 2 * Math.max(2, Math.round((Math.PI * (longe + (q * fio) / 2)) / PASSO_DA_TORCAO))
        const f = (a / VOLTA) * torcoes + q * 0.42
        const doMeio = Math.abs(f - Math.floor(f) - 0.5) * 2
        tingir(s, CORDA_CLARA, 0.85 * passoSuave(0.62, 0.1, doMeio))
        tingir(s, CORDA_FUNDA, 0.72 * passoSuave(0.62, 0.96, doMeio))
        tingir(s, CORDA_FUNDA, 0.8 * passoSuave(0.62, 0.98, Math.abs(q)))
        // Na beira o chanfro ainda soma luz: sem isto a volta de fora estourava em branco.
        s[3] += (-0.22 * q * (dx * lx + dy * ly)) / longe - 0.28 * passoSuave(fio * 0.45, 0, Math.min(raio * frouxo(a + ang) - longe, vao > 0 ? longe - vao : Infinity))
      },
    }),
  )
}

// ---------- a sombra do que está no alto ----------

/** Px que a sombra anda por px de altura. */
const PASSO_DA_SOMBRA = Math.hypot(SOMBRA_X, SOMBRA_Y)

/**
 * A sombra de quem está `casas` acima, no que já está montado. A do chão (`cena.sombras`) não cai em cima de peça, e a da
 * própria peça cairia colada nela: o mastro lia como tora deitada no casco. Só a sombra é pintada.
 */
export function sombraNoQueEstaEmbaixo(c: ContextoDoMovel, cena: Cena, forma: Forma, casas: number, forca: number, suave = 3): void {
  cena.partes.push(c.peca(forma, liso([0, 0, 0]), { alfa: 0, bisel: 0, contorno: 0, projeta: { dist: casas * G * PASSO_DA_SOMBRA, forca, suave } }))
}

// ---------- a vela enrolada ----------

export interface VelaEnrolada extends Lugar {
  /** Meio comprimento e meia largura no meio (px). */
  readonly a: number
  readonly larga: number
  /** Onde as tiras de corda apertam o pano (px, no referencial dela). */
  readonly tiras: readonly number[]
  readonly sem: number
  readonly projeta: Projecao
}

/** Quanto do rolo sobra na ponta e quanto a tira o aperta. */
const NA_PONTA_DO_ROLO = 0.48
const APERTO_DA_TIRA = 0.34

/**
 * A vela enrolada ao longo da verga: um gomo cheio entre cada duas tiras, com as dobras que se juntam embaixo delas. É o
 * gomo que diz pano: reta, ela lia como tábua clara.
 */
export function porVelaEnrolada(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: VelaEnrolada): Forma {
  const { a, larga, tiras, sem } = q
  const aperto = (x: number): number => Math.max(0, ...tiras.map((t) => Math.exp(-(((x - t) / (larga * 0.62)) ** 2))))
  const n = Math.ceil(2 * a) + 3
  const [meias, apertos] = [new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < n; i += 1) {
    const x = i - a - 1
    apertos[i] = aperto(x)
    meias[i] = larga * (1 - (1 - NA_PONTA_DO_ROLO) * Math.abs(limitar(x / a, -1, 1)) ** 2.4) * (1 - APERTO_DA_TIRA * apertos[i]) * (1 + 0.24 * ruido(x * 0.05 + sem, 4))
  }
  const em = (lista: Float32Array, x: number): number => {
    const f = limitar(x + a + 1, 0, n - 1.001)
    const i = Math.floor(f)
    return lista[i] + (lista[i + 1] - lista[i]) * (f - i)
  }
  const forma = levada(emGrade([-a, -larga * 1.16, a, larga * 1.16], 0.7, (x, y) => Math.max((Math.abs(y) - em(meias, x)) * 0.94, Math.abs(x) - a + (y * y) / (larga * 2.4))), q)
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(forma, liso(pano[3]), {
      bisel: 1.3,
      contorno: 0.16,
      semente: 4 + sem,
      projeta: q.projeta,
      textura: pintarNoLugar(q, (x, y, s) => {
        const meia = em(meias, x)
        const v = y / meia
        const preso = em(apertos, x)
        const fase = v * 1.3 + 1.6 * ruido(x * 0.026 + sem, 1.5) + 0.7 * ruido(x * 0.07 + sem, v * 1.3 + 7)
        const redondo = -inclinacaoDoRolo(v * 0.93) + 0.55 * preso * Math.sin(v * 9 + sem)
        // Na beira o chanfro ainda soma luz: sem este degrau a menos o pano estourava em branco.
        const naBeira = passoSuave(2.2, 0.4, Math.min(meia - Math.abs(y), a - Math.abs(x)))
        porTom(s, pano, Math.min(4.3 - 1.75 * naBeira, 3.35 + tomDaDobra(luz, fase, redondo) + 0.8 * ruido(x * 0.06 + sem, v * 1.7) - 0.7 * preso * passoSuave(0.2, 0.9, Math.abs(v)) - 1.4 * naBeira))
      }),
    }),
  )
  return forma
}

// ---------- o pano rasgado ----------

export interface PanoRasgado extends Lugar {
  /** O que sobrou do pano: contornos em px, com a verga em y = 0 e o pano descendo para +y. */
  readonly trapos: readonly (readonly Ponto[])[]
  /** Furos: x, y e raio (px). */
  readonly furos?: readonly (readonly [number, number, number])[]
  readonly sem: number
  /** Px entre duas dobras: elas descem com o pano. */
  readonly dobra: number
  readonly projeta: Projecao
}

/** Fora do pano por mais que isto a distância não muda nada. */
const LONGE_DO_RASGO = 10

/** Tiras de pano velho penduradas: a beira desfia na trama, e as dobras descem de cada laço. */
export function porPanoRasgado(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: PanoRasgado): Forma {
  const { trapos, furos = [], sem, dobra } = q
  const formas = trapos.map((t) => poligono(t))
  const b: Caixa = [Math.min(...formas.map((f) => f.b[0])) - 3, Math.min(...formas.map((f) => f.b[1])) - 3, Math.max(...formas.map((f) => f.b[2])) + 3, Math.max(...formas.map((f) => f.b[3])) + 3]
  const ate = campo(b, 0.8, (x, y) => {
    const [px, py] = [x + 2.6 * ruido(y * 0.17, sem) + 1.5 * ruido(y * 0.7, sem + 2), y + 2.4 * ruido(x * 0.3, sem) + 2 * ruido(x * 0.95, sem + 3)]
    let d = -LONGE_DO_RASGO
    for (const f of formas) d = Math.max(d, -f.d(px, py))
    for (const [fx, fy, r] of furos) d = Math.min(d, Math.hypot(x - fx, y - fy) - r - 3.4 * ruido(Math.atan2(y - fy, x - fx) * 1.7 + sem, fx))
    return Math.min(LONGE_DO_RASGO, d)
  })
  const forma = emGrade(b, 0.8, (x, y) => -ate(x, y))
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(levada(forma, q), liso(pano[3]), {
      bisel: 1,
      contorno: 0.17,
      semente: 6 + sem,
      projeta: q.projeta,
      textura: pintarNoLugar(q, (x, y, s) => {
        const desce = passoSuave(b[1], b[3], y)
        const fase = x / dobra + (0.5 + 1.6 * desce) * ruido(x * 0.03 + sem, y * 0.03) * 2
        // A dobra corre com a queda do pano: a luz pega de través.
        const deLado: Ponto = [luz[1], luz[0]]
        const doRasgo = ate(x, y)
        let t = 3.3 + (0.55 + 0.6 * desce) * tomDaDobra(deLado, fase, 0.25 * Math.sin(fase * 1.3)) + 0.9 * ruido(x * 0.05 + sem, y * 0.05) - 0.5 * desce
        t += (hash(Math.floor(x * 1.1), sem, 2411) < 0.5 ? -0.5 : 0.15) * passoSuave(3.2, 0.5, doRasgo) - 0.9 * passoSuave(2.4, 0.4, doRasgo)
        // Perto da beira o chanfro ainda soma luz: o teto baixo evita o risco branco em volta do trapo.
        porTom(s, pano, Math.min(t, 4.35 - 1.5 * passoSuave(2.2, 0.4, doRasgo)))
      }),
    }),
  )
  return levada(paraSombra([forma]), q)
}

// ---------- a tora da jangada ----------

/** Uma tora deitada ao comprido de `x`, no referencial do lugar dela. */
export interface Tronco {
  readonly y: number
  readonly raio: number
  /** Onde ela começa e acaba (px). */
  readonly de: number
  readonly ate: number
  readonly sem: number
  /** O degrau da madeira dela na escada e quanto da casca ainda está nela (0 a 1). */
  readonly tom: number
  readonly casca: number
  /** O flanco que fica na água, com limo: -1 = o de cima, 1 = o de baixo. */
  readonly flanco?: number
}

/** O topo cortado, claro, e a casca. */
const CORTE = rgb('#d3bf95')
const CASCA = rgb('#6e5745')
const LIMO_DA_AGUA = rgb('#6d7a50')
/** Quanto do comprimento da tora o corte de machado mostra, em raios. */
const CORTE_DE_VIES = 0.86
const FORA_DO_FEIXE = 5
/** A tora é mais grossa que a vara, e a luz dela, mais marcada. */
const FORCA_DO_LOMBO_DA_TORA = 1.15

/** Toras lado a lado, medidas de px em px: onde passa o eixo de cada uma e a grossura ali. */
export interface Feixe {
  readonly toras: readonly Tronco[]
  readonly forma: Forma
  /** O eixo e o raio da tora `j` em x. */
  eixo(j: number, x: number): number
  grossura(j: number, x: number): number
  /** A tora mais perto de y; -1 = nenhuma. */
  qual(y: number): number
}

export function novoFeixe(toras: readonly Tronco[]): Feixe {
  const [x0, x1] = [Math.min(...toras.map((t) => t.de)) - 2, Math.max(...toras.map((t) => t.ate)) + 2]
  const n = Math.ceil(x1 - x0) + 2
  const eixos = toras.map((t) => Float32Array.from({ length: n }, (_, i) => t.y + 0.16 * t.raio * ruido((x0 + i) * 0.014 + t.sem * 3.1, t.sem * 1.7)))
  // A tora afina do pé para a ponta, e cada uma foi deitada para um lado.
  const grossuras = toras.map((t) => Float32Array.from({ length: n }, (_, i) => t.raio * (0.97 + 0.12 * ruido((x0 + i) * 0.03 + t.sem * 5.3, t.sem) + (hash(t.sem, 4, 2421) < 0.5 ? -0.05 : 0.05) * (((i / n) * 2 - 1)))))
  // O valor do px mais perto, sem passagem macia: de um px ao outro o eixo e a grossura mudam menos de um décimo de px.
  const ler = (lista: Float32Array, x: number): number => {
    const i = (x - x0 + 0.5) | 0
    return lista[i < 0 ? 0 : i >= n ? n - 1 : i]
  }
  const [cima, baixo] = [Math.min(...toras.map((t) => t.y - t.raio)) - 2, Math.max(...toras.map((t) => t.y + t.raio)) + 2]
  const donos = Int16Array.from({ length: Math.ceil(baixo - cima) * 2 + 2 }, (_, i) => {
    const y = cima + i / 2
    let [melhor, menor] = [-1, Infinity]
    toras.forEach((t, j) => {
      const d = Math.abs(y - t.y) - t.raio
      if (d < menor) [melhor, menor] = [j, d]
    })
    return melhor
  })
  const eixo = (j: number, x: number): number => ler(eixos[j], x)
  const grossura = (j: number, x: number): number => ler(grossuras[j], x)
  const qual = (y: number): number => {
    const i = (y - cima) * 2 + 0.5
    return i < 0 || i >= donos.length ? -1 : donos[i | 0]
  }
  const forma: Forma = {
    b: [x0 + 2, cima, x1 - 2, baixo],
    d(x, y) {
      const j = qual(y)
      if (j < 0) return FORA_DO_FEIXE
      const { de, ate } = toras[j]
      const ao = x - de < ate - x ? x - de : ate - x
      if (ao < -FORA_DO_FEIXE) return FORA_DO_FEIXE
      const r = grossura(j, x)
      const v = y - eixo(j, x)
      const doLado = (v < 0 ? -v : v) - r
      // A ponta é serrada quase reta, com a quina gasta.
      const daPonta = (v * v) / (r * 3.4) - ao
      return doLado > daPonta ? doLado : daPonta
    },
  }
  return { toras, eixo, grossura, qual, forma }
}

/** Quantos lugares do lombo a tabela da luz guarda. */
const LUGARES_DO_LOMBO = 96

/** O veio da tora: faixas compridas e fios. É o das tábuas (`veio`) na metade das contas: a balsa inteira passa por ele. */
function veioDaTora(u: number, v: number, sem: number): number {
  const faixa = ruido(u * 0.021 + sem * 7.31, v * 0.42 + sem * 3.17)
  const racha = faixa < -0.27 ? Math.min(1, (-0.27 - faixa) / 0.08) : 0
  return faixa * 1.35 + ruido(u * 0.075 + sem * 1.93, v * 1.1 + sem * 5.7) * 1.05 - racha * 0.75
}

// ---------- as amarras ----------

const RAIO_DA_AMARRA = 1.9
/** Quanto a corda anda ao comprido da balsa de um lado ao outro de uma tora: é uma volta, e não um cinto. */
const VIES_DA_VOLTA = 2.6
/** Px que a sombra da corda anda na madeira. */
const SOMBRA_DA_AMARRA = 2

/** A corda que atravessa o feixe em `x` e dá a volta em cada tora. */
export interface Amarra {
  readonly x: number
  readonly sem: number
  /** Quantas voltas em cada tora; sem isto, três nas de fora e duas nas do meio. */
  readonly voltas?: readonly number[]
}

interface AmarraMedida {
  readonly x: number
  readonly larga: number
  readonly voltas: readonly number[]
  readonly desvios: readonly number[]
}

function medirAmarra({ x, sem, voltas }: Amarra, toras: number): AmarraMedida {
  const quantas = Array.from({ length: toras }, (_, j) => voltas?.[j] ?? (j === 0 || j === toras - 1 ? 3 : 2))
  return { x, larga: Math.max(...quantas) * RAIO_DA_AMARRA + VIES_DA_VOLTA + 3 + SOMBRA_DA_AMARRA, voltas: quantas, desvios: quantas.map((_, j) => 2.4 * (hash(j, sem, 2451) - 0.5)) }
}

/**
 * Pinta a amarra na tora `j`, por cima da madeira: `dx` = px até o meio da amarra, `q` = o lugar no lombo. Ela monta no
 * lombo e some na fresta: contínua por cima das frestas, lia como uma fita colada nas toras. É pintada junto com a tora, e
 * não por cima dela, porque três peças do tamanho da balsa custavam um terço do desenho.
 */
function pintarAmarra(s: Float32Array, m: AmarraMedida, j: number, dx: number, q: number, r: number, luz: Ponto, lombo: number): void {
  const n = m.voltas[j]
  const deitada = dx - m.desvios[j] - VIES_DA_VOLTA * 0.5 * q * (j % 2 === 0 ? 1 : -1)
  const passo = RAIO_DA_AMARRA * 2
  const volta = limitar(Math.round(deitada / passo + (n - 1) / 2), 0, n - 1)
  const doEixo = deitada - (volta - (n - 1) / 2) * passo
  const longe = doEixo < 0 ? -doEixo : doEixo
  const meia = RAIO_DA_AMARRA * (0.7 + 0.3 * Math.sqrt(Math.max(0, 1 - q * q)))
  const cobre = passoSuave(meia + 0.3, meia - 0.3, longe)
  // A sombra dela na madeira, do lado de lá da luz.
  if (cobre < 1) s[3] -= (doEixo * luz[0] < 0 ? 0.34 : 0.14) * passoSuave(meia + SOMBRA_DA_AMARRA, meia, longe) * (1 - cobre)
  if (cobre <= 0) return
  // O caminho em volta da tora, sem o arco-seno: só a torção precisa dele, e ela não é medida.
  const f = (q * (1 + 0.24 * q * q) * r) / PASSO_DA_TORCAO + (doEixo / RAIO_DA_AMARRA) * 0.42 + j * 0.37
  const doMeio = Math.abs(f - Math.floor(f) - 0.5) * 2
  tingir(s, CORDA_MEIA, cobre)
  tingir(s, CORDA_CLARA, 0.85 * cobre * passoSuave(0.62, 0.1, doMeio))
  tingir(s, CORDA_FUNDA, 0.72 * cobre * passoSuave(0.62, 0.96, doMeio))
  const naCorda = 0.1 * lombo - 0.22 * passoSuave(0.7, 1, q < 0 ? -q : q) + (0.2 * luz[0] * doEixo) / RAIO_DA_AMARRA - 0.05
  s[3] += (naCorda - s[3]) * cobre
}

export interface JeitoDoFeixe {
  readonly amarras?: readonly Amarra[]
  readonly projeta?: Projecao
}

/** Põe o feixe na cena, numa peça só: o lombo roliço, a casca que sobrou, os nós, o corte claro em cada ponta e as amarras. */
export function porFeixe(c: ContextoDoMovel, cena: Cena, { escada }: TonsDaMadeira, feixe: Feixe, lugar: Lugar, { amarras = [], projeta }: JeitoDoFeixe = {}): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const { toras } = feixe
  const lombos = Float32Array.from({ length: LUGARES_DO_LOMBO + 1 }, (_, i) => FORCA_DO_LOMBO_DA_TORA * degrauDoLombo(luz, limitar((2 * i) / LUGARES_DO_LOMBO - 1, -0.98, 0.98)))
  const nos = toras.map((t) => [0, 1].map((i) => ({ x: t.de + (t.ate - t.de) * (0.14 + 0.36 * i + 0.34 * hash(i, t.sem, 2422)), v: (hash(i, t.sem, 2423) - 0.5) * 1.1, r: t.raio * (0.2 + 0.16 * hash(i, t.sem, 2424)) })))
  const medidas = amarras.map((a) => medirAmarra(a, toras.length))
  const pintar = (x: number, y: number, s: Float32Array): void => {
    const j = feixe.qual(y)
    if (j < 0) return
    const t = toras[j]
    const r = feixe.grossura(j, x)
    const v = y - feixe.eixo(j, x)
    const q = v / r
    const lombo = lombos[limitar(Math.round((q + 1) * 0.5 * LUGARES_DO_LOMBO), 0, LUGARES_DO_LOMBO)]
    const ao = x - t.de < t.ate - x ? x - t.de : t.ate - x
    // O corte de viés: a meia-lua clara da ponta, com os anéis em volta do meio dela.
    const comprido = r * CORTE_DE_VIES
    const doCorte = ao < comprido * 1.12 ? Math.sqrt((ao * ao) / (comprido * comprido) + q * q) : 2
    if (doCorte < 0.96) {
      const anel = doCorte * (r / PASSO_DO_CERNE) + 0.35 * ruido(x * 0.3, v * 0.3 + t.sem)
      for (let i = 0; i < 3; i += 1) s[i] = CORTE[i]
      s[3] = 0.16 * ruido(x * 0.3 + t.sem, v * 0.5) - 0.19 * passoSuave(0.3, 0.12, Math.abs(anel - Math.round(anel)))
      return
    }
    let tom = t.tom + lombo + 0.95 * veioDaTora(x, v, t.sem)
    for (const no of nos[j]) {
      const dx = x - no.x
      if (dx > 2.4 * no.r || dx < -2.4 * no.r) continue
      const dy = (q - no.v) * r
      const doNo = Math.sqrt(dx * dx * 0.52 + dy * dy) / no.r
      if (doNo < 1.7) tom -= 1.5 * passoSuave(1, 0.55, doNo) - 0.7 * passoSuave(0.32, 0.08, Math.abs(doNo - 1.25))
    }
    porTom(s, escada, tom)
    const casca = t.casca <= 0 ? 0 : passoSuave(-0.03, 0.05, ruido(x * 0.016 + t.sem * 2.2, q * 0.8 + t.sem) + t.casca - 0.5)
    if (casca > 0) {
      const greta = ruido(x * 0.085 + t.sem, q * 5.2)
      tingir(s, CASCA, 0.86 * casca)
      s[3] += casca * (0.13 * lombo + (greta < -0.12 ? -0.24 : 0.5 * greta))
    }
    if (t.flanco !== undefined && q * t.flanco > 0.2) {
      const naAgua = passoSuave(0.2, 0.95, q * t.flanco)
      tingir(s, LIMO_DA_AGUA, 0.42 * naAgua * passoSuave(-0.3, 0.2, ruido(x * 0.05, t.sem)))
      s[3] -= 0.14 * naAgua
    }
    // A quina entre o corte e o lombo.
    if (doCorte < 1.12) s[3] -= 0.26 * passoSuave(0.1, 0.02, Math.abs(doCorte - 1.04))
    for (const m of medidas) {
      const dx = x - m.x
      if (dx < m.larga && dx > -m.larga) pintarAmarra(s, m, j, dx, q, r, luz, lombo)
    }
  }
  // Na pegada deitada o feixe já está no lugar: a conta do giro, por pixel, era um décimo da balsa.
  const deitada = lugar.x === 0 && lugar.y === 0 && lugar.ang === 0
  cena.partes.push(
    c.peca(deitada ? feixe.forma : levada(feixe.forma, lugar), liso(escada[3]), {
      // Sem chanfro: quem arredonda a tora é o lombo, e o chanfro pedia a forma quatro vezes a mais em cada beira.
      bisel: 0,
      contorno: 0.24,
      semente: 1 + toras[0].sem,
      projeta,
      textura: deitada ? (_u, _v, x, y, _p, s) => pintar(x, y, s) : pintarNoLugar(lugar, pintar),
    }),
  )
}

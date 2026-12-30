/**
 * AS FORMAS DE CORTE FIXO: a altura só depende da distância ao eixo do braço, e o mesmo corte corre a sala inteira. Duas
 * águas, celeiro, berço, duplo em M e cruzado têm uma cumeeira por braço; borboleta, uma água e dentes de serra correm na
 * sala toda. Puro.
 *
 * Em L, T e U cada braço tem o próprio corte e vence o mais alto: a divisa entre dois é o rincão. O braço que termina dentro
 * de um mais largo acaba na cumeeira dele, senão atravessaria a casa e abriria uma empena na parede de trás.
 *
 * O telhado passa da parede pelo mesmo plano, até o beiral.
 */
import { dentroDoPoligono, type GeometriaDasAguas } from '../../../lib/telhado/aguas'
import type { FormaDoTelhado } from '../../../types/mapa/telhados'
import { apertoDasFiadas, tanDe, type AmostraDoTelhado, type MotorDaForma, type TipoDaEmenda } from '../amostra'
import { correNoX, type PlantaDoTelhado, type Retangulo } from '../planta'

/** O corte no ponto: `t` = px desde o eixo do braço. */
interface CorteNoPonto {
  z: number
  /** Para que lado do eixo a água desce (−1 ou 1). */
  lado: number
  tan: number
  v: number
  emenda: TipoDaEmenda
  ate: number
  acima: boolean
  vidro: boolean
  /** Luz somada: o alto do plano mais claro que o baixo, onde não há emenda que conte a subida. */
  luzExtra: number
}

type Corte = (t: number, meia: number, saida: CorteNoPonto) => void

/** Um braço: onde ele corre (`a`), o meio e a meia largura no outro eixo. */
interface Vao {
  readonly noX: boolean
  readonly a0: number
  readonly a1: number
  readonly passaNoComeco: boolean
  readonly passaNoFim: boolean
  readonly meio: number
  readonly meia: number
}

const QUEBRA_DO_CELEIRO = 0.42
/** Um dente a cada tantas casas, e quanto de cada um é telha (o resto é vidro em pé). */
const CASAS_POR_DENTE = 2.5
export const TELHA_DO_DENTE = 0.78

const lado = (t: number): number => (t < 0 ? -1 : 1)

function cortes(graus: number, beiral: number, sentido: number, grade: number): Readonly<Record<string, Corte>> {
  const T = tanDe(graus)
  const K = apertoDasFiadas(T)
  const emPe = tanDe(Math.min(70, graus + 30))
  const deitado = tanDe(Math.max(8, graus - 10))
  const kEmPe = apertoDasFiadas(emPe)
  const kDeitado = apertoDasFiadas(deitado)
  return {
    duasAguas(t, meia, s) {
      const d = meia - Math.abs(t)
      s.z = (d + beiral) * T
      s.lado = lado(t)
      s.tan = T
      s.v = (d + beiral) * K
      s.emenda = 'cumeeira'
      s.ate = Math.abs(t)
    },
    celeiro(t, meia, s) {
      const quebra = QUEBRA_DO_CELEIRO * meia
      const d = meia - Math.abs(t)
      const acima = d >= quebra
      s.lado = lado(t)
      s.tan = acima ? deitado : emPe
      s.z = acima ? (quebra + beiral) * emPe + (d - quebra) * deitado : (d + beiral) * emPe
      s.v = acima ? 3 + (d - quebra) * kDeitado : (d + beiral) * kEmPe
      const ateQuebra = Math.abs(d - quebra)
      s.emenda = ateQuebra < Math.abs(t) ? 'quebra' : 'cumeeira'
      s.ate = Math.min(ateQuebra, Math.abs(t))
      s.acima = acima
    },
    berco(t, meia, s) {
      const larga = meia + beiral
      const r = Math.min(1, Math.abs(t) / larga)
      const alto = larga * T * 0.9
      s.z = alto * (1 - r * r)
      s.lado = lado(t)
      s.tan = (2 * alto * r) / larga
      s.v = (larga - Math.abs(t)) * 1.12
      s.luzExtra = 0.09 - 0.2 * r * r
      s.emenda = 'nenhuma'
      s.ate = Infinity
    },
    duploM(t, meia, s) {
      const quarto = meia / 2
      const doCume = t < 0 ? t + quarto : t - quarto
      s.z = (quarto + beiral - Math.abs(doCume)) * T
      s.lado = lado(doCume)
      s.tan = T
      const paraOVale = t < 0 ? doCume > 0 : doCume < 0
      s.v = (quarto - Math.abs(doCume) + (paraOVale ? 1 : beiral)) * K
      s.emenda = Math.abs(t) < Math.abs(doCume) ? 'rincao' : 'cumeeira'
      s.ate = Math.min(Math.abs(t), Math.abs(doCume))
    },
    borboleta(t, _meia, s) {
      s.z = Math.abs(t) * T
      s.lado = -lado(t)
      s.tan = T
      s.v = 3 + Math.abs(t) * K
      s.emenda = 'calha'
      s.ate = Math.abs(t)
    },
    umaAgua(t, meia, s) {
      const d = meia - t * sentido + beiral
      s.z = d * T
      s.lado = sentido
      s.tan = T
      s.v = d * K
      s.luzExtra = 0.16 * (d / (2 * (meia + beiral)) - 0.5)
      s.emenda = 'nenhuma'
      s.ate = Infinity
    },
    dentesDeSerra(t, meia, s) {
      // `p` conta desde a ponta para onde a telha desce.
      const p = meia - t * sentido
      const dente = passoDoDente(meia, grade)
      const k = Math.min(Math.max(0, Math.floor(p / dente)), Math.round((2 * meia) / dente) - 1)
      const f = p - k * dente
      const cume = TELHA_DO_DENTE * dente
      const base = beiral * T
      const naTelha = f <= cume
      s.vidro = !naTelha && f <= dente
      s.lado = naTelha ? sentido : -sentido
      s.tan = s.vidro ? 1.6 : T
      s.z = naTelha ? base + f * T : Math.max(0, base + cume * T * Math.max(0, (dente - f) / (dente - cume)) - Math.max(0, f - dente) * T)
      s.v = (naTelha ? f + (k === 0 ? beiral : 1) : 4 + dente - f) * K
      const ateOVale = Math.min(k === 0 ? Infinity : f, k * dente + dente >= 2 * meia - 1 ? Infinity : dente - f)
      const ateOCume = Math.abs(f - cume)
      s.emenda = ateOVale < ateOCume ? 'rincao' : 'cumeeira'
      s.ate = Math.min(Math.abs(ateOVale), ateOCume)
    },
  }
}

/** O tamanho de cada dente numa sala de meia-largura `meia` no sentido deles: de 2 a 8 dentes inteiros. */
export function passoDoDente(meia: number, grade: number): number {
  const quantos = Math.min(8, Math.max(2, Math.round((2 * meia) / (CASAS_POR_DENTE * grade))))
  return (2 * meia) / quantos
}

const vaoDe = (r: Retangulo, noX: boolean): Vao => ({
  noX,
  a0: noX ? r.x0 : r.y0,
  a1: noX ? r.x1 : r.y1,
  passaNoComeco: true,
  passaNoFim: true,
  meio: noX ? (r.y0 + r.y1) / 2 : (r.x0 + r.x1) / 2,
  meia: noX ? (r.y1 - r.y0) / 2 : (r.x1 - r.x0) / 2,
})

/** Os braços com cumeeira, cada ponta que morre dentro de um mais largo cortada na cumeeira dele. */
function vaosDosBracos(asas: readonly Retangulo[], comDuasCumeeiras: boolean): Vao[] {
  const vaos: Vao[] = []
  for (const r of asas) {
    let v = vaoDe(r, correNoX(r))
    for (const largo of vaos) {
      if (largo.noX === v.noX) continue
      const de = largo.meio - largo.meia
      const ate = largo.meio + largo.meia
      if (v.meio <= largo.a0 || v.meio >= largo.a1) continue
      const cumes = comDuasCumeeiras ? [largo.meio - largo.meia / 2, largo.meio + largo.meia / 2] : [largo.meio, largo.meio]
      // A ponta encosta na parede de trás do mais largo (ou fica dentro dele): acaba na cumeeira do lado de onde vem.
      if (v.a0 >= de - 1 && v.a0 < ate && v.a1 > ate + 1) v = { ...v, a0: cumes[1], passaNoComeco: false }
      else if (v.a1 <= ate + 1 && v.a1 > de && v.a0 < de - 1) v = { ...v, a1: cumes[0], passaNoFim: false }
    }
    vaos.push(v)
  }
  return vaos
}

/** Quanto o braço que cruza pode encolher para caber, e quantos lugares ele tenta ao longo do maior. */
const LARGURAS_QUE_CRUZAM = [1, 0.75, 0.5]
const LUGARES_QUE_CRUZAM = 24

/**
 * O segundo braço do telhado cruzado atravessa o maior. No meio e com a mesma largura, as duas cumeeiras ficam na mesma
 * altura. Em L e em T o meio pode dar para outro braço: ele anda, e encolhe, até as duas pontas darem para fora. Sem lugar
 * nenhum, os braços da própria sala já se cruzam.
 */
function vaoQueCruza(maior: Retangulo, dentro: (x: number, y: number) => boolean): Vao | null {
  const noX = !correNoX(maior)
  const inteiro = vaoDe(maior, noX)
  const larga = Math.min(maior.x1 - maior.x0, maior.y1 - maior.y0) / 2
  for (const parte of LARGURAS_QUE_CRUZAM) {
    const meia = larga * parte
    const sobra = inteiro.meia - meia
    for (let k = 0; k <= LUGARES_QUE_CRUZAM; k += 1) {
      const meio = inteiro.meio + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * ((2 * sobra) / LUGARES_QUE_CRUZAM)
      const livre = [-1, -0.5, 0, 0.5, 1].every((f) => [inteiro.a0 - 2, inteiro.a1 + 2].every((a) => !dentro(noX ? a : meio + f * (meia - 1), noX ? meio + f * (meia - 1) : a)))
      if (livre) return { ...inteiro, meio, meia }
    }
  }
  return null
}

export interface OpcoesDoPerfil {
  readonly graus: number
  readonly beiral: number
  readonly atravessada: boolean
  /** Para onde a água desce, no eixo local da planta (unitário e num dos dois eixos). */
  readonly paraX: number
  readonly paraY: number
  readonly grade: number
}

function vaosDaForma(forma: FormaDoTelhado, planta: PlantaDoTelhado, o: OpcoesDoPerfil, dentro: (x: number, y: number) => boolean): Vao[] {
  const { caixa, asas } = planta
  if (forma === 'umaAgua' || forma === 'dentesDeSerra') return [vaoDe(caixa, o.paraX === 0)]
  if (forma === 'borboleta') return [vaoDe(caixa, correNoX(caixa) !== o.atravessada)]
  if (forma === 'cruzado') {
    const cruza = vaoQueCruza(asas[0], dentro)
    return cruza === null ? vaosDosBracos(asas, false) : [...vaosDosBracos(asas, false), cruza]
  }
  if (planta.tipo === 'asas') return vaosDosBracos(asas, forma === 'duploM')
  return [vaoDe(caixa, correNoX(caixa) !== o.atravessada)]
}

export function perfil(forma: FormaDoTelhado, geo: GeometriaDasAguas, planta: PlantaDoTelhado, o: OpcoesDoPerfil): MotorDaForma {
  const { cos, sen } = planta
  const vaos = vaosDaForma(forma, planta, o, (lx, ly) => dentroDoPoligono(geo, lx * cos - ly * sen, lx * sen + ly * cos))
  const corte = cortes(o.graus, o.beiral, o.paraX + o.paraY, o.grade)[forma === 'cruzado' ? 'duasAguas' : forma]
  const aqui: CorteNoPonto = { z: 0, lado: 1, tan: 0, v: 0, emenda: 'nenhuma', ate: Infinity, acima: false, vidro: false, luzExtra: 0 }
  const folga = o.beiral + 1

  return (x, y, _dist, saida) => {
    const lx = x * cos + y * sen
    const ly = y * cos - x * sen
    let menorSobra = Infinity
    let segundoZ = -Infinity
    let segundoGx = 0
    let segundoGy = 0
    for (let i = 0; i < vaos.length; i += 1) {
      const v = vaos[i]
      const a = v.noX ? lx : ly
      const t = (v.noX ? ly : lx) - v.meio
      const sobra = Math.max(v.a0 - (v.passaNoComeco ? folga : 0) - a, a - v.a1 - (v.passaNoFim ? folga : 0), Math.abs(t) - v.meia - folga, 0)
      // Quem cobre o ponto vence quem só está perto; fora de todos (uma quina livre), fica o braço mais perto.
      if (sobra > menorSobra) continue
      corte(Math.min(v.meia + o.beiral, Math.max(-v.meia - o.beiral, t)), v.meia, aqui)
      // O lado em que a água desce, no mapa: o eixo `y` local quando o braço corre no `x`.
      const dx = aqui.lado * (v.noX ? -sen : cos)
      const dy = aqui.lado * (v.noX ? cos : sen)
      const maisPerto = sobra < menorSobra
      if (!maisPerto && aqui.z <= saida.z) {
        if (aqui.z > segundoZ) {
          segundoZ = aqui.z
          segundoGx = -dx * aqui.tan
          segundoGy = -dy * aqui.tan
        }
        continue
      }
      segundoZ = maisPerto ? -Infinity : saida.z
      segundoGx = -saida.dx * saida.tan
      segundoGy = -saida.dy * saida.tan
      menorSobra = sobra
      saida.face = i * 4 + (aqui.lado > 0 ? 1 : 0) + (aqui.acima ? 2 : 0)
      saida.tipo = aqui.vidro ? 'vidro' : 'agua'
      saida.z = aqui.z
      saida.v = aqui.v
      saida.dx = dx
      saida.dy = dy
      saida.tan = aqui.tan
      saida.emenda = aqui.emenda
      saida.ate = aqui.ate
      saida.acima = aqui.acima
      saida.forca = 1
      saida.luzExtra = aqui.luzExtra
      saida.aoLongo = a
      // A abóbada não tem cumeeira: a chapa passa por cima inteira, e as juntas dos dois lados se encontram.
      if (forma === 'berco') saida.u = a + i * 41
    }
    porRincao(x, y, saida, segundoZ, segundoGx, segundoGy)
    return true
  }
}

/** Entre dois braços, a divisa é onde as duas alturas empatam. */
function porRincao(x: number, y: number, saida: AmostraDoTelhado, segundoZ: number, gx2: number, gy2: number): void {
  if (segundoZ === -Infinity) return
  const gx = -saida.dx * saida.tan - gx2
  const gy = -saida.dy * saida.tan - gy2
  const k = Math.sqrt(gx * gx + gy * gy)
  if (k < 1e-6) return
  const ate = (saida.z - segundoZ) / k
  if (ate >= saida.ate) return
  saida.emenda = 'rincao'
  saida.ate = ate
  saida.forca = 1
  const deCima = gx < 0 || (gx === 0 && gy < 0) ? -1 : 1
  saida.aoLongo = (deCima * (y * gx - x * gy)) / k
}

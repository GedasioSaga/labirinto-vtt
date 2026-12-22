/**
 * As outras versões do OVO DE BICHO (22/12/2026): o de escamas, a ninhada de quatro, o rachado com luz dentro, o quebrado
 * e vazio, e o ninho sem ovo. O ovo é o de `ovoDeBicho.ts`; o ninho, o de `ninhoDeGalhos.ts`.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { poligono, uniao, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import { limitar, liso, porTom } from '../apoioDoBarcoENavio'
import { coisaEm, type Posto } from '../apoioDasMiudezasDeMesa'
import { firme, norma } from '../apoioDaGosmaECarne'
import { distanciaAoTraco, luzNaCoisa, noTamanho, tingir } from '../apoioDosLivrosEPapeis'
import { montarNinhoDeGalhos } from '../ninhoDeGalhos'
import { formaDoOvo, MARFIM, PEGADA_DO_OVO, pintasDe, porOvo, porSombraDoOvo, VERDE, VERDE_AGUA, type Casca, type Ovo, type Pintura } from '../ovoDeBicho'
import type { VersoesDesenhadas } from '.'

const DEITADO: Ovo = { x: 0, y: 0, ang: 0.5, a: 26, b: 19.4, sem: 21 }

// ---------- o de escamas ----------

/** Quantos px de casca uma escama anda ao comprido, e quantos radianos em volta. */
const ESCAMA_AO_COMPRIDO = 12
const ESCAMA_EM_VOLTA = 0.56

/** As escamas em losango, como telhas: cada uma clareia para a ponta e faz sombra na de baixo. Miúdas, viravam rede de pesca. */
const escamas = (o: Ovo, casca: Casca): Pintura => (s, q, tom, escala) => {
  const cintura = Math.sqrt(Math.max(0.03, 1 - q.u * q.u))
  const volta = Math.asin(limitar(q.v / cintura, -1, 1))
  const largo = o.b * (1 - 0.17 * q.u) * cintura * Math.max(0.22, Math.cos(volta))
  const p = (Math.asin(limitar(q.u, -1, 1)) * o.a * 0.86) / ESCAMA_AO_COMPRIDO
  const m = volta / ESCAMA_EM_VOLTA
  const [a, b] = [p + m, p - m]
  const [i, j] = [Math.floor(a), Math.floor(b)]
  const [fa, fb] = [a - i, b - j]
  // Quantas escamas passam num px, ali: perto da beira elas se apertam, e a linha afina junto.
  const aperto = norma(1 / ESCAMA_AO_COMPRIDO, 1 / (ESCAMA_EM_VOLTA * largo))
  const daPonta = Math.min(1 - fa, 1 - fb) / aperto
  const doPe = Math.min(fa, fb) / aperto
  const some = passoSuave(0.1, 0.34, Math.cos(volta) * cintura)
  const dela = limitar(tom + (hash(i, j, o.sem) - 0.5) * 0.8 + 1.7 * ((fa + fb) / 2 - 0.5), 0, 5.6)
  const cor: Rgb = [...s.subarray(0, 3)] as unknown as Rgb
  porTom(s, casca.escada, dela)
  tingir(s, cor, 1 - some)
  tingir(s, casca.escada[Math.max(0, Math.round(dela) - 2)], 0.6 * some * passoSuave(3, 0, doPe))
  tingir(s, casca.escada[Math.min(6, Math.round(dela) + 1)], 0.7 * some * firme(Math.abs(daPonta - 1.75) - 0.5, escala))
  tingir(s, casca.pinta, 0.92 * some * firme(daPonta - 0.85, escala))
}

const deEscamas: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_OVO, (alvo) => {
    const o: Ovo = { ...DEITADO, sem: 34 }
    porSombraDoOvo(alvo, formaDoOvo(o), o.b)
    porOvo(c, alvo, o, VERDE_AGUA, escamas(o, VERDE_AGUA))
  })

// ---------- os cacos ----------

/** Um caco de casca: o lado de fora colorido ou o de dentro claro, com a grossura à mostra numa beira. */
function caco(c: ContextoDoMovel, cena: Cena, posto: Posto, tamanho: number, deFora: boolean, casca: Casca, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const n = 5 + Math.floor(hash(sem, 1, 7) * 2)
  const forma = poligono(Array.from({ length: n }, (_, i): Ponto => {
    const a = ((i + 0.55 * (hash(sem, i, 8) - 0.5)) / n) * Math.PI * 2
    const r = tamanho * (0.72 + 0.5 * hash(sem, i, 9))
    return [Math.cos(a) * r, Math.sin(a) * r * 0.74]
  }))
  sombra(forma, 1.6)
  const mat: MaterialDaPeca = liso(deFora ? casca.escada[4] : misturar(casca.escada[6], MARFIM.escada[5], 0.6))
  por(forma, mat, { bisel: tamanho * 0.42, contorno: 0.3, luz: deFora ? 0 : -0.02, semente: sem })
}

// ---------- a ninhada ----------

const NINHADA: readonly Ovo[] = [
  { x: -12.2, y: -10.4, ang: 0.62, a: 14.6, b: 11, sem: 52 },
  { x: 11.6, y: -11, ang: 2.62, a: 14.2, b: 10.8, sem: 57 },
  { x: 13.4, y: 10, ang: -0.35, a: 14.2, b: 10.7, sem: 61 },
  { x: -7.8, y: 10.6, ang: 2.85, a: 15.4, b: 11.6, sem: 66 },
]

const ninhada: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_OVO, (alvo) => {
    const cacos: readonly (readonly [number, number, number, number, boolean])[] = [[-24.6, 1.4, 0.4, 2.7, false], [25, -0.4, 1.3, 2.4, true], [2.6, 21.8, 2.1, 2.5, true], [1.2, -21.6, 0.9, 2.1, false], [-22, 19.6, 2.8, 2, true], [24.4, 20.4, 0.2, 1.8, false]]
    cacos.forEach(([x, y, ang, tamanho, deFora], i) => caco(c, alvo, { x, y, ang }, tamanho, deFora, VERDE, 70 + i))
    const formas = NINHADA.map(formaDoOvo)
    porSombraDoOvo(alvo, formas.reduce(uniao), 11)
    for (const o of NINHADA) porOvo(c, alvo, o, VERDE, pintasDe(o, VERDE), { dist: 2.6, forca: 0.4, suave: 1.4 })
  })

// ---------- o rachado ----------

const BRASA = rgb('#e08050')
const MIOLO = rgb('#f2c27c')

/** A racha, no referencial do ovo (px): o tronco e os galhos dela, da ponta mais larga à mais fina. */
const RACHAS: readonly { readonly pontos: readonly Ponto[]; readonly meia: number }[] = [
  { pontos: [[-9, -17.6], [-6.4, -11.4], [-9.4, -6.6], [-3.6, -2.2], [-5, 3], [1.4, 6.8], [0.4, 11.6], [4.4, 17.2]], meia: 1.7 },
  { pontos: [[-3.6, -2.2], [3.2, -4], [6.2, -1], [12.4, -3.2], [15.4, -0.4]], meia: 1.3 },
  { pontos: [[-9.4, -6.6], [-14, -4.8], [-16.4, -0.8], [-20.4, 0.4]], meia: 1.1 },
  { pontos: [[1.4, 6.8], [7.4, 7], [10, 9.8]], meia: 0.95 },
  { pontos: [[6.2, -1], [7, 2.4], [10.6, 3.8]], meia: 0.8 },
]
/** O pedaço que já caiu, na forquilha: é por ele que se vê a luz de longe. */
const FURO = poligono([[-5.4, -4.4], [-1.6, -5.2], [1.4, -3.4], [0.2, -0.4], [0.8, 2.6], [-2.4, 2.8], [-4.8, 1.4]])

/** A luz que sai pela racha: o miolo aceso, a beira laranja e o clarão na casca em volta. */
const rachas = (o: Ovo, casca: Casca): Pintura => (s, q, tom, escala) => {
  const [px, py] = [q.u * o.a, q.v * o.b * (1 - 0.17 * q.u)]
  let falta = FURO.d(px, py)
  for (const r of RACHAS) {
    const longe = distanciaAoTraco(px, py, r.pontos)
    // A racha afina para longe da forquilha.
    falta = Math.min(falta, longe - r.meia * passoSuave(25, 4, norma(px + 2, py)))
  }
  const forca = passoSuave(9, 0, falta)
  tingir(s, BRASA, 0.62 * forca * forca)
  s[4] = Math.max(s[4], 0.4 * forca * forca)
  tingir(s, casca.escada[Math.max(0, Math.round(tom) - 3)], 0.45 * firme(falta - 0.8, escala))
  const aberta = firme(falta, escala)
  tingir(s, misturar(BRASA, MIOLO, passoSuave(0.1, -1.2, falta)), aberta)
  s[4] = Math.max(s[4], 0.92 * aberta)
}

const rachado: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_OVO, (alvo) => {
    const o: Ovo = { ...DEITADO, sem: 45 }
    porSombraDoOvo(alvo, formaDoOvo(o), o.b)
    porOvo(c, alvo, o, MARFIM, rachas(o, MARFIM))
    caco(c, alvo, { x: 20.5, y: -17.5, ang: 0.6 }, 3, false, MARFIM, 81)
    caco(c, alvo, { x: -21, y: 16.6, ang: 1.9 }, 2.4, true, MARFIM, 82)
  })

// ---------- o quebrado ----------

/** A boca aberta do ovo, no referencial dele (px): dentes largos e desiguais, abertos para a ponta fina. */
const BOCA: readonly Ponto[] = [[-13, -7.4], [-7.6, -11.6], [-4.4, -8.6], [1.6, -13.2], [6, -9.6], [11.6, -11.4], [14, -6.4], [18.6, -5], [17.4, 0.4], [19.2, 4.6], [13.4, 6.4], [11.4, 11], [5.6, 9], [0.6, 12.6], [-3.8, 8.6], [-9.4, 9.6], [-11.4, 4.4], [-15.4, 1.6], [-12.4, -2.4]]

const quebrado: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_OVO, (alvo) => {
    const o: Ovo = { ...DEITADO, x: -2, y: -1.4, a: 24, b: 18, sem: 21 }
    const boca = poligono(BOCA)
    const luz = luzNaCoisa(c.giro, o.ang)
    const manchas = pintasDe(o, VERDE)
    const dentro = misturar(VERDE.escada[6], MARFIM.escada[4], 0.55)
    const fundo = misturar(VERDE.escada[0], MARFIM.escada[0], 0.35)
    porSombraDoOvo(alvo, formaDoOvo(o), o.b * 0.8)
    porOvo(c, alvo, o, VERDE, (s, q, tom, escala) => {
      manchas(s, q, tom, escala)
      const [px, py] = [q.u * o.a, q.v * o.b * (1 - 0.17 * q.u)]
      const falta = boca.d(px, py)
      const aberta = firme(falta, escala)
      if (aberta <= 0) return
      // A tigela: a parede de cá da luz fica na sombra, a de lá pega o claro.
      const lado = (px * luz[0] + py * luz[1]) / 14
      const cava = passoSuave(0.75, -0.95, lado + 0.22 * ruido(px * 0.12, py * 0.12))
      tingir(s, misturar(fundo, dentro, cava), aberta)
      tingir(s, fundo, aberta * 0.62 * passoSuave(3.4, 0, -falta) * passoSuave(-0.1, 0.6, lado))
      // A grossura da casca, clara, na volta inteira da boca.
      tingir(s, VERDE.brilho, 0.9 * firme(Math.abs(falta + 0.5) - 0.62, escala))
    })
    const cacos: readonly (readonly [number, number, number, number, boolean])[] = [[21, 14.6, 0.5, 4.2, false], [12.6, 21, 1.7, 3, true], [24.2, 4.4, 2.6, 2.6, true], [19.4, -17.6, 0.9, 3.2, false], [-20.6, 18.4, 2.2, 2.6, true], [4, 23, 0.3, 1.8, false]]
    cacos.forEach(([x, y, ang, tamanho, deFora], i) => caco(c, alvo, { x, y, ang }, tamanho, deFora, VERDE, 90 + i))
  })

export const versoesDoOvoDeBicho: VersoesDesenhadas = { escamas: deEscamas, ninhada, rachado, quebrado, ninho: montarNinhoDeGalhos }

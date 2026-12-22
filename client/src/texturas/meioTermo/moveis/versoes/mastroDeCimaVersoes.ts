/**
 * As VERSÕES do MASTRO DE NAVIO visto de cima (22/12/2026, item 16 do goal): só o mastro com as enxárcias, a vela aberta,
 * a vela rasgada, o toco quebrado e o mastro caído no convés. A versão de partida (a vela enrolada) é o
 * `montarMastroDeCima` de `../mastroDeCima.ts`.
 *
 * Do alto, a vela cheia é uma meia-lua: presa na verga, ela avança para a frente do navio e vira para baixo na beira. O
 * claro fica junto da verga, onde o pano olha para cima, e a beira escurece. Lisa, com as costuras retas, ela lia como
 * casco de bote: o que a faz pano é cada tira cheia entre duas costuras e o franzido que abre em leque de cada laço.
 *
 * A quebra do toco e a do mastro caído têm um lado só: os estilhaços apontam para onde a tora tombou. Uma coroa deles em
 * volta do disco inteiro lia como flor.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../../ruido'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { caixa, elipse, poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { levada, mancha, type Lugar } from '../apoioDosCaixotes'
import { luzNaCoisa, tingir } from '../apoioDosLivrosEPapeis'
import { campo, curvaPor, degrauDoPlano, dentro, emGrade, ESCURO_DO_MAR, levarPonto, limitar, liso, paraSombra, pintarNoLugar, pontaPor, porCorda, porLasca, porTabua, porTom, veio } from '../apoioDoBarcoENavio'
import { ALTURA_DO_MASTRO, materiaisDoMastro, novoConves, porAmantilhos, porCinta, porTiraDeCorda, porTopoDoMastro, porTora, porVerga, RAIO_DO_MASTRO, raioDaVerga, sombraDoAlto, sombraDoMastro, tomDaDobra, vergaParaSombra, type Conves, type MateriaisDoMastro, type Quebra, type Tora, type Verga } from '../mastroDeCima'
import type { VersoesDesenhadas } from '.'

// ---------- só o mastro, com as enxárcias ----------

const OVENS = 5
/** De quantos em quantos px uma corda de través (o enfrechate) atravessa os ovéns. */
const PASSO_DO_ENFRECHATE = 14.5

/** A bigota: o disco de madeira de três furos que estica o ovém na borda do navio. */
function porBigota(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, [x, y]: Ponto, r: number, sem: number): void {
  cena.partes.push(
    c.peca(elipse(x, y, r, r), liso(m.madeira.escada[2]), {
      bisel: 1.3,
      contorno: 0.24,
      semente: sem,
      projeta: { dist: 1.6, forca: 0.38, suave: 0.8 },
      textura: (_u, _v, px, py, _p, s) => {
        porTom(s, m.madeira.escada, 1.9 + 0.8 * veio(px, py, sem))
        for (let i = 0; i < 3; i += 1) {
          const ang = -QUARTO + (i * Math.PI * 2) / 3
          tingir(s, ESCURO_DO_MAR, 0.9 * passoSuave(1.05, 0.45, Math.hypot(px - x - Math.cos(ang) * r * 0.42, py - y - Math.sin(ang) * r * 0.42)))
        }
      },
    }),
  )
}

/** O colar de madeira em volta do pé do mastro, no convés: quatro tábuas que se encontram na diagonal. */
function porEnora(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Lugar, fora: number, sem: number): void {
  const forma = levada(caixa(-fora, -fora, fora, fora, fora * 0.29), l)
  cena.sombras.push(contato(forma, 0.3), { forma, z: 6 })
  cena.partes.push(
    c.peca(forma, liso(m.madeira.escada[2]), {
      bisel: 1.6,
      contorno: 0.2,
      semente: sem,
      textura: pintarNoLugar(l, (dx, dy, s) => {
        const deitada = Math.abs(dy) > Math.abs(dx)
        const canto = Math.abs(Math.abs(dx) - Math.abs(dy)) * 0.7
        porTom(s, m.madeira.escada, 2.5 + (deitada ? 0.3 : 0) + 0.85 * veio(deitada ? dx : dy, deitada ? dy : dx, sem + (deitada ? 1 : 0) + (dx + dy > 0 ? 2 : 0)) - 1.4 * passoSuave(0.9, 0.2, canto))
      }),
    }),
  )
}

/** As enxárcias de um bordo: os ovéns em leque, com os enfrechates que fazem deles uma escada. */
function porEnxarcias(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Conves, lado: number, raio: number): void {
  const { hw, hh, k } = l
  const xb = lado * (hw - 6 * k)
  const topos = Array.from({ length: OVENS }, (_, i): Ponto => levarPonto(l, lado * raio * 0.75, raio * 0.62 * ((2 * i) / (OVENS - 1) - 1)))
  const pes = Array.from({ length: OVENS }, (_, i): Ponto => levarPonto(l, xb, (hh - 7 * k) * ((2 * i) / (OVENS - 1) - 1)))
  porTabua(c, cena, m.madeira, { ...dentro(l, xb, 0, QUARTO), a: hh - 1, b: 4.6 * k, sem: 75 + lado, tom: 2.6, alto: 6, projeta: { dist: 1, forca: 0.2 } })
  const n = Math.max(2, Math.floor((hw - raio - 20 * k) / (PASSO_DO_ENFRECHATE * k)))
  for (let j = 1; j <= n; j += 1) {
    // A corda de través cede um pouco entre um ovém e o outro.
    const caminho = pes.map((pe, i): Ponto => {
      const t = 0.1 + (0.8 * j) / n - (i % 2) * 0.012 + 0.012 * (hash(j, i, 2301) - 0.5)
      return [topos[i][0] + (pe[0] - topos[i][0]) * t, topos[i][1] + (pe[1] - topos[i][1]) * t]
    })
    porCorda(c, cena, caminho, 0.8 * k, { sem: 80 + j, tom: 0.92, projeta: { dist: 1, forca: 0.24, suave: 0.8 } })
  }
  // A sombra de cada ovém vai do pé dele, no bordo, até a do alto do mastro.
  const [sx, sy] = [ALTURA_DO_MASTRO * G * 0.27, ALTURA_DO_MASTRO * G * 0.21]
  pes.forEach((pe, i) => {
    porCorda(c, cena, [topos[i], pe], 1.45 * k, { sem: 95 + i, projeta: { dist: 1.6, forca: 0.32, suave: 0.9 } })
    const [dx, dy] = [topos[i][0] + sx - pe[0], topos[i][1] + sy - pe[1]]
    cena.sombras.push({ forma: levada(caixa(0, -1.3, Math.hypot(dx, dy), 1.3), { x: pe[0], y: pe[1], ang: Math.atan2(dy, dx) }), z: 0, suave: 1.6, forca: 0.2 })
    porBigota(c, cena, m, pe, 3.7 * k, 101 + i)
  })
}

const montarSo: MontarMovel = (c, cena) => {
  const l = novoConves(c)
  cena.corDoPiso = ESCURO_DO_MAR
  const m = materiaisDoMastro(c)
  const raio = RAIO_DO_MASTRO * l.k
  porEnora(c, cena, m, l, raio + 7.5 * l.k, 71)
  // Numa pegada quase quadrada não há bordo onde prender as enxárcias: fica só o mastro.
  if (l.hw > l.hh * 1.7) for (const lado of [-1, 1]) porEnxarcias(c, cena, m, l, lado, raio)
  porTopoDoMastro(c, cena, m, [l.x, l.y], raio, 9, { dist: 8 * l.k, forca: 0.42, suave: 2.4 })
  sombraDoMastro(cena, [l.x, l.y], raio)
}

// ---------- a vela aberta e a rasgada ----------

/** O que sobrou do pano: contornos em frações do meio comprimento e da barriga. */
type Trapo = readonly Ponto[]

interface VelaAberta extends Verga {
  /** Quanto o pano avança da verga (px). */
  readonly barriga: number
  /** Sem trapos, a vela é inteira. */
  readonly trapos?: readonly Trapo[]
  /** Furos: lugar ao longo da verga, lugar na barriga (frações) e raio (px). */
  readonly furos?: readonly (readonly [number, number, number])[]
}

/** De quantos em quantos px uma tira de pano é costurada na outra. */
const LARGURA_DO_PANO = 25
/** A faixa de reforço dos rizes, na barriga (0 = a verga, 1 = a beira). */
const FAIXA_DOS_RIZES = 0.5
/** Fora do pano por mais que isto a distância não muda nada. */
const LONGE_DO_RASGO = 12
const CORDA_CLARA: Rgb = rgb('#c3ad80')
const CORDA_ESCURA: Rgb = rgb('#84704e')

/** Px até a beira rasgada do pano, positivo nele; na vela inteira, longe sempre. */
function rasgosDe({ a, k, barriga, trapos, furos = [], sem }: VelaAberta, b: Caixa): (x: number, y: number) => number {
  if (trapos === undefined) return () => LONGE_DO_RASGO
  const formas = trapos.map((t) => poligono(t.map(([fx, fy]): Ponto => [fx * a, fy * barriga])))
  return campo(b, 0.75, (x, y) => {
    // A beira desfia em pontas curtas, na trama do pano.
    const [px, py] = [x + 3.4 * ruido(y * 0.16, sem) + 1.8 * ruido(y * 0.7, sem + 2), y + 2.6 * ruido(x * 0.3, sem) + 2.2 * ruido(x * 0.95, sem + 3)]
    let d = -LONGE_DO_RASGO
    for (const f of formas) {
      if (px < f.b[0] - LONGE_DO_RASGO || px > f.b[2] + LONGE_DO_RASGO) continue
      d = Math.max(d, -f.d(px, py))
    }
    for (const [fx, fy, r] of furos) {
      const [dx, dy] = [(x - fx * a) * 0.85, y - fy * barriga]
      if (Math.abs(dx) > r * k + LONGE_DO_RASGO * 2) continue
      d = Math.min(d, Math.hypot(dx, dy) - r * k - 5 * ruido(Math.atan2(dy, dx) * 1.7 + sem, fx * 9))
    }
    return Math.min(LONGE_DO_RASGO, d)
  })
}

function porVelaAberta(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: VelaAberta): Forma {
  const { a, k, barriga, sem } = q
  const n = Math.ceil(2 * a) + 3
  const larga = LARGURA_DO_PANO * k
  // Entre duas costuras a beira cede um pouco: num arco só, a vela lia como casco de bote.
  const cede = (x: number): number => 1.7 * k * (1 - (2 * (x / larga - Math.round(x / larga))) ** 2)
  const beiras = Float32Array.from({ length: n }, (_, i) => {
    const cheia = Math.max(0, 1 - limitar((i - a - 1) / a, -1, 1) ** 2) ** 0.72
    return Math.max(1.5, (barriga - 1.7 * k) * cheia + cede(i - a - 1 + larga / 2) * Math.min(1, cheia * 2))
  })
  const beira = (x: number): number => {
    const f = limitar(x + a + 1, 0, n - 1.001)
    const i = Math.floor(f)
    return beiras[i] + (beiras[i + 1] - beiras[i]) * (f - i)
  }
  const inclina = (x: number): number => (beira(x + 1) - beira(x - 1)) / 2
  const b: Caixa = [-a, -3, a, barriga]
  const rasgado = rasgosDe(q, [-a - 5, -8, a + 5, barriga + 5])
  const forma = emGrade(b, 0.75, (x, y) => Math.max(-y - 2.5, (y - beira(x)) / Math.sqrt(1 + inclina(x) ** 2), -rasgado(x, y)))
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(levada(forma, q), liso(pano[3]), {
      bisel: 1.2,
      contorno: 0.16,
      semente: 6 + sem,
      textura: pintarNoLugar(q, (x, y, s) => {
        const fundo = beira(x)
        const p = limitar(y / fundo, 0, 0.995)
        // O perfil da barriga: um quarto de volta, deitado junto da verga e a pique na beira.
        const cai = (-0.72 * barriga * p) / Math.sqrt(1.05 - p * p)
        const costura = Math.round(x / larga) * larga
        const daCostura = x - costura
        // Cada tira de pano enche entre duas costuras, e o franzido abre em leque do laço que a prende na verga.
        const cheia = 0.34 * (daCostura === 0 ? 0 : Math.sign(daCostura) - (2 * daCostura) / larga) * passoSuave(0.02, 0.3, p) * (1 - 0.3 * p)
        const doLaco = Math.hypot(daCostura, y)
        const franze = 0.78 * Math.sin(Math.atan2(daCostura, y + 3) * 6.5 + costura) * Math.exp(-doLaco / (0.7 * larga)) * passoSuave(0, 4, doLaco) * (1 - (2 * daCostura / larga) ** 2)
        const onda = 1.15 * ruido(x * 0.034 + sem, p * 1.3) + 0.7 * ruido(x * 0.09 + sem, p * 0.9 + 5)
        const gx = (-cai * p * inclina(x)) / fundo + cheia + franze + onda
        const gy = cai / fundo + 0.5 * ruido(x * 0.022 + sem, p * 4.2)
        // A luz na dobra: a crista em que o pano deixa de avançar e começa a cair.
        const crista = 0.55 * passoSuave(0.08, 0.24, p) * passoSuave(0.56, 0.32, p)
        let t = 3.75 + crista + 0.95 * degrauDoPlano(luz, gx, gy) + 0.5 * ruido(x * 0.05 + sem, p * 1.6 + 3) + 0.3 * ruido(x * 0.4, y * 0.4)
        const aoLado = Math.abs(daCostura + 1.2 * ruido(p * 2.4, sem + costura))
        if (aoLado < 1.6) t += aoLado < 0.75 ? -0.75 : 0.25
        const naFaixa = Math.abs(p - FAIXA_DOS_RIZES) * fundo
        if (naFaixa < 3.4 * k) t += naFaixa > 2.6 * k ? -0.6 : 0.25
        // A beira do rasgo: o pano velho escurece e desfia.
        const doRasgo = rasgado(x, y)
        if (doRasgo < 6) t += (hash(Math.floor(x * 1.1), sem, 2311) < 0.5 ? -0.5 : 0.2) * passoSuave(3.5, 0.5, doRasgo) - 0.6 * passoSuave(6, 1, doRasgo) - 1.1 * passoSuave(2.2, 0.4, doRasgo)
        porTom(s, pano, t)
        // A tralha: a corda costurada em volta da beira do pano.
        const ateABeira = (fundo - y) / Math.sqrt(1 + inclina(x) ** 2)
        if (ateABeira < 2.7 * k) {
          const f = (x * 0.3 + ateABeira * 0.22) / k
          tingir(s, Math.abs(f - Math.floor(f) - 0.5) < 0.28 ? CORDA_CLARA : CORDA_ESCURA, 0.92)
        }
      }),
    }),
  )
  // Os rizes: as pontas de cabo da faixa de reforço, uma no meio de cada tira de pano.
  const porBordo = Math.floor(a / larga - 0.9)
  for (let i = -porBordo; i < porBordo; i += 1) {
    const x = (i + 0.5) * larga
    const y = FAIXA_DOS_RIZES * beira(x)
    if (rasgado(x, y) < 5) continue
    const vira = 3 * (hash(i, sem, 2312) - 0.5)
    const cabo = 5.5 + 3 * hash(i, sem, 2313)
    porCorda(c, cena, [levarPonto(q, x, y - 1), levarPonto(q, x + vira, y + cabo * 0.55), levarPonto(q, x + vira * 1.5, y + cabo)], 0.85 * k, { sem: 120 + i, projeta: { dist: 1, forca: 0.3, suave: 0.6 } })
  }
  return levada(paraSombra([forma]), q)
}

/** A vela solta da verga: o mastro atrás, a verga por cima da beira do pano e os laços que o prendem nela. */
function porMastroDeVelaAberta(c: ContextoDoMovel, cena: Cena, q: Pick<VelaAberta, 'sem' | 'trapos' | 'furos'>, solta: readonly (readonly Ponto[])[] = []): void {
  const l = novoConves(c)
  const { hw, hh, k } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const m = materiaisDoMastro(c)
  const verga: Verga = { ...dentro(l, 0, -0.36 * hh), a: hw - 3, k, sem: 11 }
  const vela: VelaAberta = { ...q, ...dentro(verga, 0, 2), a: verga.a - 9 * k, k, barriga: Math.min(0.8 * G * k, hh * 1.36 - 7) }
  const doPano = porVelaAberta(c, cena, m.pano, vela)
  // A tralha que se soltou com o rasgo, em frações da vela.
  solta.forEach((pontos, i) => porCorda(c, cena, curvaPor(pontos.map(([fx, fy]) => levarPonto(vela, fx * vela.a, fy * vela.barriga)), 5), 1.4 * k, { sem: 160 + i, projeta: { dist: 2, forca: 0.24, suave: 1 } }))
  porVerga(c, cena, m, verga)
  // Um laço por costura prende o pano na verga.
  const larga = LARGURA_DO_PANO * k
  const raio = RAIO_DO_MASTRO * k
  const lacos = Math.floor((verga.a - 20 * k) / larga)
  for (let i = -lacos; i <= lacos; i += 1) {
    const x = i * larga
    const r = raioDaVerga(x / verga.a) * k
    if (Math.abs(x) > raio) porCorda(c, cena, [levarPonto(verga, x - 1, -r - 0.4), levarPonto(verga, x + 0.6, 0), levarPonto(verga, x - 0.6, r + 1.5)], 1.15 * k, { sem: 140 + i, projeta: { dist: 1.1, forca: 0.36, suave: 0.6 } })
  }
  const doMastro = Math.max(raio + 0.5 - 0.64 * hh, -9 * k)
  porAmantilhos(c, cena, verga, doMastro, raio)
  const mastro = levarPonto(verga, 0, doMastro)
  porTopoDoMastro(c, cena, m, mastro, raio, 9, { dist: 7 * k, forca: 0.42, suave: 2.4 })
  sombraDoAlto(cena, [vergaParaSombra(verga)], ALTURA_DO_MASTRO)
  // O pano pende da verga: a sombra dele fica mais perto que a dela.
  sombraDoAlto(cena, [doPano], ALTURA_DO_MASTRO * 0.62, 0.22)
  sombraDoMastro(cena, mastro, raio)
}

const montarAberta: MontarMovel = (c, cena) => porMastroDeVelaAberta(c, cena, { sem: 13 })

/** O lado de lá aguentou, com dois furos; do de cá sobraram tiras presas nos laços, e a tralha pendurada no ar. */
const TRAPOS: readonly Trapo[] = [
  [[-1.1, -0.2], [-0.2, -0.2], [-0.215, 0.14], [-0.18, 0.34], [-0.235, 0.52], [-0.2, 0.72], [-0.26, 0.86], [-0.25, 1.2], [-0.6, 1.2], [-0.585, 0.72], [-0.64, 0.56], [-0.7, 0.8], [-1.1, 0.8]],
  [[-0.14, -0.2], [0.21, -0.2], [0.18, 0.1], [0.195, 0.24], [0.13, 0.42], [0.14, 0.56], [0.06, 0.78], [0.075, 1.2], [-0.14, 1.2], [-0.115, 0.8], [-0.155, 0.6], [-0.11, 0.36], [-0.135, 0.16]],
  [[0.285, -0.2], [0.41, -0.2], [0.385, 0.16], [0.4, 0.38], [0.365, 0.58], [0.375, 0.7], [0.335, 0.92], [0.325, 0.66], [0.3, 0.5], [0.315, 0.24]],
  [[0.5, -0.2], [0.68, -0.2], [0.63, 0.08], [0.62, 0.24], [0.585, 0.34], [0.575, 0.6], [0.545, 0.36], [0.52, 0.2]],
  [[0.79, -0.2], [0.9, -0.2], [0.865, 0.08], [0.845, 0.34], [0.82, 0.12]],
]

const montarRasgada: MontarMovel = (c, cena) =>
  porMastroDeVelaAberta(c, cena, { sem: 17, trapos: TRAPOS, furos: [[-0.49, 0.44, 5.5], [-0.36, 0.76, 3]] }, [
    [[-0.26, 0.955], [-0.2, 1.02], [-0.135, 0.985]],
    [[0.07, 0.985], [0.17, 1.03], [0.3, 0.86], [0.44, 0.93], [0.58, 0.62], [0.72, 0.66], [0.86, 0.3], [0.985, 0.02]],
  ])

// ---------- o que caiu no convés ----------

/** Um pano caído no convés: dobras largas no rumo dado, com a beira no chão. Os pontos vêm em frações da pegada. */
function porPanoCaido(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], l: Conves, pontos: readonly Ponto[], rumo: number, sem: number): void {
  const bruta = mancha(pontos.map(([fx, fy]) => levarPonto(l, fx * l.hw, fy * l.hh)))
  const forma = emGrade(bruta.b, 1, (x, y) => bruta.d(x, y) + 2.6 * ruido(x * 0.16 + sem, y * 0.16))
  const noChao = paraSombra([forma])
  cena.sombras.push(contato(noChao, 0.3), { forma: noChao, z: 5, solta: true, forca: 0.3, suave: 1.4 })
  const luz = luzNaCoisa(c.giro, l.ang + rumo)
  // De través a luz marca o dobro: o pano guarda a mesma fundura de dobra em qualquer giro da peça.
  const igual = limitar(0.5 / Math.abs(luz[1]), 0.7, 1.3)
  cena.partes.push(
    c.peca(forma, liso(pano[3]), {
      bisel: 0.9,
      contorno: 0.18,
      semente: 7 + sem,
      projeta: { dist: 1.6, forca: 0.3, suave: 1 },
      textura: pintarNoLugar({ ...l, ang: l.ang + rumo }, (x, y, s) => {
        // As dobras correm no rumo do pano, mas se juntam, se abrem e se apagam: retas, iguais e fundas elas liam como
        // pano listrado, ainda mais com a peça de pé, quando a luz pega de través.
        const fase = (y * 0.058) / l.k + 3.8 * ruido(x * 0.014 + sem, y * 0.02) + 0.6 * ruido(x * 0.05, y * 0.07 + sem)
        const funda = igual * (0.6 + 0.8 * passoSuave(-0.25, 0.3, ruido(x * 0.021 + 3 * sem, y * 0.034)))
        porTom(s, pano, 2.95 + funda * tomDaDobra(luz, fase, 0.6 * ruido(x * 0.03, y * 0.03 + sem)) + 0.9 * ruido(x * 0.045 + sem, y * 0.07) + 0.35 * ruido(x * 0.4, y * 0.4))
      }),
    }),
  )
}

/** Um cabo solto no convés, em frações da pegada. */
const porCaboSolto = (c: ContextoDoMovel, cena: Cena, l: Conves, pontos: readonly Ponto[], raio: number, sem: number): void =>
  porCorda(c, cena, curvaPor(pontos.map(([fx, fy]) => levarPonto(l, fx * l.hw, fy * l.hh)), 5), raio * l.k, { sem, alto: 3, projeta: { dist: 1.8, forca: 0.36, suave: 0.8 } })

/** As lascas soltas: lugar em frações da pegada, comprimento, largura e giro. */
function porLascasSoltas(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Conves, lascas: readonly (readonly [number, number, number, number, number])[], sem: number): void {
  lascas.forEach(([fx, fy, comprida, larga, ang], i) => porLasca(c, cena, m.madeira, dentro(l, fx * (l.hw - 6), fy * (l.hh - 5), ang), comprida * l.k, larga * l.k, sem + i * 7))
}

/** A tora partida de través: uma língua comprida, outra menor e degraus no resto. */
const LINGUAS_DO_MASTRO = pontaPor([[-1, 0.62], [-0.72, 0.5], [-0.67, 0.24], [-0.36, 0], [-0.27, 0.36], [-0.04, 0.56], [0.03, 0.34], [0.36, 0.17], [0.43, 0.7], [0.62, 0.86], [0.68, 0.5], [1, 0.62]])
const LINGUAS_DA_VERGA = pontaPor([[-1, 0.36], [-0.5, 0], [-0.4, 0.56], [0.06, 0.78], [0.14, 0.42], [0.5, 0.28], [0.58, 0.86], [1, 1]])
const quebraDoMastro = (k: number): Quebra => ({ ponta: LINGUAS_DO_MASTRO, fundo: 46 * k, rachas: [[-0.04, 52 * k], [0.62, 34 * k], [-0.7, 26 * k]] })
const quebraDaVerga = (k: number): Quebra => ({ ponta: LINGUAS_DA_VERGA, fundo: 27 * k, rachas: [[0.06, 30 * k]] })

// ---------- o toco quebrado ----------

/** Um estilhaço preso no toco: lugar da raiz e giro no referencial dele, comprimento e largura (px). */
type Estilhaco = readonly [x: number, y: number, ang: number, comprida: number, larga: number]

/** Três lâminas compridas, para onde a tora tombou. */
const ESTILHACOS_DO_TOCO: readonly Estilhaco[] = [[-5, -7.4, -0.3, 25, 9], [-5, 7.6, 0.34, 21, 9.5], [-6, 0.2, 0.05, 32, 11.5]]
/** A beira rasgada da metade que ficou em pé, de cima para baixo (px): é dela que as lâminas saem. */
const BEIRA_DO_TOCO: readonly Ponto[] = [[5, -14.5], [1.5, -10.4], [3.4, -7.8], [-3.6, -5.6], [-1, -2.4], [2.8, -0.8], [-3.2, 2.2], [0.6, 5], [-2.6, 7.6], [2.6, 9.6], [2, 14.5]]

/**
 * Os estilhaços do toco: cada um é um telhado baixo, escuro na raiz, com o degrau de um lado em que a fibra partiu antes.
 * Finos como espinhos, eles liam como um ninho de garras; é a lâmina larga que se lê como madeira.
 */
function porEstilhacos(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Lugar, k: number, sem: number): Forma[] {
  return ESTILHACOS_DO_TOCO.map(([x0, y0, ang, compridaDe1, largaDe1], i) => {
    const [comprida, w] = [compridaDe1 * k, (largaDe1 * k) / 2]
    const lugar = dentro(l, x0 * k, y0 * k, ang)
    const lado = i % 2 === 0 ? -1 : 1
    const contorno: Ponto[] = [[0, -lado * w], [comprida * 0.54, -lado * w * 0.9], [comprida * 0.6, -lado * w * 0.42], [comprida * 0.86, -lado * w * 0.34], [comprida, lado * w * 0.02], [comprida * 0.93, lado * w * 0.36], [comprida * 0.72, lado * w * 0.66], [comprida * 0.68, lado * w * 0.96], [0, lado * w]]
    const forma = levada(poligono(contorno), lugar)
    const luz = luzNaCoisa(c.giro, lugar.ang)
    cena.partes.push(
      c.peca(forma, liso(m.madeira.quebra), {
        bisel: 0.9,
        contorno: 0.2,
        semente: 9 + sem + i,
        projeta: { dist: 4 * k, forca: 0.44, suave: 1.2 },
        textura: pintarNoLugar(lugar, (x, y, s) => {
          const q = x / comprida
          const daQuina = y - lado * w * (0.1 + 0.12 * q) - 0.5 * Math.sin(q * 6 + i)
          porTom(s, m.madeira.escada, 3.3 + 0.75 * degrauDoPlano(luz, -0.1, daQuina < 0 ? 0.42 : -0.42) + 0.95 * veio(x, y, sem + i) - 1.6 * passoSuave(0.5, 0.1, q))
          tingir(s, m.madeira.quebra, 0.55 * passoSuave(0.2, 0.6, q + 0.6 * ruido(y * 0.8 + sem, q * 1.5)))
          s[3] -= 0.07
        }),
      }),
    )
    return forma
  })
}

/** O fundo do toco: a madeira partida lá embaixo, entre as lâminas. */
function porFundoDoToco(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Lugar, r: number): void {
  cena.partes.push(
    c.peca(elipse(l.x, l.y, r, r), liso(m.madeira.escada[1]), {
      bisel: 0.6,
      contorno: 0.24,
      semente: 11,
      recesso: { k: 1.6, forca: 0.4 },
      textura: pintarNoLugar(l, (x, y, s) => porTom(s, m.madeira.escada, 0.9 + 1.4 * passoSuave(0.5, 1, Math.hypot(x, y) / r) + 1.6 * ruido(x * 0.25, y * 0.8 + 4))),
    }),
  )
}

/** A metade que ficou em pé: a cara partida, com os anéis à mostra, de beira rasgada por cima da raiz das lâminas. */
function porMetadeEmPe(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, l: Lugar, r: number, k: number, sem: number): void {
  const { escada, quebra } = m.madeira
  const rasgada = poligono([[-r - 3, -r - 3], ...BEIRA_DO_TOCO.map(([x, y]): Ponto => [x * k, y * k]), [-r - 3, r + 3]])
  const forma: Forma = { b: [-r, -r, 5 * k, r], d: (x, y) => Math.max(Math.hypot(x, y) - r, rasgada.d(x, y)) }
  const luz = luzNaCoisa(c.giro, l.ang)
  cena.partes.push(
    c.peca(levada(forma, l), liso(escada[4]), {
      bisel: 0.9,
      contorno: 0.22,
      semente: sem,
      projeta: { dist: 3.4 * k, forca: 0.46, suave: 1.2 },
      textura: pintarNoLugar(l, (x, y, s) => {
        const longe = Math.hypot(x, y) / r
        const ang = Math.atan2(y, x)
        const anel = longe * 4.4 - ang / (Math.PI * 2) + 0.6 * ruido(x * 0.14 + sem, y * 0.14)
        // A quebra sobe para a beira rasgada: cada fibra parou numa altura.
        const fibra = ruido(ang * 5 + sem, longe * 1.6)
        porTom(s, escada, 3.7 + 0.7 * degrauDoPlano(luz, 0.2 + 1.2 * fibra, 0) - 0.95 * passoSuave(0.22, 0.05, Math.abs(anel - Math.round(anel))) + 0.9 * fibra)
        tingir(s, quebra, 0.6 * passoSuave(5.5, 1, -rasgada.d(x, y) + 3 * fibra))
        s[3] -= 0.05
      }),
    }),
  )
}

const montarToco: MontarMovel = (c, cena) => {
  const l = novoConves(c)
  const { hw, hh, k } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const m = materiaisDoMastro(c)
  const raio = RAIO_DO_MASTRO * k
  // O pedaço de verga que caiu junto, em cima de um resto de vela.
  porPanoCaido(c, cena, m.pano, l, [[0.34, -0.7], [0.54, -0.86], [0.76, -0.52], [0.88, 0.06], [0.72, 0.62], [0.52, 0.4], [0.4, 0.72], [0.27, 0.3], [0.36, -0.1]], 0.35, 19)
  const verga: Tora = { ...dentro(l, 0.65 * hw, 0.02 * hh, -0.16), a: 0.31 * hw, raio: (t) => (7.4 - 3.2 * ((t + 1) / 2) ** 1.4) * k, sem: 21, tom: 3.05, quebra: quebraDaVerga(k), projeta: { dist: 3.4 * k, forca: 0.38, suave: 1.2 }, alto: 14 * k }
  porTora(c, cena, m.madeira, verga)
  porCinta(c, cena, m.ferro, verga, verga.a - 5 * k, verga.raio(0.9), 2.4 * k)
  porCinta(c, cena, m.ferro, verga, -verga.a * 0.1, verga.raio(-0.1), 2.4 * k)
  // As enxárcias que cederam: cabos frouxos, com a bigota na ponta.
  porCaboSolto(c, cena, l, [[-0.16, -0.2], [-0.34, -0.62], [-0.52, -0.3], [-0.68, -0.66], [-0.86, -0.42], [-0.95, -0.7]], 1.5, 31)
  porCaboSolto(c, cena, l, [[-0.17, 0.2], [-0.36, 0.3], [-0.5, 0.74], [-0.7, 0.36], [-0.84, 0.66], [-0.95, 0.4]], 1.5, 33)
  porCaboSolto(c, cena, l, [[-0.32, -0.55], [-0.4, 0], [-0.34, 0.32]], 1.1, 35)
  porCaboSolto(c, cena, l, [[-0.6, -0.42], [-0.64, 0.08], [-0.61, 0.5]], 1.1, 37)
  porBigota(c, cena, m, levarPonto(l, -0.95 * hw, -0.7 * hh), 3.7 * k, 41)
  porBigota(c, cena, m, levarPonto(l, -0.95 * hw, 0.4 * hh), 3.7 * k, 43)
  // O toco: o aro que não abriu, a madeira partida dentro dele e os estilhaços.
  const toco = dentro(l, -0.08 * hw, 0)
  const meio: Ponto = [toco.x, toco.y]
  porEnora(c, cena, m, toco, raio + 7.5 * k, 45)
  sombraDoMastro(cena, meio, raio, 0.55)
  cena.partes.push(c.peca(elipse(toco.x, toco.y, raio + 0.6, raio + 0.6), m.ferro, { bisel: 1.8, contorno: 0.26, metal: 0.16, tom: 1.02, projeta: { dist: 3, forca: 0.4, suave: 1.2 } }))
  porFundoDoToco(c, cena, m, toco, raio - 2.6 * k)
  const altos = porEstilhacos(c, cena, m, toco, k, 47)
  porMetadeEmPe(c, cena, m, toco, raio - 2.6 * k, k, 13)
  cena.sombras.push({ forma: paraSombra(altos), z: 0.8 * G * k, forca: 0.24 })
  porLascasSoltas(c, cena, m, l, [[0.19, -0.72, 34, 6.2, -0.4], [0.16, 0.74, 28, 5.6, 0.5], [0.25, 0.9, 15, 4, -0.2], [-0.25, -0.9, 26, 5, 0.25], [-0.21, 0.92, 18, 4.2, 0.1]], 51)
}

// ---------- caído no convés ----------

const montarCaido: MontarMovel = (c, cena) => {
  const l = novoConves(c)
  const { hw, hh, k } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const m = materiaisDoMastro(c)
  porPanoCaido(c, cena, m.pano, l, [[0.06, -0.5], [0.2, -0.92], [0.4, -0.8], [0.62, -0.9], [0.7, -0.3], [0.86, 0.3], [0.66, 0.9], [0.44, 0.7], [0.24, 0.92], [0.1, 0.5]], 0.5, 23)
  // A verga ficou por baixo, atravessada.
  const verga: Tora = { ...dentro(l, 0.36 * hw, -0.02 * hh, 0.62), a: Math.min(0.4 * hw, hh * 1.46), raio: (t) => (6.6 - 2.6 * Math.abs(t) ** 1.7) * k, sem: 61, tom: 2.9, quebra: quebraDaVerga(k), projeta: { dist: 3 * k, forca: 0.36, suave: 1.2 }, alto: 13 * k }
  porTora(c, cena, m.madeira, verga)
  porCinta(c, cena, m.ferro, verga, verga.a - 4.5 * k, verga.raio(0.93), 2.4 * k)
  const grosso = RAIO_DO_MASTRO * 0.86 * k
  const mastro: Tora = { ...dentro(l, 0, 0.06 * hh, -0.045), a: hw - 4, raio: (t) => grosso * (0.72 - 0.28 * t), sem: 63, tom: 3.1, quebra: quebraDoMastro(k), projeta: { dist: 6.5 * k, forca: 0.42, suave: 1.8 }, alto: 27 * k }
  porTora(c, cena, m.madeira, mastro)
  for (const t of [-0.6, -0.17, 0.52, 0.965]) porCinta(c, cena, m.ferro, mastro, t * mastro.a, mastro.raio(t), (t > 0.9 ? 2.6 : 3) * k)
  // A troça que prendia a verga continua enrolada nos dois.
  const troca = dentro(mastro, 0.33 * hw, 0)
  for (const dx of [-3.4, 0, 3.4]) porTiraDeCorda(c, cena, troca, k, dx * k, [-mastro.raio(0.33), mastro.raio(0.33) + 1], 0, 71 + Math.round(dx))
  porCaboSolto(c, cena, l, [[-0.3, -0.3], [-0.4, -0.72], [-0.56, -0.52], [-0.72, -0.86], [-0.86, -0.56]], 1.5, 73)
  porCaboSolto(c, cena, l, [[-0.1, 0.36], [-0.2, 0.84], [-0.36, 0.58], [-0.48, 0.92], [-0.62, 0.62], [-0.52, 0.42]], 1.5, 75)
  porLascasSoltas(c, cena, m, l, [[-0.9, 0.7, 28, 6, 0.25], [-0.79, 0.93, 17, 4.4, -0.3], [-0.94, -0.42, 20, 5, -0.7], [-0.72, 0.72, 13, 3.8, 0.8]], 81)
}

export const versoesDoMastroDeCima: VersoesDesenhadas = { so: montarSo, aberta: montarAberta, rasgada: montarRasgada, toco: montarToco, caido: montarCaido }

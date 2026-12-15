/**
 * FEIXE DE CANOS (14/12/2026): cinco canos finos que correm juntos pela parede ou pelo chão, um de cada altura. Três são
 * do metal escolhido, um é cinza-arroxeado e um vai embrulhado em pano amarrado com barbante, que já rasgou num ponto.
 * Braçadeiras de ferro os seguram de espaço em espaço. O feixe ocupa a altura toda da pegada: dois encostados seguem.
 *
 * VERSÕES: `reto` (a primeira), `cotovelo` (dobra 90 graus e sai por baixo, na última casa; cada cano com o raio dele) e
 * `descendo` (os canos mergulham num ralo de borda chanfrada). MATERIAIS: `canos` (cobre) e `bracadeiras` (ferro; a
 * moldura do ralo também).
 *
 * ESTICA: tudo acompanha a altura da pegada; no comprimento o feixe ganha canos, luvas e braçadeiras, sem deformar.
 *
 * AS DUAS VISTAS saem do mesmo feixe (`tubosEmDuasVistas.ts`): a peça lê `c.giro` e `c.vista`. Perfil: `{ modo:
 * 'derivado', espessura: 0, alturaSolta: 0.4 * G }`.
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { alturaEm, bracadeiraNaVista, MEIA_LARGURA, perfilDaBracadeira } from './doFeixe/bracadeira'
import { comprimentoDe, corteDaPonta, pedacoDoCaminho, tuboNaTela, type Ponto3 } from './doFeixe/canoFino'
import { peleDaLuva, peleDeMetal, peleDoPano, TONS_DO_ROXO, type CintaPorCima, type Vizinho } from './doFeixe/peles'
import { aberturaDoRalo, ALTURA_DA_MOLDURA, LARGURA_DA_MOLDURA, raloNaVista, type LugarDoRalo } from './doFeixe/ralo'
import { assentar, clarear, degrau, pintarTom, PISO_DE_AMEIXA, tonsDoMetalVelho, type TonsDoMetal } from './doTubulao/chapa'
import { dentroDe, elipse, menos, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Sombra } from './motor'
import { LUZ, montarNasDuasVistas, naTela, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- os cinco canos (px do protótipo, num feixe de 1 casa = 56 px) ----------

/** Um cano do feixe: onde passa (de través e a que altura do chão), a grossura e a pele. */
interface CanoDoFeixe {
  readonly y: number
  readonly z: number
  readonly raio: number
  readonly pele: 'metal' | 'roxo' | 'pano'
  /** Quanto o metal deste é mais claro ou mais escuro que o dos outros. */
  readonly claro: number
  /** Em que fração de cada vara cai a luva. */
  readonly luva: number
  /** No ralo: a quantos px da ponta da peça ele mergulha, e o raio da curva. */
  readonly mergulho: number
  readonly curva: number
}
const CANOS: readonly CanoDoFeixe[] = [
  { y: -18.4, z: 16, raio: 4.5, pele: 'metal', claro: 0.9, luva: 0.66, mergulho: 25, curva: 11 },
  { y: -9.2, z: 12.5, raio: 4.4, pele: 'roxo', claro: 1, luva: 0.36, mergulho: 31, curva: 9 },
  { y: 0, z: 10.5, raio: 4.5, pele: 'metal', claro: 0.74, luva: 0.86, mergulho: 27, curva: 8 },
  { y: 9.2, z: 14, raio: 4.1, pele: 'pano', claro: 0.8, luva: 0.5, mergulho: 33, curva: 10 },
  { y: 18.4, z: 11, raio: 4.5, pele: 'metal', claro: 0.82, luva: 0.14, mergulho: 24, curva: 8.5 },
]
const LADO_DO_FEIXE = 56
/** Quanto o pano engrossa o cano, e quanto a luva. */
const GROSSURA_DO_PANO = 1.2
const GROSSURA_DA_LUVA = 1.1
const COMPRIMENTO_DA_LUVA = 8
/** De quanto em quanto há uma luva e uma braçadeira: com 4 casas, as braçadeiras caem a 1 e a 3. */
const COMPRIMENTO_DA_VARA = 160
const ENTRE_BRACADEIRAS = 112
/** Quanto de través um cano ainda faz sombra no outro. */
const ALCANCE_DA_SOMBRA = 12
/** O feixe inteiro como uma faixa só: a altura média dos canos, a meia largura dela e a do escuro que se vê nas frestas. */
const ALTURA_DO_FEIXE = 12.8
const MEIA_LARGURA_DO_FEIXE = 23.4
const MEIA_LARGURA_DO_ESCURO = 18
/** Quantas vezes o corte da sombra na borda da pegada é mais seco que a beira dela. */
const CORTE_SECO = 2
/** Até onde o cano ainda é desenhado para baixo do chão, dentro do ralo. */
const FUNDO_DO_RALO = -30

/** O raio de tudo o que o cano leva por cima. */
function raioDeFora(cano: CanoDoFeixe): number {
  return cano.raio + (cano.pele === 'pano' ? GROSSURA_DO_PANO : 0)
}
const PERFIL_DA_BRACADEIRA = perfilDaBracadeira(CANOS.map((c) => ({ y: c.y, z: c.z, raio: raioDeFora(c) })))

// ---------- o que cada versão diz ----------

interface PlantaDoFeixe {
  readonly k: number
  /** O caminho de um cano, no referencial do objeto, em px, e a altura. */
  readonly caminho: (cano: CanoDoFeixe) => Ponto3[]
  /** Até onde o feixe corre reto, da borda esquerda: as luvas e as braçadeiras ficam aí. */
  readonly reto: number
  /** Onde passam as braçadeiras, da borda esquerda. */
  readonly bracadeiras: readonly number[]
  /** O pedaço em que o pano rasgou (px andados; depois do fim do cano, é só onde ele acaba). Sem ele, o pano está inteiro. */
  readonly rasgo?: readonly [number, number]
  readonly ralo?: { readonly x: number; readonly meiaX: number; readonly meiaY: number }
}

/** Onde caem as luvas de um cano: uma por vara, e nunca debaixo de uma braçadeira. */
function luvasDoCano(cano: CanoDoFeixe, p: PlantaDoFeixe): number[] {
  if (cano.pele === 'pano') return []
  const varas = Math.max(1, Math.round(p.reto / (COMPRIMENTO_DA_VARA * p.k)))
  const passo = p.reto / varas
  const longe = 11 * p.k
  return Array.from({ length: varas }, (_, j) => {
    const em = passo * (j + cano.luva + (varas > 1 ? (hash(j, Math.round(cano.y), 620) - 0.5) * 0.24 : 0))
    const perto = p.bracadeiras.find((b) => Math.abs(b - em) < longe)
    return perto === undefined ? em : perto + (em < perto ? -longe : longe)
  }).filter((em) => em > 5 * p.k && em < p.reto - 5 * p.k)
}

/** Onde o barbante aperta o pano entre `de` e `ate`, contado de `de`: perto das pontas rasgadas e, no meio, em vãos desiguais. */
function amarrasDoPano(de: number, ate: number, k: number, soltas: readonly [boolean, boolean]): number[] {
  const [a, b] = [de + (soltas[0] ? 7 : 12) * k, ate - (soltas[1] ? 7 : 12) * k]
  if (b - a < 12 * k) return [(a + b) / 2 - de]
  const vaos = Math.max(1, Math.round((b - a) / (27 * k)))
  return Array.from({ length: vaos + 1 }, (_, i) => a + ((b - a) * (i + (i === 0 || i === vaos ? 0 : (hash(i, Math.round(de), 621) - 0.5) * 0.5))) / vaos - de)
}

// ---------- os canos na tela ----------

interface Cores {
  readonly metal: readonly TonsDoMetal[]
  readonly luva: readonly TonsDoMetal[]
  readonly ferro: TonsDoMetal
  readonly porca: TonsDoMetal
}

/** As pontas cortadas de um cano que estão viradas para quem olha, na 3/4: a beira e o escuro de dentro. */
function pontasDeFrente(caminho: readonly Ponto3[], raio: number, k: number, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const n = caminho.length
  const beira = raio - 1.35 * k
  return [[caminho[1], caminho[0]], [caminho[n - 2], caminho[n - 1]]].flatMap(([de, ate], i): PecaNaVista[] => {
    const l = Math.hypot(ate[0] - de[0], ate[1] - de[1], ate[2] - de[2])
    if ((ate[1] - de[1]) / l < 0.5) return []
    const [x, y] = [ate[0], ate[1] - ate[2]]
    return [
      {
        forma: elipse(x, y, raio, raio),
        mat,
        o: {
          bisel: 0,
          contorno: 0.34,
          metal: 0,
          semente: semente + i,
          textura: (_u, _v, X, Y, _p, s) => {
            const naBeira = degrau(beira - 0.4 * k, beira + 0.4 * k, Math.hypot(X - x, Y - y))
            const tomba = ((X - x) * LUZ[0] + (Y - y) * LUZ[1]) / raio
            // Por dentro, só o fundo do cano ainda pega a luz da boca.
            const alma = -0.1 + 0.34 * degrau(0, raio, Y - y)
            pintarTom(tons, alma + (0.42 + tomba * 0.64 - alma) * naBeira, s)
            clarear(s, 0.5 + 0.5 * naBeira)
            assentar(s)
          },
        },
      },
    ]
  })
}

/** Um cano pronto numa vista, de baixo para cima, e o meio do caminho dele na tela (a vez na fila sai daí). */
interface CanoNaVista {
  readonly pecas: readonly PecaNaVista[]
  readonly y: number
  readonly z: number
}

/** De cima, o cano que mergulha escurece da curva até o bico: é só o que mostra que ele desce. */
function escuroDoMergulho(caminho: readonly Ponto3[], cano: CanoDoFeixe, k: number): (x: number, y: number) => number {
  const [fim, antes] = [caminho[caminho.length - 1], caminho[0]]
  const l = Math.hypot(fim[0] - antes[0], fim[1] - antes[1])
  const [ux, uy] = [(fim[0] - antes[0]) / l, (fim[1] - antes[1]) / l]
  return (x, y) => 0.88 * degrau(-cano.curva * k * 1.1, cano.raio * k * 0.8, (x - fim[0]) * ux + (y - fim[1]) * uy)
}

/** Um cano com as luvas, o pano e a ponta. `abertura` = o buraco do ralo, por onde ele ainda se vê abaixo do chão. */
function canoNaVista(c: ContextoDoMovel, i: number, p: PlantaDoFeixe, girado: (q: Ponto3) => Ponto3, olhar: Olhar, cores: Cores, abertura: Forma | null): CanoNaVista {
  const cano = CANOS[i]
  const { k } = p
  const mat = c.m.canos
  const caminho = p.caminho(cano).map(girado)
  const inteiro = comprimentoDe(caminho)
  const raio = cano.raio * k
  const roxo = cano.pele === 'roxo'
  const tons = roxo ? TONS_DO_ROXO : cores.metal[i]
  const vizinhos: Vizinho[] = CANOS.filter((v) => v !== cano && Math.abs(v.y - cano.y) < ALCANCE_DA_SOMBRA).map((v) => ({ a: (v.y - cano.y) * k, z: (v.z - cano.z) * k, raio: raioDeFora(v) * k }))
  const meiaLuva = (COMPRIMENTO_DA_LUVA / 2) * k
  const luvas = luvasDoCano(cano, p)
  const daBracadeira = (alturaEm(PERFIL_DA_BRACADEIRA, cano.y) - cano.z) * k
  const cintas: CintaPorCima[] = [
    ...p.bracadeiras.map((em) => ({ em, meia: MEIA_LARGURA * k, z: daBracadeira })),
    ...luvas.map((em) => ({ em, meia: meiaLuva, z: raio + GROSSURA_DA_LUVA * k })),
  ]

  // O cano: da moldura do ralo para cima aparece inteiro; dela para baixo, só o que cabe na abertura.
  const [fx, fy] = caminho[caminho.length - 1]
  const desce = abertura !== null && olhar === 1
  const rente: Ponto3 = [fx, fy, desce ? ALTURA_DA_MOLDURA * k : caminho[caminho.length - 1][2]]
  const fundo: Ponto3 = [fx, fy, FUNDO_DO_RALO * k]
  const porCima = tuboNaTela([...caminho.slice(0, -1), rente], raio, olhar, [true, abertura === null])
  const tubo = desce ? tuboNaTela([...caminho.slice(0, -1), rente, fundo], raio, olhar, [true, false]) : porCima
  const forma = desce ? uniao(porCima.forma, dentroDe(tuboNaTela([rente, fundo], raio, olhar).forma, abertura)) : porCima.forma
  const escuroEm = abertura === null ? undefined : olhar === 1 ? (_x: number, _y: number, z: number) => 0.9 * degrau(2 * k, -13 * k, z) : escuroDoMergulho(caminho, cano, k)
  const pecas: PecaNaVista[] = [
    { forma, mat, o: { bisel: 0, contorno: 0.34, metal: 0, semente: 62000 + i * 10, textura: peleDeMetal({ tubo, tons, raio, k, cintas, vizinhos, sorte: i + 1, escuroEm }) } },
  ]

  for (const [j, em] of luvas.entries()) {
    const r = raio + GROSSURA_DA_LUVA * k
    const luva = tuboNaTela(pedacoDoCaminho(caminho, em - meiaLuva, em + meiaLuva), r, olhar)
    // De pé na 3/4, a luva mostra a testa de baixo, e o cano continua por dentro dela.
    const [antes, depois] = [pedacoDoCaminho(caminho, em - meiaLuva - 2 * r, em - meiaLuva), pedacoDoCaminho(caminho, em + meiaLuva, em + meiaLuva + 2 * r)]
    const queSai = olhar === 0 || Math.abs(depois[1][1] - depois[0][1]) < 0.5 * r ? null : depois[1][1] > depois[0][1] ? depois : antes
    const formaDaLuva = queSai === null ? luva.forma : menos(luva.forma, tuboNaTela(queSai, raio, olhar).forma)
    pecas.push({ forma: formaDaLuva, mat, o: { bisel: 0, contorno: 0.36, metal: 0, semente: 62100 + i * 10 + j, textura: peleDaLuva(luva, roxo ? TONS_DO_ROXO : cores.luva[i], r, k, vizinhos) } })
  }

  if (cano.pele === 'pano') {
    const r = raioDeFora(cano) * k
    const trechos = (
      p.rasgo === undefined
        ? [{ de: 0, ate: inteiro, soltas: [false, false] as const }]
        : [
            { de: 0, ate: p.rasgo[0], soltas: [false, true] as const },
            { de: p.rasgo[1], ate: inteiro, soltas: [true, false] as const },
          ]
    ).filter((t) => t.ate - t.de > 14 * k)
    for (const [j, t] of trechos.entries()) {
      const pano = tuboNaTela(pedacoDoCaminho(caminho, t.de, t.ate), r, olhar, [!t.soltas[0], !t.soltas[1]])
      const textura = peleDoPano({
        tubo: pano,
        raio: r,
        k,
        amarrasEm: amarrasDoPano(t.de, t.ate, k, t.soltas),
        vizinhos,
        cintas: cintas.map((q) => ({ ...q, em: q.em - t.de })),
        desfiado: [t.soltas[0] ? 1 : 0, t.soltas[1] ? 1 : 0],
      })
      pecas.push({ forma: pano.forma, mat, o: { bisel: 0, contorno: 0.26, metal: 0, semente: 62200 + j, textura } })
    }
  }
  if (olhar === 1) pecas.push(...pontasDeFrente(caminho, raioDeFora(cano) * k, k, tons, mat, 62300 + i * 2))
  const ateOMeio = pedacoDoCaminho(caminho, 0, inteiro / 2)
  return { pecas, y: ateOMeio[ateOMeio.length - 1][1], z: cano.z }
}

/** A caixa da forma, aparada: a de uma faixa larga passa muito das pontas dela, e a imagem cresceria à toa. */
function aparada(forma: Forma, limite: Caixa): Forma {
  const { b } = forma
  return { b: [Math.max(b[0], limite[0]), Math.max(b[1], limite[1]), Math.min(b[2], limite[2]), Math.min(b[3], limite[3])], d: forma.d }
}

/** A sombra do feixe no chão, como a de um cano só, largo: cano a cano, ela sairia em dentes nas pontas. */
function sombraDoFeixe(caminho: readonly Ponto3[], k: number, hw: number, hh: number): Sombra {
  const n = caminho.length
  const [dx, dy] = [SOMBRA_X * ALTURA_DO_FEIXE * k, SOMBRA_Y * ALTURA_DO_FEIXE * k]
  const alem = (de: Ponto3, ate: Ponto3): Ponto3 => {
    const l = Math.hypot(ate[0] - de[0], ate[1] - de[1]) / (12 * k)
    return [ate[0] + (ate[0] - de[0]) / l + dx, ate[1] + (ate[1] - de[1]) / l + dy, 0]
  }
  const caido = [alem(caminho[1], caminho[0]), ...caminho.slice(1, -1).map((q): Ponto3 => [q[0] + dx, q[1] + dy, 0]), alem(caminho[n - 2], caminho[n - 1])]
  const faixa = aparada(tuboNaTela(caido, MEIA_LARGURA_DO_FEIXE * k, 0).forma, [-hw, -hh, hw + dx, hh + dy])
  // Ela acaba seca na borda da pegada: dali em diante, a sombra é a do feixe que encostar.
  const cortes = [corteDaPonta(caminho[1], caminho[0], 0), corteDaPonta(caminho[n - 2], caminho[n - 1], 0)].filter((corte) => corte !== null)
  return { forma: { b: faixa.b, d: (x, y) => cortes.reduce((d, corte) => Math.max(d, corte(x, y) * CORTE_SECO), faixa.d(x, y)) }, z: 0, suave: 4 * k, forca: 0.42 }
}

/** O escuro debaixo do feixe, que se vê nas frestas entre um cano e outro: sem ele, o chão claro riscaria o feixe. */
function escuroDeBaixo(caminho: readonly Ponto3[], k: number, olhar: Olhar, hw: number, hh: number, mat: MaterialDaPeca): PecaNaVista {
  const n = caminho.length
  // Na 3/4, na ponta de frente ou de costas os canos acabam desencontrados, e o escuro para antes deles.
  const recuo = (de: Ponto3, ate: Ponto3): number => (olhar === 1 && corteDaPonta(de, ate, 1) === null ? 6 * k : 0)
  const inteiro = comprimentoDe(caminho)
  const coberto = pedacoDoCaminho(caminho, recuo(caminho[1], caminho[0]), inteiro - recuo(caminho[n - 2], caminho[n - 1]))
  const sobe = olhar * ALTURA_DO_FEIXE * k
  const faixa = tuboNaTela(coberto.map((q): Ponto3 => [q[0], q[1] - sobe, 0]), MEIA_LARGURA_DO_ESCURO * k, 0).forma
  return {
    forma: aparada(faixa, [-hw, -hh - sobe, hw, hh]),
    mat,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente: 62700,
      textura: (_u, _v, _x, _y, _p, s) => {
        for (let i = 0; i < 3; i += 1) s[i] = PISO_DE_AMEIXA[i]
        assentar(s)
      },
    },
  }
}

/** Monta o feixe da planta, nas duas vistas e em qualquer giro. */
function montarFeixe(c: ContextoDoMovel, cena: Cena, p: PlantaDoFeixe): void {
  const { k } = p
  const cores: Cores = {
    metal: CANOS.map((cano) => tonsDoMetalVelho(c.m.canos, cano.claro)),
    luva: CANOS.map((cano) => tonsDoMetalVelho(c.m.canos, cano.claro * 1.06)),
    ferro: tonsDoMetalVelho(c.m.bracadeiras, 0.96),
    porca: tonsDoMetalVelho(c.m.bracadeiras, 1.16),
  }
  montarNasDuasVistas(c, cena, (quartos, hw, hh) => {
    const girado = (q: Ponto3): Ponto3 => [...naTela(quartos, q[0], q[1]), q[2]]
    const [ux, uy] = naTela(quartos, 1, 0).map(Math.round)
    const lugarDoRalo = (): LugarDoRalo | null => {
      if (p.ralo === undefined) return null
      const [x, y] = naTela(quartos, p.ralo.x, 0)
      const [meiaX, meiaY] = uy === 0 ? [p.ralo.meiaX, p.ralo.meiaY] : [p.ralo.meiaY, p.ralo.meiaX]
      return { x, y, meiaX, meiaY, ux, uy, k }
    }
    const ralo = lugarDoRalo()
    const meio = p.caminho({ ...CANOS[2], z: ALTURA_DO_FEIXE })
    const doMeio = pedacoDoCaminho(meio, 0, p.ralo === undefined ? comprimentoDe(meio) : p.reto + 14 * k).map(girado)
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: [sombraDoFeixe(doMeio, k, hw, hh)],
      pecas(olhar) {
        const abertura = ralo === null ? null : aberturaDoRalo(ralo, olhar)
        // De cima, o mais alto por último; na 3/4, o mais à frente.
        const fila = CANOS.map((_, i) => canoNaVista(c, i, p, girado, olhar, cores, abertura)).sort((a, b) => (olhar === 1 && Math.abs(a.y - b.y) > 0.5 ? a.y - b.y : a.z - b.z))
        const bracadeiras = p.bracadeiras.flatMap((em, j) => {
          const [x, y]: Ponto = naTela(quartos, em - c.hw, 0)
          return bracadeiraNaVista({ x, y, ux, uy, k }, PERFIL_DA_BRACADEIRA, olhar, { cinta: cores.ferro, porca: cores.porca }, c.m.bracadeiras, 62600 + j * 10)
        })
        return [escuroDeBaixo(doMeio, k, olhar, hw, hh, c.m.bracadeiras), ...(ralo === null ? [] : raloNaVista(ralo, olhar, cores.ferro, c.m.bracadeiras, 62500)), ...fila.flatMap((q) => q.pecas), ...bracadeiras]
      },
    }
  })
}

// ---------- as três versões ----------

/** As braçadeiras de um pedaço reto que acaba numa curva ou num ralo: a primeira perto da borda, a última antes da curva. */
function bracadeirasAte(reto: number, k: number): number[] {
  const [de, ate] = [44 * k, reto - 17 * k]
  if (ate < 14 * k) return []
  if (ate - de < 46 * k) return [Math.max(14 * k, (de + ate) / 2)]
  const vaos = Math.max(1, Math.round((ate - de) / (ENTRE_BRACADEIRAS * k)))
  return Array.from({ length: vaos + 1 }, (_, i) => de + ((ate - de) * i) / vaos)
}

/** O feixe reto, de borda a borda. */
export const montarFeixeDeCanos: MontarMovel = (c, cena) => {
  const k = c.h / LADO_DO_FEIXE
  const quantas = Math.max(1, Math.round(c.w / (ENTRE_BRACADEIRAS * k)))
  montarFeixe(c, cena, {
    k,
    caminho: (cano) => [[-c.hw, cano.y * k, cano.z * k], [c.hw, cano.y * k, cano.z * k]],
    reto: c.w,
    bracadeiras: Array.from({ length: quantas }, (_, i) => (c.w * (i + 0.5)) / quantas),
    rasgo: c.w > 90 * k ? [c.w * 0.58, c.w * 0.58 + 17 * k] : undefined,
  })
}

/** Em quantos elos o arco de raio `r` é cortado: cada um já sai arredondado, e poucos bastam. */
function pedacosDoArco(r: number): number {
  return Math.max(4, Math.ceil(Math.sqrt(r)))
}

/** A curva de 90 graus na última casa: da borda esquerda para a de baixo. */
export const montarFeixeDeCanosCotovelo: MontarMovel = (c, cena) => {
  const k = Math.min(c.w, c.h) / LADO_DO_FEIXE
  const lado = LADO_DO_FEIXE * k
  // O centro de todas as curvas: o canto de dentro da última casa. O feixe entra pelo alto da pegada.
  const [cx, topo] = [c.hw - lado, -c.hh]
  const cy = topo + lado
  const reto = c.w - lado
  montarFeixe(c, cena, {
    k,
    caminho: (cano) => {
      const [y, z] = [topo + lado / 2 + cano.y * k, cano.z * k]
      const r = cy - y
      const n = pedacosDoArco(cano.raio + r / k)
      const arco = Array.from({ length: n - 1 }, (_, i): Ponto3 => {
        const a = ((i + 1) / n) * (Math.PI / 2)
        return [cx + r * Math.sin(a), cy - r * Math.cos(a), z]
      })
      // As duas pontas do arco são retas por um nada: o corte na borda da peça sai no esquadro.
      const nada = 0.4 * k
      return [[-c.hw, y, z], [cx + nada, y, z], ...arco, [cx + r, cy - nada, z], [cx + r, c.hh, z]]
    },
    reto,
    bracadeiras: bracadeirasAte(reto, k),
    rasgo: reto > 90 * k ? [reto * 0.5, reto * 0.5 + 17 * k] : undefined,
  })
}

/** Comprimento do ralo, de fora a fora da moldura, e quanto ela fica da ponta da peça (px do protótipo). */
const COMPRIMENTO_DO_RALO = 48
const RALO_DA_PONTA = 1
/** Quanto do vão entre os canos sobra quando eles chegam ao ralo. */
const APERTO_NO_RALO = 0.9
/** Em quantos elos a curva do mergulho é cortada. */
const PEDACOS_DO_MERGULHO = 5

/** Os canos que mergulham num ralo, na última casa. */
export const montarFeixeDeCanosDescendo: MontarMovel = (c, cena) => {
  const k = Math.min(c.w, c.h) / LADO_DO_FEIXE
  const reto = c.w - (COMPRIMENTO_DO_RALO + RALO_DA_PONTA) * k
  montarFeixe(c, cena, {
    k,
    caminho: (cano) => {
      const [y, z, r, x] = [cano.y * k, cano.z * k, cano.curva * k, c.hw - cano.mergulho * k]
      // Antes de mergulhar os canos se apertam um pouco, para passar por dentro da moldura; em peça curta, mais depressa.
      const junto = y * APERTO_NO_RALO
      const passo = Math.min(k, (0.9 * (x - r + c.hw)) / 28)
      const arco = Array.from({ length: PEDACOS_DO_MERGULHO + 1 }, (_, i): Ponto3 => {
        const a = (i / PEDACOS_DO_MERGULHO) * (Math.PI / 2)
        return [x - r + r * Math.sin(a), junto, z - r + r * Math.cos(a)]
      })
      const chega = Array.from({ length: 6 }, (_, i): Ponto3 => [x - r - (28 - 4.4 * i) * passo, y + (junto - y) * degrau(0, 5, i), z])
      return [[-c.hw, y, z], ...chega, ...arco, [x, junto, 0]]
    },
    reto,
    bracadeiras: bracadeirasAte(reto, k),
    rasgo: [reto + 4 * k, 1e6],
    ralo: {
      x: c.hw - (RALO_DA_PONTA + COMPRIMENTO_DO_RALO / 2) * k,
      meiaX: (COMPRIMENTO_DO_RALO / 2 - LARGURA_DA_MOLDURA) * k,
      meiaY: (LADO_DO_FEIXE / 2 - 0.4 - LARGURA_DA_MOLDURA) * k,
    },
  })
}

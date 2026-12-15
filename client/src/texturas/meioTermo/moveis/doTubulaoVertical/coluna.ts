/**
 * A COLUNA DO TUBULÃO EM PÉ (14/12/2026): as medidas, os anéis aparafusados, os quatro pés e o corpo que sobe
 * (`tubulaoVertical.ts`). É o mesmo cano do tubulão deitado (`tubulao.ts`): a mesma chapa, o mesmo flange de cobre com
 * porcas de ferro, na mesma proporção entre o corpo e o flange.
 *
 * O cano atravessa o teto: na 3/4 ele sobe três casas e SOME aos poucos, e a sombra dele no chão se apaga junto.
 */
import { caixa, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import { naTela, uniaoDe, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, PISO_DE_AMEIXA, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { texturaDaChapaEmPe, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { LUZ_EM_PE, silhuetaDoCorpo, sombraDoCorpo, type Perfil, type VistoNoCorpo } from '../doCorpoEmPe/corpo'

// ---------- as medidas (px do protótipo, num tubulão em pé de 4 casas; 56 px = 1 casa) ----------

export const LADO_DA_PEGADA = 224
/** O anel tem 3,6 casas de fora a fora, e a parede dele, 0,35 casa. */
export const RAIO_DO_ANEL = 100.8
export const RAIO_DA_ALMA = 81.2
export const RAIO_DO_CORPO = 86
const PORCAS = 24
const RAIO_DAS_PORCAS = 93.5
const RAIO_DA_PORCA = 5.3
const ALTURA_DA_PORCA = 3
const UMA_PORCA = (Math.PI * 2) / PORCAS
/** O anel do pé: de que altura até que altura (px do chão). */
const ANEL_DO_PE = [0, 17] as const
/** As cintas da coluna: onde cada uma começa, a altura e o raio delas. */
const CINTAS = [119, 222] as const
const ALTURA_DA_CINTA = 18
const RAIO_DA_CINTA = 92.4
/** O corpo continua para lá do teto: o bastante para ele acabar só depois de sumido. */
const PASSA_DO_TETO = 380
/**
 * Onde a coluna começa a sumir e onde já não se vê nada (px da tela, a partir do meio da pegada). Ela é cheia até acima do
 * lombo de um tubulão deitado que entre nela: senão a ponta dele apareceria por dentro.
 */
const COMECA_A_SUMIR = -146
const SUMIU = -276
/** Os pés: até onde vão, a meia largura e a grossura da chapa. */
const PONTA_DO_PE = 111.4
const MEIO_PE = 21
const GROSSURA_DO_PE = 5

export type VersaoDoTubulaoVertical = 'fechado' | 'aberto' | 'comEscada'

/** O que todas as partes precisam saber. */
export interface Prumada {
  readonly versao: VersaoDoTubulaoVertical
  /** Escala do desenho (1 = 4 casas) e a dos detalhes. */
  readonly k: number
  readonly kd: number
  readonly corpo: TonsDoMetal
  readonly cinta: TonsDoMetal
  readonly porca: TonsDoMetal
  readonly matCorpo: MaterialDaPeca
  readonly matCinta: MaterialDaPeca
  readonly semente: number
  readonly quartos: number
}

export function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]) => [r * k, z * k] as const)
}

// ---------- o teto ----------

/** A peça some aos poucos para cima, e escurece um pouco antes: o teto não tem luz. A que já sumiu inteira fica de fora. */
export function sumindoNoTeto(peca: PecaNaVista, k: number): PecaNaVista[] {
  const { textura } = peca.o
  const { b, d } = peca.forma
  if (b[3] <= SUMIU * k) return []
  const some: PecaNaVista = {
    ...peca,
    forma: { b: [b[0], Math.max(b[1], SUMIU * k), b[2], b[3]], d },
    o: {
      ...peca.o,
      textura: (u, v, x, y, p, s, escala) => {
        if (textura !== undefined) textura(u, v, x, y, p, s, escala)
        const quanto = degrau(COMECA_A_SUMIR * k, SUMIU * k, y)
        if (quanto <= 0) return
        puxar(s, PISO_DE_AMEIXA, quanto * 0.4)
        s[5] *= 1 - quanto
      },
    },
  }
  return [some]
}

/** `a` sem o que `tapa` cobre. Um fio da beira fica por baixo, para as duas peças se encontrarem sem vão. */
function semOQueTapa(a: Forma, tapa: Forma): Forma {
  return { b: a.b, d: (x, y) => Math.max(a.d(x, y), -(tapa.d(x, y) + 1.2)) }
}

// ---------- os anéis de cobre ----------

/** O polígono que abraça os pontos. */
function contornoConvexo(pontos: readonly Ponto[]): Ponto[] {
  const emOrdem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const meioContorno = (lista: readonly Ponto[]): Ponto[] => {
    const c: Ponto[] = []
    for (const p of lista) {
      while (c.length > 1) {
        const [a, b] = [c[c.length - 2], c[c.length - 1]]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        c.pop()
      }
      c.push(p)
    }
    return c.slice(0, -1)
  }
  return [...meioContorno(emOrdem), ...meioContorno([...emOrdem].reverse())]
}

/**
 * Uma porca de ferro: a face de frente e os lados dela. `u` e `v` = os dois lados da face na tela (px por px);
 * `sai` = quanto ela sobressai, na tela; `direta` = a luz que bate na face.
 */
function porca(q: Prumada, x: number, y: number, i: number, u: Ponto, v: Ponto, sai: Ponto, direta: number): PecaNaVista {
  const raio = RAIO_DA_PORCA * q.k
  const torcao = ruido(i * 2.7, 6.1) * 2
  const [fx, fy] = [x + sai[0], y + sai[1]]
  const sextavado = (cx: number, cy: number): Ponto[] =>
    Array.from({ length: 6 }, (_, j): Ponto => {
      const [a, b] = [Math.cos(torcao + (j * Math.PI) / 3) * raio, Math.sin(torcao + (j * Math.PI) / 3) * raio]
      return [cx + u[0] * a + v[0] * b, cy + u[1] * a + v[1] * b]
    })
  const face = poligono(sextavado(fx, fy))
  const rasa = sai[0] === 0 && sai[1] === 0
  return {
    forma: rasa ? face : poligono(contornoConvexo([...sextavado(x, y), ...sextavado(fx, fy)])),
    mat: q.matCorpo,
    o: {
      // Na porca vista quase de lado o chanfro viraria risco.
      bisel: rasa ? 1.7 * q.kd : u[0] < 0.7 ? 0 : 1.2 * q.kd,
      contorno: 0.36,
      metal: 0,
      semente: 65200 + i,
      projeta: { dist: 2.2 * q.k, forca: 0.36, suave: 0.8 },
      textura: (_u, _v, X, Y, _p, s) => {
        pintarTom(q.porca, face.d(X, Y) < 0 ? direta - (X - fx + (Y - fy)) * (0.035 / q.k) : direta - 0.46 - (X - x) * (0.03 / q.k), s)
        assentar(s)
      },
    },
  }
}

/** As porcas deitadas em volta de um anel, na altura `z`. Na 3/4, só as que a coluna não tapa. */
function porcasDoAnel(q: Prumada, z: number, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  return Array.from({ length: PORCAS }, (_, i): number => (i + 0.5) * UMA_PORCA - Math.PI).flatMap((ang, i): PecaNaVista[] => {
    const [x, y] = [Math.sin(ang) * RAIO_DAS_PORCAS * k, Math.cos(ang) * RAIO_DAS_PORCAS * k - olhar * z * k]
    if (olhar === 1 && Math.abs(x) < RAIO_DO_CORPO * k && Math.cos(ang) < 0) return []
    const inteira = porca(q, x, y, i, [1, 0], [0, 1], [0, -olhar * ALTURA_DA_PORCA * k], 0.44)
    if (olhar === 0 || Math.cos(ang) > 0) return [inteira]
    const f = inteira.forma
    return [{ ...inteira, forma: { b: f.b, d: (X, Y) => Math.max(f.d(X, Y), RAIO_DO_CORPO * k - Math.abs(X)) } }]
  })
}

/** As porcas em pé na volta de uma cinta, com o meio na altura `z`: cada uma virada para o seu lado. */
function porcasDaCinta(q: Prumada, z: number, i0: number): PecaNaVista[] {
  const { k } = q
  return Array.from({ length: 10 }, (_, i): PecaNaVista => {
    const ang = (i - 4.5) * UMA_PORCA
    const [sen, cos] = [Math.sin(ang), Math.cos(ang)]
    const [x, y] = [sen * RAIO_DA_CINTA * k, (cos * RAIO_DA_CINTA - z) * k]
    const direta = 0.22 + 0.7 * (sen * LUZ_EM_PE[1][0] + cos * LUZ_EM_PE[1][1])
    return porca(q, x, y, i0 + i, [cos, -sen], [0, -1], [sen * 2.6 * k, cos * 2.6 * k], direta)
  })
}

/** O anel que coroa o cano, visto de cima: é nele que a tampa é aparafusada. */
export function anelDeCima(q: Prumada): PecaNaVista[] {
  const perfil = escalado([[99.4, 150], [RAIO_DO_ANEL, 152], [RAIO_DO_ANEL, 165.4], [98.4, 168], [RAIO_DA_ALMA, 168]], q.k)
  const anel: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, 0, 0, 0),
    mat: q.matCinta,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 65000,
      projeta: { dist: 5 * q.k, forca: 0.3, suave: 2 * q.k },
      textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar: 0, tons: q.cinta, k: q.k, semente: 65000 + q.semente, gomos: 4 }),
    },
  }
  return [anel, ...porcasDoAnel(q, 168, 0)]
}

/** O anel do pé, na 3/4. O que a coluna tapa fica de fora: perto do teto ela é transparente, e o pé apareceria por trás. */
export function anelDoPe(q: Prumada): PecaNaVista[] {
  const [z0, z1] = ANEL_DO_PE
  const perfil = escalado([[RAIO_DO_ANEL, z0], [RAIO_DO_ANEL, z1 - 1.6], [99, z1], [RAIO_DO_CORPO - 2, z1]], q.k)
  return [
    {
      forma: semOQueTapa(silhuetaDoCorpo(perfil, 0, 0, 1), silhuetaDoCorpo(colunaDe(z1, PASSA_DO_TETO, q.k), 0, 0, 1)),
      mat: q.matCinta,
      o: {
        bisel: 0,
        contorno: 0.34,
        metal: 0,
        semente: 65010,
        textura: texturaDoAnel({
          perfil,
          cx: 0,
          cy: 0,
          olhar: 1,
          tons: q.cinta,
          k: q.k,
          semente: 65010 + q.semente,
          gomos: 4,
          sombra: (v) => 0.5 * degrau(90 * q.k, 86 * q.k, v.r),
        }),
      },
    },
    ...porcasDoAnel(q, z1, 1),
  ]
}

/** A cinta de cobre que abraça a coluna a partir da altura `z`. */
function perfilDaCinta(z: number, k: number): Perfil {
  const alto = z + ALTURA_DA_CINTA
  return escalado([[RAIO_DO_CORPO, z], [RAIO_DA_CINTA - 1.2, z], [RAIO_DA_CINTA, z + 1.6], [RAIO_DA_CINTA, alto - 1.6], [RAIO_DA_CINTA - 1.4, alto], [RAIO_DO_CORPO, alto]], k)
}

function colunaDe(z: number, ate: number, k: number): Perfil {
  return escalado([[RAIO_DO_CORPO, z], [RAIO_DO_CORPO, ate]], k)
}

/** As cintas, com as porcas: numa a coluna inteira está à vista, a outra já some no teto. */
export function cinta(q: Prumada, qual: 0 | 1): PecaNaVista[] {
  const { k } = q
  const z = CINTAS[qual]
  const perfil = perfilDaCinta(z, k)
  return [
    {
      forma: semOQueTapa(silhuetaDoCorpo(perfil, 0, 0, 1), silhuetaDoCorpo(colunaDe(z + ALTURA_DA_CINTA, PASSA_DO_TETO, k), 0, 0, 1)),
      mat: q.matCinta,
      o: {
        bisel: 0,
        contorno: 0.34,
        metal: 0,
        semente: 65020 + qual,
        textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar: 1, tons: q.cinta, k, semente: 65020 + qual + q.semente, gomos: 4 }),
      },
    },
    ...porcasDaCinta(q, z + ALTURA_DA_CINTA / 2, 60 + qual * 10),
  ]
}

// ---------- o corpo (só na 3/4: de cima o anel tapa a parede) ----------

/** A sombra de uma cinta na chapa logo embaixo dela: mais comprida do lado de lá da luz. */
function sombraDaCinta(v: VistoNoCorpo, z: number, k: number): number {
  if (v.z < z - 18 * k) return 0
  const alcance = (7 + 7 * degrau(-0.6, 0.8, v.ux)) * k
  return 0.8 * degrau(z - alcance, z - alcance * 0.35, v.z)
}

/**
 * Os três pedaços da coluna: do pé à primeira cinta, dali à segunda, e o que passa do teto. `porCima` = o que a
 * escotilha faz na chapa em volta dela (só no de baixo).
 */
export function corpo(q: Prumada, qual: 0 | 1 | 2, porCima?: (v: VistoNoCorpo, s: Float32Array) => void): PecaNaVista {
  const { k } = q
  const de = qual === 0 ? 2 : CINTAS[qual - 1] + ALTURA_DA_CINTA
  const ate = qual === 2 ? PASSA_DO_TETO : CINTAS[qual]
  const perfil = colunaDe(de, ate, k)
  // O anel do pé fica na frente da chapa: ela só aparece dali para cima.
  const inteira = silhuetaDoCorpo(qual === 0 ? colunaDe(ANEL_DO_PE[1], ate, k) : perfil, 0, 0, 1)
  return {
    forma: qual === 2 ? inteira : semOQueTapa(inteira, silhuetaDoCorpo(perfilDaCinta(ate, k), 0, 0, 1)),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: 65100 + qual,
      projeta: qual === 0 ? undefined : { dist: 2.4 * k, forca: 0.3, suave: 1.2 * k },
      textura: texturaDaChapaEmPe({
        perfil,
        cx: 0,
        cy: 0,
        olhar: 1,
        tons: q.corpo,
        // A emenda do pedaço de baixo fica atrás do anel do pé: ela só manda a costura dele para a esquerda, longe da escotilha.
        emendas: qual === 0 ? [(8 - de) * k] : [],
        topo: (ate - de) * k,
        raio: RAIO_DO_CORPO * k,
        k,
        semente: 65100 + qual * 7 + q.semente,
        remendo: qual === 0 ? { ang: 0.76, s: (87 - de) * k, meiaVolta: 12 * k, meiaAltura: 10.5 * k } : undefined,
        sombra: qual === 2 ? undefined : (v) => sombraDaCinta(v, ate * k, k),
        porCima: porCima === undefined ? undefined : (v, _luz, s) => porCima(v, s),
      }),
    },
  }
}

// ---------- os pés ----------

/** Os quatro pés em cruz: chapas soldadas no chão que saem de baixo do anel, com dois chumbadores cada uma. */
export function pes(q: Prumada, olhar: Olhar): { atras: PecaNaVista[]; frente: PecaNaVista[] } {
  const { k } = q
  const atras: PecaNaVista[] = []
  const frente: PecaNaVista[] = []
  for (let i = 0; i < 4; i += 1) {
    const [dx, dy] = naTela(i, 0, 1)
    // Na 3/4 a coluna tapa o pé de trás inteiro.
    if (olhar === 1 && dy < 0) continue
    const [longe, perto] = [PONTA_DO_PE * k, 84 * k]
    const meio = MEIO_PE * k
    const [x0, x1] = dx === 0 ? [-meio, meio] : [Math.min(dx * longe, dx * perto), Math.max(dx * longe, dx * perto)]
    const [y0, y1] = dy === 0 ? [-meio, meio] : [Math.min(dy * longe, dy * perto), Math.max(dy * longe, dy * perto)]
    const sobe = olhar * GROSSURA_DO_PE * k
    const alto = caixa(x0, y0 - sobe, x1, y1 - sobe, 3.4 * k)
    const inteira = olhar === 0 ? alto : uniaoDe([caixa(x0, y0 - sobe, x1, y1, 3.4 * k), alto])
    const chapa: PecaNaVista = {
      // O pé da frente é posto depois do anel: só aparece o que sai de baixo dele.
      forma: olhar === 1 && dy > 0 ? menos(inteira, elipse(0, -sobe, RAIO_DO_ANEL * k, RAIO_DO_ANEL * k)) : inteira,
      mat: q.matCorpo,
      o: {
        bisel: 1.8 * q.kd,
        contorno: 0.34,
        metal: 0,
        semente: 65300 + i,
        textura: (_u, _v, X, Y, peca, s) => {
          const naFace = alto.d(X, Y) < 0
          const direta = naFace ? 0.5 - (X * 0.6 + Y * 0.5) * (0.0016 / k) : 0.02
          pintarTom(q.corpo, direta, s)
          const mancha = ruido(X * 0.07 + peca.su, Y * 0.07)
          // A solda: a ferrugem nasce na beira que encosta no chão e na que entra por baixo do anel.
          const r = Math.sqrt(X * X + (Y + sobe) * (Y + sobe))
          const daBeira = Math.min(-alto.d(X, Y), Math.max(0, r - RAIO_DO_ANEL * k))
          const velha = 0.58 * (1 - degrau(0.1, 1, daBeira / ((1.2 + 4 * degrau(-0.1, 0.4, mancha)) * k)))
          enferrujar(s, velha, 0.45 + mancha, direta)
          clarear(s, 1 + mancha * 0.2)
          assentar(s)
        },
      },
    }
    const chumbadores = [-1, 1].map((lado, j): PecaNaVista => {
      const [l, de] = [RAIO_DO_ANEL * k + 5.4 * k, lado * 12.6 * k]
      return menor(porca(q, dx * l + dy * de, dy * l + dx * de - sobe, 40 + i * 2 + j, [1, 0], [0, 1], [0, -olhar * ALTURA_DA_PORCA * k], 0.44))
    })
    const grupo = dy > 0 ? frente : atras
    grupo.push(chapa, ...chumbadores)
  }
  return { atras, frente }
}

/** O chumbador do pé é a porca do anel, só com a sombra mais curta. */
function menor(p: PecaNaVista): PecaNaVista {
  return { ...p, o: { ...p.o, projeta: p.o.projeta === undefined ? undefined : { ...p.o.projeta, dist: p.o.projeta.dist * 0.7 } } }
}

// ---------- as sombras ----------

/** Até que altura a sombra da coluna é cheia, e como ela se apaga dali para o teto. */
const SOMBRA_QUE_SOME = [[74, 0.34], [104, 0.27], [132, 0.19], [160, 0.1]] as const

export function sombrasDaPrumada(q: Prumada): Sombra[] {
  const { k } = q
  // A altura do pé já entra na forma (`z: 0`): uma sombra com altura ergueria na 3/4 o que está por cima dela.
  const anda = GROSSURA_DO_PE * k
  const osPes = [0, 1, 2, 3].map((i): Sombra => {
    const [dx, dy] = naTela(i, 0, 1)
    const [longe, meio] = [PONTA_DO_PE * k, MEIO_PE * k]
    const [x0, x1] = dx === 0 ? [-meio, meio] : [Math.min(0, dx * longe), Math.max(0, dx * longe)]
    const [y0, y1] = dy === 0 ? [-meio, meio] : [Math.min(0, dy * longe), Math.max(0, dy * longe)]
    return { forma: caixa(x0, y0, x1 + SOMBRA_X * anda, y1 + SOMBRA_Y * anda, 3 * k), z: 0, suave: 2.4 * k, forca: 0.5 }
  })
  return [
    ...SOMBRA_QUE_SOME.map(([z, forca]) => sombraDoCorpo(0, 0, RAIO_DO_CORPO * k, [RAIO_DO_CORPO * k, z * k], 8 * k, forca)),
    sombraDoCorpo(0, 0, (RAIO_DO_ANEL + 1) * k, [(RAIO_DO_ANEL + 1) * k, ANEL_DO_PE[1] * k], 4 * k, 0.5),
    ...osPes,
  ]
}

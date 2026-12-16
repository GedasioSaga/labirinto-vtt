import { css, misturar, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { ateAElipse, contornos, fundir, lerCampo, LUZ_X, LUZ_Y, ondular, pintarLuas, sorteio, tracar, type Campo, type Ponto } from './_beiraMole'

/**
 * Cristal de composto seco: a crosta que um líquido químico deixa quando seca
 * na beira de uma poça ou embaixo de um vazamento. Uma placa esbranquiçada de
 * sal, rachada, que tinge o piso de roxo em volta, e dela brotam, de um ou dois
 * núcleos, de 5 a 9 lâminas chatas, roxo-leitosas, abertas em leque (as 2 ou 3
 * grandes mais em pé, as miúdas deitadas na volta, e 3 ou 4 miúdas espalhadas
 * pela beira do sal, deitadas em rumos diferentes): nenhuma passa de 0,35 casa
 * de comprido nem se levanta mais que uns 0,15 casa na vista de 3/4. É crosta,
 * não drusa. Fosco como sal: as duas facetas de cada lâmina quase não mudam de
 * tom, nada chega ao branco e nada brilha, e o sal da crosta cobre o pé delas e
 * passa uns 0,1 casa além da ponta de cada uma. O que a separa dos cristais de
 * caverna (prismas em pé que acendem) é a forma de placa deitada, o sal e o
 * fosco: não acende.
 *
 * As lâminas são placas em 3D, vistas de cima e um pouco de frente (o chão das
 * pedras): cada face toma o tom pela direção para onde olha. O giro gira o
 * leque; a luz não gira.
 */

/** As lâminas: do roxo-leitoso da sombra ao lilás claro da face que pega a luz. */
const LAMINA_ESCURA: Rgb = [125, 99, 144]
const LAMINA_MEIA: Rgb = [160, 140, 176]
const LAMINA_CLARA: Rgb = [203, 188, 214]
/** O contorno da lâmina: a cor dela escurecida, nunca preto nem violeta forte. */
const LAMINA_CONTORNO: Rgb = [82, 68, 94]
/**
 * A crosta de sal: cinza-lilás sujo (#bdb3bd). O cinza médio de antes (#948d98) lia como poça de cimento na mesa e o
 * branco de depois (#d6ccd8) como mancha branca, maior que as lâminas; o escuro é só a espessura da beira, na sombra.
 */
const SAL_ESCURO: Rgb = [146, 136, 150]
const SAL: Rgb = [189, 179, 189]
const SAL_CLARO: Rgb = [204, 195, 205]
/** A mancha que o composto deixou no piso em volta da crosta (pouca cor: violeta forte parecia tinta). */
const MANCHA: Rgb = [54, 42, 62]
/** O fundo das rachaduras: um lilás acinzentado, só um pouco abaixo do sal (risco escuro saía como linha solta). */
const RACHA: Rgb = [158, 146, 166]

/** O chão visto de cima e um pouco de frente (o das pedras e dos cristais). */
const ACHATA = 0.55
/** O meio do leque no chão (y do chão, antes de achatar): a crosta fica um nada acima do ponto posto no mapa. */
const MEIO_Y = -0.12
/** O raio em que os pés de um núcleo se espalham, no chão: as lâminas brotam juntas, de um ponto só. */
const RAIO_DOS_PES = 0.022
/** A distância do segundo núcleo (quando há) ao primeiro: um broto menor ao lado, no mesmo sal. */
const SEGUNDO_NUCLEO = 0.085
/** A altura do alto da crosta, onde as lâminas nascem. */
const ALTURA_DA_CROSTA = 0.012
/**
 * O comprido das lâminas, em unidades (1 unidade = o tamanho do carimbo: 1,93 casa no tamanho natural da folha,
 * 0,87 casa no meio do mapa). As 2 ou 3 grandes de 0,145 a 0,17 unidade (0,28 a 0,33 casa na folha: a maior nunca
 * passa de 0,35); as miúdas do miolo de 0,052 (0,1 casa) a 0,1.
 */
const GRANDE = { menor: 0.145, maior: 0.17 } as const
const MIUDA = { menor: 0.052, maior: 0.1 } as const
/**
 * As miúdas da BEIRA do sal (terceira crítica de 15/12: só as grandes do miolo se viam, e o tufo lia como broche de
 * duas pontas numa bolacha): 2 a 4, de 0,12 a 0,15 casa (0,06 a 0,078 unidade), com o pé a `raio` do raio da placa,
 * espalhadas pela frente e pelos lados (atrás, as grandes em pé as cobririam), deitadas quase rentes em rumos
 * sorteados, mais para fora (a ponta passa do sal e lê sobre o piso). Com as 2 ou 3 grandes, nenhuma semente fica com
 * menos de 4 lâminas à vista. Quarta crítica (16/12): na MESA, duas sementes ainda mostravam 1 lâmina só (a miúda de
 * 0,12 casa vira 3 px e o lilás claro dela some no sal). Agora são 3 ou 4 sempre, de 0,16 a 0,2 casa (0,085 a 0,105
 * unidade, abaixo das grandes e dos 0,35), com o pé na beira do sal e um contorno mais firme, para cada uma ler solta.
 */
const DA_BEIRA = { menor: 0.085, maior: 0.105, larga: 1.35, raio: 1.02, deita: 1.15, deitaSobra: 0.2, desvio: 1.2, arco: [-0.2, 1.2] } as const
/** O contorno da miúda da beira: mais firme que o das do miolo, para ela não se fundir no sal da crosta na mesa. */
const CONTORNO_DA_BEIRA = { alfa: 0.9, largura: 0.011 } as const
/** Até que fração do comprido o sal sobe pela lâmina (na tela) e a acompanha no chão: na miúda da beira, pouco, para a ponta sair sobre o piso. */
const SAL_NA_LAMINA = { doMiolo: 0.26, daBeira: 0.12 } as const
const SAL_ATE_NA_BEIRA = 0.3
/** A largura da lâmina, em frações do comprido: estreita, para acabar em ponta. */
const LARGURA = { menor: 0.34, sobra: 0.14 } as const
/**
 * O quanto as lâminas deitam (radianos a partir do em pé). As grandes ficam mais em pé (de 0,94 a 1,08: a mais alta
 * sobe ~0,105 unidade na 3/4, ~0,09 casa no meio do mapa), as miúdas da volta deitam quase rentes ao sal.
 */
const DEITA = { grande: 0.94, grandeSobra: 0.14, miuda: 1.16, miudaSobra: 0.3 } as const
/** O quanto o sal passa dos lados do pé de cada lâmina: a crosta é base do tufo, não poça em volta dele. */
const SAL_ALEM = 0.018
/** Até que fração do comprido (no chão) o sal acompanha cada lâmina: só o pé; a ponta sai do sal. */
const SAL_ATE = 0.55
const ANGULO_DE_OURO = 2.39996

type V3 = readonly [number, number, number]
type Ponto2 = readonly [number, number]

function normalizar(v: V3): V3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

function escalar(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function cruzar(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

/** p + a·ka + b·kb + c·kc. */
function andar(p: V3, a: V3, ka: number, b: V3, kb: number, c: V3, kc: number): V3 {
  return [p[0] + a[0] * ka + b[0] * kb + c[0] * kc, p[1] + a[1] * ka + b[1] * kb + c[1] * kc, p[2] + a[2] * ka + b[2] * kb + c[2] * kc]
}

/** Luz em 3D (x à direita, y para a frente no chão, z para cima): de cima à esquerda e do alto, a das pedras. */
const LUZ_3D = normalizar([-0.5, -0.55, 0.67])
/** A direção de quem vê: o ponto que anda nela não sai do lugar na tela (y x 0,55 - z). */
const OLHO = normalizar([0, 1, ACHATA])

function naTela(p: V3): Ponto2 {
  return [p[0], p[1] * ACHATA - p[2]]
}

function poligono(g: CanvasRenderingContext2D, pontos: readonly Ponto2[]): void {
  g.moveTo(pontos[0][0], pontos[0][1])
  for (let k = 1; k < pontos.length; k += 1) g.lineTo(pontos[k][0], pontos[k][1])
  g.closePath()
}

/** O tom de uma face pelo quanto ela olha para a luz: a de frente para o céu clareia, a de frente para quem vê escurece. */
function tomDaFace(luz: number): Rgb {
  // Fosco: a luz anda pouco de uma face para a outra, e nenhuma chega ao branco.
  const t = Math.min(0.9, Math.max(0, 0.25 + (luz + 0.2) * 0.55))
  return t < 0.45 ? misturar(LAMINA_ESCURA, LAMINA_MEIA, t / 0.45) : misturar(LAMINA_MEIA, LAMINA_CLARA, (t - 0.45) / 0.55)
}

interface Lamina {
  /** O pé, no alto da crosta. */
  readonly pe: V3
  /** Para onde ela cresce, a largura e a face que olha para quem vê (os três unitários). */
  readonly eixo: V3
  readonly largo: V3
  readonly face: V3
  readonly comprido: number
  readonly largura: number
  readonly grossura: number
  /** O desvio da ponta de cinzel, em meias larguras. */
  readonly ponta: number
  /** A ponta partida: um dente no lugar do cinzel (a lâmina que lascou ao secar). */
  readonly quebrada: boolean
  /** A miúda da beira do sal: o sal sobe menos por ela e não a acompanha tanto no chão (senão o sal a apagava). */
  readonly daBeira: boolean
}

/**
 * O feitio da lâmina, em frações do comprido (ao longo do eixo) e da largura:
 * o pé afunda um pouco na crosta, os ombros ficam em alturas diferentes e a
 * ponta é um cinzel torto (o índice 2 é a ponta, trocada pelo desvio).
 */
const FEITIO: readonly Ponto2[] = [
  [-0.08, -0.4],
  [0.62, -0.5],
  [1, -0.04],
  [0.78, 0.46],
  [-0.08, 0.4],
]

/** Os núcleos de onde as lâminas brotam: um, ou um e um broto menor ao lado (no chão, antes de achatar). */
function nucleosDoTufo(giro: number, s: number, meioX: number): readonly Ponto2[] {
  const primeiro: Ponto2 = [meioX, MEIO_Y]
  if (sorteio(s, 3) < 0.45) return [primeiro]
  const rumo = giro + 2.3 + sorteio(s, 4) * 1.4
  return [primeiro, [meioX + Math.cos(rumo) * SEGUNDO_NUCLEO, MEIO_Y + Math.sin(rumo) * SEGUNDO_NUCLEO]]
}

/** Uma lâmina com o pé em `pe` (no chão e na altura), crescendo no `rumo` com a `inclina` do prumo; `k` escolhe os sorteios. */
function criarLamina(pe: V3, rumo: number, inclina: number, comprido: number, s: number, k: number, daBeira: boolean): Lamina {
  const eixo: V3 = [Math.sin(inclina) * Math.cos(rumo), Math.sin(inclina) * Math.sin(rumo), Math.cos(inclina)]
  const deitado = cruzar(eixo, [0, 0, 1])
  const h = Math.hypot(deitado[0], deitado[1], deitado[2]) > 0.05 ? normalizar(deitado) : ([-Math.sin(rumo), Math.cos(rumo), 0] as V3)
  // A placa torce no próprio eixo: é isso que mostra ora a face larga, ora a beira.
  const torce = (sorteio(s, 60 + k) - 0.5) * 1.1
  const largo = normalizar(andar([0, 0, 0], h, Math.cos(torce), cruzar(eixo, h), Math.sin(torce), h, 0))
  let face = normalizar(cruzar(eixo, largo))
  if (escalar(face, OLHO) < 0) face = [-face[0], -face[1], -face[2]]
  // A miúda da beira é mais larga: fina como as do miolo, na mesa ela virava um risco.
  const largura = comprido * (LARGURA.menor + LARGURA.sobra * sorteio(s, 70 + k)) * (daBeira ? DA_BEIRA.larga : 1)
  return {
    pe,
    eixo,
    largo,
    face,
    comprido,
    largura,
    grossura: Math.max(0.009, largura * 0.2),
    ponta: (sorteio(s, 80 + k) - 0.5) * 1.3,
    quebrada: k > 0 && sorteio(s, 85 + k) < 0.35,
    daBeira,
  }
}

/**
 * As miúdas da beira do sal: o pé na beira da placa principal, espalhadas pelo arco da frente e dos lados, cada uma
 * deitada para um rumo sorteado (para fora, de lado ou de volta para o miolo).
 */
function laminasDaBeira(s: number, meioX: number, grandes: number): Lamina[] {
  // 3 ou 4 sempre (uma grande pode ficar atrás da outra, e o tufo nunca mostra menos de 4); com só 2 grandes, 4.
  const quantas = grandes >= 3 ? 3 + Math.floor(sorteio(s, 5) * 1.99) : 4
  // O raio da placa principal, o mesmo de `campoDaCrosta` (na tela; o y do chão desfaz o achatado).
  const raio = 0.12 + sorteio(s, 90) * 0.015
  const [de, ate] = DA_BEIRA.arco
  const inicio = sorteio(s, 600)
  return Array.from({ length: quantas }, (_, j) => {
    // Sorteios próprios (os de 10 a 90 são das do miolo; os de 200 a 520, dos grumos).
    const k = 700 + j
    const onde = (de + ((ate - de) * (j + 0.25 + 0.5 * inicio)) / quantas + (sorteio(s, 610 + j) - 0.5) * 0.12) * Math.PI
    const pe: V3 = [meioX + Math.cos(onde) * raio * DA_BEIRA.raio, MEIO_Y + ((Math.sin(onde) * raio * 0.5) / ACHATA) * DA_BEIRA.raio, ALTURA_DA_CROSTA * 0.5]
    // Mais para fora que para dentro: a ponta passa da beira do sal e lê sobre o piso.
    const rumo = onde + (sorteio(s, 620 + j) - 0.5) * DA_BEIRA.desvio
    const inclina = DA_BEIRA.deita + DA_BEIRA.deitaSobra * sorteio(s, 630 + j)
    const comprido = DA_BEIRA.menor + (DA_BEIRA.maior - DA_BEIRA.menor) * sorteio(s, 640 + j)
    return criarLamina(pe, rumo, inclina, comprido, s, k, true)
  })
}

function montarLaminas(giro: number, s: number, meioX: number): Lamina[] {
  const quantas = 5 + Math.floor(sorteio(s, 1) * 4.99)
  const grandes = quantas >= 7 ? 3 : 2
  const daBeira = laminasDaBeira(s, meioX, grandes)
  // As do miolo completam a conta de 5 a 9 (as da beira já entram nela).
  const doMiolo = Math.max(grandes, quantas - daBeira.length)
  const nucleos = nucleosDoTufo(giro, s, meioX)
  const laminas: Lamina[] = [...daBeira]
  for (let k = 0; k < doMiolo; k += 1) {
    const grande = k < grandes
    // O broto do lado leva uma miúda em cada três; o resto brota do núcleo principal.
    const nucleo = nucleos.length > 1 && !grande && k % 3 === 0 ? nucleos[1] : nucleos[0]
    // As grandes abrem em leque largo (um terço de volta entre elas); as miúdas giram no ângulo de ouro, sem fila.
    const a = grande ? giro + k * 2.1 + (sorteio(s, 20 + k) - 0.5) * 0.6 : giro + 0.6 + k * ANGULO_DE_OURO + (sorteio(s, 20 + k) - 0.5) * 0.7
    const r = RAIO_DOS_PES * (0.3 + 0.7 * sorteio(s, 10 + k))
    const comprido = grande
      ? GRANDE.menor + (GRANDE.maior - GRANDE.menor) * sorteio(s, 30 + k)
      : MIUDA.menor + (MIUDA.maior - MIUDA.menor) * sorteio(s, 30 + k)
    // As grandes mais em pé, as miúdas da volta deitadas: crosta que nasceu ali, não cacos caídos.
    const inclina = grande ? DEITA.grande + DEITA.grandeSobra * sorteio(s, 40 + k) : DEITA.miuda + DEITA.miudaSobra * sorteio(s, 40 + k)
    const rumo = a + (sorteio(s, 50 + k) - 0.5) * 0.5
    laminas.push(criarLamina([nucleo[0] + Math.cos(a) * r, nucleo[1] + Math.sin(a) * r, ALTURA_DA_CROSTA], rumo, inclina, comprido, s, k, false))
  }
  return laminas.sort((p, q) => p.pe[1] - q.pe[1])
}

/** Um canto da lâmina em 3D: `u` ao longo do eixo e `v` da largura (frações), `lado` +1 na face da frente, -1 na de trás. */
function canto(l: Lamina, u: number, v: number, lado: number): V3 {
  return andar(l.pe, l.eixo, u * l.comprido, l.largo, v * l.largura, l.face, (lado * l.grossura) / 2)
}

function desenharLamina(g: CanvasRenderingContext2D, l: Lamina): void {
  const cinzel = FEITIO.map(([u, v], k): Ponto2 => (k === 2 ? [u, v + l.ponta * 0.25] : k === 3 ? [u - Math.abs(l.ponta) * 0.1, v] : [u, v]))
  // A partida perde a ponta num dente: a quina sobe torta e o meio afunda.
  const feitio: Ponto2[] = l.quebrada ? [cinzel[0], cinzel[1], [0.88, -0.14], [0.72, 0.1], [0.78, 0.46], cinzel[4]] : cinzel
  const frente = feitio.map(([u, v]) => canto(l, u, v, 1))
  const tras = feitio.map(([u, v]) => canto(l, u, v, -1))
  const meio = canto(l, 0.45, 0, 0)
  const silhueta: Ponto2[][] = [frente.map(naTela)]
  // A beira fina: só os lados que olham para quem vê, pintados antes da face (ficam atrás dela).
  for (let k = 0; k < feitio.length - 1; k += 1) {
    const a = frente[k]
    const b = frente[k + 1]
    const ao: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    let fora = normalizar(cruzar(ao, l.face))
    const centro: V3 = [(a[0] + b[0]) / 2 - meio[0], (a[1] + b[1]) / 2 - meio[1], (a[2] + b[2]) / 2 - meio[2]]
    if (escalar(fora, centro) < 0) fora = [-fora[0], -fora[1], -fora[2]]
    if (escalar(fora, OLHO) <= 0.02) continue
    const quadro = [a, b, tras[k + 1], tras[k]].map(naTela)
    silhueta.push(quadro)
    g.fillStyle = css(misturar(tomDaFace(escalar(fora, LUZ_3D)), LAMINA_ESCURA, 0.35))
    g.beginPath()
    poligono(g, quadro)
    g.fill()
  }
  // As duas facetas: a quina do meio levanta, cada metade olha um pouco para o seu lado.
  const quinaPe = naTela(canto(l, -0.08, 0, 1))
  const quinaPonta = naTela(frente[l.quebrada ? 3 : 2])
  const tela = frente.map(naTela)
  const ultimo = tela.length - 1
  const facetas: readonly (readonly [readonly Ponto2[], number])[] = l.quebrada
    ? [
        [[tela[0], tela[1], tela[2], quinaPonta, quinaPe], -1],
        [[quinaPe, quinaPonta, tela[4], tela[ultimo]], 1],
      ]
    : [
        [[tela[0], tela[1], quinaPonta, quinaPe], -1],
        [[quinaPe, quinaPonta, tela[3], tela[ultimo]], 1],
      ]
  // A quina do meio separa as duas facetas: a que olha para a luz (cima/esquerda) fica no lilás claro #cbbcd6, a outra
  // na sombra #7d6390. Sem isso a lâmina lia lavanda chapada na mesa. O quanto cada uma pega de luz só mexe um pouco.
  const luzes = facetas.map(([, lado]) => escalar(normalizar(andar(l.face, l.largo, lado * 0.22, l.face, 0, l.face, 0)), LUZ_3D))
  const clara = luzes[0] >= luzes[1] ? 0 : 1
  facetas.forEach(([pontos], k) => {
    const banho = Math.min(0.25, Math.max(0, 0.55 - luzes[k]) * 0.3)
    g.fillStyle = css(k === clara ? misturar(LAMINA_CLARA, LAMINA_MEIA, banho) : misturar(LAMINA_ESCURA, LAMINA_MEIA, banho * 0.5))
    g.beginPath()
    poligono(g, pontos)
    g.fill()
  })
  // O sal da crosta sobe pelo pé da lâmina e some até um quarto dela (mais alto apagava as facetas).
  const pe = naTela(l.pe)
  const alto = naTela(canto(l, l.daBeira ? SAL_NA_LAMINA.daBeira : SAL_NA_LAMINA.doMiolo, 0, 1))
  const sal = g.createLinearGradient(pe[0], pe[1], alto[0], alto[1])
  sal.addColorStop(0, css(SAL, 0.85))
  sal.addColorStop(0.5, css(SAL, 0.35))
  sal.addColorStop(1, css(SAL, 0))
  g.save()
  g.beginPath()
  for (const p of silhueta) poligono(g, p)
  g.clip()
  // Só a caixa da lâmina: pintar além dela é tempo jogado fora (o recorte esconde, mas a conta é feita).
  const todos = silhueta.flat()
  const [x0, y0] = [Math.min(...todos.map((p) => p[0])), Math.min(...todos.map((p) => p[1]))]
  const [x1, y1] = [Math.max(...todos.map((p) => p[0])), Math.max(...todos.map((p) => p[1]))]
  g.fillStyle = sal
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
  g.restore()
  // O contorno na cor da própria lâmina, escurecida.
  g.strokeStyle = css(LAMINA_CONTORNO, l.daBeira ? CONTORNO_DA_BEIRA.alfa : 0.55)
  g.lineWidth = l.daBeira ? CONTORNO_DA_BEIRA.largura : 0.007
  g.lineJoin = 'round'
  g.beginPath()
  for (const p of silhueta) poligono(g, p)
  g.stroke()
}

/**
 * A crosta: o sal abraça o pé de cada lâmina e o miolo do leque, e escorre num
 * lóbulo para um lado (onde o líquido correu antes de secar). A beira é comida
 * pela secagem.
 */
function campoDaCrosta(laminas: readonly Lamina[], giro: number, s: number, meioX: number): Campo {
  const cy = MEIO_Y * ACHATA
  const escorre = giro + 2.1 + sorteio(s, 93) * 1.5
  // Uma placa em cada núcleo (a do broto menor) e o lóbulo onde o líquido correu: a crosta fica uns 0,36 x 0,18
  // unidade na tela (~0,7 x 0,35 casa na folha), menor que o tufo de lâminas.
  const placas = [
    ...nucleosDoTufo(giro, s, meioX).map(([x, y], k) => ({ x, y: y * ACHATA, r: (k === 0 ? 0.12 : 0.055) + sorteio(s, 90 + k) * 0.015, achata: k === 0 ? 0.5 : ACHATA })),
    { x: meioX + Math.cos(escorre) * 0.1, y: cy + Math.sin(escorre) * 0.1 * ACHATA, r: 0.03 + sorteio(s, 92) * 0.015, achata: ACHATA },
  ]
  // O pé de cada lâmina, visto no chão: o sal só abraça a primeira metade, passando `SAL_ALEM` dos lados.
  const deitadas = laminas.map((l) => ({
    ax: l.pe[0],
    ay: l.pe[1],
    bx: l.pe[0] + l.eixo[0] * l.comprido * (l.daBeira ? SAL_ATE_NA_BEIRA : SAL_ATE),
    by: l.pe[1] + l.eixo[1] * l.comprido * (l.daBeira ? SAL_ATE_NA_BEIRA : SAL_ATE),
    r: l.largura * 0.5 + SAL_ALEM,
  }))
  return (x, y) => {
    let d = Infinity
    for (const p of placas) d = fundir(d, ateAElipse(x, y, p.x, p.y, p.r, p.r * p.achata), 0.045)
    const yc = y / ACHATA
    for (const c of deitadas) {
      const vx = c.bx - c.ax
      const vy = c.by - c.ay
      const t = Math.min(1, Math.max(0, ((x - c.ax) * vx + (yc - c.ay) * vy) / (vx * vx + vy * vy || 1)))
      d = fundir(d, Math.hypot(x - c.ax - vx * t, yc - c.ay - vy * t) - c.r, 0.035)
    }
    // A beira quebradiça: uma onda larga e uma miúda, forte, que come a beira em dentes pequenos (sal que esfarelou).
    return d + ondular(x * 15, y * 26, s + 11) * 0.015 + ondular(x * 48, y * 70, s + 12) * 0.011
  }
}

/** Uma rachadura da crosta: uns poucos trechos tortos a partir de um ponto. */
function rachadura(s: number, i: number, meioX: number): Ponto2[] {
  // Curta e dentro do sal: a rachadura comprida passava da beira do tufo e lia como risco solto.
  const pontos: Ponto2[] = [[meioX + (sorteio(s, 100 + i) - 0.5) * 0.14, MEIO_Y * ACHATA + (sorteio(s, 110 + i) - 0.5) * 0.05]]
  let rumo = sorteio(s, 120 + i) * 6.28
  for (let k = 0; k < 3; k += 1) {
    rumo += (sorteio(s, 130 + i * 7 + k) - 0.5) * 1.2
    const passo = 0.016 + sorteio(s, 140 + i * 7 + k) * 0.016
    const [x, y] = pontos[pontos.length - 1]
    pontos.push([x + Math.cos(rumo) * passo, y + Math.sin(rumo) * passo * ACHATA])
  }
  return pontos
}

function linha(g: CanvasRenderingContext2D, pontos: readonly Ponto2[], dx: number, dy: number): void {
  g.moveTo(pontos[0][0] + dx, pontos[0][1] + dy)
  for (let k = 1; k < pontos.length; k += 1) g.lineTo(pontos[k][0] + dx, pontos[k][1] + dy)
}

function pintarCrosta(g: CanvasRenderingContext2D, laminas: readonly Lamina[], giro: number, s: number, meioX: number): void {
  // Grade fina: a beira miúda e quebradiça some numa grade larga.
  const grade = lerCampo(campoDaCrosta(laminas, giro, s, meioX), -0.5, -0.32, 0.5, 0.18, 0.014)
  // O composto tingiu o piso em volta antes de secar: uma franja estreita, não uma poça.
  for (const [nivel, alfa] of [[0.034, 0.16], [0.016, 0.22]] as const) {
    g.fillStyle = css(MANCHA, alfa)
    // Só a mancha de verdade: as ilhinhas soltas da beira virariam pontinhos no piso.
    tracar(g, contornos(grade, nivel).filter((l) => l.length > 30))
    g.fill()
  }
  // A beira da crosta é a espessura dela, na sombra; por cima, o corpo do sal.
  g.fillStyle = css(SAL_ESCURO, 0.6)
  tracar(g, contornos(grade, 0))
  g.fill()
  const corpo: Ponto[][] = contornos(grade, -0.009)
  g.fillStyle = css(SAL, 0.92)
  tracar(g, corpo)
  g.fill()
  pintarLuas(g, corpo, [
    { dx: -LUZ_X * 0.01, dy: -LUZ_Y * 0.01, cor: css(SAL_ESCURO, 0.55) },
    { dx: LUZ_X * 0.007, dy: LUZ_Y * 0.007, cor: css(SAL_CLARO, 0.75) },
  ])
  pintarGrumos(g, corpo, s)
  // As rachaduras da secagem: um fio pouco mais fundo que o sal, com o lábio claro do lado da luz.
  const rachas = [0, 1, 2].slice(0, 2 + Math.floor(sorteio(s, 99) * 1.99)).map((i) => rachadura(s, i, meioX))
  g.save()
  tracar(g, corpo)
  g.clip()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.strokeStyle = css(SAL_CLARO, 0.6)
  g.lineWidth = 0.004
  g.beginPath()
  for (const r of rachas) linha(g, r, -0.004, -0.005)
  g.stroke()
  g.strokeStyle = css(RACHA, 0.75)
  g.lineWidth = 0.005
  g.beginPath()
  for (const r of rachas) linha(g, r, 0, 0)
  g.stroke()
  g.restore()
}

/** Quantos grumos de sal esfarelado ficam na beira da crosta. */
const GRUMOS = 16

/**
 * Os grumos: lascas miúdas de sal na beira, uns soltos logo fora dela e uns
 * em cima, cada um de tamanho e feitio próprios (sem bolinha repetida). Saem
 * em dois caminhos só (a sombra e o corpo), para não pesar nos comandos.
 */
function pintarGrumos(g: CanvasRenderingContext2D, corpo: readonly (readonly Ponto[])[], s: number): void {
  const beira = corpo.reduce<readonly Ponto[]>((maior, l) => (l.length > maior.length ? l : maior), [])
  if (beira.length < 8) return
  const grumos: Ponto2[][] = []
  for (let i = 0; i < GRUMOS; i += 1) {
    const p = beira[Math.floor(sorteio(s, 200 + i) * beira.length)]
    // Um passo curto da beira, para qualquer lado: a beira esfarelou, não espirrou.
    const passo = sorteio(s, 230 + i) * 0.02
    const cx = p.x + Math.cos(sorteio(s, 260 + i) * 6.28) * passo
    const cy = p.y + Math.sin(sorteio(s, 260 + i) * 6.28) * passo * ACHATA
    const r = 0.004 + sorteio(s, 290 + i) * 0.008
    const lados = 4 + Math.floor(sorteio(s, 320 + i) * 2.99)
    const giro = sorteio(s, 350 + i) * 6.28
    const grumo: Ponto2[] = []
    for (let k = 0; k < lados; k += 1) {
      const a = giro + (k / lados) * 6.28
      const rr = r * (0.6 + 0.6 * sorteio(s, 400 + i * 7 + k))
      grumo.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.7])
    }
    grumos.push(grumo)
  }
  g.fillStyle = css(SAL_ESCURO, 0.7)
  g.beginPath()
  for (const gr of grumos) poligono(g, gr.map(([x, y]): Ponto2 => [x + LUZ_X * 0.004, y + LUZ_Y * 0.004]))
  g.fill()
  g.fillStyle = css(SAL_CLARO, 0.95)
  g.beginPath()
  for (const gr of grumos) poligono(g, gr)
  g.fill()
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const meioX = (sorteio(semente, 2) - 0.5) * 0.06
  const laminas = montarLaminas(giro, semente, meioX)
  pintarCrosta(g, laminas, giro, semente, meioX)
  for (const l of laminas) desenharLamina(g, l)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'cristal-roxo-seco',
  nome: 'Cristal de composto seco',
  tamanho: 12,
  sombra: 'baixa',
  desenhar,
}

export const paleta: readonly Rgb[] = [LAMINA_ESCURA, LAMINA_MEIA, LAMINA_CLARA, LAMINA_CONTORNO, SAL_ESCURO, SAL, SAL_CLARO, MANCHA, RACHA]

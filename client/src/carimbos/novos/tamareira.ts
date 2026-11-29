import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'

/**
 * Tamareira (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Deserto; da
 * família da Palmeira, ao lado da de praia e da de selva). O que a separa das outras duas: o tronco RETO e grosso,
 * todo em ESCAMAS (os tocos das folhas que caíram, em losango, riscados em fileiras desencontradas); a copa de folhas
 * PINADAS DURAS, cinza-esverdeadas (o verde azulado do deserto, sem brilho), com os folíolos finos e espetados, mais
 * em pé que as da selva; a SAIA de folhas secas penduradas debaixo da copa; e os CACHOS DE TÂMARAS, âmbar e
 * castanhos, pendurados no talo laranja logo abaixo do olho da copa. Em algumas sementes, um FILHOTE (a muda que
 * nasce do pé) abre um leque baixo junto do tronco.
 *
 * Cada semente é outra tamareira: a altura (12% para mais ou para menos), a inclinação (até 5 graus), o número de
 * folhas, quantos cachos (dois ou três) e o giro da copa. A luz não gira.
 *
 * A SOMBRA é a `baixa`, como a da Palmeira de selva: a mancha escura do pé, pintada no chão, prende a sombra ao tronco.
 */

const TRONCO: Rgb = [138, 114, 84]
const TRONCO_SOMBRA: Rgb = [98, 80, 60]
const ESCAMA: Rgb = [84, 66, 48]
const ESCAMA_LUZ: Rgb = [164, 140, 104]
const FOLHA_CLARA: Rgb = [146, 164, 120]
const FOLHA_MEDIA: Rgb = [108, 130, 96]
const FOLHA_ESCURA: Rgb = [72, 96, 78]
const NERVURA: Rgb = [176, 178, 132]
const SECA_CLARA: Rgb = [162, 130, 86]
const SECA_ESCURA: Rgb = [116, 90, 60]
const TALO: Rgb = [184, 142, 76]
const TAMARA: Rgb = [156, 94, 52]
const TAMARA_ESCURA: Rgb = [108, 62, 40]
const TAMARA_LUZ: Rgb = [194, 136, 84]
/** A mancha escura do pé, no chão: prende a sombra pousada ao tronco. */
const PE_NO_CHAO: Rgb = [58, 48, 36]

function sorteio(semente: number, i: number): number {
  const s = Math.sin(semente * 127.1 + i * 311.7 + 74.7) * 43758.5453
  return s - Math.floor(s)
}

const LUZ_NO_PLANO = { x: -0.6, y: -0.8 }

function voltadoParaALuz(dx: number, dy: number): number {
  const n = Math.hypot(dx, dy) || 1
  return 0.5 + 0.5 * ((dx * LUZ_NO_PLANO.x + dy * LUZ_NO_PLANO.y) / n)
}

type Ponto = readonly [number, number]

/** A altura de partida do olho da copa, o quanto ela muda por semente e a inclinação máxima do tronco (radianos). */
const ALTURA = 0.76
const MUDA_A_ALTURA = 0.12
const INCLINACAO = 0.09
/** O chão visto de cima e um pouco de frente: o leque das folhas achata assim. */
const ACHATA = 0.6
/** Quantas folhas verdes cada semente tem e quantos folíolos de cada lado da nervura. */
const FOLHAS: readonly number[] = [11, 9, 12, 10, 9, 12, 10, 11]
const FOLIOLOS = 9
/** De cada quantas sementes uma tem o filhote no pé (as de número que deixa este resto). */
const FILHOTE_A_CADA = 3

interface Folha {
  a: number
  comprimento: number
  /** O folíolo mais comprido (no meio da folha). */
  largura: number
  /** Quanto a nervura sobe no meio e quanto a ponta cai. */
  sobe: number
  cai: number
  seca: boolean
}

function noArco(a: Ponto, c: Ponto, b: Ponto, t: number): Ponto {
  const u = 1 - t
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]
}

/** `passos + 1` pontos do arco de `a` a `b` puxado por `c`, de ponta a ponta. */
function pontosDoArco(a: Ponto, c: Ponto, b: Ponto, passos: number): Ponto[] {
  return Array.from({ length: passos + 1 }, (_, k) => noArco(a, c, b, k / passos))
}

/** Em quantos trechos a nervura e o talo do cacho saem: um arco suave de no máximo meia casa, liso no mapa. */
const PASSOS_DA_NERVURA = 10
const PASSOS_DO_TALO = 6
/** A ponta do bico numa junta muito fechada não passa de tantas meias larguras (a escama em V fica em ~1,8). */
const BICO_MAXIMO = 3

function direcao(de: Ponto, para: Ponto): Ponto {
  const n = Math.hypot(para[0] - de[0], para[1] - de[1]) || 1
  return [(para[0] - de[0]) / n, (para[1] - de[1]) / n]
}

/**
 * O risco fino como uma FITA CHEIA (29/11/2026, a tamareira estava lenta): o mesmo traço do `stroke()` de ponta
 * redonda, num subcaminho só de poucos pontos, para encher junto com os outros do mesmo tom num `fill()` só. No mapa
 * sai igual (a fita tem a largura da linha, as juntas em bico e as pontas com meia largura a mais, tudo abaixo de 1 px);
 * na régua de software (`folhaDeCarimbosNovos.test.ts`) o `stroke()` vira um retângulo por trecho mais um disco por
 * junta, e era isso que fazia a nervura e as escamas custarem metade do desenho.
 */
function fita(g: CanvasRenderingContext2D, pontos: readonly Ponto[], largura: number): void {
  const n = pontos.length
  if (n < 2) return
  const meia = largura / 2
  const esquerda: Ponto[] = []
  const direita: Ponto[] = []
  for (let i = 0; i < n; i++) {
    const [x, y] = pontos[i]
    const antes = direcao(pontos[Math.max(0, i - 1)], pontos[Math.max(1, i)])
    const depois = direcao(pontos[Math.min(n - 2, i)], pontos[Math.min(n - 1, i + 1)])
    // A junta em bico: o deslocamento corre pela bissetriz das duas normais, longo o bastante para manter a largura.
    const bx = -antes[1] - depois[1]
    const by = antes[0] + depois[0]
    const nb = Math.hypot(bx, by)
    const [ux, uy] = nb < 1e-9 ? [-antes[1], antes[0]] : [bx / nb, by / nb]
    const cosseno = ux * -antes[1] + uy * antes[0]
    const alcance = meia * Math.min(BICO_MAXIMO, 1 / Math.max(1 / BICO_MAXIMO, cosseno))
    esquerda.push([x + ux * alcance, y + uy * alcance])
    direita.push([x - ux * alcance, y - uy * alcance])
  }
  const saida = direcao(pontos[0], pontos[1])
  const chegada = direcao(pontos[n - 2], pontos[n - 1])
  g.moveTo(pontos[0][0] - saida[0] * meia, pontos[0][1] - saida[1] * meia)
  for (const [x, y] of esquerda) g.lineTo(x, y)
  g.lineTo(pontos[n - 1][0] + chegada[0] * meia, pontos[n - 1][1] + chegada[1] * meia)
  for (let i = n - 1; i >= 0; i--) g.lineTo(direita[i][0], direita[i][1])
  g.closePath()
}

/** Uma folha pinada dura: a nervura em arco e os folíolos finos e espetados dos dois lados, cada lado num caminho só. */
function desenharFolha(g: CanvasRenderingContext2D, olho: Ponto, f: Folha): void {
  const dx = Math.cos(f.a)
  const dy = Math.sin(f.a) * ACHATA
  const base: Ponto = [olho[0] + dx * 0.02, olho[1] + dy * 0.02]
  const curva: Ponto = [olho[0] + dx * f.comprimento * 0.5, olho[1] + dy * f.comprimento * 0.5 - f.sobe]
  const ponta: Ponto = [olho[0] + dx * f.comprimento, olho[1] + dy * f.comprimento + f.cai]
  const tangenteEm = (t: number): Ponto => {
    const q = noArco(base, curva, ponta, Math.min(1, t + 0.02))
    const r = noArco(base, curva, ponta, Math.max(0, t - 0.02))
    const n = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1
    return [(q[0] - r[0]) / n, (q[1] - r[1]) / n]
  }
  const meio = tangenteEm(0.5)
  const [claro, escuro] = f.seca ? [SECA_CLARA, SECA_ESCURA] : Math.sin(f.a) < -0.25 ? [FOLHA_MEDIA, FOLHA_ESCURA] : [FOLHA_CLARA, FOLHA_MEDIA]
  const passo = 0.9 / FOLIOLOS
  for (const lado of [1, -1] as const) {
    g.fillStyle = css(voltadoParaALuz(-meio[1] * lado, meio[0] * lado) > 0.5 ? claro : escuro)
    g.beginPath()
    for (let k = 0; k < FOLIOLOS; k++) {
      const t = 0.12 + (k + 0.5) * passo
      const p = noArco(base, curva, ponta, t)
      const tg = tangenteEm(t)
      // Fino e espetado: o folíolo sai quase reto da nervura, para a frente, e a ponta mal cai.
      const w = f.largura * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.6)
      const meia = passo * f.comprimento * 0.26
      const fx = p[0] + (-tg[1] * lado + tg[0] * 0.62) * w
      const fy = p[1] + (tg[0] * lado + tg[1] * 0.62) * w + w * 0.12
      g.moveTo(p[0] - tg[0] * meia, p[1] - tg[1] * meia)
      g.lineTo(fx, fy)
      g.lineTo(p[0] + tg[0] * meia, p[1] + tg[1] * meia)
      g.closePath()
    }
    g.fill()
  }
  g.fillStyle = css(f.seca ? SECA_ESCURA : NERVURA, f.seca ? 0.9 : 0.75)
  g.beginPath()
  fita(g, pontosDoArco(base, curva, ponta, PASSOS_DA_NERVURA), 0.012)
  g.fill()
}

/** Um cacho de tâmaras: o talo laranja que sai do olho e cai em arco, e as frutinhas amontoadas na ponta. */
function desenharCacho(g: CanvasRenderingContext2D, olho: Ponto, a: number, semente: number, i: number): void {
  const dx = Math.cos(a)
  const fim: Ponto = [olho[0] + dx * 0.1, olho[1] + 0.13 + 0.03 * sorteio(semente, 80 + i)]
  g.fillStyle = css(TALO)
  g.beginPath()
  fita(g, pontosDoArco([olho[0] + dx * 0.02, olho[1] + 0.01], [olho[0] + dx * 0.11, olho[1] + 0.005], fim, PASSOS_DO_TALO), 0.014)
  g.fill()
  // As frutinhas: um monte em gota, a fileira de baixo escura, as de cima âmbar e um ponto de luz em cima de cada
  // (cada cor num caminho só: o desenho no software fica barato).
  for (const escuras of [false, true]) {
    g.fillStyle = css(escuras ? TAMARA_ESCURA : TAMARA)
    g.beginPath()
    for (let k = escuras ? 6 : 0; k < (escuras ? 9 : 6); k++) {
      const linha = Math.floor(k / 3)
      const coluna = (k % 3) - 1
      const x = fim[0] + coluna * (0.024 - linha * 0.004) + (sorteio(semente, 90 + i * 9 + k) - 0.5) * 0.008
      const y = fim[1] + 0.01 + linha * 0.022
      g.moveTo(x + 0.014, y)
      g.ellipse(x, y, 0.014, 0.017, 0, 0, Math.PI * 2)
    }
    g.fill()
  }
  g.fillStyle = css(TAMARA_LUZ, 0.85)
  g.beginPath()
  for (let k = 0; k < 6; k++) {
    const x = fim[0] + ((k % 3) - 1) * 0.024 - 0.005
    const y = fim[1] + 0.004 + Math.floor(k / 3) * 0.022
    g.moveTo(x + 0.006, y)
    g.ellipse(x, y, 0.006, 0.005, 0, 0, Math.PI * 2)
  }
  g.fill()
}

/** O filhote do pé: um leque baixo de quatro folhinhas duras, de um lado do tronco. */
function desenharFilhote(g: CanvasRenderingContext2D, semente: number): void {
  const lado = sorteio(semente, 7) < 0.5 ? -1 : 1
  const pe: Ponto = [lado * 0.1, 0.0]
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + lado * (0.35 + i * 0.42) + (sorteio(semente, 100 + i) - 0.5) * 0.2
    desenharFolha(g, pe, { a, comprimento: 0.16 + 0.04 * sorteio(semente, 104 + i), largura: 0.04, sobe: 0.06, cai: 0.02, seca: false })
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const altura = ALTURA * (1 - MUDA_A_ALTURA + 2 * MUDA_A_ALTURA * sorteio(semente, 2))
  const tomba = (sorteio(semente, 3) - 0.5) * 2 * INCLINACAO
  const olho: Ponto = [Math.sin(tomba) * altura, -Math.cos(tomba) * altura]
  /** O ponto a `t` do tronco (0 no pé, 1 no olho), `lado` para o lado dele. */
  const noTronco = (t: number, lado: number): Ponto => [olho[0] * t + Math.cos(tomba) * lado, olho[1] * t + Math.sin(tomba) * lado]

  // A mancha do pé no chão: a sombra pousada presa ao tronco.
  g.fillStyle = css(PE_NO_CHAO, 0.3)
  g.beginPath()
  g.ellipse(0.03, 0.012, 0.14, 0.048, 0, 0, Math.PI * 2)
  g.fill()

  const comFilhote = semente % FILHOTE_A_CADA === 2
  if (comFilhote) desenharFilhote(g, semente)

  // O tronco: reto e grosso, quase da mesma largura até o alto; a metade da esquerda na luz, a da direita na sombra.
  const [peE, peD, altoE, altoD] = [noTronco(0, -0.058), noTronco(0, 0.06), noTronco(0.95, -0.044), noTronco(0.95, 0.044)]
  const altoM = noTronco(0.95, 0)
  g.fillStyle = css(TRONCO)
  g.beginPath()
  g.moveTo(peE[0], peE[1] + 0.012)
  g.lineTo(altoE[0], altoE[1])
  g.lineTo(altoM[0], altoM[1])
  g.lineTo(0, 0.02)
  g.closePath()
  g.fill()
  g.fillStyle = css(TRONCO_SOMBRA)
  g.beginPath()
  g.moveTo(0, 0.02)
  g.lineTo(altoM[0], altoM[1])
  g.lineTo(altoD[0], altoD[1])
  g.lineTo(peD[0], peD[1] + 0.014)
  g.closePath()
  g.fill()
  // As escamas: os tocos das folhas que caíram, em fileiras desencontradas de losangos (o risco escuro embaixo de
  // cada toco e a beira de cima clara do lado da luz).
  const fileiras = 11
  /** O meio de cada escama da fileira `i` (a fileira ímpar corre meia escama) e a meia largura do tronco ali. */
  const escamas = (i: number): { t: number; meia: number; cs: number[] } => {
    const t = 0.05 + (0.86 * i) / fileiras
    const meia = 0.058 - 0.014 * t
    const desloca = i % 2 === 0 ? 0 : 0.5
    const cs = [-1, 0, 1].map((j) => ((j + desloca) / 1.5) * meia).filter((c) => Math.abs(c) <= meia * 0.95)
    return { t, meia, cs }
  }
  g.fillStyle = css(ESCAMA, 0.7)
  g.beginPath()
  for (let i = 0; i < fileiras; i++) {
    const { t, meia, cs } = escamas(i)
    for (const c of cs) fita(g, [noTronco(t, c - meia * 0.36), noTronco(t - 0.026, c), noTronco(t, c + meia * 0.36)], 0.009)
  }
  g.fill()
  g.fillStyle = css(ESCAMA_LUZ, 0.45)
  g.beginPath()
  for (let i = 0; i < fileiras; i++) {
    const { t, meia, cs } = escamas(i)
    for (const c of cs) if (c <= 0) fita(g, [noTronco(t - 0.03, c - meia * 0.3), noTronco(t - 0.05, c)], 0.006)
  }
  g.fill()

  // As folhas: a saia de secas penduradas debaixo da copa, as verdes em roda e os cachos entre elas.
  const quantas = FOLHAS[((semente % FOLHAS.length) + FOLHAS.length) % FOLHAS.length]
  const copa = giro + sorteio(semente, 4) * Math.PI * 2
  const verdes: Folha[] = []
  for (let i = 0; i < quantas; i++) {
    const a = copa + (i * Math.PI * 2) / quantas + (sorteio(semente, 10 + i) - 0.5) * 0.36
    const paraFrente = 0.5 + 0.5 * Math.sin(a)
    verdes.push({
      a,
      comprimento: 0.44 * (0.86 + 0.26 * sorteio(semente, 20 + i)),
      largura: 0.07 + 0.016 * sorteio(semente, 30 + i),
      sobe: 0.24 - 0.08 * paraFrente,
      cai: 0.03 + 0.08 * paraFrente + 0.03 * sorteio(semente, 40 + i),
      seca: false,
    })
  }
  for (let i = 0; i < 4; i++) {
    desenharFolha(g, [olho[0], olho[1] + 0.03], {
      a: Math.PI / 2 + (i - 1.5) * 0.5 + (sorteio(semente, 50 + i) - 0.5) * 0.24,
      comprimento: 0.2 + 0.05 * sorteio(semente, 56 + i),
      largura: 0.05,
      sobe: -0.03,
      cai: 0.2 + 0.05 * sorteio(semente, 62 + i),
      seca: true,
    })
  }
  const ordem = verdes.sort((p, q) => Math.sin(p.a) - Math.sin(q.a))
  const atras = ordem.filter((f) => Math.sin(f.a) < 0.2)
  const frente = ordem.filter((f) => Math.sin(f.a) >= 0.2)
  for (const f of atras) desenharFolha(g, olho, f)
  const cachos = 2 + (semente % 2)
  for (let i = 0; i < cachos; i++) desenharCacho(g, olho, Math.PI / 2 + (i - (cachos - 1) / 2) * 1.5 + (sorteio(semente, 70 + i) - 0.5) * 0.3, semente, i)
  for (const f of frente) desenharFolha(g, olho, f)

  // O olho da copa: o miolo escuro e o broto duro, de pé.
  g.fillStyle = css(FOLHA_ESCURA)
  g.beginPath()
  g.ellipse(olho[0] + 0.006, olho[1] + 0.006, 0.046, 0.032, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = css(FOLHA_CLARA)
  g.beginPath()
  g.moveTo(olho[0] - 0.018, olho[1])
  g.quadraticCurveTo(olho[0] - 0.012, olho[1] - 0.13, olho[0] + 0.006, olho[1] - 0.17)
  g.quadraticCurveTo(olho[0] + 0.016, olho[1] - 0.08, olho[0] + 0.014, olho[1])
  g.closePath()
  g.fill()
}

export const carimbo: DefinicaoDeCarimbo = { id: 'tamareira', nome: 'Tamareira', tamanho: 13, sombra: 'baixa', desenhar }

export const paleta: readonly Rgb[] = [
  TRONCO,
  TRONCO_SOMBRA,
  ESCAMA,
  ESCAMA_LUZ,
  FOLHA_CLARA,
  FOLHA_MEDIA,
  FOLHA_ESCURA,
  NERVURA,
  SECA_CLARA,
  SECA_ESCURA,
  TALO,
  TAMARA,
  TAMARA_ESCURA,
  TAMARA_LUZ,
  PE_NO_CHAO,
]

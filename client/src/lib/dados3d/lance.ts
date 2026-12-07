/**
 * DADOS 3D, o lance: a física por fórmula. Cada dado tem a pose como função do tempo (sem passo a passo):
 * o mesmo lance desenha igual na tela, na folha de contato e nas provas. Vários dados de um arremesso dividem
 * o mesmo relógio (assentam juntos). A pose final é calculada para o valor PEDIDO: o 3D encena, nunca sorteia.
 * Porte de docs/design/dado-de-teste/dados-3d.html:1374-1498 e :1525-1665, com o tempo da D-8.
 */
import type { Acaso } from './acaso'
import { COS, OLHO, RAD, SEN, extensaoDaMesa, projetar, type Cena, type Projecao } from './camera'
import type { Corpo } from './corpos'
import { ESCALA_LOCAL, alturaDoApoio, marcaDeLeitura, orientacaoFinal, type Solido } from './solidos'
import { Q_ID, escalar, girar, normalizar, ponto, qConj, qEixo, qMul, qSlerp, somar, subtrair, type Quaternio, type Vetor } from './vetores'

/**
 * D-8 (plano, seção 7): o protótipo levava 1,40-1,47 s; a fila serial do Palco pede 0,95-1,15 s.
 * O lance inteiro roda num relógio RITMO vezes o do protótipo (a gravidade sobe 1/RITMO², os tempos caem
 * RITMO vezes): a MESMA trajetória e os mesmos quiques, só mais rápidos. Além disso, o assentar encurtou
 * (0,30 s depois do último pouso, era 0,42; o sacolejo dele 0,04, era 0,06) e o balanço final também
 * (0,24 s, era 0,32). Só o encurtar do plano dava 1,16-1,36 s; com RITMO 0,835, 400 sementes de cada dado
 * (d4 a d100, 4d6, 12 corpos) deram 0,97-1,13 s. O lance.test.ts prende a faixa 0,95-1,15.
 */
export const RITMO = 0.835
const GRAVIDADE = 56 / (RITMO * RITMO)
const ASSENTAR_DEPOIS_DO_POUSO = 0.3 * RITMO
const SACOLEJO_DO_ASSENTAR = 0.04 * RITMO
const BALANCO_FINAL = 0.24 * RITMO
/** O resultado aparece quando a face de cima já está deitada (o balanço que sobra é de poucos graus). */
const REVELA_DEPOIS_DE_ASSENTAR = 0.04 * RITMO
/** Quique mais curto que isto já é o dado parado. */
const ARCO_MINIMO = 0.05 * RITMO
/** Rolar de novo no meio: quanto tempo o giro de onde o dado estava leva para virar o lance novo. */
const MISTURA_DA_RETOMADA = 0.25 * RITMO
/** Movimento reduzido: o dado aparece já parado, num fade de 0,2 s (sem giro nem deslocamento). */
export const DURACAO_DO_REDUZIDO = 0.2
/** Pular: o que falta acaba em 0,16 s, acelerando o mesmo lance (sem salto de posição). */
export const PULAR_EM = 0.16
/** O destaque do 20 natural (raios de latão) e do 1 natural (anel de brasa), contado do revelar. */
export const DURACAO_DO_DESTAQUE = 0.55 * RITMO
/** Até 7° de inclinação para cada lado na tela, como o d20 aprovado: em pé, sem parecer carimbado. */
const INCLINACAO_DO_NUMERO = 7 * RAD

export const saidaSuave = (k: number): number => 1 - (1 - k) ** 3

/** O teste contra CD (um dado à esquerda do meio, a CD à direita) ou a rolagem livre (vários). */
export type ModoDaMesa = 'teste' | 'livre'

export interface CorpoNaMesa extends Corpo {
  escala: number
}

export interface Pose {
  pos: Vetor
  q: Quaternio
  /** A altura do quique acima do apoio. */
  quique: number
  apoio: number
  opacidade: number
}

/** De onde o dado sai: posição na mesa, altura e (rolar de novo no meio) o giro em que estava. */
export interface Largada {
  x: number
  z: number
  h: number
  q?: Quaternio
}

interface Chegada {
  x: number
  z: number
}

interface Arco {
  ini: number
  fim: number
  v: number
}

interface LanceReduzido {
  reduzido: true
  corpo: CorpoNaMesa
  repouso: number
  x1: number
  z1: number
  qFinal: Quaternio
}

interface LanceCheio {
  reduzido: false
  corpo: CorpoNaMesa
  repouso: number
  x0: number
  z0: number
  x1: number
  z1: number
  h0: number
  vy0: number
  t1: number
  arcos: Arco[]
  tPouso: number
  giroTotal: number
  b: number
  eixoRolar: Vetor
  eixoGiro: Vetor
  phi0: number
  qFinal: Quaternio
  qInicio: Quaternio | null
  desvio: Quaternio | null
  /** Preenchidos por `fecharLance`: o relógio comum do arremesso. */
  ts: number
  T: number
  a: number
  A: number
}

export type Lance = LanceReduzido | LanceCheio

/** Para onde aponta, na tela, o "em pé" do número lido (radianos; 0 = de pé). Só a direção: não depende do zoom. */
const CENA_DE_DIRECAO: Projecao = { px: 1, cx: 0, cy: 0 }
function anguloNaTela(solido: Solido, q: Quaternio, pos: Vetor, escala: number): number {
  const { marca } = marcaDeLeitura(solido, q)
  const centro = somar(escalar(girar(q, marca.centro), escala), pos)
  const a = projetar(centro, CENA_DE_DIRECAO)
  const b = projetar(somar(centro, escalar(girar(q, marca.cima), 0.1 * escala)), CENA_DE_DIRECAO)
  return Math.atan2(b[0] - a[0], -(b[1] - a[1]))
}

/**
 * A guinada final que deixa o número com a inclinação pedida NA TELA, no lugar onde o dado para.
 * A perspectiva inclina o "em pé" longe do centro (no d4, quase vertical, passava de 10°): dois passos de Newton.
 */
function orientacaoNaTela(solido: Solido, alvo: number, inclinacao: number, lado: number, pos: Vetor, escala: number): Quaternio {
  const base = orientacaoFinal(solido, alvo, 0, lado)
  const comGuinada = (psi: number): Quaternio => qMul(qEixo([0, 1, 0], psi), base)
  let psi = 0
  for (let passo = 0; passo < 2; passo += 1) {
    const agora = anguloNaTela(solido, comGuinada(psi), pos, escala) - inclinacao
    const derivada = (anguloNaTela(solido, comGuinada(psi + 0.02), pos, escala) - inclinacao - agora) / 0.02
    if (Math.abs(derivada) < 1e-6) break
    psi -= agora / derivada
  }
  return comGuinada(psi)
}

function poseFinal(corpo: CorpoNaMesa, acaso: Acaso, fim: Chegada): { repouso: number; qFinal: Quaternio } {
  const repouso = corpo.solido.inraio * corpo.escala
  const qFinal = orientacaoNaTela(corpo.solido, corpo.alvo, (acaso() - 0.5) * 2 * INCLINACAO_DO_NUMERO, Math.floor(acaso() * 3), [fim.x, repouso, fim.z], corpo.escala)
  return { repouso, qFinal }
}

function prepararLance(corpo: CorpoNaMesa, acaso: Acaso, fim: Chegada, inicio: Largada): LanceCheio {
  const { repouso, qFinal } = poseFinal(corpo, acaso, fim)
  const t1 = RITMO * (inicio.h > 0.8 ? 0.3 + acaso() * 0.03 : 0.38)
  const vy0 = (GRAVIDADE * t1) / 2 - inicio.h / t1
  const restituicao = 0.4 + acaso() * 0.06
  const arcos: Arco[] = []
  let velocidade = GRAVIDADE * t1 - vy0
  let comeco = t1
  for (;;) {
    velocidade *= restituicao
    const duracao = (2 * velocidade) / GRAVIDADE
    if (duracao < ARCO_MINIMO) break
    arcos.push({ ini: comeco, fim: comeco + duracao, v: velocidade })
    comeco += duracao
  }
  const dx = fim.x - inicio.x
  const dz = fim.z - inicio.z
  const distancia = Math.hypot(dx, dz)
  let direcao: Vetor
  if (distancia > 0.3) direcao = [dx / distancia, 0, dz / distancia]
  else {
    const a = acaso() * 2 * Math.PI
    direcao = [Math.cos(a), 0, Math.sin(a)]
  }
  // Rola o que a distância pede para o tamanho dele (com teto, para o dado pequeno não virar hélice).
  const giroTotal = Math.min(distancia / (0.9 * Math.max(0.45, corpo.escala)), 4) + 2 * Math.PI * (1 + Math.floor(acaso() * 2))
  return {
    reduzido: false,
    corpo,
    repouso,
    x0: inicio.x,
    z0: inicio.z,
    x1: fim.x,
    z1: fim.z,
    h0: inicio.h,
    vy0,
    t1,
    arcos,
    tPouso: comeco,
    giroTotal,
    b: 2.0,
    eixoRolar: normalizar([direcao[2], 0, -direcao[0]]),
    eixoGiro: normalizar([acaso() - 0.5, acaso() - 0.5 + 0.8, acaso() - 0.5]),
    phi0: Math.PI * (1 + acaso()),
    qFinal,
    qInicio: inicio.q ?? null,
    desvio: null,
    ts: 0,
    T: 0,
    a: 0,
    A: 0,
  }
}

function anguloDoRolar(L: LanceCheio, t: number): number {
  if (t < L.ts) {
    const w = 1 - t / L.ts
    return L.a * w * w + L.b * w
  }
  const v = Math.min(1, (t - L.ts) / (L.T - L.ts))
  return -L.A * (1 - v) * (1 - v) * Math.sin(1.5 * Math.PI * v)
}

function orientacaoCrua(L: LanceCheio, t: number): Quaternio {
  const phi = t < L.tPouso ? L.phi0 * (1 - t / L.tPouso) ** 2 : 0
  return qMul(qEixo(L.eixoRolar, -anguloDoRolar(L, t)), qMul(qEixo(L.eixoGiro, phi), L.qFinal))
}

/** O relógio do arremesso: todos assentam em ts e param em T (o balanço do assentar morre em zero). */
function fecharLance(L: LanceCheio, ts: number, T: number): void {
  L.ts = ts
  L.T = T
  L.a = L.giroTotal - L.b
  L.A = ((L.b / ts) * (T - ts)) / (1.5 * Math.PI)
  if (L.qInicio) L.desvio = qMul(L.qInicio, qConj(orientacaoCrua(L, 0)))
}

function alturaDoQuique(L: LanceCheio, t: number): number {
  if (t < L.t1) return Math.max(0, L.h0 + L.vy0 * t - (GRAVIDADE * t * t) / 2)
  for (const arco of L.arcos) {
    if (t < arco.fim) {
      const d = t - arco.ini
      return Math.max(0, arco.v * d - (GRAVIDADE * d * d) / 2)
    }
  }
  return 0
}

export function poseDoLance(L: Lance, tPedido: number): Pose {
  if (L.reduzido) {
    const t = Math.min(Math.max(tPedido, 0), DURACAO_DO_REDUZIDO)
    return { pos: [L.x1, L.repouso, L.z1], q: L.qFinal, quique: 0, apoio: L.repouso, opacidade: saidaSuave(t / DURACAO_DO_REDUZIDO) }
  }
  const t = Math.min(Math.max(tPedido, 0), L.T)
  let q = orientacaoCrua(L, t)
  if (L.desvio) q = qMul(qSlerp(L.desvio, Q_ID, saidaSuave(Math.min(1, t / MISTURA_DA_RETOMADA))), q)
  const u = Math.min(1, t / L.ts)
  const s = 1 - (1 - u) ** 2.2
  const quique = alturaDoQuique(L, t)
  const apoio = alturaDoApoio(L.corpo.solido, q, L.corpo.escala)
  return { pos: [L.x0 + (L.x1 - L.x0) * s, quique + apoio, L.z0 + (L.z1 - L.z0) * s], q, quique, apoio, opacidade: 1 }
}

interface Layout {
  escala: number
  fins: Chegada[]
  inicios: Largada[]
}

/** O teste: um d20 que sai da esquerda e para à esquerda do meio (a CD fica à direita, na mesa). */
function layoutDoTeste(cena: Cena, acaso: Acaso): Layout {
  const { meiaLargura } = extensaoDaMesa(cena)
  const fins = [{ x: -0.25 * meiaLargura + (acaso() - 0.5) * 0.9, z: 0.25 + (acaso() - 0.5) * 0.5 }]
  const inicios = [{ x: -0.81 * meiaLargura, z: -0.7 + acaso() * 0.4, h: 2.0 + acaso() * 0.4 }]
  return { escala: 1, fins, inicios }
}

/**
 * Vários dados: uma vaga por dado (o par do d100 divide uma vaga larga), em 1 ou 2 fileiras, a que deixar o dado maior.
 * O tamanho garante folga: dois vizinhos, mesmo com o sacolejo da vaga, ficam mais longe que a soma dos raios de contato.
 * A largada é a mesma formação apertada na horizontal e deslocada para a esquerda: os dados se espalham ao rolar.
 */
function layoutLivre(grupos: readonly (readonly Corpo[])[], cena: Cena, acaso: Acaso): Layout {
  const { meiaLargura, zFundo, zFrente } = extensaoDaMesa(cena)
  const contato = Math.max(...grupos.flatMap((g) => g.map((c) => c.solido.contato)))
  const n = grupos.length
  const largo = grupos.some((g) => g.length === 2)
  const margemX = 0.7
  const larguraUtil = 2 * meiaLargura - 2 * margemX
  const z0 = zFundo + 0.75
  const profundidade = zFrente - 0.85 - z0
  const SOBRA = 0.72
  const opcao = (linhas: number) => {
    const colunas = Math.ceil(n / linhas)
    const vagaX = larguraUtil / colunas
    const vagaZ = profundidade / linhas
    const escala = Math.min(0.85, (SOBRA * Math.min(vagaX / (largo ? 2.2 : 1), vagaZ)) / (2 * contato))
    return { linhas, colunas, vagaX, vagaZ, escala }
  }
  const umaFileira = opcao(1)
  const duas = n > 1 ? opcao(2) : umaFileira
  const { linhas, colunas, vagaX, vagaZ, escala } = duas.escala > umaFileira.escala + 1e-9 ? duas : umaFileira
  // O sacolejo de cada vaga (até 14% para cada lado) e as fileiras desencontradas tiram a cara de grade;
  // a folga continua: 72% da vaga ainda é mais que a soma dos raios de contato.
  const tremeX = Math.min(0.14 * vagaX, 1.2)
  const tremeZ = linhas === 1 ? Math.min(0.6, Math.max(0, (vagaZ - 2 * contato * escala) / 2) * 0.7) : 0.14 * vagaZ
  const desencontro = linhas === 2 ? 0.22 * vagaX : 0
  const centros = grupos.map((_, gi): Chegada => {
    const linha = Math.floor(gi / colunas)
    const naLinha = Math.min(colunas, n - linha * colunas)
    const coluna = gi - linha * colunas
    return {
      x: (coluna - (naLinha - 1) / 2) * vagaX + (linha === 0 ? -desencontro : desencontro) + (acaso() - 0.5) * 2 * tremeX,
      z: z0 + vagaZ * (linha + 0.5) + (acaso() - 0.5) * 2 * tremeZ,
    }
  })
  const meioDoPar = (g: readonly Corpo[]): number => 1.08 * g[0].solido.contato * escala
  const fins: Chegada[] = []
  grupos.forEach((g, gi) => {
    const c = centros[gi]
    if (g.length === 1) fins.push({ x: c.x, z: c.z })
    else fins.push({ x: c.x - meioDoPar(g), z: c.z - 0.06 }, { x: c.x + meioDoPar(g), z: c.z + 0.06 })
  })
  // A largada aperta a formação na horizontal (os dados se espalham ao rolar), mas só até onde a folga deixa:
  // com a fileira cheia, apertar demais encadeava empurrões. Sem aperto (k = 1), a largada é a chegada deslocada.
  const sorteioDaLargada = grupos.map(() => ({ z: (acaso() - 0.5) * 0.3, h: 2.0 + acaso() * 0.4 }))
  const maisADireita = Math.max(...centros.map((c) => c.x))
  const largadaDireita = n === 1 ? -0.78 * meiaLargura : -0.4 * meiaLargura
  const montarLargada = (k: number): Largada[] => {
    const xS = largadaDireita - k * maisADireita
    const inicios: Largada[] = []
    grupos.forEach((g, gi) => {
      const c = centros[gi]
      const zLargada = c.z * Math.max(0.85, k) + sorteioDaLargada[gi].z * (1 - k)
      const h = sorteioDaLargada[gi].h
      const cx = xS + k * c.x
      if (g.length === 1) inicios.push({ x: cx, z: zLargada, h })
      else inicios.push({ x: cx - meioDoPar(g), z: zLargada - 0.06, h }, { x: cx + meioDoPar(g), z: zLargada + 0.06, h: h + 0.15 })
    })
    return inicios
  }
  const folga = 2 * contato * escala * 1.02
  const temFolga = (pontos: readonly Largada[]): boolean => pontos.every((a, i) => pontos.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.z - b.z) >= folga))
  let inicios = montarLargada(1)
  for (const k of [0.55, 0.7, 0.85]) {
    const tentativa = montarLargada(k)
    if (temFolga(tentativa)) {
      inicios = tentativa
      break
    }
  }
  return { escala, fins, inicios }
}

export interface Arremesso {
  corpos: CorpoNaMesa[]
  grupos: number[][]
  lances: Lance[]
  /** Quando todos param (s). */
  T: number
  /** Quando o resultado pode aparecer (s). */
  tRevela: number
  escala: number
  reduzido: boolean
  /** A distância mínima entre cada par, no chão. */
  dmin: number[][]
  cena: Cena
}

export interface PedidoDoArremesso {
  corpos: readonly Corpo[]
  grupos: readonly (readonly number[])[]
  acaso: Acaso
  cena: Cena
  /** 'teste' com um corpo só usa a mesa do teste; com mais de um, cai na mesa livre. */
  modo: ModoDaMesa
  /** Rolar de novo no meio: de onde cada corpo sai (as poses em que estavam); null = largada nova. */
  de: readonly Largada[] | null
  reduzido: boolean
}

/** Um arremesso inteiro: onde cada um para, como chega lá e o relógio comum. */
export function criarArremesso({ corpos, grupos, acaso, cena, modo, de, reduzido }: PedidoDoArremesso): Arremesso {
  const lay = modo === 'teste' && corpos.length === 1 ? layoutDoTeste(cena, acaso) : layoutLivre(grupos.map((g) => g.map((i) => corpos[i])), cena, acaso)
  const comEscala = corpos.map((c): CorpoNaMesa => ({ ...c, escala: lay.escala }))
  const dmin = comEscala.map((a) => comEscala.map((b) => (a.solido.contato + b.solido.contato) * lay.escala * 0.95))
  const base = { corpos: comEscala, grupos: grupos.map((g) => [...g]), escala: lay.escala, dmin, cena: { ...cena } }
  if (reduzido) {
    const lances = comEscala.map((corpo, i): LanceReduzido => ({ reduzido: true, corpo, x1: lay.fins[i].x, z1: lay.fins[i].z, ...poseFinal(corpo, acaso, lay.fins[i]) }))
    return { ...base, lances, T: DURACAO_DO_REDUZIDO, tRevela: DURACAO_DO_REDUZIDO, reduzido: true }
  }
  const lances = comEscala.map((corpo, i) => prepararLance(corpo, acaso, lay.fins[i], de?.[i] ?? lay.inicios[i]))
  const ts = Math.max(...lances.map((L) => L.tPouso)) + ASSENTAR_DEPOIS_DO_POUSO + acaso() * SACOLEJO_DO_ASSENTAR
  const T = ts + BALANCO_FINAL
  for (const L of lances) fecharLance(L, ts, T)
  return { ...base, lances, T, tRevela: ts + REVELA_DEPOIS_DE_ASSENTAR, reduzido: false }
}

/** Empurra quem ficaria perto demais (contínuo em t); devolve quantos empurrões deu. */
export function separar(poses: Pose[], dmin: readonly (readonly number[])[]): number {
  if (poses.length < 2) return 0
  let empurroes = 0
  for (let volta = 0; volta < 3; volta += 1) {
    for (let i = 0; i < poses.length; i += 1) {
      for (let j = i + 1; j < poses.length; j += 1) {
        const a = poses[i].pos
        const b = poses[j].pos
        const dx = b[0] - a[0]
        const dz = b[2] - a[2]
        const d = Math.hypot(dx, dz)
        const minimo = dmin[i][j]
        if (d >= minimo) continue
        empurroes += 1
        const ux = d > 1e-9 ? dx / d : 1
        const uz = d > 1e-9 ? dz / d : 0
        const metade = (minimo - d) / 2
        a[0] -= ux * metade
        a[2] -= uz * metade
        b[0] += ux * metade
        b[2] += uz * metade
      }
    }
  }
  return empurroes
}

/** As poses de todos no instante t, já separadas. */
export function posesDoArremesso(A: Arremesso, t: number): Pose[] {
  const poses = A.lances.map((L) => poseDoLance(L, t))
  separar(poses, A.dmin)
  return poses
}

/** Rolar de novo no meio: os mesmos dados saem da pose em que estão, sem salto. */
export function largadasDasPoses(poses: readonly Pose[]): Largada[] {
  return poses.map((p) => ({ x: p.pos[0], z: p.pos[2], h: p.quique, q: p.q }))
}

/** Os tipos dos corpos, em ordem: igual = dá para retomar de onde estão. */
export const assinatura = (corpos: readonly Corpo[]): string => corpos.map((c) => c.solido.tipo).join(',')

/** Mais perto da câmera = desenhado por último. */
export const profundidade = (pose: Pose): number => pose.pos[1] * SEN + pose.pos[2] * COS

export interface Legibilidade {
  tipo: Solido['tipo']
  /** O quanto a face lida olha para a câmera (1 = de frente). */
  frente: number
  /** 1 = o número inteiro, 0 = some (face quase de lado). */
  nitidez: number
  /** O desvio do "em pé" do número na tela, em graus (0 = de pé para quem olha a mesa). */
  desvioGraus: number
  alturaDoNumeroPx: number
}

/** Quanto o número lido fica legível: de frente, em pé e com tamanho na tela (as provas do protótipo). */
export function legibilidade(A: Arremesso, poses: readonly Pose[]): Legibilidade[] {
  return A.corpos.map((corpo, i) => {
    const { pos, q } = poses[i]
    const { face, marca } = marcaDeLeitura(corpo.solido, q)
    const n = girar(q, face.normal)
    const centro = somar(escalar(girar(q, marca.centro), corpo.escala), pos)
    const frente = ponto(n, normalizar(subtrair(OLHO, centro)))
    const cima = girar(q, marca.cima)
    const ida = projetar(centro, A.cena)
    const volta = projetar(somar(centro, escalar(cima, 0.1 * corpo.escala)), A.cena)
    // Altura do algarismo na tela: ~0,72 do tamanho da fonte, ao longo do "em pé".
    const meia = (0.36 * marca.tamanho) / ESCALA_LOCAL
    const topo = projetar(somar(centro, escalar(cima, meia * corpo.escala)), A.cena)
    const pe = projetar(somar(centro, escalar(cima, -meia * corpo.escala)), A.cena)
    return {
      tipo: corpo.solido.tipo,
      frente,
      nitidez: Math.min(1, Math.max(0, (frente - 0.12) / 0.3)),
      desvioGraus: (Math.atan2(volta[0] - ida[0], -(volta[1] - ida[1])) * 180) / Math.PI,
      alturaDoNumeroPx: Math.hypot(topo[0] - pe[0], topo[1] - pe[1]),
    }
  })
}

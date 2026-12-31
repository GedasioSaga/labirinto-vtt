/**
 * A CONTA DA PAREDE CURVA (31/12/2026): dos pontos que o mestre puxou aos pedaços retos. Só geometria, sem mapa: quem guarda e troca as
 * paredes é `noMapa.ts`, e o porquê de guardar pedaços está no `CLAUDE.md` de `client/src/regras`.
 *
 * A curva passa pelas alças. Com uma, é a parábola que vai de ponta a ponta por ela; com mais, a linha suave por todas (spline cúbica com o
 * fim em parábola, que com uma alça dá a mesma parábola). Com o Shift, a de uma alça é o arco do círculo que passa pelos três pontos.
 */

export interface Ponto {
  x: number
  y: number
}

/** Até quantas alças o botão "Mais um ponto de curva" põe. */
export const ALCAS_MAX = 3
/** Até quantas alças tem o traço à mão. */
export const ALCAS_DO_TRACO = 12
/** Teto de pedaços de uma curva: passa disso só o que o olho não separa. */
export const PEDACOS_MAX = 64
/** Quanto o pedaço reto pode sair da curva, em casas. Com a casa de 64 px é um terço de pixel. */
const FLECHA_EM_CASAS = 1 / 200
/** Quanto a direção pode mudar de um pedaço para o outro. Abaixo do que o desenho trata como a mesma parede (`lib/cadeiaSuave.ts`). */
const DOBRA_MAX = (14 * Math.PI) / 180
/** Mais perto que isto da corda, a curva é uma reta. */
const NADA = 1e-3

const distancia = (a: Ponto, b: Ponto): number => Math.hypot(b.x - a.x, b.y - a.y)
/** Centésimo de pixel: o arquivo não carrega 14 casas decimais por pedaço. As duas pontas da parede ficam exatas. */
const arredondar = (p: Ponto): Ponto => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 })

/** Os vértices da parede, da 1ª ponta à 2ª, e quais deles são alças. Dois pontos = parede reta. */
export interface FormaDaCurva {
  readonly pontos: readonly Ponto[]
  readonly alcas: readonly number[]
}

/** Quanto o ponto sai da reta de `a` a `b`, com o lado no sinal. */
export function saidaDaCorda(a: Ponto, b: Ponto, p: Ponto): number {
  const corda = distancia(a, b)
  if (corda < NADA) return distancia(a, p)
  return ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / corda
}

/** As segundas derivadas da spline num eixo: os dois intervalos das pontas são parábolas. */
function curvaturas(s: readonly number[], v: readonly number[]): number[] {
  const n = s.length - 1
  const h = (i: number): number => s[i + 1] - s[i]
  const inclinacao = (i: number): number => (v[i + 1] - v[i]) / h(i)
  // Varredura de Thomas nas incógnitas de dentro (1 a n-1); as das pontas são iguais às vizinhas.
  const acima: number[] = []
  const direita: number[] = []
  for (let i = 1; i < n; i += 1) {
    const diagonal = 2 * (h(i - 1) + h(i)) + (i === 1 ? h(0) : 0) + (i === n - 1 ? h(n - 1) : 0)
    const abaixo = i === 1 ? 0 : h(i - 1)
    const divisor = diagonal - abaixo * (acima[i - 2] ?? 0)
    acima.push(i === n - 1 ? 0 : h(i) / divisor)
    direita.push((6 * (inclinacao(i) - inclinacao(i - 1)) - abaixo * (direita[i - 2] ?? 0)) / divisor)
  }
  const m = new Array<number>(n + 1).fill(0)
  for (let i = n - 1; i >= 1; i -= 1) m[i] = direita[i - 1] - acima[i - 1] * m[i + 1]
  m[0] = m[1]
  m[n] = m[n - 1]
  return m
}

/** Tira os nós repetidos: dois pontos no mesmo lugar não têm intervalo. */
function semRepetidos(nos: readonly Ponto[]): Ponto[] {
  const ficam: Ponto[] = []
  for (const p of nos) {
    const ultimo = ficam.at(-1)
    if (ultimo === undefined || distancia(ultimo, p) >= 1) ficam.push(p)
  }
  return ficam
}

function pelaSpline(nos: readonly Ponto[], flecha: number): FormaDaCurva {
  const s = [0]
  for (let i = 1; i < nos.length; i += 1) s.push(s[i - 1] + distancia(nos[i - 1], nos[i]))
  const mx = curvaturas(s, nos.map((p) => p.x))
  const my = curvaturas(s, nos.map((p) => p.y))
  const noIntervalo = (i: number, t: number): Ponto => {
    const h = s[i + 1] - s[i]
    const de = (v0: number, v1: number, m0: number, m1: number): number => {
      const u = h * (1 - t)
      const w = h * t
      return (m0 * u ** 3 + m1 * w ** 3) / (6 * h) + (v0 / h - (m0 * h) / 6) * u + (v1 / h - (m1 * h) / 6) * w
    }
    return { x: de(nos[i].x, nos[i + 1].x, mx[i], mx[i + 1]), y: de(nos[i].y, nos[i + 1].y, my[i], my[i + 1]) }
  }
  const direcao = (i: number, t: number): number => {
    const passo = 1e-3
    const a = noIntervalo(i, Math.max(0, t - passo))
    const b = noIntervalo(i, Math.min(1, t + passo))
    return Math.atan2(b.y - a.y, b.x - a.x)
  }
  const partes: number[] = []
  for (let i = 0; i < nos.length - 1; i += 1) {
    const h = s[i + 1] - s[i]
    const forca = Math.max(Math.hypot(mx[i], my[i]), Math.hypot(mx[i + 1], my[i + 1]))
    partes.push(Math.max(1, Math.ceil(h * Math.sqrt(forca / (8 * flecha))), Math.ceil(giroNoIntervalo((t) => direcao(i, t)) / DOBRA_MAX)))
  }
  return emPontos(nos, comTeto(partes), noIntervalo)
}

/** O quanto a direção vira num intervalo, somado em oito passos: a volta de mais de meia não se perde. */
function giroNoIntervalo(direcao: (t: number) => number): number {
  let total = 0
  for (let i = 1; i <= 8; i += 1) total += Math.abs(menorAngulo(direcao(i / 8) - direcao((i - 1) / 8)))
  return total
}

function menorAngulo(angulo: number): number {
  return Math.atan2(Math.sin(angulo), Math.cos(angulo))
}

/** Os pedaços de cada intervalo dentro do teto da parede inteira. */
function comTeto(partes: readonly number[]): number[] {
  const total = partes.reduce((soma, n) => soma + n, 0)
  return total <= PEDACOS_MAX ? [...partes] : partes.map((n) => Math.max(1, Math.floor((n * PEDACOS_MAX) / total)))
}

/** Junta os intervalos: as pontas e as alças exatas, e o resto da conta. */
function emPontos(nos: readonly Ponto[], partes: readonly number[], em: (intervalo: number, t: number) => Ponto): FormaDaCurva {
  const pontos: Ponto[] = [nos[0]]
  const alcas: number[] = []
  partes.forEach((quantos, i) => {
    for (let k = 1; k < quantos; k += 1) pontos.push(arredondar(em(i, k / quantos)))
    const ultimo = i === partes.length - 1
    pontos.push(ultimo ? nos[i + 1] : arredondar(nos[i + 1]))
    if (!ultimo) alcas.push(pontos.length - 1)
  })
  return { pontos, alcas }
}

/** O arco do círculo por `a`, `h` e `b`; os três na mesma reta não têm círculo (`null`). */
function peloCirculo(a: Ponto, h: Ponto, b: Ponto, flecha: number): FormaDaCurva | null {
  const d = 2 * ((h.x - a.x) * (b.y - a.y) - (h.y - a.y) * (b.x - a.x))
  if (Math.abs(d) < NADA) return null
  const hh = (h.x - a.x) ** 2 + (h.y - a.y) ** 2
  const bb = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const centro = { x: a.x + ((b.y - a.y) * hh - (h.y - a.y) * bb) / d, y: a.y + ((h.x - a.x) * bb - (b.x - a.x) * hh) / d }
  const raio = distancia(centro, a)
  const angulo = (p: Ponto): number => Math.atan2(p.y - centro.y, p.x - centro.x)
  // O sentido em que se passa por `h` no caminho de `a` a `b`.
  const sentido = d > 0 ? 1 : -1
  const volta = (de: number, ate: number): number => {
    const bruto = (ate - de) * sentido
    return bruto >= 0 ? bruto : bruto + 2 * Math.PI
  }
  const inicio = angulo(a)
  const giros = [volta(inicio, angulo(h)), volta(angulo(h), angulo(b))]
  const passo = Math.min(DOBRA_MAX, 2 * Math.acos(Math.max(-1, 1 - flecha / raio)))
  const partes = comTeto(giros.map((giro) => Math.max(1, Math.ceil(giro / passo))))
  return emPontos([a, h, b], partes, (i, t) => {
    const em = inicio + sentido * ((i === 0 ? 0 : giros[0]) + giros[i] * t)
    return { x: centro.x + raio * Math.cos(em), y: centro.y + raio * Math.sin(em) }
  })
}

/**
 * A parede de `a` a `b` passando pelas `alcas`, em pedaços retos. `casa`: o lado da casa, em px, que diz o que o olho vê. Sem alça, ou com
 * a única em cima da corda, é a parede reta.
 */
export function curvaPorPontos(a: Ponto, alcas: readonly Ponto[], b: Ponto, casa: number, arco = false): FormaDaCurva {
  const reta: FormaDaCurva = { pontos: [a, b], alcas: [] }
  const flecha = Math.max(casa, 1) * FLECHA_EM_CASAS
  const primeira = alcas.at(0)
  if (primeira === undefined) return reta
  if (alcas.length === 1) {
    if (distancia(a, primeira) < 1 || distancia(primeira, b) < 1 || Math.abs(saidaDaCorda(a, b, primeira)) < NADA) return reta
    if (arco) return peloCirculo(a, primeira, b, flecha) ?? reta
  }
  const meio = semRepetidos([a, ...alcas]).slice(1)
  while (meio.length > 0 && distancia(meio[meio.length - 1], b) < 1) meio.pop()
  return meio.length === 0 ? reta : pelaSpline([a, ...meio, b], flecha)
}

/** O comprimento acumulado em cada vértice. */
export function comprimentos(pontos: readonly Ponto[]): number[] {
  const s = [0]
  for (let i = 1; i < pontos.length; i += 1) s.push(s[i - 1] + distancia(pontos[i - 1], pontos[i]))
  return s
}

/** O ponto a `em` px do começo da linha, preso às pontas. */
export function pontoNaLinha(pontos: readonly Ponto[], s: readonly number[], em: number): Ponto {
  const ultimo = pontos.length - 1
  if (em <= 0) return pontos[0]
  if (em >= s[ultimo]) return pontos[ultimo]
  const i = s.findIndex((valor) => valor > em) - 1
  const t = (em - s[i]) / (s[i + 1] - s[i])
  return { x: pontos[i].x + (pontos[i + 1].x - pontos[i].x) * t, y: pontos[i].y + (pontos[i + 1].y - pontos[i].y) * t }
}

/** A quantos px do começo da linha fica o ponto dela mais perto de `p`. */
export function projetarNaLinha(pontos: readonly Ponto[], s: readonly number[], p: Ponto): number {
  let melhor = 0
  let menor = Number.POSITIVE_INFINITY
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const a = pontos[i]
    const b = pontos[i + 1]
    const comprimento = s[i + 1] - s[i]
    if (comprimento === 0) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / comprimento ** 2))
    const longe = Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t))
    if (longe >= menor) continue
    menor = longe
    melhor = s[i] + comprimento * t
  }
  return melhor
}

/**
 * O trecho da linha com `largura` px de ponta a ponta EM LINHA RETA, no meio de `centro`: é o vão da porta, que é reta e tem o tamanho certo.
 * A linha mais curta que a porta vira porta inteira.
 */
export function trechoDaCorda(pontos: readonly Ponto[], s: readonly number[], centro: number, largura: number): readonly [number, number] {
  const total = s[s.length - 1]
  const trecho = (metade: number): readonly [number, number] => [Math.max(0, centro - metade), Math.min(total, centro + metade)]
  const corda = (metade: number): number => {
    const [de, ate] = trecho(metade)
    return distancia(pontoNaLinha(pontos, s, de), pontoNaLinha(pontos, s, ate))
  }
  let menos = Math.min(largura / 2, total)
  let mais = menos
  while (corda(mais) < largura && mais < total) mais = Math.min(total, mais * 1.25)
  if (corda(mais) < largura) return trecho(mais)
  for (let i = 0; i < 24; i += 1) {
    const meio = (menos + mais) / 2
    if (corda(meio) < largura) menos = meio
    else mais = meio
  }
  return trecho(mais)
}

/** Leva `p` da corda `a`-`b` para a `na`-`nb`: gira e estica junto. A corda de comprimento zero (volta fechada) só anda. */
export function daCordaParaACorda(a: Ponto, b: Ponto, na: Ponto, nb: Ponto, p: Ponto): Ponto {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const corda2 = dx * dx + dy * dy
  if (corda2 < 1) return { x: p.x + (na.x - a.x + nb.x - b.x) / 2, y: p.y + (na.y - a.y + nb.y - b.y) / 2 }
  const ao = ((p.x - a.x) * dx + (p.y - a.y) * dy) / corda2
  const fora = ((p.y - a.y) * dx - (p.x - a.x) * dy) / corda2
  const ndx = nb.x - na.x
  const ndy = nb.y - na.y
  return { x: na.x + ndx * ao - ndy * fora, y: na.y + ndy * ao + ndx * fora }
}

/**
 * Os pontos que ligam `p` a `q` saindo na direção `saida` e chegando na `chegada` (vetores de comprimento 1): o trecho da curva que a porta
 * ocupava volta suave. Só os de dentro; ligação quase reta não tem nenhum.
 */
export function ligacaoSuave(p: Ponto, saida: Ponto, q: Ponto, chegada: Ponto, casa: number): Ponto[] {
  const comprimento = distancia(p, q)
  const barriga = (comprimento / 8) * Math.hypot(saida.x - chegada.x, saida.y - chegada.y)
  const quantos = Math.min(16, Math.ceil(Math.sqrt(barriga / (Math.max(casa, 1) * FLECHA_EM_CASAS))))
  const dentro: Ponto[] = []
  for (let i = 1; i < quantos; i += 1) {
    const t = i / quantos
    const h1 = 2 * t ** 3 - 3 * t ** 2 + 1
    const h2 = (t ** 3 - 2 * t ** 2 + t) * comprimento
    const h3 = -2 * t ** 3 + 3 * t ** 2
    const h4 = (t ** 3 - t ** 2) * comprimento
    dentro.push(arredondar({ x: h1 * p.x + h2 * saida.x + h3 * q.x + h4 * chegada.x, y: h1 * p.y + h2 * saida.y + h3 * q.y + h4 * chegada.y }))
  }
  return dentro
}

/**
 * O TRAÇO À MÃO em poucas alças: põe a que mais falta até a linha suave passar a menos de `folga` px do que a mão fez, ou até o teto. O traço
 * quase reto não tem alça nenhuma.
 */
export function alcasDoTraco(traco: readonly Ponto[], folga: number, casa: number): Ponto[] {
  const pontos = semRepetidos(traco)
  if (pontos.length < 3) return []
  const s = comprimentos(pontos)
  const ultimo = pontos.length - 1
  const escolhidos = [0, ultimo]
  while (escolhidos.length - 2 < ALCAS_DO_TRACO) {
    const nos = escolhidos.map((i) => pontos[i])
    const forma = escolhidos.length === 2 ? [pontos[0], pontos[ultimo]] : pelaSpline(nos, Math.max(casa, 1) * FLECHA_EM_CASAS).pontos
    const daForma = comprimentos(forma)
    let pior = -1
    let maior = folga
    for (let i = 1; i < ultimo; i += 1) {
      // Uma alça não nasce colada em outra: o tremido da mão viraria um degrau.
      if (escolhidos.some((k) => Math.abs(s[k] - s[i]) < casa * 0.5)) continue
      const naForma = pontoNaLinha(forma, daForma, projetarNaLinha(forma, daForma, pontos[i]))
      const longe = distancia(naForma, pontos[i])
      if (longe <= maior) continue
      maior = longe
      pior = i
    }
    if (pior === -1) break
    escolhidos.push(pior)
    escolhidos.sort((x, y) => x - y)
  }
  return escolhidos.slice(1, -1).map((i) => pontos[i])
}

/**
 * A alça mais perto de `p` em que a curva de uma alça, de `a` a `b`, sai de `a` na `direcao` dada. Uma alça é uma parábola, e a saída dela aponta
 * para o ponto de controle: pôr o controle na direção pedida põe a alça numa meia-reta. `null` = `p` está do lado de trás dela.
 */
export function barrigaSuave(a: Ponto, b: Ponto, direcao: Ponto, p: Ponto): Ponto | null {
  const origem = { x: a.x + (b.x - a.x) / 4, y: a.y + (b.y - a.y) / 4 }
  const anda = (p.x - origem.x) * direcao.x + (p.y - origem.y) * direcao.y
  return anda <= 0 ? null : { x: origem.x + direcao.x * anda, y: origem.y + direcao.y * anda }
}

/**
 * OS ANDARES do chão. O estado guarda só os traços (`estado.relevo.formas`, a última vence); daqui sai o campo: em que
 * andar cada ponto está, a quanto fica a beira que desce e a quanto fica a que sobe. Casa, rua, sombra, desenho e vista
 * leem o mesmo campo, por isso ninguém discorda de onde o penhasco começa. Estado sem `relevo` é chão plano, e nada
 * daqui roda.
 *
 * `estado.relevo = { feitio: 'montanha' | 'caverna', base, alturas, formas, liquido }`. Uma forma: `{ andar, p, raio? }`,
 * com `raio` é pincel, sem ele é contorno fechado. `alturas[nivel]` em quadrados. `liquido.formas` é o rio ou o lago
 * (ou a lava), nos moldes da água: `{ faz: 'agua' | 'terra', p, raio? }`.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, entre, enxugar, ruido, varrerContorno, varrerLinha } from '../contas.js'
import { espalhar, medidorDaForma, tracoDaForma } from '../agua.js'

/** O fundo do abismo, a serra e a rocha maciça: em nenhum dos três se pisa. */
export const [ABISMO, SERRA, ROCHA] = [0, 10, 12]
export const ANDAR_MAIS_ALTO = 9
export const sePisa = (nivel) => nivel > ABISMO && nivel <= ANDAR_MAIS_ALTO

/** Mapa maior que este usa malha de 1 quadrado, como a água. */
export const LADO_DA_MALHA_FINA = 520
export const ESCALA = 256
/** Além disto da beira, o quanto exato não importa. */
export const LONGE = 60
/** O maior desvio do tremor da beira: é a faixa em que o andar se confere ponto a ponto. */
const DESVIO = 1.1
/** Onde não há beira nenhuma por perto. */
export const NENHUM = 255

/** Quanto do chão de baixo a face do penhasco come, vista de cima. */
export const larguraDaFace = (queda) => entre(0.7 + 0.42 * queda, 0.9, 4.2)
const ANDARES = ROCHA + 1
/** A largura da face entre cada dois andares, `[de baixo * ANDARES + o de cima]`. */
export function facesDasAlturas(alturas) {
  const faces = new Float32Array(ANDARES * ANDARES)
  for (let n = 0; n < ANDARES; n += 1) for (let o = n + 1; o < ANDARES; o += 1) if (alturas[n] !== null && alturas[o] !== null) faces[n * ANDARES + o] = larguraDaFace(alturas[o] - alturas[n])
  return faces
}
/** Folgas da casa: do pé da parede, da beira de onde se cai e do rio. */
const [FOLGA_DO_PE, FOLGA_DA_BEIRA, FOLGA_DO_LIQUIDO] = [0.3, 0.8, 0.8]

/** A beira à mão nunca é régua: o ponto se conta torto, sempre do mesmo jeito no mesmo lugar. */
const tortoX = (x, y) => x + ruido(x * 0.21 + 5, y * 0.21) * 1.5 + ruido(x * 0.75, y * 0.75 + 17) * 0.55
const tortoY = (x, y) => y + ruido(x * 0.21 + 80, y * 0.21 + 33) * 1.5 + ruido(x * 0.75 + 41, y * 0.75) * 0.55

/** O traço de uma forma em faixas de um quadrado de altura: cada ponto olha só os pedaços da faixa dele. */
const faixasDasFormas = new WeakMap()
function faixasDaForma(forma) {
  let guardada = faixasDasFormas.get(forma)
  if (guardada) return guardada
  const linha = tracoDaForma(forma)
  const raio = forma.raio || 0
  const caixa = caixaDosPontos(linha, raio)
  const primeira = Math.floor(caixa[1])
  const faixas = Array.from({ length: Math.floor(caixa[3]) - primeira + 1 }, () => [])
  const fim = linha.length
  for (let k = forma.raio && fim > 1 ? 1 : 0; k < fim; k += 1) {
    const [a, b] = [linha[forma.raio ? Math.max(0, k - 1) : (k || fim) - 1], linha[k]]
    for (let y = Math.floor(Math.min(a[1], b[1]) - raio); y <= Math.max(a[1], b[1]) + raio; y += 1) if (faixas[y - primeira]) faixas[y - primeira].push(a[0], a[1], b[0], b[1])
  }
  faixasDasFormas.set(forma, (guardada = { caixa, primeira, faixas, raio }))
  return guardada
}

function cobre({ caixa, primeira, faixas, raio }, x, y) {
  if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) return false
  const t = faixas[Math.floor(y) - primeira]
  if (raio) {
    for (let k = 0; k < t.length; k += 4) if (x > Math.min(t[k], t[k + 2]) - raio && x < Math.max(t[k], t[k + 2]) + raio && distanciaAoTrecho(x, y, t[k], t[k + 1], t[k + 2], t[k + 3]) < raio) return true
    return false
  }
  let dentro = false
  for (let k = 0; k < t.length; k += 4) if (t[k + 1] > y !== t[k + 3] > y && x < t[k] + ((y - t[k + 1]) * (t[k + 2] - t[k])) / (t[k + 3] - t[k + 1])) dentro = !dentro
  return dentro
}

/** Quais formas chegam em cada ladrilho do mapa, da de cima para a de baixo: uma caverna grande tem centenas delas. */
const LADRILHO = 24
const ladrilhos = new WeakMap()
function formasPerto(formas, x, y) {
  let mapa = ladrilhos.get(formas)
  if (!mapa) {
    mapa = new Map()
    for (let i = formas.length - 1; i >= 0; i -= 1) {
      const dela = faixasDaForma(formas[i])
      const [x0, y0, x1, y1] = dela.caixa.map((v) => Math.floor(v / LADRILHO))
      for (let u = x0; u <= x1; u += 1) for (let v = y0; v <= y1; v += 1) {
        const chave = u * 4096 + v
        if (!mapa.has(chave)) mapa.set(chave, [])
        mapa.get(chave).push({ andar: formas[i].andar, dela })
      }
    }
    ladrilhos.set(formas, mapa)
  }
  return mapa.get(Math.floor(x / LADRILHO) * 4096 + Math.floor(y / LADRILHO)) || []
}

/** O andar deste ponto pela conta direta dos traços, sem malha: é a que confere as outras. */
export function andarNoPonto(relevo, x, y) {
  const [px, py] = [tortoX(x, y), tortoY(x, y)]
  for (const { andar, dela } of formasPerto(relevo.formas, px, py)) if (cobre(dela, px, py)) return andar
  return relevo.base
}

function fazerCampo(relevo, largura, altura) {
  const passo = Math.max(largura, altura) > LADO_DA_MALHA_FINA ? 1 : 0.5
  const [L, A] = [Math.ceil(largura / passo), Math.ceil(altura / passo)]
  const formas = relevo.formas.map((f) => ({ andar: f.andar, raio: f.raio, linha: tracoDaForma(f), medir: medidorDaForma(f), caixa: caixaDosPontos(tracoDaForma(f), (f.raio || 0) + 3.5) }))
  const nivel = acharNiveis(relevo.base, formas, passo, L, A)
  const faces = facesDasAlturas(relevo.alturas)
  const { desce, abaixo, sobe, acima } = medirBeiras(relevo.base, formas, nivel, passo, L, A, faces)
  espalharBeira(desce, abaixo, nivel, L, A, passo, 1)
  espalharBeira(sobe, acima, nivel, L, A, passo, -1, faces)
  const inteiro = (v) => Int16Array.from(v, (d) => Math.round(Math.min(d, LONGE) * ESCALA))
  const campo = { passo, L, A, nivel, abaixo, acima, desce: inteiro(desce), sobe: inteiro(sobe), liquido: null, alturas: relevo.alturas, feitio: relevo.feitio }
  const doLiquido = relevo.liquido ? relevo.liquido.formas : []
  if (doLiquido.length) campo.liquido = medirLiquido(doLiquido, campo)
  return campo
}

/** O andar de cada casa da malha: de longe pelos traços riscados, e ponto a ponto na faixa que o tremor alcança. */
function acharNiveis(base, formas, passo, L, A) {
  // As contas de varrer andam em meio quadrado: na malha grossa, os pontos vão pela metade.
  const e = 0.5 / passo
  const M = { x0: 0, y0: 0, L, A }
  const riscado = new Uint8Array(L * A).fill(base)
  for (const f of formas) {
    const linha = f.linha.map(([x, y]) => [x * e, y * e])
    const por = (q) => { riscado[q] = f.andar }
    if (f.raio) varrerLinha(M, linha.length > 1 ? enxugar(linha, 0.05) : [linha[0], linha[0]], f.raio * e, por)
    else varrerContorno(M, linha, por)
  }
  const volta = Math.ceil((DESVIO + 0.4) / passo)
  const naFaixa = new Uint8Array(L * A)
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      if (!(i + 1 < L && riscado[q + 1] !== riscado[q]) && !(j + 1 < A && riscado[q + L] !== riscado[q])) continue
      for (let v = Math.max(0, j - volta + 1); v <= Math.min(A - 1, j + volta); v += 1) naFaixa.fill(1, v * L + Math.max(0, i - volta + 1), v * L + Math.min(L - 1, i + volta) + 1)
    }
  }
  const nivel = riscado.slice()
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      if (!naFaixa[q]) continue
      const [cx, cy] = [(i + 0.5) * passo, (j + 0.5) * passo]
      const [x, y] = [tortoX(cx, cy), tortoY(cx, cy)]
      let andar = base
      for (let k = formas.length - 1; k >= 0; k -= 1) {
        const f = formas[k]
        if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3] || f.medir(x, y) <= 0) continue
        andar = f.andar
        break
      }
      nivel[q] = andar
    }
  }
  return nivel
}

/** A distância exata das duas beiras, só nas casas coladas nelas. */
function medirBeiras(base, formas, nivel, passo, L, A, faces) {
  const [desce, sobe] = [new Float32Array(L * A).fill(LONGE), new Float32Array(L * A).fill(LONGE)]
  const [abaixo, acima] = [new Uint8Array(L * A).fill(NENHUM), new Uint8Array(L * A).fill(NENHUM)]
  const volta = passo < 1 ? 2 : 1
  const ateABeira = (t, x, y) => {
    let d = base >= t ? 9 : -9
    for (const f of formas) {
      if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
      const s = f.medir(x, y)
      d = f.andar >= t ? Math.max(d, s) : Math.min(d, -s)
    }
    return d
  }
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      const n = nivel[q]
      let [baixos, altos] = [0, 0]
      for (let v = Math.max(0, j - volta); v <= Math.min(A - 1, j + volta); v += 1) {
        for (let u = Math.max(0, i - volta); u <= Math.min(L - 1, i + volta); u += 1) {
          const o = nivel[v * L + u]
          if (o < n) baixos |= 1 << o
          else if (o > n) altos |= 1 << o
        }
      }
      if (!baixos && !altos) continue
      const [cx, cy] = [(i + 0.5) * passo, (j + 0.5) * passo]
      const [x, y] = [tortoX(cx, cy), tortoY(cx, cy)]
      for (let o = 0; o <= ROCHA; o += 1) {
        if (baixos & (1 << o)) {
          const d = Math.max(0.02, ateABeira(o + 1, x, y))
          if (d < desce[q]) [desce[q], abaixo[q]] = [d, o]
        } else if (altos & (1 << o)) {
          const d = Math.max(0.02, -ateABeira(o, x, y))
          if (d - faces[n * ANDARES + o] < sobe[q] - (acima[q] === NENHUM ? 0 : faces[n * ANDARES + acima[q]])) [sobe[q], acima[q]] = [d, o]
        }
      }
    }
  }
  return { desce, abaixo, sobe, acima }
}

/**
 * Leva a distância da beira para o resto do andar, em duas passadas com saltos de cavalo. `sentido` 1 é a beira que
 * desce (só anda por chão igual ou mais alto), -1 a que sobe. Com `faces`, entre duas paredes ganha a que chega mais perto
 * com a face, e não com a beira: no canto de um muro baixo com a rocha alta, é a rocha que cobre o chão.
 */
export function espalharBeira(longe, qual, nivel, L, A, passo, sentido, faces = null) {
  const [xs, ys] = [[-1, 0, -1, 1, -2, 2, -1, 1], [0, -1, -1, -1, -1, -1, -2, -2]]
  const custos = [1, 1, 1.4142, 1.4142, 2.2361, 2.2361, 2.2361, 2.2361].map((c) => c * passo)
  for (const s of [1, -1]) {
    const pula = Int32Array.from(xs, (x, k) => (ys[k] * L + x) * s)
    for (let j = s > 0 ? 0 : A - 1; j >= 0 && j < A; j += s) {
      for (let i = s > 0 ? 0 : L - 1; i >= 0 && i < L; i += s) {
        const q = j * L + i
        const n = nivel[q]
        const naMoldura = i < 2 || j < 2 || i >= L - 2 || j >= A - 2
        const faceDe = (o) => (faces && o !== NENHUM ? faces[n * ANDARES + o] : 0)
        let menor = longe[q]
        let nota = menor - faceDe(qual[q])
        for (let k = 0; k < 8; k += 1) {
          if (naMoldura) {
            const [u, v] = [i + xs[k] * s, j + ys[k] * s]
            if (u < 0 || v < 0 || u >= L || v >= A) continue
          }
          const o = q + pula[k]
          const d = longe[o] + custos[k]
          if (qual[o] === NENHUM || (nivel[o] - n) * sentido < 0 || (n - qual[o]) * sentido <= 0 || d - faceDe(qual[o]) >= nota) continue
          menor = d
          nota = d - faceDe(qual[o])
          qual[q] = qual[o]
        }
        longe[q] = menor
      }
    }
  }
}

/** A distância até a margem do rio, do lago ou da lava: positiva no líquido. A rocha por cima dele o tapa. */
function medirLiquido(formas, campo) {
  const { passo, L, A, nivel, desce } = campo
  const e = 0.5 / passo
  const M = { x0: 0, y0: 0, L, A }
  const lista = formas.map((f) => ({ agua: f.faz === 'agua', raio: f.raio, linha: tracoDaForma(f), medir: medidorDaForma(f), caixa: caixaDosPontos(tracoDaForma(f), (f.raio || 0) + 3.5) }))
  const riscado = new Uint8Array(L * A)
  for (const f of lista) {
    const linha = f.linha.map(([x, y]) => [x * e, y * e])
    const por = (q) => { riscado[q] = f.agua ? 1 : 0 }
    if (f.raio) varrerLinha(M, linha.length > 1 ? enxugar(linha, 0.05) : [linha[0], linha[0]], f.raio * e, por)
    else varrerContorno(M, linha, por)
  }
  const longe = new Float32Array(L * A)
  for (let q = 0; q < longe.length; q += 1) longe[q] = riscado[q] ? 120 : -120
  const exata = new Uint8Array(L * A)
  const volta = passo < 1 ? 3 : 2
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      if (!(i + 1 < L && riscado[q + 1] !== riscado[q]) && !(j + 1 < A && riscado[q + L] !== riscado[q])) continue
      for (let v = Math.max(0, j - volta + 1); v <= Math.min(A - 1, j + volta); v += 1) exata.fill(1, v * L + Math.max(0, i - volta + 1), v * L + Math.min(L - 1, i + volta) + 1)
    }
  }
  for (let j = 0, q = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1, q += 1) {
      if (!exata[q]) continue
      const [x, y] = [(i + 0.5) * passo, (j + 0.5) * passo]
      let d = -4
      for (const f of lista) {
        if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
        const s = f.medir(x, y)
        d = f.agua ? Math.max(d, s) : Math.min(d, -s)
      }
      longe[q] = d + ruido(x * 0.3 + 60, y * 0.3) * 0.8 + ruido(x * 0.95, y * 0.95 + 60) * 0.3
    }
  }
  espalhar(longe, new Uint8Array(L * A), exata, L, A, passo)
  const pronto = new Int16Array(L * A)
  for (let q = 0; q < pronto.length; q += 1) pronto[q] = Math.round(entre(nivel[q] >= SERRA && longe[q] > 0 ? -desce[q] / ESCALA - 0.02 : longe[q], -120, 120) * ESCALA)
  return pronto
}

// ---------------------------------------------------------------- guarda e leitura

/** Poucos e para todos os estados, como os da água: a pilha do desfazer pode ter dezenas de encostas diferentes. */
const CAMPOS_GUARDADOS = 6
let campos = []

/** O campo do estado, `null` no chão plano. Trocar a neve, a luz ou puxar uma rua não o refaz. */
export function andaresDoEstado(estado) {
  const { relevo } = estado
  if (!relevo) return null
  const doLiquido = relevo.liquido && relevo.liquido.formas
  const k = campos.findIndex((v) => v.formas === relevo.formas && v.doLiquido === doLiquido && v.alturas === relevo.alturas && v.base === relevo.base && v.largura === estado.largura && v.altura === estado.altura)
  if (k > 0) campos.unshift(...campos.splice(k, 1))
  if (k >= 0) return campos[0].campo
  const campo = fazerCampo(relevo, estado.largura, estado.altura)
  campos = [{ formas: relevo.formas, doLiquido, alturas: relevo.alturas, base: relevo.base, largura: estado.largura, altura: estado.altura, campo }, ...campos.slice(0, CAMPOS_GUARDADOS - 1)]
  return campo
}

/** O que `lerAndar` achou no último ponto. Um só para todos: o pintor pergunta 65 mil vezes por azulejo. */
export const aqui = { nivel: 0, desce: 0, abaixo: 0, sobe: 0, acima: 0 }

/** Andar e distâncias num ponto, com a beira lisa por dentro das casas da malha. */
export function lerAndar(campo, x, y) {
  const { passo, L, A, nivel, desce, sobe, abaixo, acima } = campo
  const u = entre(x / passo - 0.5, 0, L - 1.001)
  const v = entre(y / passo - 0.5, 0, A - 1.001)
  const i = Math.floor(u)
  const j = Math.floor(v)
  const q = j * L + i
  const f = u - i
  const g = v - j
  const [q1, q2, q3] = [q + 1, q + L, q + L + 1]
  const [n0, n1, n2, n3] = [nivel[q], nivel[q1], nivel[q2], nivel[q3]]
  const [w0, w1, w2, w3] = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g]
  if (n0 === n1 && n0 === n2 && n0 === n3) {
    aqui.nivel = n0
    aqui.desce = (desce[q] * w0 + desce[q1] * w1 + desce[q2] * w2 + desce[q3] * w3) / ESCALA
    aqui.abaixo = abaixo[q]
    const [c0, c1, c2, c3] = [acima[q], acima[q1], acima[q2], acima[q3]]
    if (c0 === c1 && c0 === c2 && c0 === c3) {
      aqui.sobe = (sobe[q] * w0 + sobe[q1] * w1 + sobe[q2] * w2 + sobe[q3] * w3) / ESCALA
      aqui.acima = c0
      return aqui
    }
    // Onde o chão troca de parede vale a que pesa mais em volta, para a emenda não sair em degraus da malha; e cada lado
    // mede só a sua: a média das duas distâncias não é de nenhuma.
    const peso = (c) => (c0 === c ? w0 : 0) + (c1 === c ? w1 : 0) + (c2 === c ? w2 : 0) + (c3 === c ? w3 : 0)
    let dela = c0
    for (const c of [c1, c2, c3]) if (peso(c) > peso(dela)) dela = c
    aqui.sobe = ((c0 === dela ? sobe[q] * w0 : 0) + (c1 === dela ? sobe[q1] * w1 : 0) + (c2 === dela ? sobe[q2] * w2 : 0) + (c3 === dela ? sobe[q3] * w3 : 0)) / peso(dela) / ESCALA
    aqui.acima = dela
    return aqui
  }
  // Num canto com andares diferentes, a beira passa por dentro da casa: a distância com sinal diz de que lado se está.
  const ate = (t) => ((n0 >= t ? desce[q] : -sobe[q]) * w0 + (n1 >= t ? desce[q1] : -sobe[q1]) * w1 + (n2 >= t ? desce[q2] : -sobe[q2]) * w2 + (n3 >= t ? desce[q3] : -sobe[q3]) * w3) / ESCALA
  let t = Math.max(n0, n1, n2, n3)
  const fundo = Math.min(n0, n1, n2, n3)
  const maisBaixo = (de) => Math.max(n0 < de ? n0 : -1, n1 < de ? n1 : -1, n2 < de ? n2 : -1, n3 < de ? n3 : -1)
  const daMalha = (lista, n) => {
    const [a, b, c, e] = [n0 === n ? w0 : 0, n1 === n ? w1 : 0, n2 === n ? w2 : 0, n3 === n ? w3 : 0]
    const soma = a + b + c + e
    return soma < 1e-6 ? 0.02 : (lista[q] * a + lista[q1] * b + lista[q2] * c + lista[q3] * e) / soma / ESCALA
  }
  const daCasa = (n) => (n0 === n ? q : n1 === n ? q1 : n2 === n ? q2 : q3)
  aqui.sobe = -1
  while (t > fundo) {
    const d = ate(t)
    if (d > 0) {
      aqui.nivel = t
      aqui.desce = d
      aqui.abaixo = maisBaixo(t)
      if (aqui.sobe < 0) {
        aqui.sobe = daMalha(sobe, t)
        aqui.acima = acima[daCasa(t)]
      }
      return aqui
    }
    aqui.sobe = Math.max(0.001, -d)
    aqui.acima = t
    t = maisBaixo(t)
  }
  aqui.nivel = fundo
  aqui.desce = daMalha(desce, fundo)
  aqui.abaixo = abaixo[daCasa(fundo)]
  return aqui
}

/** A distância até a margem do líquido, positiva dentro dele. */
export function liquidoEm(campo, x, y) {
  if (!campo.liquido) return -120
  const { passo, L, A, liquido } = campo
  const u = entre(x / passo - 0.5, 0, L - 1.001)
  const v = entre(y / passo - 0.5, 0, A - 1.001)
  const i = Math.floor(u)
  const j = Math.floor(v)
  const q = j * L + i
  const [f, g] = [u - i, v - j]
  return ((liquido[q] * (1 - f) + liquido[q + 1] * f) * (1 - g) + (liquido[q + L] * (1 - f) + liquido[q + L + 1] * f) * g) / ESCALA
}

export const quedaEntre = (campo, de, ate) => campo.alturas[de] - campo.alturas[ate]

/** O ponto está na face de um penhasco, isto é, em cima do chão que ela come? */
export function naFace(campo, x, y) {
  const { nivel, sobe, acima } = lerAndar(campo, x, y)
  return acima !== NENHUM && sobe < larguraDaFace(quedaEntre(campo, acima, nivel))
}

/** Aqui não cabe casa deste andar: outro andar, abismo, rocha, pé da parede, beira de onde se cai ou margem. */
export function proibeCasa(campo, x, y, andar) {
  const { nivel, desce, abaixo, sobe, acima } = lerAndar(campo, x, y)
  if (nivel !== andar) return true
  if (abaixo !== NENHUM && desce < FOLGA_DA_BEIRA) return true
  if (acima !== NENHUM && sobe < larguraDaFace(quedaEntre(campo, acima, nivel)) + FOLGA_DO_PE) return true
  return liquidoEm(campo, x, y) > -FOLGA_DO_LIQUIDO
}

/** Para onde a parede de cima se afasta: o rumo que sai do penhasco. */
export function rumoDaParede(campo, x, y) {
  const e = 0.6
  const em = (a, b) => {
    const { nivel, sobe } = lerAndar(campo, a, b)
    return nivel === ROCHA ? -aqui.desce : sobe
  }
  const [gx, gy] = [em(x + e, y) - em(x - e, y), em(x, y + e) - em(x, y - e)]
  const l = comprimento(gx, gy)
  return l < 0.05 ? null : [gx / l, gy / l]
}

/** O andar em que está a maior parte de um contorno; é nele que as casas do bairro nascem. */
export function andarDoContorno(campo, contorno) {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const passo = Math.max(1, Math.sqrt(((x1 - x0) * (y1 - y0)) / 900))
  const conta = new Array(ROCHA + 1).fill(0)
  for (let y = y0 + passo / 2; y < y1; y += passo) for (let x = x0 + passo / 2; x < x1; x += passo) if (dentroDoContorno(contorno, x, y)) conta[lerAndar(campo, x, y).nivel] += 1
  let melhor = 1
  for (let n = 1; n <= ANDAR_MAIS_ALTO; n += 1) if (conta[n] > conta[melhor]) melhor = n
  return melhor
}

/** Os quarteirões em que dois campos diferem; `null` se as malhas nem se comparam. */
export function andaresMudados(a, b, lado) {
  if (a.L !== b.L || a.A !== b.A || a.passo !== b.passo || a.alturas.some((v, k) => v !== b.alturas[k] && v !== null)) return null
  const quais = new Set()
  /** Longe da beira a distância não aparece no desenho; na serra e na rocha, sim, até a crista. */
  const visto = (v) => Math.min(v, 16 * ESCALA)
  for (let q = 0; q < a.nivel.length; q += 1) {
    const igual = a.nivel[q] === b.nivel[q] && visto(a.desce[q]) === visto(b.desce[q]) && visto(a.sobe[q]) === visto(b.sobe[q])
      && (a.liquido ? entre(a.liquido[q], -1024, 1536) : -1024) === (b.liquido ? entre(b.liquido[q], -1024, 1536) : -1024)
    if (!igual) quais.add(Math.floor(((q % a.L) * a.passo) / lado) * 4096 + Math.floor((Math.floor(q / a.L) * a.passo) / lado))
  }
  return [...quais].map((k) => {
    const [i, j] = [Math.floor(k / 4096), k % 4096]
    return [i * lado, j * lado, (i + 1) * lado, (j + 1) * lado]
  })
}

/**
 * A ÁGUA do mapa. O estado guarda só os traços do mestre (`estado.agua.formas`, a última vence); daqui sai o campo: a
 * distância de cada ponto até a beira, positiva dentro da água. Casa, rua, muralha, desenho e onda leem o mesmo campo,
 * por isso ninguém discorda de onde o mar começa. Estado sem `agua` é mapa seco, e nada daqui roda.
 *
 * Uma forma: `{ id, faz: 'agua' | 'terra', p, raio?, folga?, beira: 'praia' | 'falesia' | 'cais' }`. Com `raio` é pincel; sem ele,
 * contorno fechado, que `folga` alarga.
 */
import { Blocos, amostrar, caixaDosPontos, comprimento, curva, dentroDoContorno, distanciaAoTrecho, entre, enxugar, medirLinha, pontoMaisPerto, ruido, varrerContorno, varrerLinha } from './contas.js'

export const [PRAIA, FALESIA, CAIS] = [0, 1, 2]
/** Quanto de chão a beira come antes de uma casa caber: a areia inteira, a borda da pedra, o calçamento. */
const FOLGA_DA_BEIRA = [4.4, 1.3, 0.7]
/** Largura da areia, da beira para dentro. */
export const LARGURA_DA_AREIA = 3.8
/** Mapa maior que este usa malha de 1 quadrado: a de meio seria de milhões de casas a cada pincelada. */
const LADO_DA_MALHA_FINA = 520
const ESCALA_DO_CAMPO = 256
const LONGE = 120

export const CORES_DA_AGUA = [
  { id: 'mar', nome: 'Mar aberto', tom: [84, 148, 156] },
  { id: 'recife', nome: 'Recife', tom: [92, 160, 152] },
  { id: 'frio', nome: 'Mar frio', tom: [84, 116, 138] },
  { id: 'rio', nome: 'Rio', tom: [104, 134, 112] },
  { id: 'abismo', nome: 'Abismo', tom: [46, 50, 60], raso: [70, 70, 74], fundo: [17, 20, 29] },
  { id: 'turquesa', nome: 'Turquesa', tom: [58, 158, 172], raso: [132, 212, 204], fundo: [48, 134, 160] },
]
/** A areia e a pedra da beira: a primeira de cada lista é a de sempre, e não fica guardada. */
export const AREIAS = [['clara', 'Clara'], ['dourada', 'Dourada'], ['rosada', 'Rosada']]
export const ROCHAS = [['cinza', 'Cinza'], ['rosada', 'Rosada']]
export const AGUA_PADRAO = { cor: 'mar', ondas: 0.6 }

const tracos = new WeakMap()
/** O traço suave de uma forma: a linha do pincel ou o contorno fechado. */
export function tracoDaForma(forma) {
  let t = tracos.get(forma)
  // O cais é reto de quina a quina: amolecer a linha dele deixava uma lasca de grama entre a pedra e a água.
  if (!t) tracos.set(forma, (t = forma.reta ? forma.p : curva(forma.raio ? forma.p : [...forma.p, forma.p[0]], 1)))
  return t
}

const caixas = new WeakMap()
/** Quanto o ponto está dentro da forma (negativo fora; bem longe dela, qualquer negativo). */
function dentroDaForma(forma, x, y) {
  const linha = tracoDaForma(forma)
  let caixa = caixas.get(forma)
  if (!caixa) caixas.set(forma, (caixa = caixaDosPontos(linha, forma.raio || forma.folga || 0)))
  if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) return -1
  const { d } = pontoMaisPerto(linha, x, y)
  if (forma.raio) return forma.raio - d
  return (dentroDoContorno(linha, x, y) ? d : -d) + (forma.folga || 0)
}

/** Mais longe que isto da beira, o quanto exato não importa: quem manda ali é outra forma. */
const PERTO_DA_BEIRA = 4
const indices = new WeakMap()

/**
 * A mesma conta de `dentroDaForma`, para milhares de pontos junto da margem: só olha os trechos vizinhos. Longe da beira
 * responde `PERTO_DA_BEIRA`, com o sinal certo.
 */
export function medidorDaForma(forma) {
  let indice = indices.get(forma)
  if (!indice) {
    const linha = tracoDaForma(forma)
    const [trechos, porFaixa] = [new Blocos(8), new Map()]
    const alcance = (forma.raio || forma.folga || 0) + PERTO_DA_BEIRA
    for (let i = linha.length > 1 ? 1 : 0; i < linha.length; i += 1) {
      const t = { a: linha[Math.max(0, i - 1)], b: linha[i] }
      trechos.por(caixaDosPontos([t.a, t.b], alcance), t)
      if (!forma.raio) for (let y = Math.floor(Math.min(t.a[1], t.b[1])); y <= Math.max(t.a[1], t.b[1]); y += 1) porFaixa.set(y, [...(porFaixa.get(y) || []), t])
    }
    indices.set(forma, (indice = { trechos, porFaixa }))
  }
  const { trechos, porFaixa } = indice
  return (x, y) => {
    let d = PERTO_DA_BEIRA + (forma.raio || forma.folga || 0)
    for (const { a, b } of trechos.perto([x, y, x, y])) d = Math.min(d, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]))
    if (forma.raio) return forma.raio - d
    let dentro = false
    for (const { a, b } of porFaixa.get(Math.floor(y)) || []) if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) dentro = !dentro
    return (dentro ? d : -d) + (forma.folga || 0)
  }
}

/** Há água neste ponto? Pela conta direta dos traços, sem malha: é a que confere as outras. */
export function aguaNoPonto(agua, x, y) {
  for (let i = agua.formas.length - 1; i >= 0; i -= 1) if (dentroDaForma(agua.formas[i], x, y) > 0) return agua.formas[i].faz === 'agua'
  return agua.base === 'agua'
}

/** O lado da água de um cais: 1 à esquerda de quem anda na linha, -1 à direita. */
export function ladoDaAgua(agua, linha, largura) {
  const medida = medirLinha(linha)
  let votos = 0
  for (let s = 0.5; s < medida.total; s += 2) {
    const [a, b] = [medida.em(s), medida.em(Math.min(medida.total, s + 0.5))]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    for (const lado of [1, -1]) if (aguaNoPonto(agua, a[0] + n[0] * lado * (largura / 2 + 2), a[1] + n[1] * lado * (largura / 2 + 2))) votos += lado
  }
  return votos >= 0 ? 1 : -1
}

/** O cais refaz a beira: a faixa dele é terra firme e, na frente, a água encosta direto na pedra. */
function formasDoCais(agua, cais) {
  const lado = ladoDaAgua(agua, cais.p, cais.largura)
  const medida = medirLinha(cais.p)
  const frente = []
  for (let s = 1.6; s <= medida.total - 1.6; s += 1) {
    const [a, b] = [medida.em(s - 0.5), medida.em(s + 0.5)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const f = lado * (cais.largura / 2 + 1.3)
    frente.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * f, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * f])
  }
  const faixa = { faz: 'terra', reta: true, p: cais.p, raio: cais.largura / 2 - 0.1, beira: 'praia' }
  return frente.length > 1 ? [{ faz: 'agua', reta: true, p: frente, raio: 1.5, beira: 'praia' }, faixa] : [faixa]
}

/**
 * O campo: `{ passo, L, A, d, beira }`. `d` em 1/256 de quadrado; `beira` diz se a margem mais perto é praia, falésia ou
 * cais. A conta exata vale na margem; dali para fora a distância se espalha pela malha.
 */
export function fazerCampo(agua, largura, altura, cais = []) {
  const passo = Math.max(largura, altura) > LADO_DA_MALHA_FINA ? 1 : 0.5
  const [L, A] = [Math.ceil(largura / passo), Math.ceil(altura / passo)]
  // As contas de varrer andam em meio quadrado: na malha grossa, os pontos vão pela metade.
  const e = 0.5 / passo
  const M = { x0: 0, y0: 0, L, A }
  const molhada = new Uint8Array(L * A).fill(agua.base === 'agua' ? 1 : 0)
  const formas = [...agua.formas, ...cais.flatMap((c) => formasDoCais(agua, c))].map((f) => {
    const linha = tracoDaForma(f)
    return { ...f, linha, medir: medidorDaForma(f), caixa: caixaDosPontos(linha, (f.raio || f.folga || 0) + 3), qual: f.beira === 'falesia' ? FALESIA : f.beira === 'cais' ? CAIS : PRAIA }
  })
  for (const f of formas) {
    const vale = f.faz === 'agua' ? 1 : 0
    const linha = f.linha.map(([x, y]) => [x * e, y * e])
    if (!f.raio) varrerContorno(M, linha, (q) => { molhada[q] = vale })
    if (f.raio || f.folga) varrerLinha(M, enxugar(linha, 0.05), (f.raio || f.folga) * e, (q) => { molhada[q] = vale })
  }

  const longe = new Float32Array(L * A)
  const beira = new Uint8Array(L * A)
  const exata = new Uint8Array(L * A)
  for (let q = 0; q < longe.length; q += 1) longe[q] = molhada[q] ? LONGE : -LONGE
  const volta = passo < 1 ? 2 : 1
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const q = j * L + i
      if (!(i + 1 < L && molhada[q + 1] !== molhada[q]) && !(j + 1 < A && molhada[q + L] !== molhada[q])) continue
      for (let v = Math.max(0, j - volta + 1); v <= Math.min(A - 1, j + volta); v += 1) for (let u = Math.max(0, i - volta + 1); u <= Math.min(L - 1, i + volta); u += 1) exata[v * L + u] = 1
    }
  }
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) if (exata[q]) medirNaBeira(q, (i + 0.5) * passo, (j + 0.5) * passo)
  espalhar(longe, beira, exata, L, A, passo)
  const d = new Int16Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = Math.round(entre(longe[q], -LONGE, LONGE) * ESCALA_DO_CAMPO)
  return { passo, L, A, d, beira }

  function medirNaBeira(q, x, y) {
    let d = agua.base === 'agua' ? LONGE : -LONGE
    let qual = PRAIA
    for (const f of formas) {
      if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
      const s = f.medir(x, y)
      const novo = f.faz === 'agua' ? Math.max(d, s) : Math.min(d, -s)
      if (novo !== d) qual = f.qual
      d = novo
    }
    // A margem à mão nunca é régua; a do cais e a do canal de pedra são.
    let doCais = Infinity
    for (const c of cais) doCais = Math.min(doCais, pontoMaisPerto(c.p, x, y).d - c.largura / 2)
    if (doCais < 1.6) qual = CAIS
    const treme = qual === FALESIA ? ruido(x * 0.8, y * 0.8) * 0.75 + ruido(x * 0.3, y * 0.3) * 0.25 : ruido(x * 0.28, y * 0.28) * 0.7 + ruido(x * 0.9 + 7, y * 0.9) * 0.25
    longe[q] = d + (qual === CAIS && doCais >= 1.6 ? 0 : treme * entre((doCais - 1) / 3, 0, 1))
    beira[q] = qual
  }
}

/** Espalha a distância das casas exatas para o resto, em duas passadas; os saltos de cavalo tiram a cara de octógono. */
export function espalhar(longe, beira, exata, L, A, passo) {
  const viz = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-2, -1, 2.2361], [2, -1, 2.2361], [-1, -2, 2.2361], [1, -2, 2.2361]]
  for (const s of [1, -1]) {
    const saltos = viz.map(([x, y, c]) => [x * s, y * s, y * s * L + x * s, c * passo])
    for (let j = s > 0 ? 0 : A - 1; j >= 0 && j < A; j += s) {
      for (let i = s > 0 ? 0 : L - 1; i >= 0 && i < L; i += s) {
        const q = j * L + i
        if (exata[q]) continue
        const lado = longe[q] >= 0 ? 1 : -1
        let menor = longe[q] * lado
        for (const [x, y, pula, custo] of saltos) {
          const u = i + x
          const v = j + y
          if (u < 0 || v < 0 || u >= L || v >= A) continue
          // Beira que ninguém mediu não é beira: na vista da jogadora, o que ela não viu não faz praia.
          if (longe[q + pula] === LONGE || longe[q + pula] === -LONGE) continue
          const t = longe[q + pula] * lado + custo
          if (t >= menor) continue
          menor = t
          beira[q] = beira[q + pula]
        }
        longe[q] = lado * Math.max(menor, 0.02)
      }
    }
  }
}

/**
 * Os últimos campos feitos. Poucos e para todos os estados: num mapa cheio cada um tem 5 MB, e a pilha do desfazer pode
 * ter dezenas de costas diferentes.
 */
const CAMPOS_GUARDADOS = 8
let campos = []
const caisDoEstado = (estado) => estado.ruas.filter((r) => r.feitio === 'cais')

/** O campo que já está feito, ou `null`: a página pergunta sem parar para fazer a conta. */
export function campoPronto(estado, cais = caisDoEstado(estado)) {
  const { formas, base } = estado.agua
  const k = campos.findIndex((v) => v.formas === formas && v.base === base && v.L === estado.largura && v.A === estado.altura && v.cais.length === cais.length && v.cais.every((p, i) => p === cais[i].p))
  if (k < 0) return null
  if (k) campos.unshift(...campos.splice(k, 1))
  return campos[0].campo
}
/** Guarda um campo feito em outro lugar (a conta) para este estado. */
export function lembrarCampo(estado, campo, cais = caisDoEstado(estado)) {
  campos = [{ formas: estado.agua.formas, base: estado.agua.base, L: estado.largura, A: estado.altura, cais: cais.map((c) => c.p), campo }, ...campos.slice(0, CAMPOS_GUARDADOS - 1)]
}

/** O campo do estado (`null` no mapa seco). Trocar a cor ou puxar uma rua comum não o refaz. */
export function campoDoEstado(estado, comCais = true) {
  if (!estado.agua) return null
  const cais = comCais ? caisDoEstado(estado) : []
  const pronto = campoPronto(estado, cais)
  if (pronto) return pronto
  const campo = fazerCampo(estado.agua, estado.largura, estado.altura, cais)
  lembrarCampo(estado, campo, cais)
  return campo
}

/** A distância até a margem neste ponto: positiva na água. */
export function aguaEm({ passo, L, A, d }, x, y) {
  const u = entre(x / passo - 0.5, 0, L - 1.001)
  const v = entre(y / passo - 0.5, 0, A - 1.001)
  const i = Math.floor(u)
  const j = Math.floor(v)
  const q = j * L + i
  const f = u - i
  const g = v - j
  return ((d[q] * (1 - f) + d[q + 1] * f) * (1 - g) + (d[q + L] * (1 - f) + d[q + L + 1] * f) * g) / ESCALA_DO_CAMPO
}
export const beiraEm = ({ passo, L, A, beira }, x, y) => beira[entre(Math.floor(y / passo), 0, A - 1) * L + entre(Math.floor(x / passo), 0, L - 1)]

/** Para onde a água fica mais funda. */
export function rumoDoMar(campo, x, y) {
  const e = 0.5
  const gx = aguaEm(campo, x + e, y) - aguaEm(campo, x - e, y)
  const gy = aguaEm(campo, x, y + e) - aguaEm(campo, x, y - e)
  const l = comprimento(gx, gy)
  return l < 0.05 ? null : [gx / l, gy / l]
}

/** O chão deste ponto está perto demais da água para uma casa? */
export const molhaACasa = (campo, x, y, perdao = 0) => aguaEm(campo, x, y) > perdao - FOLGA_DA_BEIRA[beiraEm(campo, x, y)]

/** O ponto mais perto em que a margem está a `nivel` quadrados. */
export function noNivel(campo, x, y, nivel, voltas = 24) {
  for (let k = 0; k < voltas; k += 1) {
    const falta = nivel - aguaEm(campo, x, y)
    if (Math.abs(falta) < 0.03) break
    const g = rumoDoMar(campo, x, y)
    if (!g) return null
    x += g[0] * falta * 0.9
    y += g[1] * falta * 0.9
  }
  return [x, y]
}

/** Anda pela margem, a `nivel` quadrados dela, de A até B. Dos dois lados possíveis, o que acompanha a `guia` (ou o mais curto). */
export function pelaMargem(campo, A, B, nivel, guia = null) {
  const [a, b] = [noNivel(campo, ...A, nivel), noNivel(campo, ...B, nivel)]
  if (!a || !b) return null
  let melhor = null
  for (const lado of [1, -1]) {
    const p = [a]
    let chegou = false
    for (let k = 0; k < 900 && !chegou; k += 1) {
      const [x, y] = p[p.length - 1]
      const g = rumoDoMar(campo, x, y)
      const v = g && noNivel(campo, x - g[1] * lado, y + g[0] * lado, nivel, 3)
      if (!v || v[0] < 0 || v[1] < 0 || v[0] > campo.L * campo.passo || v[1] > campo.A * campo.passo) break
      if (k > 6 && comprimento(v[0] - a[0], v[1] - a[1]) < 0.7) break
      p.push(v)
      chegou = comprimento(v[0] - b[0], v[1] - b[1]) < 1.1
    }
    if (!chegou) continue
    p.push(b)
    const nota = guia ? p.reduce((s, v) => s + pontoMaisPerto(guia, ...v).d, 0) / p.length + p.length * 0.002 : p.length
    if (!melhor || nota < melhor.nota) melhor = { nota, p }
  }
  return melhor && melhor.p
}

/** Os trechos de uma linha que passam na água: `{ s0, s1, abre, fecha }`, com `abre`/`fecha` quando ela começa ou acaba nela. */
export function trechosNaAgua(campo, linha, { fundo = 0.15, emenda = 1.5, menor = 0.75 } = {}) {
  const pontos = amostrar(linha, 0.25)
  const trechos = []
  let s = 0
  pontos.forEach((p, i) => {
    if (i) s += comprimento(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1])
    if (aguaEm(campo, p[0], p[1]) <= fundo) return
    const u = trechos[trechos.length - 1]
    if (u && s - u.s1 <= emenda) u.s1 = s
    else trechos.push({ s0: s, s1: s })
  })
  return trechos.filter((t) => t.s1 - t.s0 >= menor).map((t) => ({ ...t, abre: t.s0 < 0.3, fecha: t.s1 > s - 0.3, total: s }))
}

/** O pedaço da linha entre `s0` e `s1`, com as quinas dela. */
export function pedacoDaLinha(linha, s0, s1) {
  const medida = medirLinha(linha)
  const o = [medida.em(Math.max(0, s0))]
  let s = 0
  for (let i = 1; i < linha.length; i += 1) {
    s += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
    if (s > s0 + 0.01 && s < s1 - 0.01) o.push(linha[i])
  }
  o.push(medida.em(Math.min(medida.total, s1)))
  return o
}

/** Ponto colado na beira do mapa sai dele: senão o mar puxado até o canto ganharia praia na moldura. */
export function passarDaMoldura(p, largura, altura) {
  const fora = (v, limite) => (v < 2.5 ? -30 : v > limite - 2.5 ? limite + 30 : v)
  return p.map(([x, y]) => [fora(x, largura), fora(y, altura)])
}

/** Até onde a água que ela viu continua por baixo da névoa: sem isto a beira do que se conhece viraria praia. */
const ALEM_DO_VISTO = 3
/** Números de cada item da margem na malha de `n` casas por quadrado: x, y, as distâncias e o tipo da beira. */
export const itemDaMargem = (n) => 3 + n * n
export const casasPorQuadrado = (largura, altura) => (Math.max(largura, altura) > LADO_DA_MALHA_FINA ? 1 : 2)

/**
 * Monta o campo com o que se sabe da água, vindo do pacote da jogadora: `margem` são os quadrados com a distância medida
 * (ver `itemDaMargem`), `fundo` as faixas `y, x0, x1` de água longe de qualquer beira que ela viu.
 */
export function campoConhecido({ margem, fundo }, largura, altura) {
  const n = casasPorQuadrado(largura, altura)
  const passo = 1 / n
  const [L, A] = [Math.ceil(largura * n), Math.ceil(altura * n)]
  const longe = new Float32Array(L * A).fill(-LONGE)
  const beira = new Uint8Array(L * A)
  const exata = new Uint8Array(L * A)
  const molhar = (y, x0, x1) => {
    for (let v = Math.max(0, (y - ALEM_DO_VISTO) * n); v < Math.min(A, (y + 1 + ALEM_DO_VISTO) * n); v += 1) longe.fill(LONGE, v * L + Math.max(0, x0 - ALEM_DO_VISTO) * n, v * L + Math.min(L, (x1 + ALEM_DO_VISTO) * n))
  }
  const item = itemDaMargem(n)
  for (let k = 0; k < fundo.length; k += 3) molhar(fundo[k], fundo[k + 1], fundo[k + 2])
  for (let k = 0; k < margem.length; k += item) if (margem[k + 2] > 0) molhar(margem[k + 1], margem[k], margem[k] + 1)
  for (let k = 0; k < margem.length; k += item) {
    for (let v = 0; v < n; v += 1) {
      for (let u = 0; u < n; u += 1) {
        const q = (margem[k + 1] * n + v) * L + margem[k] * n + u
        longe[q] = margem[k + 2 + v * n + u] / ESCALA_DO_CAMPO
        beira[q] = margem[k + 2 + n * n]
        exata[q] = 1
      }
    }
  }
  espalhar(longe, beira, exata, L, A, passo)
  return { passo, L, A, d: Int16Array.from(longe, (v) => Math.round(v * ESCALA_DO_CAMPO)), beira }
}

/**
 * A espuma em volta do que quebra a onda (quebra-mar e pé de ponte), de 0 a 255 por casa da malha: o véu da água a lê
 * para bater ali também.
 */
export function espumaDasObras(campo, obras) {
  const espuma = new Uint8Array(campo.L * campo.A)
  const M = { x0: 0, y0: 0, L: campo.L, A: campo.A }
  const e = 0.5 / campo.passo
  for (const o of obras) {
    if (o.tipo !== 'quebramar' && o.tipo !== 'pedra' && o.tipo !== 'casas' && o.tipo !== 'castelo') continue
    const alcance = o.tipo === 'quebramar' ? 1.6 : 0.8
    varrerLinha(M, o.linha.map(([x, y]) => [x * e, y * e]), (o.largura / 2 + alcance) * e, (q) => {
      const { d } = pontoMaisPerto(o.linha, ((q % campo.L) + 0.5) * campo.passo, (Math.floor(q / campo.L) + 0.5) * campo.passo)
      espuma[q] = Math.max(espuma[q], Math.round(255 * entre(1 - (d - o.largura / 2) / alcance, 0, 1)))
    })
  }
  return espuma
}

/** Os quarteirões em que duas águas diferem, contando só a parte que se vê (a areia e o raso). */
export function aguaMudada(a, b, lado) {
  if (a.L !== b.L || a.A !== b.A || a.passo !== b.passo) return null
  const quais = new Set()
  const visto = (v) => entre(v, -5 * ESCALA_DO_CAMPO, 9 * ESCALA_DO_CAMPO)
  for (let q = 0; q < a.d.length; q += 1) {
    if (a.d[q] === b.d[q] && a.beira[q] === b.beira[q]) continue
    if (visto(a.d[q]) === visto(b.d[q]) && (a.beira[q] === b.beira[q] || Math.abs(visto(a.d[q])) !== Math.abs(a.d[q]))) continue
    quais.add(Math.floor(((q % a.L) * a.passo) / lado) * 4096 + Math.floor((Math.floor(q / a.L) * a.passo) / lado))
  }
  return [...quais].map((k) => {
    const [i, j] = [Math.floor(k / 4096), k % 4096]
    return [i * lado - 0.5, j * lado - 0.5, (i + 1) * lado + 0.5, (j + 1) * lado + 0.5]
  })
}

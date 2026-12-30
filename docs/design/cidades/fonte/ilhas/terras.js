/**
 * AS TERRAS DO MAPA: que pedaço de chão é ilha, e qual. Sai do campo da água por vizinhança, sem nada guardado: a ilha
 * que ele pintou com o pincel também é uma, com o cartão dela. O nome da ilha é o id da primeira forma de terra dela.
 */
import { caixaDosPontos } from '../contas.js'
import { aguaEm, campoPronto, tracoDaForma } from '../agua.js'

const RUMOS = 16
/** Forma de água cercada de terra por esta parte dos rumos é lagoa ou baía da ilha, e anda com ela. */
const CERCADA = 7
/** Ilhota menor que isto é pedra: não tem cartão. */
const MENOR_AREA = 26

const prontas = new WeakMap()

/** `null` enquanto a página não tem o campo da água; senão `{ ilhas, quem, daForma, cercadaPor }`. */
export function terrasDoEstado(estado) {
  if (!estado.agua) return null
  const campo = campoPronto(estado)
  if (!campo) return null
  let guardada = prontas.get(campo)
  if (!guardada || guardada.formas !== estado.agua.formas) prontas.set(campo, (guardada = { formas: estado.agua.formas, terras: medirTerras(estado, campo) }))
  return guardada.terras
}

function medirTerras({ agua, largura, altura }, campo) {
  const { passo, L, A, d } = campo
  const rotulos = new Int32Array(L * A)
  /** Por rótulo, a partir de 1: `{ celulas, x0, y0, x1, y1, naMoldura }`. */
  const partes = [null]
  const pilha = []
  for (let inicio = 0; inicio < rotulos.length; inicio += 1) {
    if (rotulos[inicio] || d[inicio] > 0) continue
    const r = partes.length
    const parte = { celulas: 0, x0: L, y0: A, x1: 0, y1: 0, naMoldura: false }
    rotulos[inicio] = r
    pilha.push(inicio)
    while (pilha.length) {
      const q = pilha.pop()
      const i = q % L
      const j = (q - i) / L
      parte.celulas += 1
      if (i < parte.x0) parte.x0 = i
      if (i > parte.x1) parte.x1 = i
      if (j < parte.y0) parte.y0 = j
      if (j > parte.y1) parte.y1 = j
      if (!i || !j || i === L - 1 || j === A - 1) parte.naMoldura = true
      if (i > 0) visitar(q - 1, r)
      if (i < L - 1) visitar(q + 1, r)
      if (j > 0) visitar(q - L, r)
      if (j < A - 1) visitar(q + L, r)
    }
    partes.push(parte)
  }
  function visitar(q, r) {
    if (rotulos[q] || d[q] > 0) return
    rotulos[q] = r
    pilha.push(q)
  }

  const rotuloEm = (x, y) => {
    const [i, j] = [Math.floor(x / passo), Math.floor(y / passo)]
    return i < 0 || j < 0 || i >= L || j >= A ? 0 : rotulos[j * L + i]
  }
  /** O rótulo mais perto do ponto, até `alcance` quadrados. */
  const rotuloPerto = (x, y, alcance = 0) => {
    const aqui = rotuloEm(x, y)
    if (aqui || !alcance) return aqui
    for (let r = passo; r <= alcance; r += passo) {
      const n = Math.max(8, Math.ceil((r / passo) * 5))
      for (let k = 0; k < n; k += 1) {
        const achado = rotuloEm(x + Math.cos((k / n) * Math.PI * 2) * r, y + Math.sin((k / n) * Math.PI * 2) * r)
        if (achado) return achado
      }
    }
    return 0
  }

  // No mapa que nasce de terra, o pedaço que chega na moldura é o continente: não é ilha de ninguém.
  const idDoRotulo = new Map()
  const formaDoRotulo = new Map()
  const rotuloDaForma = new Map()
  for (const f of agua.formas) {
    if (f.faz !== 'terra') continue
    const linha = tracoDaForma(f)
    const [x0, y0, x1, y1] = caixaDosPontos(linha)
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
    const provas = f.raio ? linha : [[cx, cy], ...linha.flatMap(([x, y]) => [[x + (cx - x) * 0.14, y + (cy - y) * 0.14], [x + (cx - x) * 0.05, y + (cy - y) * 0.05]])]
    const achada = provas.map(([x, y]) => rotuloEm(x, y)).find((r) => r > 0)
    if (!achada) continue
    rotuloDaForma.set(f.id, achada)
    if (idDoRotulo.has(achada) || partes[achada].celulas * passo * passo < MENOR_AREA || (agua.base === 'terra' && partes[achada].naMoldura)) continue
    idDoRotulo.set(achada, f.id)
    formaDoRotulo.set(achada, f)
  }

  const ilhas = new Map()
  for (const [rotulo, id] of idDoRotulo) {
    const { celulas, x0, y0, x1, y1 } = partes[rotulo]
    const area = celulas * passo * passo
    // O centro é o da forma que a fez: na meia-lua o meio da terra fica dentro da baía.
    const [fx0, fy0, fx1, fy1] = caixaDosPontos(tracoDaForma(formaDoRotulo.get(rotulo)))
    ilhas.set(id, { id, rotulo, area, x: (fx0 + fx1) / 2, y: (fy0 + fy1) / 2, r: Math.sqrt(area / Math.PI), caixa: [x0 * passo, y0 * passo, (x1 + 1) * passo, (y1 + 1) * passo] })
  }
  /** De quem é o chão do ponto: o id da ilha, `-1` para terra que não é ilha, `0` para o mar. */
  const quem = (x, y, alcance = 0) => {
    const r = rotuloPerto(x, y, alcance)
    return r ? idDoRotulo.get(r) ?? -1 : 0
  }
  /** A ilha que cerca este ponto de água, ou `0`. */
  const cercadaPor = (x, y) => {
    const votos = new Map()
    for (let k = 0; k < RUMOS; k += 1) {
      const [c, s] = [Math.cos((k / RUMOS) * Math.PI * 2), Math.sin((k / RUMOS) * Math.PI * 2)]
      for (let t = 0; t < 160; t += Math.max(1, passo)) {
        const dono = quem(x + c * t, y + s * t)
        if (!dono) continue
        votos.set(dono, (votos.get(dono) || 0) + 1)
        break
      }
    }
    const [melhor] = [...votos].sort((a, b) => b[1] - a[1])
    return melhor && melhor[0] > 0 && melhor[1] >= CERCADA ? melhor[0] : 0
  }
  /** De que ilha é a forma: a terra pelo chão que fez, a água pela terra que a cerca. */
  const daForma = (f) => {
    if (f.faz === 'terra') return idDoRotulo.get(rotuloDaForma.get(f.id)) ?? 0
    const [x0, y0, x1, y1] = caixaDosPontos(tracoDaForma(f))
    return cercadaPor((x0 + x1) / 2, (y0 + y1) / 2)
  }
  /** Os pontos da beira da ilha, um a cada tantos quadrados: servem para contornar e para saber se ela cabe em outro lugar. */
  const beiraDaIlha = (id, cada = 2) => {
    const { rotulo, caixa } = ilhas.get(id)
    const pontos = []
    const salto = Math.max(1, Math.round(cada / passo))
    for (let j = Math.floor(caixa[1] / passo); j < Math.ceil(caixa[3] / passo); j += 1) {
      for (let i = Math.floor(caixa[0] / passo); i < Math.ceil(caixa[2] / passo); i += 1) {
        const q = j * L + i
        if (rotulos[q] !== rotulo || (i + j) % salto) continue
        if (!i || !j || i === L - 1 || j === A - 1 || rotulos[q - 1] !== rotulo || rotulos[q + 1] !== rotulo || rotulos[q - L] !== rotulo || rotulos[q + L] !== rotulo) pontos.push([(i + 0.5) * passo, (j + 0.5) * passo])
      }
    }
    return pontos
  }
  /** A menos de `folga` quadrados do ponto há terra que não é desta ilha? */
  const outraTerraPerto = (id, x, y, folga) => {
    const { rotulo } = ilhas.get(id)
    for (let v = -folga; v <= folga; v += 1) for (let u = -folga; u <= folga; u += 1) {
      if (u * u + v * v > folga * folga) continue
      const r = rotuloEm(x + u, y + v)
      if (r && r !== rotulo) return true
    }
    return false
  }
  return { ilhas, quem, daForma, cercadaPor, beiraDaIlha, outraTerraPerto, largura, altura }
}

/** Os trechos da margem de uma ilha, para desenhar por cima do mapa: pares de pontos vizinhos no nível zero do campo. */
export function contornoDaIlha(estado, id) {
  const terras = terrasDoEstado(estado)
  const ilha = terras && terras.ilhas.get(id)
  if (!ilha) return []
  const campo = campoPronto(estado)
  const passo = 1
  const riscos = []
  const [x0, y0, x1, y1] = [Math.floor(ilha.caixa[0]) - 1, Math.floor(ilha.caixa[1]) - 1, Math.ceil(ilha.caixa[2]) + 1, Math.ceil(ilha.caixa[3]) + 1]
  const nivel = (x, y) => aguaEm(campo, x, y)
  for (let y = y0; y < y1; y += passo) {
    for (let x = x0; x < x1; x += passo) {
      const cantos = [[x, y], [x + passo, y], [x + passo, y + passo], [x, y + passo]]
      const v = cantos.map((p) => nivel(...p))
      const cruza = []
      for (let k = 0; k < 4; k += 1) {
        const [a, b] = [v[k], v[(k + 1) % 4]]
        if (a > 0 === b > 0) continue
        const t = a / (a - b)
        const [p, q] = [cantos[k], cantos[(k + 1) % 4]]
        cruza.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
      }
      if (cruza.length < 2 || terras.quem(x + passo / 2, y + passo / 2, 1.5) !== id) continue
      riscos.push([cruza[0], cruza[1]])
      if (cruza.length === 4) riscos.push([cruza[2], cruza[3]])
    }
  }
  return riscos
}

/** Quantas casas há na ilha e o que mais ela tem, para o cartão. */
export function oQueHaNaIlha(estado, id) {
  const terras = terrasDoEstado(estado)
  const marcos = (estado.marcos || []).filter((m) => terras.quem(m.x, m.y, 3) === id)
  const casas = estado.casas.filter((c) => terras.quem(c[1], c[2], 1) === id).length
  const murada = estado.muralhas.some((m) => m.p.filter((p) => terras.quem(...p, 3) === id).length > m.p.length / 2)
  const tem = casas ? (murada ? 'murada' : 'vila') : marcos.length ? marcos[0].tipo : 'nada'
  return { casas, tem, marcos: marcos.map((m) => m.tipo) }
}

/** A ilha debaixo do ponto, ou `null` no mar, no continente e enquanto o campo não chega. */
export function ilhaNoPonto(estado, x, y) {
  const terras = terrasDoEstado(estado)
  const id = terras ? terras.quem(x, y) : 0
  return id > 0 ? id : null
}

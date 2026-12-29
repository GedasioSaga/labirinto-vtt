/**
 * A MURALHA por partes: torres, portões e panos, calculados e nunca gravados, por isso a rua puxada depois ganha portão
 * sozinha. Na água o muro acaba numa torre com os pés no mar, ou segue a beira.
 */
import { caixaDosPontos, comprimento, cruzamentoDosTrechos, curto, entre, enxugar, medirLinha, mistura } from './contas.js'
import { campoDoEstado, pedacoDaLinha, pelaMargem, trechosNaAgua } from './agua.js'
import { linhaDaRua } from './ruas.js'

const RAIO_DO_TORREAO = 1.5
/** Quanto o muro entra na água antes da torre que o acaba. */
const PE_NA_AGUA = 2.5

const contornoDaMuralha = (m) => (m.fechada ? [...m.p, m.p[0]] : m.p)
const caixasSeTocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

const linhasFeitas = new WeakMap()

/** As linhas que o muro ocupa de verdade: `[{ p, fechada }]`. Em mapa seco é sempre uma só, a do mestre. */
export function linhasDaMuralha(estado, m) {
  const campo = campoDoEstado(estado)
  if (!campo) return [{ p: m.p, fechada: m.fechada }]
  const guardada = linhasFeitas.get(m)
  if (guardada && guardada.campo === campo) return guardada.linhas
  const linhas = cortarNaAgua(campo, m)
  linhasFeitas.set(m, { campo, linhas })
  return linhas
}
/** As mesmas linhas, com a volta fechada repetindo o primeiro ponto. */
export const tracosDaMuralha = (estado, m) => linhasDaMuralha(estado, m).map(contornoDaMuralha)

function cortarNaAgua(campo, m) {
  let linha = contornoDaMuralha(m)
  let molhados = trechosNaAgua(campo, linha, { fundo: 0.4, emenda: 4, menor: 3 })
  if (!molhados.length) return [{ p: m.p, fechada: m.fechada }]
  if (m.fechada) {
    // A volta fechada recomeça de dentro da água: assim nenhum pedaço de terra fica partido no começo do traço.
    const meio = (molhados[0].s0 + molhados[0].s1) / 2
    linha = [...pedacoDaLinha(linha, meio, molhados[0].total), ...pedacoDaLinha(linha, 0, meio).slice(1)]
    molhados = trechosNaAgua(campo, linha, { fundo: 0.4, emenda: 4, menor: 1 })
  }
  const { total } = molhados[0]
  const secos = []
  let ate = 0
  for (const t of [...molhados, { s0: total, s1: total }]) {
    if (t.s0 - ate > 4) secos.push([ate, t.s0])
    ate = t.s1
  }
  if (!secos.length) return []
  if (m.naAgua !== 'beira') return secos.map(([s0, s1]) => ({ p: pedacoDaLinha(linha, Math.max(0, s0 - PE_NA_AGUA), Math.min(total, s1 + PE_NA_AGUA)).map((v) => v.map(curto)), fechada: false }))
  const pedacos = secos.map(([s0, s1]) => pedacoDaLinha(linha, s0, s1))
  const nivel = -(m.largura / 2 + 1.4)
  const emendados = []
  for (const [i, p] of pedacos.entries()) {
    const proximo = pedacos[i + 1] || (m.fechada ? pedacos[0] : null)
    const margem = proximo && pelaMargem(campo, p[p.length - 1], proximo[0], nivel)
    emendados.push(...p, ...(margem ? enxugar(margem, 1) : []))
  }
  return [{ p: enxugar(emendados, 0.3).map((v) => v.map(curto)), fechada: m.fechada }]
}

const partes = new WeakMap()

/**
 * Torre em quina acima de `quina` graus, nas pontas da muralha aberta e a cada `cadaTorre` na reta; os dois torreões do
 * portão valem como a torre da quina colada nele.
 */
export function partesDaMuralha(estado, m) {
  const guardada = partes.get(m)
  const campo = campoDoEstado(estado)
  if (guardada && guardada.ruas === estado.ruas && guardada.campo === campo) return guardada.partes
  const porLinha = linhasDaMuralha(estado, m).map((l) => partesDaLinha(estado, { ...m, ...l }))
  const prontas = { torres: porLinha.flatMap((p) => p.torres), portoes: porLinha.flatMap((p) => p.portoes), panos: porLinha.flatMap((p) => p.panos) }
  partes.set(m, { ruas: estado.ruas, campo, partes: prontas })
  return prontas
}

function partesDaLinha(estado, m) {
  const linha = contornoDaMuralha(m)
  const medida = medirLinha(linha)
  const ate = [0]
  for (let i = 1; i < linha.length; i += 1) ate.push(ate[i - 1] + comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  const L = medida.total
  const distancia = (a, b) => (m.fechada ? Math.min(Math.abs(a - b), L - Math.abs(a - b)) : Math.abs(a - b))
  const em = (s) => medida.em(m.fechada ? ((s % L) + L) % L : entre(s, 0, L))

  const portoes = []
  for (const rua of estado.ruas) {
    if (rua.beco) continue
    const r = linhaDaRua(rua)
    for (let i = 1; i < linha.length; i += 1) {
      const [a, b] = [linha[i - 1], linha[i]]
      const caixa = caixaDosPontos([a, b])
      for (let k = 1; k < r.length; k += 1) {
        if (!caixasSeTocam(caixa, caixaDosPontos([r[k - 1], r[k]], 0.01))) continue
        const x = cruzamentoDosTrechos(a, b, r[k - 1], r[k])
        if (!x) continue
        const comp = ate[i] - ate[i - 1]
        const seno = Math.abs((b[0] - a[0]) * (r[k][1] - r[k - 1][1]) - (b[1] - a[1]) * (r[k][0] - r[k - 1][0])) / (comp * comprimento(r[k][0] - r[k - 1][0], r[k][1] - r[k - 1][1]))
        const s = ate[i - 1] + comprimento(x[0] - a[0], x[1] - a[1])
        const vao = (rua.largura + 1) / Math.max(0.55, seno)
        const junto = portoes.find((p) => distancia(p.s, s) < (p.vao + vao) / 2 + 1)
        // Dois cruzamentos colados (a rua que passa bem na quina, duas ruas juntas) viram um portão só, mais largo.
        if (junto) junto.vao = Math.max(junto.vao, 2 * distancia(junto.s, s) + vao)
        else portoes.push({ s, vao, giro: Math.atan2(b[1] - a[1], b[0] - a[0]) })
      }
    }
  }
  const torres = []
  const noPortao = (s, folga) => portoes.some((p) => distancia(p.s, s) <= p.vao / 2 + folga)
  const porTorre = (s, raio) => {
    const [x, y] = em(s)
    torres.push({ x: curto(x), y: curto(y), raio })
  }
  for (const p of portoes) {
    const [x, y] = em(p.s)
    p.x = curto(x)
    p.y = curto(y)
    p.vao = curto(p.vao)
    for (const lado of [-1, 1]) porTorre(p.s + lado * (p.vao / 2 + RAIO_DO_TORREAO * 0.8), RAIO_DO_TORREAO)
  }

  // Quinas fortes viram torre; entre duas delas, torres a cada tantos quadrados, encostadas nas quinas leves.
  const n = m.p.length
  const fortes = []
  const leves = []
  for (let i = 0; i < n; i += 1) {
    if (!m.fechada && (i === 0 || i === n - 1)) {
      fortes.push(ate[i])
      continue
    }
    const a = m.p[(i + n - 1) % n]
    const b = m.p[i]
    const c = m.p[(i + 1) % n]
    let vira = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))
    if (vira > Math.PI) vira = Math.PI * 2 - vira
    if ((vira * 180) / Math.PI > m.quina) fortes.push(ate[i])
    else leves.push(ate[i])
  }
  const raio = curto(Math.max(1.8, m.largura / 2 + 1))
  for (const s of fortes) if (!noPortao(s, RAIO_DO_TORREAO * 2.6)) porTorre(s, raio)
  const cortes = fortes.length ? fortes.map((s, i) => [s, i + 1 < fortes.length ? fortes[i + 1] : m.fechada ? fortes[0] + L : null]).filter((c) => c[1] !== null) : [[0, L]]
  if (!fortes.length && !noPortao(0, 4)) porTorre(0, raio)
  for (const [s0, s1] of cortes) {
    const quantas = Math.ceil((s1 - s0) / m.cadaTorre - 0.01)
    for (let k = 1; k < quantas; k += 1) {
      const s = s0 + ((s1 - s0) * k) / quantas
      const leve = leves.find((v) => Math.min(Math.abs(v - s), Math.abs(v + L - s)) < 3)
      const onde = leve === undefined ? s : leve
      if (!noPortao(onde, RAIO_DO_TORREAO * 2.6)) porTorre(onde, raio)
    }
  }
  return { torres, portoes: portoes.map(({ x, y, vao, giro }) => ({ x, y, vao, giro })), panos: panosDaMuralha(linha, ate, portoes, L, m.fechada) }
}

/** O muro sem os vãos dos portões, em pedaços curtos: é o que tapa a visão e o passo. */
function panosDaMuralha(linha, ate, portoes, L, fechada) {
  const vaos = portoes.flatMap(({ s, vao }) => {
    const [a, b] = [s - vao / 2, s + vao / 2]
    if (!fechada) return [[a, b]]
    return [[a, b], [a + L, b + L], [a - L, b - L]]
  })
  const panos = []
  for (let i = 1; i < linha.length; i += 1) {
    const comp = ate[i] - ate[i - 1]
    let livres = [[ate[i - 1], ate[i]]]
    for (const [a, b] of vaos) livres = livres.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([u, v]) => v - u > 0.05))
    for (const [p, q] of livres) {
      const no = (s) => [curto(mistura(linha[i - 1][0], linha[i][0], (s - ate[i - 1]) / comp)), curto(mistura(linha[i - 1][1], linha[i][1], (s - ate[i - 1]) / comp))]
      panos.push([no(p), no(q)])
    }
  }
  return panos
}

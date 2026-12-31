/**
 * AS ARMAS EM CIMA DA MURALHA e o andar dela. A escolha geral mora em `estado.armas`; cada muralha pode ter a dela em
 * `m.armas`, com os lugares que ele pôs (`postos`) e tirou (`tirados`) com o clique. O lugar de cada peça é conta: segue a
 * muralha quando ela muda, vira para fora da cidade e nunca cai num portão.
 */
import { comprimento, curto, dentroDoContorno, medirLinha, pontoMaisPerto, sorte } from '../contas.js'
import { partesDaMuralha, tracosDaMuralha } from '../muralha.js'
import { ARMAS, guarda, pondoEm } from './pecasDeGuerra.js'

export const TIPOS_DE_ARMA = [['nenhuma', 'Nada'], ['pequeno', 'Canhão pequeno'], ['comprido', 'Canhão comprido'], ['torre', 'Canhão de torre'], ['catapulta', 'Catapulta'], ['balista', 'Balista']]
export const ESCOLHAS_DAS_ARMAS = [
  { id: 'tipo', nome: 'O que vai em cima', controle: 'opcoes', itens: TIPOS_DE_ARMA, fabrica: 'nenhuma', aVista: true },
  { id: 'quantos', nome: 'Quantos por muralha', controle: 'medida', min: 1, max: 60, passo: 1, dizer: String, fabrica: 12, aVista: true },
  { id: 'onde', nome: 'Onde', controle: 'opcoes', itens: [['torres', 'Só nas torres'], ['tudo', 'Torres e muro'], ['muro', 'Só no muro']], fabrica: 'tudo', aVista: true },
  { id: 'tam', nome: 'Tamanho', controle: 'medida', min: 0.7, max: 2.2, passo: 0.1, dizer: (v) => `${v.toLocaleString('pt-BR')} vezes`, fabrica: 1.2 },
  { id: 'dentro', nome: 'Virar para dentro', controle: 'liga', ajuda: 'As bocas apontam para a cidade', fabrica: false },
  { id: 'andar', nome: 'Andar em cima', controle: 'liga', ajuda: 'Piso, ameias altas e escada nas torres', fabrica: false, aVista: true },
  { id: 'guardas', nome: 'Guardas de ronda', controle: 'liga', ajuda: 'Pequenos, andando pelo muro', fabrica: false },
]
const DE_FABRICA = Object.fromEntries(ESCOLHAS_DAS_ARMAS.map((i) => [i.id, i.fabrica]))
export const armasDaMuralha = (estado, m) => ({ ...DE_FABRICA, ...estado.armas, ...m.armas })

/** Um lugar a cada tanto no muro, e quanto ele se afasta de uma torre. */
const [CADA_LUGAR, LONGE_DA_TORRE] = [3.2, 1.6]
const MESMO_LUGAR = 1.8
/** Até onde, da beira do muro, o clique dele ainda é nele. */
const PERTO_DO_MURO = 2.5
const AO_LADO_DO_PORTAO = 12
const MUITAS_AMEIAS = 420

/** Para que lado é fora, em cada ponto do muro. */
function paraFora(estado, m) {
  if (m.fechada) return (x, y, nx, ny) => (dentroDoContorno(m.p, x + nx * 2.5, y + ny * 2.5) ? -1 : 1)
  const n = estado.casas.length || 1
  const [cx, cy] = estado.casas.length ? [estado.casas.reduce((s, c) => s + c[1], 0) / n, estado.casas.reduce((s, c) => s + c[2], 0) / n] : [estado.largura / 2, estado.altura / 2]
  return (x, y, nx, ny) => ((x - cx) * nx + (y - cy) * ny >= 0 ? 1 : -1)
}

/** Todos os lugares em que cabe uma arma, na ordem de quem anda no muro: `{ x, y, g, raio? }`; `raio` é o da torre. */
function lugaresNoMuro(estado, m) {
  const { torres, panos } = partesDaMuralha(estado, m)
  const fora = paraFora(estado, m)
  const deTorre = torres.filter((t) => t.raio >= 1.7)
  const lugares = []
  for (const linha of tracosDaMuralha(estado, m)) {
    const medida = medirLinha(linha)
    const virado = (s) => {
      const [a, b] = [medida.em(Math.max(0, s - 1.5)), medida.em(Math.min(medida.total, s + 1.5))]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, ny] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
      const [x, y] = medida.em(s)
      return { x, y, g: Math.atan2(ny, nx) + (fora(x, y, nx, ny) < 0 ? Math.PI : 0) }
    }
    const daqui = []
    for (let s = CADA_LUGAR / 2; s < medida.total; s += CADA_LUGAR) {
      const v = virado(s)
      if (torres.some((t) => comprimento(t.x - v.x, t.y - v.y) < t.raio + LONGE_DA_TORRE)) continue
      if (!panos.some(([a, b]) => pontoMaisPerto([a, b], v.x, v.y).d < 0.3)) continue
      daqui.push({ s, x: curto(v.x), y: curto(v.y), g: v.g })
    }
    for (const t of deTorre) {
      let [perto, onde] = [t.raio + 0.6, -1]
      for (let s = 0; s <= medida.total; s += 1) {
        const [x, y] = medida.em(s)
        const d = comprimento(x - t.x, y - t.y)
        if (d < perto) [perto, onde] = [d, s]
      }
      if (onde >= 0 && !lugares.some((l) => l.x === t.x && l.y === t.y)) daqui.push({ s: onde, x: t.x, y: t.y, g: virado(onde).g, raio: t.raio })
    }
    lugares.push(...daqui.sort((a, b) => a.s - b.s))
  }
  return lugares
}

/** As armas de uma muralha, já contados os cliques dele. */
export function armasPostas(estado, m) {
  const e = armasDaMuralha(estado, m)
  const { postos = [], tirados = [] } = m.armas || {}
  if (e.tipo === 'nenhuma' && !postos.length) return []
  const todos = lugaresNoMuro(estado, m)
  const servem = todos.filter((l) => (e.onde === 'torres' ? l.raio : e.onde === 'muro' ? !l.raio : true))
  // Em "Torres e muro" as torres vão primeiro, e o que sobra se espalha pelo muro.
  const grupos = e.onde === 'tudo' ? [servem.filter((l) => l.raio), servem.filter((l) => !l.raio)] : [servem]
  let faltam = e.tipo === 'nenhuma' ? 0 : e.quantos
  const escolhidos = grupos.flatMap((g) => {
    const n = Math.min(faltam, g.length)
    faltam -= n
    return Array.from({ length: n }, (_, k) => g[Math.floor(((k + 0.5) * g.length) / n)])
  })
  const perto = (l, [x, y]) => comprimento(l.x - x, l.y - y) < MESMO_LUGAR
  const fixos = postos.map((p) => todos.map((l) => ({ l, d: comprimento(l.x - p[0], l.y - p[1]) - (l.raio || 0) })).sort((a, b) => a.d - b.d)[0]).filter((v) => v && v.d < CADA_LUGAR).map((v) => v.l)
  return [...new Set([...escolhidos.filter((l) => !tirados.some((p) => perto(l, p))), ...fixos])]
}

/** O clique dele: tira a arma que está ali ou põe uma. Devolve as `armas` novas da muralha, ou `null` se foi longe do muro. */
export function clicarNoMuro(estado, m, x, y) {
  const lugares = lugaresNoMuro(estado, m)
  const longe = (l) => comprimento(l.x - x, l.y - y) - (l.raio || 0)
  const alvo = lugares.sort((a, b) => longe(a) - longe(b))[0]
  // Em cima de um portão não cabe arma: o clique ali vale para o lugar mais perto, ao lado dele.
  const noMuro = Math.min(...tracosDaMuralha(estado, m).map((p) => pontoMaisPerto(p, x, y).d)) < PERTO_DO_MURO + m.largura / 2
  if (!alvo || longe(alvo) > (noMuro ? AO_LADO_DO_PORTAO : CADA_LUGAR / 2)) return null
  const { postos = [], tirados = [], ...resto } = m.armas || {}
  const outro = (p) => comprimento(p[0] - alvo.x, p[1] - alvo.y) >= MESMO_LUGAR
  const tem = armasPostas(estado, m).find((l) => comprimento(l.x - alvo.x, l.y - alvo.y) < MESMO_LUGAR)
  const ponto = [alvo.x, alvo.y]
  if (tem) return { armas: { ...resto, postos: postos.filter(outro), tirados: [...tirados.filter(outro), ponto] }, tirou: true }
  // Sem tipo escolhido, o primeiro clique já traz um canhão pequeno.
  const semTipo = armasDaMuralha(estado, m).tipo === 'nenhuma'
  return { armas: { ...resto, postos: [...postos.filter(outro), ponto], tirados: tirados.filter(outro) }, ...(semTipo ? { peloTipo: 'pequeno' } : null) }
}

const feitas = new WeakMap()
/** Os sólidos de cima das muralhas: o andar, os guardas e as armas. */
export function solidosDasMuralhas(estado) {
  if (!estado.armas && !estado.muralhas.some((m) => m.armas)) return []
  return estado.muralhas.flatMap((m) => {
    const partes = partesDaMuralha(estado, m)
    const guardada = feitas.get(partes)
    if (guardada && guardada.m === m && guardada.armas === estado.armas) return guardada.lista
    const e = armasDaMuralha(estado, m)
    const lista = [...(e.andar ? oAndar(estado, m, partes) : []), ...(e.guardas ? aRonda(estado, m) : []), ...asArmas(estado, m, e)]
    feitas.set(partes, { m, armas: estado.armas, lista })
    return lista
  })
}

function asArmas(estado, m, e) {
  const o = []
  const pecas = ARMAS[e.tipo === 'nenhuma' ? 'pequeno' : e.tipo]
  for (const l of armasPostas(estado, m)) {
    const g = l.g + (e.dentro ? Math.PI : 0)
    if (l.raio) {
      // A torre com arma perde o chapéu e ganha o eirado aberto, com a volta de ameias.
      const por = pondoEm(o, l.x, l.y, g)
      const r = l.raio * 1.08
      por('roda', 0, 0, { a: r, z0: 0, z1: 1.2, m: 'pedra' })
      por('roda', 0, 0, { a: r - 0.4, z0: 0, z1: 0, m: 'laje', c: [150, 144, 132] })
      const n = Math.round(r * 5)
      for (let k = 0; k < n; k += 1) {
        const giro = ((k + 0.5) / n) * Math.PI * 2
        // A boca do cano sai por um vão das ameias.
        if (Math.abs(giro - Math.PI) > Math.PI - 0.34) continue
        por('caixa', Math.cos(giro) * (r - 0.2), Math.sin(giro) * (r - 0.2), { g: giro, a: 0.42, b: 0.62, z0: 0, z1: 0.6, m: 'laje', liso: true })
      }
      pecas(pondoEm(o, l.x, l.y, g, curto(e.tam * (l.raio / 2.1))))
    } else pecas(pondoEm(o, l.x, l.y, g, e.tam * Math.min(1.35, m.largura / 2)))
  }
  return o
}

/** O piso de laje, a fileira de ameias altas do lado de fora e a escada de cada torre. */
function oAndar(estado, m, { torres, panos }) {
  const o = []
  const fora = paraFora(estado, m)
  // Os panos vêm em trechos retos: emendados, o piso faz a curva sem falha.
  const filas = []
  for (const [a, b] of panos) {
    const ultima = filas.at(-1)
    const emenda = ultima && ultima.length < 7 && comprimento(ultima.at(-1)[0] - a[0], ultima.at(-1)[1] - a[1]) < 0.05
    if (emenda) ultima.push(b)
    else filas.push([a, b])
  }
  for (const p of filas) o.push({ f: 'faixa', p, a: curto(m.largura - 0.72), z0: 0, z1: 0, m: 'laje', c: [156, 146, 128], fiada: 0.62, semSombra: true })
  const total = panos.reduce((s, [a, b]) => s + comprimento(b[0] - a[0], b[1] - a[1]), 0)
  const passo = Math.max(1.3, total / MUITAS_AMEIAS)
  let resto = 0
  for (const [a, b] of panos) {
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    const lado = fora((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, uy, -ux)
    const g = Math.atan2(uy, ux)
    let s = resto
    for (; s < l; s += passo) {
      const q = m.largura / 2 - 0.12
      o.push({ f: 'caixa', x: curto(a[0] + ux * s + uy * lado * q), y: curto(a[1] + uy * s - ux * lado * q), g: Math.round(g * 1000) / 1000, a: 0.78, b: 0.56, z0: 0, z1: 1.1, m: 'laje', liso: true, c: [198, 192, 178] })
    }
    resto = s - l
  }
  // A escada encosta no pé da torre, do lado de dentro.
  torres.filter((t) => t.raio >= 1.7).forEach((t, k) => {
    if (k % 2) return
    let melhor = null
    for (const linha of tracosDaMuralha(estado, m)) for (let i = 1; i < linha.length; i += 1) {
      const q = pontoMaisPerto([linha[i - 1], linha[i]], t.x, t.y)
      if (!melhor || q.d < melhor.d) melhor = { d: q.d, g: Math.atan2(linha[i][1] - linha[i - 1][1], linha[i][0] - linha[i - 1][0]) }
    }
    if (!melhor) return
    const [nx, ny] = [Math.sin(melhor.g), -Math.cos(melhor.g)]
    const dentro = -fora(t.x, t.y, nx, ny)
    const por = pondoEm(o, t.x + nx * dentro * (m.largura / 2 + 0.62), t.y + ny * dentro * (m.largura / 2 + 0.62), melhor.g)
    for (let n = 0; n < 7; n += 1) por('caixa', t.raio + 3.6 - n * 0.52, 0, { a: 0.54, b: 1.25, z0: 0, z1: 0.25 + n * 0.3, m: 'laje', liso: true, c: [148 + n * 7, 143 + n * 7, 131 + n * 7] })
  })
  return o
}

function aRonda(estado, m) {
  const o = []
  const lugares = lugaresNoMuro(estado, m).filter((l) => !l.raio)
  lugares.forEach((l, k) => {
    const h = sorte(97, Math.round(l.x * 10), Math.round(l.y * 10))
    if (h > 0.3) return
    // Quem ronda anda pelo muro; quem está parado olha para fora.
    const giro = h < 0.1 ? 0 : (h < 0.2 ? 1 : -1) * (Math.PI / 2)
    guarda(pondoEm(o, l.x, l.y, l.g, 1.1), -0.25, 0.9, giro, k)
  })
  return o
}

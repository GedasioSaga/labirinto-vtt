/**
 * A CENA das cidades de hoje: o que o pintor recebe. A do mestre leva os lotes na tupla (o pintor abre as partes); a da
 * jogadora leva só as partes que ela viu, na mesma forma. Também diz quais caixas mudaram de uma cena para outra.
 */
import { ateOHorizonte } from '../terreno/cidadeDaCena.js'
import { FORA, RESERVADO, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, naMalha, novaMalha, pontoMaisPerto, sorte, varrerContorno, varrerLinha } from '../contas.js'
import { soloDaCena } from '../chao/chaoDaCena.js'
import { campoDaCena } from '../terreno/campos.js'
import { terrenoDaCena, terrenoDe } from '../terreno/escolhasDoTerreno.js'
import { vidaDoTerreno } from '../terreno/vidaDoTerreno.js'
import { portoesDoEscudo } from './gestosDeHoje.js'
import { ESPECIES, PRIMEIRA_ESPECIE, cantosDoLote, usoDoBairro } from './lotes.js'
import { parquesDe } from './parque.js'
import { ALTURA_DO_NIVEL, CLASSES, alturaDaVia, andarNaLinha, linhaDaVia, longeDaVia, niveisDaVia, pintadoNaRua } from './vias.js'

/** O chão de cada bairro, num número por quadrado do mapa: o nome nos 4 bits de baixo, quanto verde nos 4 de cima. */
export const CHAOS_DE_HOJE = ['mato', 'calcada', 'gramado', 'concreto', 'placa', 'terra', 'chapa']
/** A sombra mais comprida: o prédio mais alto da conta joga 11 quadrados. */
export const SOMBRA_MAIOR = [6.4, 9.8]
const PASSO_DA_VIA = 3
const ENTRE_PILARES = 13
/** Passeio e lotes da beira da plataforma, somados. */
const FUNDO_DA_PLATAFORMA = 20.4

const guardar = (faz) => {
  const feitos = new WeakMap()
  return (chave, igual, ...resto) => {
    const antes = feitos.get(chave)
    if (antes && antes.igual.every((v, i) => v === igual[i])) return antes.valor
    const valor = faz(chave, ...igual, ...resto)
    feitos.set(chave, { igual, valor })
    return valor
  }
}

/** A malha do chão. Muda só com os bairros: puxar rua ou abrir casa devolve a mesma. */
const malhaDoChao = guardar((bairros, _largura, estado) => {
  const M = { x0: 0, y0: 0, L: Math.ceil(estado.largura) * 2, A: Math.ceil(estado.altura) * 2 }
  const [L, A] = [M.L / 2, M.A / 2]
  const m = new Uint8Array(L * A)
  for (const b of bairros) {
    if (b.nivel) continue
    const uso = usoDoBairro(estado, b)
    const codigo = CHAOS_DE_HOJE.indexOf(uso.chao) | (Math.round((uso.semCasa ? 0.45 + b.escolhas.verde * 0.55 : b.escolhas.verde * 0.7) * 15) << 4)
    varrerContorno(M, b.contorno, (k) => {
      const [i, j] = [k % M.L, Math.floor(k / M.L)]
      if (!(i & 1) && !(j & 1)) m[(j >> 1) * L + (i >> 1)] = codigo
    })
  }
  return { L, A, m }
})

const marcasDasRuas = guardar((ruas, aguas, semente, estado) => pintadoNaRua(estado, (x, y) => aguas.some((v) => (v.lago ? dentroDoContorno(v.p, x, y) : longeDaVia(v, x, y) < v.largura / 2 + 1))))

/** O que passa por cima, em pedaços curtos: `[ax, ay, bx, by, za, zb, s, largura, classe]`. */
const trechosDasAltas = guardar((elevadas) => elevadas.flatMap((v) => {
  const linha = linhaDaVia(v)
  const { total } = andarNaLinha(linha)
  const trechos = []
  let s = 0
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const n = Math.max(1, Math.round(l / PASSO_DA_VIA))
    for (let k = 0; k < n; k += 1) {
      const [t, u] = [k / n, (k + 1) / n]
      trechos.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, alturaDaVia(v, s + l * t, total), alturaDaVia(v, s + l * u, total), s + l * t, v.largura, v.passeio ? 'passeio' : v.classe].map((x) => (typeof x === 'number' ? curto(x) : x)))
    }
    s += l
  }
  return trechos
}))

const vazias = () => ({ corpos: [], pisos: [], pecas: [], arvores: [], cercas: [], idade: 0.3 })
const corpo = (x, y, w, d, z0, z1, topo, tom, resto) => ({ f: 0, x, y, w, d, giro: 0, z0, z1, topo, tom, jeito: Math.round(x * 7 + y * 13), ...resto })

/** Os lotes da plataforma ficam junto do passeio da beira; o miolo dela é um jardim com um holograma no meio. */
function jardimSuspenso(b, elevadas) {
  const P = { ...vazias(), daPlataforma: true }
  const z = ALTURA_DO_NIVEL[b.nivel]
  const [x, y] = [0, 1].map((e) => b.contorno.reduce((s, p) => s + p[e], 0) / b.contorno.length)
  const beira = b.contorno.reduce((m, p, i) => Math.min(m, distanciaAoTrecho(x, y, ...p, ...b.contorno[(i + 1) % b.contorno.length])), Infinity)
  // O trilho que passa por cima da laje corta o jardim: ele encolhe, ou some.
  const trilhos = elevadas.filter((v) => !v.niveis && !v.passeio && niveisDaVia(v).includes(b.nivel))
  const raio = trilhos.reduce((m, v) => Math.min(m, longeDaVia(v, x, y) - v.largura / 2 - 1), beira - FUNDO_DA_PLATAFORMA)
  if (raio < 3 || !dentroDoContorno(b.contorno, x, y)) return P
  const roda = (r, z0, z1, topo, tom, resto) => P.corpos.push(corpo(x, y, r * 2, r * 2, z + z0, z + z1, topo, tom, { f: 1, ...resto }))
  roda(raio, 0, 0.12, 'jardim', [112, 146, 96])
  if (raio > 7) {
    roda(raio * 0.62, 0.12, 0.3, 'ceramica', [186, 194, 196], { luz: [92, 226, 226] })
    roda(raio * 0.48, 0.3, 0.36, 'tanque', [96, 150, 164])
    roda(raio * 0.4, 1.4, 1.8, 'holo', [92, 226, 226], { luz: [92, 226, 226], figura: b.semente % 3 })
  }
  const quantas = Math.round(raio * 1.3)
  for (let k = 0; k < quantas; k += 1) P.arvores.push({ x: x + Math.cos((k / quantas) * 6.283) * raio * 0.8, y: y + Math.sin((k / quantas) * 6.283) * raio * 0.8, r: 0.8 + sorte(b.semente, k) * 0.7, z: z + 0.1, jeito: k * 3 + (b.semente % 7) })
  return P
}

/** O que não é de lote nenhum: as estações, a ilha da rotatória e os postes do escudo. */
const avulsas = guardar((elevadas, ruas, muralhas, bairros, estado) => {
  const partes = []
  const scifi = estado.tema === 'scifi'
  for (const v of elevadas) for (const s of v.estacoes || []) {
    const [P, anda] = [vazias(), andarNaLinha(linhaDaVia(v))]
    for (const lado of [-1, 1]) {
      const p = anda.em(s, lado * 3)
      P.corpos.push(corpo(p.x, p.y, 15, 2.6, v.z - 0.3, v.z + 1.1, scifi ? 'vidro' : 'cobertura', scifi ? [112, 160, 168] : [168, 96, 78], { giro: p.giro, habitado: true, luz: scifi ? [92, 226, 226] : undefined }))
    }
    partes.push(P)
  }
  for (const r of ruas) {
    if (r.classe !== 'rotatoria') continue
    const n = r.p.length - 1
    const [x, y] = [0, 1].map((e) => r.p.slice(0, n).reduce((soma, p) => soma + p[e], 0) / n)
    const raio = comprimento(r.p[0][0] - x, r.p[0][1] - y) - r.largura / 2 - 0.1
    const P = vazias()
    P.pisos.push({ x, y, w: raio * 2, d: raio * 2, giro: 0, chao: 'gramado', redonda: true }, { x, y, w: raio * 0.95, d: raio * 0.95, giro: 0, chao: 'portuguesa', redonda: true })
    P.pecas.push({ nome: 'chafariz', x, y, giro: 0, tam: 1.05, z: 0 })
    for (let k = 0; k < 9; k += 1) P.arvores.push({ x: x + Math.cos(k * 0.698 + 0.3) * raio * 0.76, y: y + Math.sin(k * 0.698 + 0.3) * raio * 0.76, r: 0.85 + sorte(k, 9) * 0.5, z: 0, jeito: k * 5 + 2 })
    partes.push(P)
  }
  // Cada poste do escudo é uma parte só: mexer num não repinta a volta inteira.
  const poste = (c) => partes.push({ ...vazias(), corpos: [c] })
  for (const m of muralhas) {
    const volta = [...m.p, m.p[0]]
    const portoes = portoesDoEscudo(estado, m)
    const livre = (x, y) => !portoes.some((p) => comprimento(p.x - x, p.y - y) < p.vao / 2 + 2)
    for (let i = 1; i < volta.length; i += 1) {
      const [a, b] = [volta[i - 1], volta[i]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      const n = Math.max(1, Math.round(l / ENTRE_PILARES))
      for (let k = 0; k < n; k += 1) {
        const [x, y] = [curto(a[0] + ((b[0] - a[0]) * k) / n), curto(a[1] + ((b[1] - a[1]) * k) / n)]
        if (livre(x, y)) poste(corpo(x, y, 1.9, 1.9, 0, 2, 'pilar', [150, 160, 170], { f: 2, giro: Math.atan2(b[1] - a[1], b[0] - a[0]), luz: [92, 226, 226] }))
      }
    }
    for (const p of portoes) for (const lado of [-1, 1]) {
      const d = p.vao / 2 + 1.1
      poste(corpo(curto(p.x + Math.cos(p.giro) * d * lado), curto(p.y + Math.sin(p.giro) * d * lado), 2.4, 3.4, 0, 3, 'pilar', [172, 178, 182], { giro: p.giro, luz: [255, 178, 84], habitado: true }))
    }
  }
  for (const b of estado.bairros) if (b.nivel) partes.push(jardimSuspenso(b, elevadas))
  // Parte sem nada não tem caixa: plataforma pequena não ganha jardim.
  return partes.filter((P) => P.corpos.length + P.pisos.length + P.pecas.length + P.arvores.length + P.cercas.length > 0)
})

/** O escudo em riscos, com o vão dos portões aberto. */
const murosDoEscudo = guardar((muralhas, ruas, estado) => muralhas.flatMap((m) => {
  const volta = [...m.p, m.p[0]]
  const portoes = portoesDoEscudo(estado, m)
  return volta.slice(1).flatMap((b, i) => {
    const a = volta[i]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const cortes = portoes.filter((p) => distanciaAoTrecho(p.x, p.y, a[0], a[1], b[0], b[1]) < 0.5).map((p) => [comprimento(p.x - a[0], p.y - a[1]) - p.vao / 2 - 0.6, comprimento(p.x - a[0], p.y - a[1]) + p.vao / 2 + 0.6]).sort((p, q) => p[0] - q[0])
    const riscos = []
    let s = 0
    for (const [de, ate] of [...cortes, [l, l]]) {
      // Pedaços curtos: a jogadora leva só os que viu.
      const n = Math.max(1, Math.round((de - s) / 6))
      if (de - s > 0.2) for (let k = 0; k < n; k += 1) riscos.push([s + ((de - s) * k) / n, s + ((de - s) * (k + 1)) / n].flatMap((t) => [curto(a[0] + ((b[0] - a[0]) * t) / l), curto(a[1] + ((b[1] - a[1]) * t) / l)]))
      s = Math.max(s, ate)
    }
    return riscos
  })
}))

/** O que há no deserto em volta da cidade e nos parques, onde não chega casa, rua, rio, caminho ou escudo. */
const vidaDeFora = guardar((terreno, ruas, aguas, muralhas, elevadas, bairros, trilhas, lagos, estado) => {
  const M = novaMalha([0, 0, estado.largura, estado.altura])
  const reservado = (q) => { M.m[q] = RESERVADO }
  for (const b of bairros) if (b.nivel || !usoDoBairro(estado, b).semCasa) varrerContorno(M, b.contorno, reservado)
  for (const c of estado.casas) varrerContorno(M, cantosDoLote(c), reservado)
  for (const [ax, ay, bx, by, r] of trilhas) varrerLinha(M, [[ax, ay], [bx, by]], r + 0.5, reservado)
  for (const l of [...lagos, ...aguas.filter((a) => a.lago)]) {
    varrerContorno(M, l.p, reservado)
    varrerLinha(M, [...l.p, l.p[0]], 1.4, reservado)
  }
  for (const r of ruas) varrerLinha(M, linhaDaVia(r), r.largura / 2 + 1.2, reservado)
  for (const v of [...aguas.filter((a) => !a.lago), ...elevadas]) varrerLinha(M, linhaDaVia(v), v.largura / 2 + 2.4, reservado)
  for (const m of muralhas) {
    varrerContorno(M, m.p, reservado)
    varrerLinha(M, [...m.p, m.p[0]], 2.4, reservado)
  }
  const enfeites = []
  const rios = aguas.filter((a) => !a.lago).map((v) => ({ linha: ateOHorizonte(linhaDaVia(v), estado), r: v.largura / 2 + 1.6 }))
  const noRio = (x, y) => Math.max(...rios.map(({ linha, r }) => r - pontoMaisPerto(linha, x, y).d))
  vidaDoTerreno(estado, {
    enfeites,
    por: (peca, x, y, giro, tam) => enfeites.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro: Math.round(giro * 1000) / 1000, tam: curto(tam) }),
    livre: (x, y) => x > 0 && y > 0 && x < estado.largura && y < estado.altura && naMalha(M, x, y) === FORA,
    reservar: (x, y, r) => varrerContorno(M, Array.from({ length: 10 }, (_, k) => [x + Math.cos((k / 10) * Math.PI * 2) * r, y + Math.sin((k / 10) * Math.PI * 2) * r]), reservado),
    jardins: bairros.filter((b) => !b.nivel && usoDoBairro(estado, b).semCasa).map((b) => caixaDosPontos(b.contorno)),
    estradas: ruas.filter((r) => r.classe !== 'rotatoria').map(linhaDaVia), meiaEstrada: Math.max(0, ...ruas.map((r) => r.largura)) / 2,
    seco: (x, y) => !rios.length || noRio(x, y) < -1,
    agua: rios.length ? noRio : null,
  })
  return enfeites
})

export function cenaDeHoje(estado) {
  const bairros = new Map(estado.bairros.map((b) => [b.id, [b.nivel ? ALTURA_DO_NIVEL[b.nivel] : 0, b.escolhas.idade]]))
  const { trilhas, lagos, postes } = parquesDe(estado)
  const marcas = marcasDasRuas(estado.ruas, [estado.aguas, estado.semente], estado)
  return {
    tema: estado.tema,
    largura: estado.largura,
    altura: estado.altura,
    // O pintor das outras cidades conta os telhados para saber quanto guardar.
    telhados: [],
    chao: malhaDoChao(estado.bairros, [estado.largura], estado),
    ...soloDaCena(estado),
    ruas: estado.ruas.map((r) => ({ linha: linhaDaVia(r), largura: r.largura, classe: r.classe })),
    aguas: [...estado.aguas.map((v) => (v.lago ? { p: v.p, ...(v.outros ? { outros: v.outros } : null), lago: true, mar: true } : { linha: linhaDaVia(v), largura: v.largura, ...(v.noMar ? { noMar: true } : null) })), ...lagos],
    trilhas,
    ...marcas,
    postes: postes.length ? [...marcas.postes, ...postes] : marcas.postes,
    trechos: trechosDasAltas(estado.elevadas, []),
    lajes: estado.bairros.filter((b) => b.nivel).map((b) => ({ p: b.contorno, z: ALTURA_DO_NIVEL[b.nivel] })),
    muros: murosDoEscudo(estado.muralhas, [estado.ruas], estado),
    partes: avulsas(estado.elevadas, [estado.ruas, estado.muralhas, estado.bairros], estado),
    lotes: estado.casas.map((c) => [c, ...bairros.get(c[7])]),
    ...(estado.terreno ? { campo: campoDaCena(estado) } : null),
    ...(terrenoDe(estado) ? { terreno: terrenoDaCena(estado), enfeites: vidaDeFora(estado.terreno, [estado.ruas, estado.aguas, estado.muralhas, estado.elevadas, estado.bairros, trilhas, lagos], estado) } : null),
  }
}

export const caixaDoLote = (casa) => {
  const { w, d } = ESPECIES[casa[4] - PRIMEIRA_ESPECIE]
  const [co, si] = [Math.abs(Math.cos(casa[3])), Math.abs(Math.sin(casa[3]))]
  const [mx, my] = [(w * co + d * si) / 2, (w * si + d * co) / 2]
  return [casa[1] - mx, casa[2] - my, casa[1] + mx, casa[2] + my]
}
/** A caixa de umas partes soltas, com o tamanho de cada coisa. */
export function caixaDasPartes(P) {
  const o = [Infinity, Infinity, -Infinity, -Infinity]
  const por = (x, y, r) => {
    o[0] = Math.min(o[0], x - r)
    o[1] = Math.min(o[1], y - r)
    o[2] = Math.max(o[2], x + r)
    o[3] = Math.max(o[3], y + r)
  }
  for (const c of [...P.corpos, ...P.pisos]) por(c.x, c.y, comprimento(c.w, c.d) / 2)
  for (const a of P.arvores) por(a.x, a.y, a.r)
  for (const p of P.pecas) por(p.x, p.y, 4)
  for (const c of P.cercas) for (const [x, y] of c.p) por(x, y, 0.4)
  return o
}
const comSombra = ([x0, y0, x1, y1]) => [x0 - 1.6, y0 - 1.6, x1 + SOMBRA_MAIOR[0], y1 + SOMBRA_MAIOR[1]]

const textos = new WeakMap()
const textoDe = (v) => {
  let t = textos.get(v)
  if (!t) textos.set(v, (t = JSON.stringify(v)))
  return t
}
/** `[campo, a caixa que cada coisa dele pinta]`. O que é a mesma lista nas duas cenas nem se olha. */
const PINTAM = [
  ['ruas', (r) => r.linha.slice(1).map((b, i) => caixaDosPontos([r.linha[i], b], r.largura / 2 + 3))],
  ['aguas', (a) => (a.lago ? [caixaDosPontos(a.p, 3)] : a.linha.slice(1).map((b, i) => caixaDosPontos([a.linha[i], b], a.largura / 2 + 4)))],
  ['trilhas', ([a, b, c, d, r]) => [caixaDosPontos([[a, b], [c, d]], r + 3)]],
  ['faixas', ([a, b, c, d]) => [caixaDosPontos([[a, b], [c, d]], 6)]],
  ['zebras', ([x, y, , pista]) => [[x - pista - 1, y - pista - 1, x + pista + 1, y + pista + 1]]],
  ['postes', ([x, y, , r]) => [[x - r - 2, y - r - 2, x + r + 2, y + r + 2]]],
  ['soltos', ([, x, y]) => [[x - 5, y - 5, x + 5, y + 5]]],
  ['arvores', ([x, y]) => [[x - 2.4, y - 2.4, x + 3, y + 3]]],
  ['trechos', ([a, b, c, d, , , , largura]) => [comSombra(caixaDosPontos([[a, b], [c, d]], largura / 2 + 1))]],
  ['lajes', (l) => [comSombra(caixaDosPontos(l.p, 1))]],
  ['muros', ([a, b, c, d]) => [caixaDosPontos([[a, b], [c, d]], 3)]],
  ['enfeites', (e) => [caixaDosPontos(e.cantos || (e.a ? [e.a, e.b] : [[e.x, e.y]]), (e.raio || 4) + 0.5)]],
  ['partes', (P) => [comSombra(caixaDasPartes(P))]],
]

/** Lado dos quarteirões em que o chão mudado se conta. */
const QUARTEIRAO = 16
export function caixasDeHoje(antes, depois) {
  if (antes.tema !== depois.tema || antes.largura !== depois.largura || antes.altura !== depois.altura) return null
  const mudou = []
  for (const [campo, caixas] of PINTAM) {
    if (antes[campo] === depois[campo]) continue
    const [a, b] = [new Set(antes[campo].map(textoDe)), new Set(depois[campo].map(textoDe))]
    for (const v of antes[campo]) if (!b.has(textoDe(v))) mudou.push(...caixas(v))
    for (const v of depois[campo]) if (!a.has(textoDe(v))) mudou.push(...caixas(v))
  }
  const deAntes = new Map(antes.lotes.map((l) => [l[0], l]))
  const igual = (a, b) => a && a[1] === b[1] && a[2] === b[2]
  const ficou = new Set()
  for (const l of depois.lotes) {
    if (igual(deAntes.get(l[0]), l)) ficou.add(l[0])
    else mudou.push(comSombra(caixaDoLote(l[0])))
  }
  for (const l of antes.lotes) if (!ficou.has(l[0])) mudou.push(comSombra(caixaDoLote(l[0])))
  if (antes.chao !== depois.chao) {
    const [{ L, A, m }, { m: n }] = [antes.chao, depois.chao]
    for (let y = 0; y < A; y += QUARTEIRAO) for (let x = 0; x < L; x += QUARTEIRAO) {
      let difere = false
      for (let j = y; !difere && j < Math.min(A, y + QUARTEIRAO); j += 1) for (let i = x; i < Math.min(L, x + QUARTEIRAO); i += 1) if (m[j * L + i] !== n[j * L + i]) {
        difere = true
        break
      }
      if (difere) mudou.push([x - 3, y - 3, x + QUARTEIRAO + 3, y + QUARTEIRAO + 3])
    }
  }
  return mudou
}

export const pistaDaClasse = (classe) => CLASSES[classe].pista

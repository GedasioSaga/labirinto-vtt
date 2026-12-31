/**
 * A VISTA DA JOGADORA: o que os olhos da ficha alcançam na rua, e o pacote que sai do mestre para ela.
 *
 * O pacote leva só forma e lugar do que ela já viu. Nada de total, número de casa, semente, bairro, nome, lote
 * vazio ou marca; a casa que o mestre abriu sai igual à fechada. Toda lista vai em ordem de lugar no mapa: a ordem
 * de criação contaria o que o mestre andou mexendo. Rua e muralha vão em trechos soltos, pelo mesmo motivo.
 *
 * A memória (o que ela já viu) fica no mestre e nunca vai no pacote.
 */
import { grandesConhecidas, marcarAsGrandes } from './grandes/vistaDasGrandes.js'
import { soloConhecido } from './chao/chaoDaCena.js'
import { comprimento, curto, dentroDoContorno, medirLinha, varrerContorno, varrerLinha } from './contas.js'
import { cantosDaCasa, casasDoChao, ehEscavada, linhaDaRua, lugarDaCasa, partesDaMuralha, telhadoDaCasa } from './cidade.js'
import { aguaEm, beiraEm, campoDoEstado, casasPorQuadrado } from './agua.js'
import { naRota, portoDoEstado } from './porto.js'
import { aparencia } from './cena.js'
import { estiloDe, tintasDoEstilo } from './branca/estiloBranco.js'
import { ventoDoEstado } from './ilhas/moinhos.js'
import { partesDaRua } from './ruas.js'
import { linhaDaVia } from './hoje/vias.js'
import { imperioConhecido, marcarCorpos, ondeElaChega } from './imperio/vistaDoImperio.js'
import { altoDosOlhos, ateOndeNoAlto, marcarOPasso, relevoConhecido } from './altas/vistaDoAlto.js'
import { MAR, NADA, PAREDE, carrosQueElaVe, chaoDaRua, vistaDeHoje } from './hoje/vistaDeHoje.js'
import { campoDaCena } from './terreno/campos.js'
import { terrenoDaCena } from './terreno/escolhasDoTerreno.js'

export const ALCANCE_DOS_OLHOS = 24
const RAIOS = 480
const PASSO_DO_RAIO = 0.2
const VOLTA = Math.PI * 2
/** Tamanho dos pedaços em que a muralha é vista. */
const TRECHO_DO_MURO = 2
/** Até esta fundura ela ainda molha o pé. */
const DA_PE = 0.7
/** Só a esta distância da beira a fundura vai medida; o resto do raso se calcula de cá, com a margem que ela viu. */
const JUNTO_DA_BEIRA = 1.6

const chaos = new WeakMap()

/** O chão que segura olho e passo, em malha de meio quadrado: o número da casa na lista + 1, a muralha ou o mar. */
function chaoDoEstado(estado) {
  const guardado = chaos.get(estado)
  if (guardado) return guardado
  if (estado.tema) {
    const daRua = chaoDaRua(estado)
    chaos.set(estado, daRua)
    return daRua
  }
  const M = { x0: 0, y0: 0, L: Math.ceil(estado.largura) * 2, A: Math.ceil(estado.altura) * 2 }
  M.m = new Int16Array(M.L * M.A)
  const campo = campoDoEstado(estado)
  const partes = estado.ruas.map((r) => partesDaRua(estado, r))
  if (campo) {
    for (let j = 0, q = 0; j < M.A; j += 1) for (let i = 0; i < M.L; i += 1, q += 1) if (aguaEm(campo, (i + 0.5) / 2, (j + 0.5) / 2) > DA_PE) M.m[q] = MAR
    for (const o of partes.flatMap((p) => p.obras)) varrerLinha(M, o.linha, o.largura / 2 + 0.2, (q) => { M.m[q] = NADA })
  }
  if (estado.relevo) marcarOPasso(estado, M, partes)
  // A casa escavada mora dentro da rocha: dela só se vê a fachada, que vai com o relevo.
  const casas = estado.relevo ? casasDoChao(estado).filter((c) => !ehEscavada(c)) : casasDoChao(estado)
  casas.forEach((c, i) => varrerContorno(M, cantosDaCasa(c), (q) => { M.m[q] = i + 1 }))
  // O corpo alto de um monumento segura o olho como uma casa: o número dele vem depois do da última.
  const daCapital = estado.monumentos ? marcarCorpos(estado, M, casas.length + 1) : null
  const muros = []
  for (const m of estado.muralhas) {
    const { torres, panos } = partesDaMuralha(estado, m)
    for (const [a, b] of panos) {
      varrerLinha(M, [a, b], m.largura / 2, (q) => { M.m[q] = PAREDE })
      const quantos = Math.max(1, Math.round(comprimento(b[0] - a[0], b[1] - a[1]) / TRECHO_DO_MURO))
      const em = (k) => [curto(a[0] + ((b[0] - a[0]) * k) / quantos), curto(a[1] + ((b[1] - a[1]) * k) / quantos)]
      for (let k = 0; k < quantos; k += 1) muros.push({ linha: emOrdem(em(k), em(k + 1)), largura: m.largura })
    }
    for (const t of torres) varrerContorno(M, Array.from({ length: 12 }, (_, k) => [t.x + Math.cos((k / 12) * VOLTA) * t.raio, t.y + Math.sin((k / 12) * VOLTA) * t.raio]), (q) => { M.m[q] = PAREDE })
  }
  if (estado.grandes) marcarAsGrandes(estado, M, PAREDE)
  const ruas = estado.ruas.flatMap((r, k) => partes[k].chao.flatMap((l) => {
    const linha = l.map((p) => p.map(curto))
    return linha.slice(1).map((b, i) => ({ linha: emOrdem(linha[i], b), largura: r.largura, chao: r.chao }))
  }))
  // Cada pedaço diz se ali a obra acaba: o desenho põe a ponta só onde ela acaba mesmo.
  const obras = partes.flatMap((p) => p.obras.flatMap((o) => o.linha.slice(1).map((b, i) => {
    const [a, pontas] = [o.linha[i], [i === 0, i === o.linha.length - 2]]
    const linha = emOrdem(a.map(curto), b.map(curto))
    return { tipo: o.tipo, linha, largura: o.largura, pontas: linha[0][0] === curto(a[0]) && linha[0][1] === curto(a[1]) ? pontas : pontas.reverse() }
  })))
  const chao = { M, muros, ruas, obras, casas, campo, margem: new Map(), daCapital }
  if (estado.relevo) chao.alto = altoDosOlhos(estado, casas, M, partes)
  chaos.set(estado, chao)
  return chao
}

const antes = (a, b) => a[0] - b[0] || a[1] - b[1]
/** O sentido em que o mestre puxou o traço não aparece. */
const emOrdem = (a, b) => (antes(a, b) <= 0 ? [a, b] : [b, a])

const naCasaDaMalha = (M, x, y) => {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? PAREDE : M.m[j * M.L + i]
}

/** Até onde vai um raio no chão plano; a casa que o segura entra em `casas`. */
function ateOndeNoPlano({ M }, ficha, dx, dy, alcance, casas) {
  let t = 0
  while (t < alcance) {
    t += PASSO_DO_RAIO
    const v = naCasaDaMalha(M, ficha.x + dx * t, ficha.y + dy * t)
    if (v === NADA || v === MAR) continue
    if (v > 0) casas.add(v - 1)
    break
  }
  return t
}

/** Os olhos: até onde cada raio vai, quais casas ele toca e uma pergunta `ve(x, y, folga)`. */
function olhar(estado, ficha, alcance) {
  const chao = chaoDoEstado(estado)
  const ateOnde = chao.alto ? ateOndeNoAlto : ateOndeNoPlano
  const longe = new Float32Array(RAIOS)
  const casas = new Set()
  const vista = []
  for (let k = 0; k < RAIOS; k += 1) {
    const [dx, dy] = [Math.cos((k / RAIOS) * VOLTA), Math.sin((k / RAIOS) * VOLTA)]
    longe[k] = Math.min(ateOnde(chao, ficha, dx, dy, alcance, casas), alcance)
    vista.push([curto(ficha.x + dx * longe[k]), curto(ficha.y + dy * longe[k])])
  }
  const ve = (x, y, folga) => {
    const d = comprimento(x - ficha.x, y - ficha.y)
    if (d > alcance + folga) return false
    const k = Math.round((Math.atan2(y - ficha.y, x - ficha.x) / VOLTA) * RAIOS) + RAIOS
    return d <= Math.max(longe[(k - 1) % RAIOS], longe[k % RAIOS], longe[(k + 1) % RAIOS]) + folga
  }
  return { vista, casas, ve }
}

/**
 * A água dos quadrados que ela já viu. A fundura só vai medida colada na margem; do resto vai só que é água. Mandar a
 * fundura do mar aberto contaria, pelo tom dele, que há uma ilha logo ali.
 */
function aguaConhecida(estado, { campo, margem: feitas }, pisado) {
  const n = casasPorQuadrado(estado.largura, estado.altura)
  const L = estado.largura
  const margem = []
  const fundo = []
  for (const q of [...pisado].sort((a, b) => a - b)) {
    let item = feitas.get(q)
    if (!item) feitas.set(q, (item = medirQuadrado(campo, q % L, Math.floor(q / L), n)))
    const { x, y, meio, numeros } = item
    if (numeros) margem.push(...numeros)
    else if (meio > 0) {
      const k = fundo.length
      if (k && fundo[k - 3] === y && fundo[k - 1] === x) fundo[k - 1] += 1
      else fundo.push(y, x, x + 1)
    }
  }
  return margem.length + fundo.length ? { ...aparencia(estado.agua), margem: Int16Array.from(margem), fundo: Int16Array.from(fundo) } : null
}

/** Um quadrado: a distância do meio dele até a margem e, colado nela, os números que vão no pacote (ver `itemDaMargem`). */
function medirQuadrado(campo, x, y, n) {
  const meio = aguaEm(campo, x + 0.5, y + 0.5)
  if (Math.abs(meio) > JUNTO_DA_BEIRA) return { x, y, meio, numeros: null }
  const ds = Array.from({ length: n * n }, (_, k) => Math.round(aguaEm(campo, x + ((k % n) + 0.5) / n, y + (Math.floor(k / n) + 0.5) / n) * 256))
  return { x, y, meio, numeros: [x, y, ...ds, beiraEm(campo, x + 0.5, y + 0.5)] }
}

/** Os barcos que estão à vista dela neste instante; de onde vêm e para onde vão, ninguém conta. */
export function barcosQueElaVe(estado, ficha, t, alcance = ALCANCE_DOS_OLHOS) {
  if (!estado.agua && !estado.tema) return []
  const { ve } = olhar(estado, ficha, alcance)
  if (estado.tema) return carrosQueElaVe(estado, t, INTERVALO_DOS_BARCOS, ve, [ficha.x - alcance, ficha.y - alcance, ficha.x + alcance, ficha.y + alcance])
  return portoDoEstado(estado).rotas.flatMap((rota) => {
    const agora = naRota(rota, t)
    if (!ve(agora.x, agora.y, 0.5)) return []
    const depois = naRota(rota, t + INTERVALO_DOS_BARCOS)
    return [{ peca: rota.peca, de: lugarDoBarco(agora), ate: lugarDoBarco(depois) }]
  }).sort((a, b) => a.de.x - b.de.x || a.de.y - b.de.y)
}
/** De quanto em quanto tempo, em segundos, ela pergunta pelos barcos. */
export const INTERVALO_DOS_BARCOS = 0.25
const lugarDoBarco = ({ x, y, giro, anda }) => ({ x: curto(x), y: curto(y), giro: curto(giro), anda: curto(anda) })

/** Memória vazia: tudo por conhecer. */
export const semMemoria = () => ({ casas: new Set(), vistos: new Set(), pisado: new Set() })

/** A casa é lembrada pelo lugar e pela forma: pelo número, a cidade seguinte nasceria já vista. */
const chaveDaCasa = (casa) => {
  const { x, y, giro, modelo } = lugarDaCasa(casa)
  return `${x}|${y}|${giro}|${modelo}`
}
const chaveDoTrecho = (t) => `${t.linha}|${t.largura}`
const chaveDoPonto = (tipo, p) => `${tipo}|${p.x}|${p.y}`

/**
 * O pacote de agora e a memória nova. `enfeites` são os quintais do estado; só passa o que ela já viu.
 */
export function vistaDaJogadora(estado, ficha, memoria, { alcance = ALCANCE_DOS_OLHOS, enfeites = [] } = {}) {
  const chao = chaoDoEstado(estado)
  const { vista, casas, ve } = olhar(estado, ficha, alcance)
  const lembra = { casas: new Set(memoria.casas), vistos: new Set(memoria.vistos), pisado: new Set(memoria.pisado) }
  for (let y = Math.floor(ficha.y - alcance); y <= ficha.y + alcance; y += 1) for (let x = Math.floor(ficha.x - alcance); x <= ficha.x + alcance; x += 1) if (ve(x + 0.5, y + 0.5, 0)) lembra.pisado.add(y * estado.largura + x)
  if (estado.tema) {
    const r = vistaDeHoje(estado, ficha, lembra, { chao, vista, casas, ve })
    if (estado.terreno) Object.assign(r.pacote, { terreno: terrenoDaCena(estado), campo: campoDaCena(estado) })
    Object.assign(r.pacote, soloConhecido(estado, lembra.pisado))
    return r
  }
  const tocados = new Set()
  for (const i of casas) if (i < chao.casas.length) lembra.casas.add(chaveDaCasa(chao.casas[i]))
  else tocados.add(i - chao.casas.length)

  const conhecidos = (lista, chave, visivel) => lista.filter((v) => {
    const k = chave(v)
    if (!lembra.vistos.has(k) && visivel(v)) lembra.vistos.add(k)
    return lembra.vistos.has(k)
  })
  const doMeio = (folga) => ({ linha: [a, b] }) => ve((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, folga)
  const partes = estado.muralhas.map((m) => ({ largura: m.largura, ...partesDaMuralha(estado, m) }))

  const trechos = conhecidos(chao.muros, chaveDoTrecho, (t) => doMeio(t.largura / 2 + 0.4)(t))
  const torres = conhecidos(partes.flatMap((p) => p.torres), (t) => chaveDoPonto('torre', t), (t) => ve(t.x, t.y, t.raio + 0.4))
  const portoes = partes.map((p) => conhecidos(p.portoes, (v) => chaveDoPonto('portao', v), (v) => ve(v.x, v.y, 0.4)))
  // Torre e portão vão com o muro da mesma largura, sem dizer quantas muralhas existem.
  const larguras = [...new Set([...trechos.map((t) => t.largura), ...partes.filter((_, i) => portoes[i].length).map((p) => p.largura)])].sort((a, b) => a - b)
  const porLugar = (a, b) => a.x - b.x || a.y - b.y
  const muralhas = larguras.map((largura, i) => ({
    linhas: trechos.filter((t) => t.largura === largura).map((t) => t.linha).sort((a, b) => antes(a[0], b[0]) || antes(a[1], b[1])),
    largura,
    torres: i ? [] : [...torres].sort(porLugar),
    portoes: partes.flatMap((p, k) => (p.largura === largura ? portoes[k] : [])).sort(porLugar),
  }))

  const pacote = {
    ficha: { x: curto(ficha.x), y: curto(ficha.y) },
    vista,
    // A praça só vai quando mais da metade da beira dela está à vista: um pedaço mandaria o desenho inteiro.
    pracas: conhecidos(estado.pracas, (p) => `praca|${p.p}`, ({ p }) => p.filter(([x, y]) => ve(x, y, 0.5)).length > p.length / 2).map((p) => p.p).sort((a, b) => antes(a[0], b[0])),
    ruas: conhecidos(chao.ruas, chaveDoTrecho, doMeio(0.4)).sort((a, b) => antes(a.linha[0], b.linha[0]) || antes(a.linha[1], b.linha[1]) || a.largura - b.largura),
    muralhas,
    telhados: chao.casas.filter((c) => lembra.casas.has(chaveDaCasa(c))).map((c) => telhadoDaCasa(estado, c)).sort((a, b) => antes(a.cantos[0], b.cantos[0])),
    enfeites: conhecidos(enfeites, (e) => chaveDoPonto(e.tipo, e), (e) => ve(e.x, e.y, 0.3)).sort((a, b) => a.x - b.x || a.y - b.y || (a.tipo < b.tipo ? -1 : 1)),
  }
  const agua = chao.campo ? aguaConhecida(estado, chao, lembra.pisado) : null
  if (agua) {
    pacote.agua = agua
    pacote.obras = conhecidos(chao.obras, (o) => `${o.tipo}|${chaveDoTrecho(o)}`, (o) => doMeio(o.largura / 2 + 0.4)(o)).sort((a, b) => antes(a.linha[0], b.linha[0]) || antes(a.linha[1], b.linha[1]) || a.largura - b.largura)
  }
  if (chao.daCapital) Object.assign(pacote, imperioConhecido(estado, chao.daCapital, tocados, lembra.vistos, ve))
  const estilo = estiloDe(estado)
  if (estilo) pacote.estilo = tintasDoEstilo(estilo)
  if (estado.terreno) Object.assign(pacote, { terreno: terrenoDaCena(estado), campo: campoDaCena(estado) })
  Object.assign(pacote, soloConhecido(estado, lembra.pisado), grandesConhecidas(estado, lembra, ve))
  if (estado.hora) Object.assign(pacote, { hora: estado.hora, luz: estado.luz })
  // Quanto venta só se nota num moinho: antes de ver um, o pacote não fala nele.
  if (pacote.enfeites.some((e) => e.tipo === 'moinho')) pacote.vento = ventoDoEstado(estado)
  if (chao.alto) {
    pacote.relevo = relevoConhecido(estado, chao, ficha, lembra.pisado, enfeites, { conhecidos, ve })
    if ('noite' in estado) Object.assign(pacote, { noite: estado.noite, luz: estado.luz })
  }
  return { pacote, memoria: lembra }
}

// ---------------------------------------------------------------- o passo da ficha

const livre = (M, x, y) => [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([dx, dy]) => naCasaDaMalha(M, x + dx, y + dy) === NADA)

/** O que segura o passo, para a página dela andar sem esperar a conta; não diz de quem é cada casa. */
export function malhaDoPasso(estado) {
  const { M } = chaoDoEstado(estado)
  return { L: M.L, A: M.A, m: Uint8Array.from(M.m, (v) => (v === NADA ? 0 : 1)) }
}

/** Onde a ficha entra num mapa que ela não conhece: na praça, senão numa rua, senão no meio. */
export function ondeElaNasce(estado) {
  if (estado.pracas.length) return estado.pracas[0].p[0]
  if (estado.tema) return ruaDoMeio(estado)
  if (estado.monumentos && estado.ruas.length) return ondeElaChega(estado)
  return estado.ruas.length ? linhaDaRua(estado.ruas[0])[0] : [estado.largura / 2, estado.altura / 2]
}

/** O ponto de rua mais perto do meio do mapa que não fica embaixo de uma plataforma. */
function ruaDoMeio(estado) {
  const [cx, cy] = [estado.largura / 2, estado.altura / 2]
  const altos = estado.bairros.filter((b) => b.nivel)
  let melhor = { d: Infinity, p: [cx, cy] }
  for (const r of estado.ruas) {
    const m = medirLinha(linhaDaVia(r))
    for (let s = 0; s < m.total; s += 5) {
      const p = m.em(s)
      const d = comprimento(p[0] - cx, p[1] - cy)
      if (d < melhor.d && !altos.some((b) => dentroDoContorno(b.contorno, ...p))) melhor = { d, p }
    }
  }
  return melhor.p
}

/** Um passo de um quadrado; casa, muro e a beira do mapa seguram. */
export const andar = (estado, ficha, dx, dy) => andarNaMalha(chaoDoEstado(estado).M, ficha, dx, dy)
export function andarNaMalha(M, ficha, dx, dy) {
  const [x, y] = [ficha.x + dx, ficha.y + dy]
  return livre(M, x, y) ? { x, y } : ficha
}

/** O quadrado livre mais perto de um ponto: onde a ficha nasce. */
export function lugarLivre(estado, x, y) {
  const { M } = chaoDoEstado(estado)
  const base = [Math.floor(x) + 0.5, Math.floor(y) + 0.5]
  for (let r = 0; r < 40; r += 1) for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (Math.max(Math.abs(i), Math.abs(j)) === r && livre(M, base[0] + i, base[1] + j)) return { x: base[0] + i, y: base[1] + j }
  return { x: base[0], y: base[1] }
}

/** Caminho a pé até um ponto, só pelo chão que ela já viu; `null` se não há. */
export function caminhoNaMalha(M, pisado, ficha, x, y) {
  const L = M.L / 2
  const chave = (i, j) => j * L + i
  const alvo = chave(Math.floor(x), Math.floor(y))
  const comeco = chave(Math.floor(ficha.x), Math.floor(ficha.y))
  if (!pisado.has(alvo) || !livre(M, Math.floor(x) + 0.5, Math.floor(y) + 0.5)) return null
  const veio = new Map([[comeco, -1]])
  let fila = [comeco]
  while (fila.length && !veio.has(alvo)) {
    const proxima = []
    for (const q of fila) {
      const [i, j] = [q % L, Math.floor(q / L)]
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const k = chave(i + dx, j + dy)
        if (veio.has(k) || !pisado.has(k) || !livre(M, i + dx + 0.5, j + dy + 0.5)) continue
        // Na diagonal os dois lados têm de estar livres: a ficha não corta quina.
        if (dx && dy && (!livre(M, i + dx + 0.5, j + 0.5) || !livre(M, i + 0.5, j + dy + 0.5))) continue
        veio.set(k, q)
        proxima.push(k)
      }
    }
    fila = proxima
  }
  if (!veio.has(alvo)) return null
  const caminho = []
  for (let q = alvo; q !== comeco; q = veio.get(q)) caminho.push({ x: (q % L) + 0.5, y: Math.floor(q / L) + 0.5 })
  return caminho.reverse()
}

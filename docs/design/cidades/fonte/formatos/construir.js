/**
 * O CONSTRUTOR: pega o plano de um formato e o ergue com os mesmos gestos do mestre (água, praças, ruas, muralha, bairros).
 * A rua de ronda corre por dentro de cada muro e de cada margem: toda rua que a água corta acaba nela, e por isso nenhuma
 * fica solta. O que ainda ficar separado pela água ganha ponte no fim.
 */
import { AGUA_PADRAO, aguaEm, beiraEm, campoDoEstado } from '../agua.js'
import { RUA_PADRAO, criarEstado, porBairro, porMuralha, porPraca, porRua } from '../cidade.js'
import { Blocos, amostrar, caixaDosPontos, comprimento, distanciaAoTrecho, enxugar, medirLinha, pontoMaisPerto, sorte } from '../contas.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'
import { amaciar, areaDaVolta, cortarLinha, malhaDe, recortar, voltasDaMalha } from './contorno.js'
import { planoDoFormato, secoNoPlano } from './planos.js'
import { AVENIDA, RUA, espalhar } from './tracados.js'

const VOLTA = Math.PI * 2
/** Da água, por tipo de beira (praia, falésia, cais): até a muralha, até a rua da margem e até a primeira casa. */
const FOLGAS = { muro: [5.6, 3.8, 2.9], rua: [6.8, 4.6, 3.3], casa: [4.4, 1.4, 0.8] }
/** Do muro até a rua de ronda (uma fileira de casas dá as costas para ele) e até a casa mais perto. */
const [RONDA, CASA_DO_MURO] = [11.5, 2.4]
const LARGURA_DO_MURO = 3.2
/** Casas por quadrado de chão seco dentro da cidade, medido nas prontas. */
const CASAS_POR_CHAO = 0.0168
/** Rua que corre colada noutra por mais que isto é a mesma rua: o pedaço some. */
const [COLADA, CORRE_COLADA] = [9, 12]
const LIGA_ATE = 13
/** Mais comprida que isto, a ponte seguiria o rio em vez de atravessá-lo. */
const PONTE_NO_MAXIMO = 2.6

const sorteioDe = (semente) => ({ q: (k) => sorte(semente, 63, k) - 0.5, h: (k) => sorte(semente, 64, k) })

/** O raio com que cabem as casas pedidas: quanto do plano é chão seco de bairro, medido numa grade. */
export function planoParaCasas(formato, casas, semente, jeito) {
  const contas = { ...sorteioDe(semente), jeito }
  const cabem = (R) => {
    const plano = planoDoFormato(formato, { R, ...contas })
    const passo = Math.max(5, plano.L / 64)
    let n = 0
    for (let y = passo / 2; y < plano.A; y += passo) for (let x = passo / 2; x < plano.L; x += passo) if (plano.nucleos.some((v) => v.f(x, y) > 0) && secoNoPlano(plano, x, y) > 6) n += 1
    return { plano, casas: n * passo * passo * CASAS_POR_CHAO }
  }
  let [baixo, alto] = [60, 1200]
  for (let k = 0; k < 12; k += 1) {
    const meio = Math.sqrt(baixo * alto)
    if (cabem(meio).casas < casas) baixo = meio
    else alto = meio
  }
  return cabem(alto).plano
}

/** Ergue a cidade; cada passo devolve `{ estado, parte }`, com `parte` de 0 a 1. */
export function* construirFormato(tipo, formato, semente, casas, jeito) {
  const { q, h } = sorteioDe(semente)
  const plano = planoParaCasas(formato, casas, semente, jeito)
  const { L, A } = plano
  const daPraca = (jeito.praca ?? 100) / 100
  let e = { ...criarEstado(L, A, semente), ...(tipo === 'murada' ? null : { tipo }), jeito }
  const novo = () => {
    e = { ...e, proximo: e.proximo + 1 }
    return e.proximo - 1
  }

  // ------------------------------------------------ a água
  if (plano.aguas.length) {
    const formas = plano.aguas.map((a) => ({ id: novo(), faz: a.faz || 'agua', p: a.p.map((v) => v.map((n) => Math.round(n * 100) / 100)), ...(a.reta ? { reta: true } : null), beira: a.beira }))
    // O traço reto não se fecha sozinho.
    for (const f of formas) if (f.reta) f.p = [...f.p, f.p[0]]
    const cor = plano.aguas.some((a) => a.tipo === 'abismo') ? 'abismo' : plano.base === 'agua' ? 'mar' : 'rio'
    e = { ...e, agua: { base: plano.base, ...AGUA_PADRAO, cor, ...(cor === 'abismo' ? { ondas: 0 } : null), formas } }
  }
  const campo = campoDoEstado(e)
  const seco = campo ? (x, y) => -aguaEm(campo, x, y) : () => 999
  const folga = campo ? (qual, x, y) => FOLGAS[qual][beiraEm(campo, x, y)] : () => 0
  const caixa = [0, 0, L, A]
  const passo = Math.max(2, L / 260)
  const voltasDe = (f, menor) => voltasDaMalha(malhaDe(caixa, passo, f)).filter((v) => Math.abs(areaDaVolta(v)) > menor).map((v) => amaciar(v, 3))
  yield { estado: e, parte: 0.01 }

  // ------------------------------------------------ as praças
  const comMuro = (jeito.muralhas ?? 1) > 0
  const pracas = []
  const largo = (x, y, r, k) => {
    e = porPraca(e, Array.from({ length: 7 }, (_, i) => [x + Math.cos((i / 7) * VOLTA + q(k)) * r * (1 + q(k + i) * 0.16), y + Math.sin((i / 7) * VOLTA + q(k)) * r * (1 + q(k + 9 + i) * 0.16)])).estado
    pracas.push([x, y, r])
  }
  const cabePraca = (n, x, y, r) => n.f(x, y) > r + (n.divisa ? 8 : RONDA + 6) && seco(x, y) > r + 20
  const { nucleos } = plano
  nucleos.forEach((n, k) => {
    n.murado = comMuro && !n.semMuro
    if (!n.praca || (plano.castelo && !k)) return
    const r = (n.pracaMenor ? 9 : 15) * daPraca
    if (cabePraca(n, ...n.praca, r)) largo(...n.praca, r, 600 + k * 20)
    else {
      const [onde] = espalhar(n.traca.largos, 1, (x, y) => cabePraca(n, x, y, 9))
      if (onde) largo(...onde, 9, 600 + k * 20)
    }
  })
  const quantas = jeito.pracas ?? Math.max(2, Math.round(casas / 420))
  for (const [k, onde] of espalhar(nucleos.flatMap((n) => n.traca.largos), quantas, (x, y) => nucleos.some((n) => cabePraca(n, x, y, 9)), pracas).entries()) largo(...onde, 7.5 + h(640 + k) * 2.5, 700 + k * 20)
  const foraDasPracas = (x, y) => pracas.reduce((m, [px, py, r]) => Math.min(m, comprimento(px - x, py - y) - r * 0.9), 999)

  // ------------------------------------------------ as ruas
  const vias = criarVias(() => e, (rua, linha) => { e = porRua(e, linha, rua).estado }, pracas)
  /** Quanto falta deste ponto até a rua que corre por dentro do muro, da divisa com o vizinho e da margem. */
  const daRonda = (n) => (x, y) => {
    const doMuro = (n.muro || n.f)(x, y)
    const daDivisa = n.divisa ? n.divisa(x, y) - (n.recuo || 1.5) : Infinity
    return n.murado ? Math.min(doMuro - RONDA, daDivisa, seco(x, y) - folga('muro', x, y) - RONDA) : Math.min(doMuro - 1.5, daDivisa, seco(x, y) - folga('rua', x, y))
  }
  for (const n of nucleos) {
    n.ronda = daRonda(n)
    for (const v of voltasDe(n.ronda, 500)) vias.por([...v, v[0]], { ...RUA, largura: n.murado ? 2.5 : 3 }, { inteira: true })
  }
  const noMapa = (x, y) => Math.min(x + 3, y + 3, L + 3 - x, A + 3 - y)
  for (const a of plano.avenidas) vias.por(a.p, { ...AVENIDA, largura: a.largura || AVENIDA.largura }, { corte: (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y)), nasAguas: true, ponte: a.ponte })
  for (const n of nucleos) {
    for (const { avenida, sai, p, ...rua } of n.traca.ruas) {
      if (!avenida) continue
      const corte = sai ? (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y), n.f(x, y) > -8 ? 99 : outros(n, x, y)) : (x, y) => Math.min(foraDasPracas(x, y), n.f(x, y) - (n.murado ? RONDA : 1.5))
      // Na margem da fortaleza quem atravessa são só as pontes dela.
      vias.por(p, rua, n.margem ? { corte: (x, y) => Math.min(corte(x, y), seco(x, y) - (n.f(x, y) > -8 ? folga('muro', x, y) + (n.murado ? RONDA : 0) : 1)) } : { corte, nasAguas: true })
    }
  }
  /** Fora do pedaço dela, a avenida que vira estrada não entra na cidade do vizinho. */
  function outros(n, x, y) {
    return nucleos.reduce((m, o) => (o === n ? m : Math.min(m, -o.f(x, y))), 99)
  }
  for (const n of nucleos) for (const { avenida, sai: _sai, p, ...rua } of n.traca.ruas) if (!avenida) vias.por(p, rua, { corte: (x, y) => Math.min(foraDasPracas(x, y), n.ronda(x, y)) })
  ligarOQueSobrou()
  // Antes das casas: a ponte com casas em cima ocupa a cabeceira dela.
  e = vestirPontes(e, jeito.ponte, h)
  yield { estado: e, parte: 0.04 }

  // ------------------------------------------------ as muralhas
  const torres = jeito.torres ?? 26
  if (comMuro) {
    for (const f of plano.muros) {
      for (const v of voltasDe((x, y) => Math.min(f(x, y), seco(x, y) - folga('muro', x, y)), 900)) {
        if (areaDaVolta(v) < 0) continue
        e = porMuralha(e, [...v, v[0]], { largura: LARGURA_DO_MURO, cadaTorre: torres, quina: 38 }).estado
        if (f.degrau) e = { ...e, muralhas: e.muralhas.map((m) => (m.id === e.proximo - 1 ? { ...m, degrau: f.degrau } : m)) }
      }
    }
  }
  yield { estado: e, parte: 0.06 }

  // ------------------------------------------------ os bairros
  const lotes = []
  for (const n of nucleos) {
    const chao = (x, y) => Math.min((n.muro || n.f)(x, y) + (n.murado ? -CASA_DO_MURO : 8), n.divisa ? n.divisa(x, y) + 8 : Infinity, seco(x, y) - folga('casa', x, y))
    for (const cela of n.traca.celas) for (const p of recortar(cela, chao)) if (areaDaVolta(p) > 240) lotes.push({ p: enxugar(p, 0.5), n })
  }
  const cara = carasDosBairros(lotes, jeito, h)
  for (const [k, { p, n }] of lotes.entries()) {
    const { paleta, ...escolhas } = cara(p, n)
    e = porBairro(e, p, { semente: semente + k, paleta, escolhas }).estado
    yield { estado: e, parte: 0.06 + (0.93 * (k + 1)) / lotes.length }
  }
  yield { estado: e, parte: 1 }

  /** Junta com pontes e ruas curtas os pedaços da cidade que nenhuma avenida ligou. */
  function ligarOQueSobrou() {
    for (let volta = 0; volta < 24; volta += 1) {
      const grupos = vias.grupos()
      if (grupos.length < 2) return
      const [maior, ...outros] = grupos
      let melhor = null
      for (const g of outros) for (const a of g) for (const b of maior) {
        const d = comprimento(a[0] - b[0], a[1] - b[1])
        if (!melhor || d < melhor.d) melhor = { d, a, b }
      }
      if (!vias.por([melhor.a, melhor.b], { ...RUA }, { inteira: true })) return
    }
  }
}

/** As ruas já postas, com o que se pergunta delas ao pôr a próxima. */
function criarVias(estado, gesto, pracas) {
  const trechos = new Blocos(16)
  const postas = []
  const guardar = (rua) => {
    const linha = amostrar(linhaDaRua(rua), 4)
    const via = { linha, r: rua.largura / 2 }
    postas.push(via)
    for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], via.r + LIGA_ATE), { a: linha[i - 1], b: linha[i], via })
  }
  for (const r of estado().ruas) guardar(r)
  const vizinhos = (x, y) => trechos.perto([x, y, x, y])
  const pontoNaRua = (x, y, ate) => {
    let melhor = null
    for (const t of vizinhos(x, y)) {
      const p = pontoMaisPerto([t.a, t.b], x, y)
      if (p.d < ate && (!melhor || p.d < melhor.d)) melhor = { ...p, via: t.via }
    }
    return melhor
  }
  /** Este pedaço de rua corre ao lado de outra? */
  const colado = (a, b) => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    return vizinhos(x, y).some((t) => {
      if (distanciaAoTrecho(x, y, ...t.a, ...t.b) > COLADA + t.via.r) return false
      const m = comprimento(t.b[0] - t.a[0], t.b[1] - t.a[1]) || 1
      return Math.abs((b[0] - a[0]) * (t.b[0] - t.a[0]) + (b[1] - a[1]) * (t.b[1] - t.a[1])) / l / m > 0.9
    })
  }
  const semColadas = (linha) => {
    const pontos = amostrar(linha, 3)
    const ruim = pontos.map((p, i) => i > 0 && colado(pontos[i - 1], p))
    const pedacos = [[pontos[0]]]
    for (let i = 1; i < pontos.length; i += 1) {
      let ate = i
      while (ate < pontos.length && ruim[ate]) ate += 1
      if (ate - i > CORRE_COLADA / 3) {
        pedacos.push([pontos[Math.min(ate, pontos.length - 1)]])
        i = ate
      } else pedacos[pedacos.length - 1].push(pontos[i])
    }
    return pedacos.filter((p) => p.length > 1)
  }
  const naAgua = (p) => {
    const e = estado()
    return e.agua ? aguaEm(campoDoEstado(e), ...p) : -99
  }
  /** Da avenida sobra o que atravessa a água; o que corre dentro dela, ou acaba nela, não. */
  const soTravessias = (linha) => {
    const pontos = amostrar(linha, 2)
    const pedacos = [[]]
    for (let i = 0; i < pontos.length; i += 1) {
      if (naAgua(pontos[i]) <= -1) {
        pedacos[pedacos.length - 1].push(pontos[i])
        continue
      }
      let [ate, fundo] = [i, 0]
      while (ate < pontos.length && naAgua(pontos[ate]) > -1) {
        fundo = Math.max(fundo, naAgua(pontos[ate]))
        ate += 1
      }
      const vale = i > 0 && ate < pontos.length && (ate - i) * 2 < fundo * 2 * PONTE_NO_MAXIMO + 12
      if (vale) pedacos[pedacos.length - 1].push(...pontos.slice(i, ate))
      else pedacos.push([])
      i = ate - 1
    }
    return pedacos.filter((p) => p.length > 2)
  }
  return {
    /** Põe uma rua, recortada e sem o que corre colado noutra. `inteira`: como veio. Devolve se algo nasceu. */
    por(linha, rua, { corte = null, inteira = false, nasAguas = false, ponte } = {}) {
      let pedacos = corte ? cortarLinha(linha, corte).map((v) => v.p) : [linha]
      if (nasAguas) pedacos = pedacos.flatMap(soTravessias)
      if (!inteira) pedacos = pedacos.flatMap(semColadas)
      let nasceu = false
      for (const p of pedacos) {
        const pontos = enxugar(p, 0.5)
        if (!inteira) {
          for (const ponta of [0, -1]) {
            const [x, y] = pontos.at(ponta)
            const perto = pontoNaRua(x, y, LIGA_ATE)
            if (!perto || perto.d < 0.4) continue
            if (ponta) pontos.push([perto.x, perto.y])
            else pontos.unshift([perto.x, perto.y])
          }
          if (medirLinha(pontos).total < 9 || !amostrar(pontos, 2).some((v) => pontoNaRua(...v, 3))) continue
        }
        const antes = estado().ruas.length
        gesto({ ...rua, chao: rua.chao || RUA_PADRAO.chao }, pontos)
        const e = estado()
        if (e.ruas.length === antes) continue
        const posta = e.ruas[e.ruas.length - 1]
        if (ponte) posta.travessia = ponte
        guardar(posta)
        nasceu = true
      }
      return nasceu
    },
    /** Os pontos das ruas, separados por quem está ligado a quem: o grupo maior primeiro. */
    grupos() {
      const dono = new Map(postas.map((v) => [v, v]))
      const raiz = (v) => {
        while (dono.get(v) !== v) v = dono.get(v)
        return v
      }
      for (const via of postas) for (const [x, y] of amostrar(via.linha, 2)) for (const t of vizinhos(x, y)) if (raiz(t.via) !== raiz(via) && distanciaAoTrecho(x, y, ...t.a, ...t.b) < t.via.r + via.r + 0.2) dono.set(raiz(t.via), raiz(via))
      const grupos = new Map()
      for (const via of postas) grupos.set(raiz(via), [...(grupos.get(raiz(via)) || []), ...via.linha])
      return [...grupos.values()].sort((a, b) => b.length - a.length)
    },
    pracas,
  }
}

const TODAS = ['vinho', 'ardosia', 'palha', 'musgo', 'barro']
/** Cada mancha da cidade tem a cara dela: telhado, aperto e jeito das casas. O bairro toma a da mancha mais perto. */
function carasDosBairros(lotes, jeito, h) {
  const meio = (p) => {
    const c = caixaDosPontos(p)
    return [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]
  }
  const quantos = Math.min(jeito.bairros ?? 5, Math.max(1, lotes.length))
  const sorteio = jeito.caras ?? 0
  const manchas = espalhar(lotes.map((l) => meio(l.p)), quantos, () => true).map((onde, k) => ({ onde, paleta: TODAS[(k + Math.floor(h(800 + sorteio * 31) * 5)) % 5], torto: 0.15 + h(810 + k + sorteio * 31) * 0.5, tamanho: 0.08 + h(820 + k + sorteio * 31) * 0.3, aperto: 1 - h(830 + k + sorteio * 31) * 0.12 }))
  return (p, n) => {
    const [x, y] = meio(p)
    const { onde: _onde, ...cara } = manchas.reduce((m, v) => (comprimento(v.onde[0] - x, v.onde[1] - y) < comprimento(m.onde[0] - x, m.onde[1] - y) ? v : m))
    return n.velho ? { ...cara, aperto: 1, tamanho: 0.12 } : cara
  }
}

/** As pontes da cidade, cada uma do tipo pedido: chamado quando todas as ruas já estão no lugar. */
export function vestirPontes(estado, qual, h) {
  if (!estado.agua) return estado
  let mudou = false
  const ruas = estado.ruas.map((rua, k) => {
    const { travessias } = partesDaRua(estado, rua)
    if (!travessias.length) return rua
    const maior = Math.max(...travessias.map((t) => t.comprida))
    const sorteada = h(900 + k)
    const mista = rua.travessia || (maior < 12 && rua.largura <= 3 ? 'madeira' : maior > 16 && maior < 46 && sorteada < 0.24 ? 'casas' : maior > 16 && sorteada > 0.82 ? 'castelo' : 'pedra')
    const travessia = qual && qual !== 'mistas' ? qual : mista
    if (rua.travessia === travessia) return rua
    mudou = true
    return { ...rua, travessia }
  })
  return mudou ? { ...estado, ruas } : estado
}

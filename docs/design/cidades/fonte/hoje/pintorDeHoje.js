/**
 * O PINTOR das cidades de hoje. Usa a folha, o chão e as peças do pintor das outras cidades. Ordem: chão, água, ruas, pisos
 * e riscos; depois tudo o que tem altura, do mais baixo ao mais alto, anotando a altura de cada pixel; por fim a sombra, que
 * procura contra a luz quem está na frente do sol. É por essa conta que o prédio de 25 andares joga sombra no telhado do
 * vizinho, o viaduto na rua de baixo e a plataforma no bairro gasto. A luz da noite sai numa folha à parte, com metade do
 * lado: a página a soma por cima sem repintar nada.
 */
import { COR_DA_SOMBRA_RGB, DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, distanciaAoTrecho, entre, ruido, sorte } from '../contas.js'
import { LADO_DO_AZULEJO as S, PX, ladoEmQuadrados } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { viradaPara } from '../porto.js'
import { SOMBRA_MAIOR, caixaDasPartes, caixaDoLote, pistaDaClasse } from './cenaDeHoje.js'
import { criarChaoDeHoje, longeDoContorno } from './chaoDeHoje.js'
import { partesDaCasa } from './lotes.js'
import { aneisDoMar, longeDaPraia } from './mar.js'
import { corpoDoAndar, plantaDoLote } from './plantas.js'
import { TOPOS, risco, riscos } from './topos.js'
import { CLASSES } from './vias.js'
import { ateOHorizonte, cidadeDeHojeNaCena } from '../terreno/cidadeDaCena.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const FORCA_DA_SOMBRA = 0.43
/** A folha da luz tem metade do lado da pintura. */
export const LADO_DA_LUZ = S / 2
/** Espessura da pista que passa por cima e da plataforma. */
const GROSSURA = 0.4
/** Daqui para cima só entra o que ainda tem tamanho na tela. */
const NIVEL_DE_LONGE = 4
/** Com a altura disto para cima, o carro que anda some embaixo. */
const COBRE_O_CARRO = 0.36
/** As peças que não têm versão virada: o giro delas é qualquer um. */
const SEM_QUARTOS = new Set(['chafariz'])
/** O que nasce no lugar da copa em cada terreno. */
const COPAS_DO_TERRENO = {
  deserto: ['palmeira0', 'acacia0', 'palmeira1', 'palmeira0', 'acacia1', 'arbusto0', 'palmeira1', 'acacia2', 'palmeira0', 'arbusto1'],
  ferro: ['espinheiro0', 'acacia2', 'espinheiro1', 'metalica0', 'espinheiro0', 'lamina0', 'metalica1', 'espinheiro1', 'acacia2', 'ourico0'],
}
/** Até onde a grama do parque aguenta longe da água, em quadrados. */
const REGA = 9
const COPAS = ['copa0', 'copa1', 'copa2', 'copa3', 'copa4', 'copa5', 'copa6', 'copa0', 'moita0', 'copa2']
const JANELA = [255, 206, 138]
const LAMPADA = [255, 214, 156]
/** A luz da rua vista de longe, em cada tema: [avenida, rua]. */
const RUA_ACESA = { moderna: [[255, 176, 88], [255, 158, 78]], scifi: [[120, 236, 255], [130, 206, 236]] }
/** De perto cada poste é um ponto; a partir destes quadrados por pixel um emenda no outro e a rua inteira brilha. */
const EMENDA = [0.05, 0.22]
/** De quantos em quantos quadrados uma árvore tenta nascer. */
const ENTRE_ARVORES = 4.4

const COM_PLATIBANDA = new Set(['laje', 'crua', 'ceramica', 'heliponto', 'vidro'])
/** O chão de cada cômodo de uma construção aberta. */
const PISO_DE_DENTRO = { carpete: [128, 134, 142], taco: [168, 130, 96], ladrilho: [198, 194, 182], cimento: [158, 152, 142], placa: [152, 164, 168], terra: [128, 112, 84] }

/** A distância até a beira do corpo, com sinal (dentro = positiva), já no lugar dele. */
const dentroDe = (c, u, v) => {
  if (c.f === 1) return (1 - comprimento(u / (c.w / 2), v / (c.d / 2))) * (Math.min(c.w, c.d) / 2)
  if (c.f === 2) return c.w / 2 - Math.max(Math.abs(u) * 0.866 + Math.abs(v) * 0.5, Math.abs(v))
  if (c.macia) {
    const [a, b] = [Math.abs(u) - c.w / 2 + 0.6, Math.abs(v) - c.d / 2 + 0.6]
    return 0.6 - (Math.min(Math.max(a, b), 0) + comprimento(Math.max(a, 0), Math.max(b, 0)))
  }
  return Math.min(c.w / 2 - Math.abs(u), c.d / 2 - Math.abs(v))
}

export function criarPintorDeHoje({ cor, dono, pedaco, desenharPeca, carimbarTelhado, pecas, doTerreno, doCampo, doSolo }) {
  const alt = new Float32Array(S * S)
  const sombra = new Float32Array(S * S)
  const contato = new Float32Array(S * S)
  /** Quanta luz cai em cada ponto (tinge o que está embaixo) e quanta ele mesmo solta. */
  const cai = new Float32Array(LADO_DA_LUZ * LADO_DA_LUZ * 3)
  const solta = new Float32Array(LADO_DA_LUZ * LADO_DA_LUZ * 3)
  /** A parte dela que vem dos riscos do chão: some onde algo passa por cima. */
  const acesoNoChao = new Float32Array(LADO_DA_LUZ * LADO_DA_LUZ * 3)
  const P = [0, 0, 0, 1]
  const chao = criarChaoDeHoje({ cor, pedaco, emitir })
  let cena = null
  let perto = null
  let nascidas = new Map()
  let folhaDaLuz = null
  let folhaDaMascara = null

  return { trocarCena, pintarAzulejo, mascara: () => folhaDaMascara, luz: () => folhaDaLuz }

  function trocarCena(nova) {
    cena = nova.terreno ? { ...nova, aguas: nova.aguas.map((a) => (a.lago ? a : { ...a, linha: ateOHorizonte(a.linha, nova) })) } : nova
    nascidas = new Map()
    perto = Object.fromEntries(['ruas', 'aguas', 'faixas', 'zebras', 'postes', 'soltos', 'arvores', 'trechos', 'lajes', 'muros', 'lotes', 'trilhas', 'enfeites', 'luzes'].map((k) => [k, new Blocos(24)]))
    cena.ruas.forEach((r, id) => {
      // A jogadora vê a rotatória aos pedaços: sem a volta inteira não há centro.
      const roda = r.classe === 'rotatoria' && r.linha.length > 4 ? centroDaRoda(r.linha) : null
      for (let i = 1; i < r.linha.length; i += 1) perto.ruas.por(caixaDosPontos([r.linha[i - 1], r.linha[i]], r.largura / 2 + 2), { a: r.linha[i - 1], b: r.linha[i], r: r.largura / 2, meia: pistaDaClasse(r.classe), id: cena.fios ? cena.fios[id] : id, roda })
    })
    for (const a of cena.aguas) {
      if (a.lago) perto.aguas.por(caixaDosPontos(aneisDoMar(a).flat(), 3), a)
      else for (let i = 1; i < a.linha.length; i += 1) perto.aguas.por(caixaDosPontos([a.linha[i - 1], a.linha[i]], a.largura / 2 + 3), { a: a.linha[i - 1], b: a.linha[i], r: a.largura / 2, noMar: a.noMar })
    }
    for (const t of cena.trilhas) perto.trilhas.por(caixaDosPontos([[t[0], t[1]], [t[2], t[3]]], t[4] + 1), t)
    for (const f of cena.faixas) perto.faixas.por(caixaDosPontos([[f[0], f[1]], [f[2], f[3]]], 6), f)
    for (const z of cena.zebras) perto.zebras.por([z[0] - 7, z[1] - 7, z[0] + 7, z[1] + 7], z)
    for (const { linha, largura } of cena.ruas) for (let i = 1; i < linha.length; i += 1) perto.luzes.por(caixaDosPontos([linha[i - 1], linha[i]], largura / 2 + 2), { a: linha[i - 1], b: linha[i], largura, avenida: largura >= CLASSES.avenida.largura })
    for (const p of cena.postes) perto.postes.por([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], p)
    for (const s of cena.soltos) perto.soltos.por([s[1] - 5, s[2] - 5, s[1] + 5, s[2] + 5], s)
    for (const [x, y, r] of cena.arvores) perto.arvores.por([x - r - 1, y - r - 1, x + r + 2, y + r + 2], { x, y, r, z: 0, jeito: Math.round(x * 5 + y * 3) })
    for (const t of cena.trechos) perto.trechos.por(comSombra(caixaDosPontos([[t[0], t[1]], [t[2], t[3]]], t[7] / 2 + 0.5)), t)
    for (const l of cena.lajes) perto.lajes.por(comSombra(caixaDosPontos(l.p, 1)), l)
    for (const m of cena.muros) perto.muros.por(caixaDosPontos([[m[0], m[1]], [m[2], m[3]]], 2.5), m)
    if (cena.terreno) {
      for (const e of cena.enfeites) perto.enfeites.por(caixaDosPontos(e.cantos || (e.a ? [e.a, e.b] : [[e.x, e.y]]), (e.raio || 4) + 0.5), e)
      doTerreno.trocarCena(cena, cidadeDeHojeNaCena(cena), 1)
    }
    chao.trocarTerreno(cena.terreno ? cena.terreno.qual : null)
    for (const p of cena.partes) perto.lotes.por(comSombra(caixaDasPartes(p)), { caixa: caixaDasPartes(p), partes: p })
    for (const l of cena.lotes) perto.lotes.por(comSombra(caixaDoLote(l[0])), { caixa: caixaDoLote(l[0]), lote: l })
  }

  /** As partes de um lote. O que o mestre abriu perde o que está por cima do andar e ganha os cômodos. */
  function partesDe(d) {
    if (d.partes) return d.partes
    const [casa, z, idade] = d.lote
    const partes = partesDaCasa(casa, z)
    if (!(casa[8] & 1)) d.partes = { ...partes, idade }
    else {
      const aberto = corpoDoAndar(casa, z)
      const piso = Math.max(aberto.z0, z + 0.3 + (casa[8] >> 1) * 0.34)
      const emCima = (c) => c.z1 > piso && comprimento(c.x - aberto.x, c.y - aberto.y) < Math.max(aberto.w, aberto.d) * 0.62 && (c.z0 >= aberto.z0 || !c.habitado)
      d.partes = {
        ...partes, idade,
        corpos: [...partes.corpos.filter((c) => c !== aberto && !emCima(c)), { ...aberto, z1: piso, topo: 'aberto', telha: null, planta: plantaDoLote(casa, z) }],
        pecas: partes.pecas.filter((p) => p.z < piso), arvores: partes.arvores.filter((a) => a.z < piso),
      }
    }
    return d.partes
  }

  function pintarAzulejo(nivel, i, j) {
    const lado = ladoEmQuadrados(nivel)
    const T = { nivel, i, j, passo: lado / S, x0: i * lado, y0: j * lado }
    T.caixa = [T.x0, T.y0, T.x0 + lado, T.y0 + lado]
    const scifi = cena.tema === 'scifi'
    const deLonge = nivel >= NIVEL_DE_LONGE
    alt.fill(0)
    cai.fill(0)
    solta.fill(0)
    dono.fill(-1)
    const pega = (k) => perto[k].perto(T.caixa)
    const ruas = pega('ruas')
    if (cena.terreno) {
      Object.assign(T, { enfeites: [...perto.enfeites.perto(T.caixa)].sort((a, b) => a.y - b.y || a.x - b.x), muros: [], telhados: [] })
      doTerreno.pintarChao(T, () => 0)
    }
    chao.pintarBase(T, cena.chao, cena.terreno ? regadoEm(T) : null)
    if (cena.campo) doCampo.pintarChao(T, () => 0)
    if (cena.solo) doSolo.pintarChao(T, () => 0)
    chao.pintarAguas(T, pega('aguas'), ruas)
    chao.pintarTrilhas(T, pega('trilhas'))
    const lotes = pega('lotes').filter((d) => tocam(comSombra(d.caixa), T.caixa)).map(partesDe)
    // Piso menor que dois pixels não se vê; de longe ficam só os que dão o tom do lote.
    const some = T.passo * (deLonge ? 3 : 1.6)
    for (const l of lotes) for (const p of l.pisos) if (Math.min(p.w, p.d) > some && noAzulejo(T, p.x, p.y, comprimento(p.w, p.d) / 2)) chao.pintarPiso(T, p)
    if (nivel < 4) for (const l of lotes) for (const c of l.cercas) chao.pintarCerca(T, c)
    chao.pintarRuas(T, ruas, scifi)
    if (nivel < 5) chao.pintarRiscos(T, pega('faixas'), nivel < 4 ? pega('zebras') : [], ruas, scifi)
    if (cena.terreno) {
      const lagos = pega('aguas').filter((a) => a.lago)
      doTerreno.invadir(T, { poupa: (x, y) => lagos.some((l) => longeDoContorno(l.p, x, y) < 0.4), dentro: doSolo.dentro })
      // Só o que nasce no chão junta areia no pé.
      T.telhados = lotes.flatMap((l) => l.corpos.filter((c) => c.z0 < 0.4 && Math.min(c.w, c.d) > 1.5).map((c) => ({ cantos: cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d) })))
      doTerreno.encostar(T, doSolo.dentro)
      doTerreno.pintarSoltos(T)
    }
    acesoNoChao.set(solta)
    for (const m of pega('muros')) pintarMuro(T, m)

    const altos = []
    const corpos = lotes.flatMap((l) => l.corpos.filter((c) => (!deLonge || Math.min(c.w, c.d) > T.passo * 2.2) && Math.max(c.w, c.d) > T.passo * 1.4))
    for (const l of lotes) for (const c of l.corpos) c.idade = l.idade
    for (const c of corpos) altos.push([c.z1, () => pintarCorpo(T, c)])
    const lajes = pega('lajes')
    for (const l of lajes) altos.push([l.z, () => pintarLaje(T, l)])
    const trechos = pega('trechos')
    for (const t of trechos) altos.push([Math.max(t[4], t[5]) + 0.001, () => pintarTrecho(T, t, scifi)])
    const arvores = [...pega('arvores'), ...lotes.flatMap((l) => l.arvores), ...brotar(T)].filter((a) => a.r > T.passo * 0.8 && noAzulejo(T, a.x, a.y, a.r + 0.6 + topoDaCopa(a)))
    for (const a of arvores) altos.push([a.z + topoDaCopa(a), () => pintarArvore(T, a)])
    if (nivel < 4) {
      for (const [nome, x, y, giro, tam] of pega('soltos')) altos.push([0.3, () => por(T, nome, x, y, giro, tam, 0)])
      for (const l of lotes) for (const p of l.pecas) if (noAzulejo(T, p.x, p.y, 6)) altos.push([p.z + 0.32, () => por(T, p.nome, p.x, p.y, p.giro, p.tam, p.z)])
    }
    const postes = pega('postes')
    if (nivel < 3) for (const p of postes) altos.push([1.9, () => pintarPoste(T, p, scifi)])
    altos.sort((a, b) => a[0] - b[0])
    for (const [, pintar] of altos) pintar()

    if (cena.terreno) doTerreno.porCima(T)
    if (cena.campo) doCampo.porCima(T)
    sombrear(T, corpos, lajes, trechos, arvores)
    acender(T, corpos, postes, pega('luzes'))
    return entregar(T)
  }

  /** No deserto a grama do parque só fica em volta do lago e na beira dos caminhos; na areia de ferro, em lugar nenhum. */
  function regadoEm(T) {
    if (cena.terreno.qual === 'ferro') return () => 0
    const folga = [T.caixa[0] - REGA, T.caixa[1] - REGA, T.caixa[2] + REGA, T.caixa[3] + REGA]
    const lagos = [...perto.aguas.perto(folga)].filter((a) => a.lago && !a.mar)
    const trilhas = [...perto.trilhas.perto(folga)]
    return (x, y) => {
      let d = REGA * 2
      for (const l of lagos) d = Math.min(d, longeDoContorno(l.p, x, y))
      for (const t of trilhas) d = Math.min(d, distanciaAoTrecho(x, y, t[0], t[1], t[2], t[3]) - t[4] + REGA * 0.55)
      return 0.86 * suave(REGA, REGA * 0.45, d + ruido(x * 0.16, y * 0.16) * 9 + ruido(x * 0.7, y * 0.7) * 3)
    }
  }

  // -------------------------------------------------------------- o que tem altura

  function por(T, nome, x, y, giro, tam, z) {
    const { peca, giro: resto } = SEM_QUARTOS.has(nome) ? { peca: nome, giro } : viradaPara(nome, giro)
    desenharPeca(T, peca, x, y, resto, tam, (q) => { alt[q] = Math.max(alt[q], z + 0.32) })
  }

  function pintarArvore(T, a) {
    const copas = cena.terreno ? COPAS_DO_TERRENO[cena.terreno.qual] : COPAS
    const nome = copas[Math.abs(a.jeito) % copas.length]
    const p = pecas.get(nome)
    const tam = (a.r * 2 * PX) / Math.min(p.w, p.h)
    const z = a.z + topoDaCopa(a)
    desenharPeca(T, nome, a.x, a.y, 0, tam, (q) => { alt[q] = Math.max(alt[q], z) })
  }

  function pintarCorpo(T, c) {
    const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
    const [mx, my] = c.f ? [c.w / 2, c.w / 2] : [(Math.abs(co) * c.w + Math.abs(si) * c.d) / 2, (Math.abs(si) * c.w + Math.abs(co) * c.d) / 2]
    const caixa = [c.x - mx - 0.3, c.y - my - 0.3, c.x + mx + 0.3, c.y + my + 0.3]
    if (!tocam(caixa, T.caixa)) return
    if (c.planta) {
      pintarPlanta(T, c, co, si, caixa)
      return
    }
    if (c.topo === 'telha') {
      pintarTelhado(T, c, co, si, caixa)
      return
    }
    const topo = TOPOS[c.topo]
    const platibanda = COM_PLATIBANDA.has(c.topo) && Math.min(c.w, c.d) > 1.4 && T.passo < 0.3
    const beira = Math.min(0.26, Math.min(c.w, c.d) * 0.07)
    // O sol no lugar da peça: diz qual beira brilha.
    const [lu, lv] = [-(SX * co + SY * si), -(SY * co - SX * si)]
    const gasto = 1 - 0.16 * ((c.idade || 0) - 0.3)
    cadaPixel(T, caixa, (q, x, y) => {
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const dentro = dentroDe(c, u, v)
      const a = entre(dentro / T.passo + 0.5, 0, 1)
      if (a <= 0) return
      P[3] = 1
      topo(P, c, u, v, dentro, x, y, T.passo)
      let luz = gasto
      if ((c.idade || 0) > 0.35) luz *= 1 - (c.idade - 0.35) * 0.5 * entre(ruido(x * 1.1, y * 1.1) * 2 + 0.1, 0, 1)
      if (platibanda && dentro < beira * 3) {
        // De que lado está a beira mais perto: a do sol clareia por fora e escurece por dentro.
        let sol
        if (c.f) {
          const r = comprimento(u, v) || 1
          sol = (u * lu + v * lv) / r
        } else sol = c.w / 2 - Math.abs(u) < c.d / 2 - Math.abs(v) ? Math.sign(u) * lu : Math.sign(v) * lv
        if (dentro < beira) luz *= 1.1 + 0.13 * sol - (c.brise && T.passo < 0.11 && Math.abs(((u - v) % 0.8) / 0.8) < 0.3 ? 0.2 : 0)
        else if (sol > 0) luz *= 1 - 0.24 * sol * (1 - suave(beira, beira * 3, dentro))
      }
      if (dentro < 0.07 && T.passo < 0.12) luz *= 0.76
      const o = q * 3
      const k = a * P[3]
      cor[o] += (P[0] * luz - cor[o]) * k
      cor[o + 1] += (P[1] * luz - cor[o + 1]) * k
      cor[o + 2] += (P[2] * luz - cor[o + 2]) * k
      if (a > 0.5 && c.topo !== 'holo') alt[q] = c.z1
      brilhar(q, c, dentro, k, T.passo)
    })
  }

  /** O que cada topo solta de luz à noite. */
  function brilhar(q, c, dentro, k, passo) {
    if (c.topo === 'neon' || c.topo === 'holo') emitir(q, ...c.luz, k * (c.topo === 'neon' ? 1.3 : 0.85))
    else if (c.topo === 'nucleo') emitir(q, 150, 236, 255, k * (0.7 + 0.8 * suave(0, c.w / 2, dentro)))
    else if (c.topo === 'letreiro') emitir(q, ...c.tom, k * 1.2)
    else if (c.topo === 'vidro' && c.habitado) emitir(q, 214, 206, 170, k * 0.3)
    else if (c.topo === 'cupula') emitir(q, c.mata ? 120 : 190, c.mata ? 214 : 214, c.mata ? 150 : 200, k * 0.34)
    else if (c.topo === 'marquise') emitir(q, 255, 236, 200, k * 0.42 * (1 - suave(0.1, 0.8, dentro)))
    else if (c.topo === 'pilar') emitir(q, ...c.luz, k * suave(0.2, 0.8, dentro))
    else if (c.topo === 'duto') emitir(q, ...c.luz, k * 0.3)
    else if (c.topo === 'lona' && c.luz) emitir(q, ...c.luz, k * 0.2)
    if (c.luz && (c.topo === 'ceramica' || c.topo === 'pouso' || c.topo === 'arco')) emitir(q, ...c.luz, k * 1.1 * risco(dentro - 0.42, 0.11, passo))
  }

  function pintarTelhado(T, c, co, si, caixa) {
    if (T.nivel < NIVEL_DE_LONGE) {
      const h = sorte(3, c.jeito)
      const marca = (c.jeito % 30000) + 1
      carimbarTelhado(T, { cantos: cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d), pintura: c.pintura, telha: c.telha[0], cor: c.telha[1], claro: (0.94 + h * 0.14) * (1 - 0.14 * ((c.idade || 0) - 0.3)), quente: (sorte(4, c.jeito) - 0.5) * 0.07 }, marca)
      cadaPixel(T, caixa, (q) => { if (dono[q] === marca) alt[q] = c.z1 })
      return
    }
    const n = parseInt(c.telha[1].slice(1), 16)
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
    const atraves = c.pintura >= 3
    // De longe: duas águas, a do sol mais clara.
    const doSol = atraves ? co * SX + si * SY : co * SY - si * SX
    cadaPixel(T, caixa, (q, x, y) => {
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const a = entre(Math.min(c.w / 2 - Math.abs(u), c.d / 2 - Math.abs(v)) / T.passo + 0.5, 0, 1)
      if (a <= 0) return
      const luz = 1 - Math.sign(atraves ? u : v) * doSol * 0.13
      const o = q * 3
      cor[o] += (r * luz - cor[o]) * a
      cor[o + 1] += (g * luz - cor[o + 1]) * a
      cor[o + 2] += (b * luz - cor[o + 2]) * a
      if (a > 0.5) alt[q] = c.z1
    })
  }

  /** O andar aberto: o piso de cada cômodo, os móveis e as paredes por cima. */
  function pintarPlanta(T, c, co, si, caixa) {
    const { comodos, paredes, moveis, chao: base } = c.planta
    const tinta = PISO_DE_DENTRO[base]
    cadaPixel(T, caixa, (q, x, y) => {
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const dentro = dentroDe(c, u, v)
      const a = entre(dentro / T.passo + 0.5, 0, 1)
      if (a <= 0) return
      let [r, g, b] = tinta
      for (const [cx, cy, w, d, chaoDele] of comodos) if (Math.abs(u - cx) < w / 2 && Math.abs(v - cy) < d / 2) [r, g, b] = PISO_DE_DENTRO[chaoDele]
      const junta = 1 - 0.1 * Math.max(riscos(v, 0.5, 0.03, T.passo), base === 'taco' ? 0 : riscos(u, 0.5, 0.03, T.passo)) + ruido(x * 2, y * 2) * 0.06
      const o = q * 3
      cor[o] += (r * junta - cor[o]) * a
      cor[o + 1] += (g * junta - cor[o + 1]) * a
      cor[o + 2] += (b * junta - cor[o + 2]) * a
      if (a > 0.5) alt[q] = c.z1
      emitir(q, r, g * 0.92, b * 0.76, a * 0.5)
    })
    const no = (u, v) => [c.x + u * co - v * si, c.y + u * si + v * co]
    if (T.nivel < 4) for (const [nome, u, v, giro] of moveis) desenharPeca(T, nome, ...no(u, v), c.giro + giro, 1)
    cadaPixel(T, caixa, (q, x, y) => {
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      let d = Math.abs(dentroDe(c, u, v) - 0.15)
      for (const [x0, y0, x1, y1] of paredes) d = Math.min(d, distanciaAoTrecho(u, v, x0, y0, x1, y1) + 0.04)
      const o = q * 3
      if (d < 0.5) {
        const f = 0.24 * (1 - suave(0.1, 0.5, d))
        for (let k = 0; k < 3; k += 1) cor[o + k] += (COR_DA_SOMBRA_RGB[k] - cor[o + k]) * f
      }
      const a = entre((0.15 - d) / T.passo + 0.5, 0, 1)
      if (a > 0) for (let k = 0; k < 3; k += 1) cor[o + k] += ([232, 226, 212][k] - cor[o + k]) * a
    })
  }

  /** A plataforma: chapa clara com a beira grossa, a fita de aviso e a malha das placas. */
  function pintarLaje(T, l) {
    cadaPixel(T, caixaDosPontos(l.p, 0.3), (q, x, y) => {
      const dentro = -longeDoContorno(l.p, x, y)
      const a = entre(dentro / T.passo + 0.5, 0, 1)
      if (a <= 0) return
      const tom = 1 + (sorte(9, Math.floor(x / 3.2), Math.floor(y / 3.2)) - 0.5) * 0.07 + ruido(x * 0.4, y * 0.4) * 0.07
      P[0] = 178 * tom
      P[1] = 185 * tom
      P[2] = 187 * tom
      const junta = 1 - 0.13 * Math.max(riscos(x, 3.2, 0.05, T.passo), riscos(y, 3.2, 0.05, T.passo))
      let luz = junta
      if (dentro < 0.9) {
        luz = dentro < 0.5 ? 1.16 : 0.8
        if (dentro > 0.5) for (let k = 0; k < 3; k += 1) P[k] = P[k] * 0.4 + [92, 200, 204][k] * 0.6
      }
      const o = q * 3
      for (let k = 0; k < 3; k += 1) cor[o + k] += (P[k] * luz - cor[o + k]) * a
      if (a > 0.5) alt[q] = l.z
      emitir(q, 92, 226, 226, a * risco(dentro - 0.7, 0.16, T.passo))
    })
  }

  /** Viaduto, trilho e passarela: um pedaço reto de pista no ar. */
  function pintarTrecho(T, [ax, ay, bx, by, za, zb, de, largura, classe], scifi) {
    const l = comprimento(bx - ax, by - ay) || 1
    const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
    const r = largura / 2
    cadaPixel(T, caixaDosPontos([[ax, ay], [bx, by]], r + 0.2), (q, x, y) => {
      const s = (x - ax) * ux + (y - ay) * uy
      if (s < -0.12 || s > l + 0.12) return
      const v = (y - ay) * ux - (x - ax) * uy
      const a = entre((r - Math.abs(v)) / T.passo + 0.5, 0, 1)
      const z = za + (zb - za) * entre(s / l, 0, 1)
      if (a <= 0 || z < alt[q] - 0.02) return
      const beira = r - Math.abs(v)
      const grao = 1 + ruido(x * 5, y * 5) * 0.08 + ruido(x * 0.5, y * 0.5) * 0.08
      let luz = 0
      if (classe === 'passeio' || classe === 'passarela') {
        const t = 1 - 0.14 * riscos(de + s, 0.9, 0.05, T.passo)
        P[0] = 204 * t * grao
        P[1] = 206 * t * grao
        P[2] = 200 * t * grao
        if (beira < 0.3) {
          P[0] = 112
          P[1] = 182
          P[2] = 188
          luz = 0.9
        }
      } else if (classe === 'trilho') {
        if (scifi) {
          for (let k = 0; k < 3; k += 1) P[k] = [126, 138, 150][k] * grao * (1.1 - Math.abs(v) * 0.16)
          const guia = risco(v, 0.22, T.passo)
          for (let k = 0; k < 3; k += 1) P[k] += ([150, 226, 232][k] - P[k]) * guia
          luz = guia * 0.8
        } else {
          for (let k = 0; k < 3; k += 1) P[k] = [172, 164, 150][k] * grao
          const dormente = riscos(de + s, 0.7, 0.13, T.passo) * (Math.abs(v) < 0.95 ? 1 : 0)
          for (let k = 0; k < 3; k += 1) P[k] += ([112, 88, 70][k] - P[k]) * dormente * 0.85
          const ferro = risco(Math.abs(v) - 0.58, 0.07, T.passo)
          for (let k = 0; k < 3; k += 1) P[k] += ([206, 206, 204][k] - P[k]) * ferro
        }
        if (beira < 0.22) for (let k = 0; k < 3; k += 1) P[k] = [204, 198, 184][k]
      } else if (beira < 0.42) {
        // A mureta de concreto: a do lado do sol brilha.
        const sol = Math.sign(v) * (uy * SX - ux * SY)
        for (let k = 0; k < 3; k += 1) P[k] = [204, 197, 182][k] * (1 + 0.12 * sol) * (beira > 0.32 ? 0.72 : 1)
      } else {
        for (let k = 0; k < 3; k += 1) P[k] = [132, 130, 127][k] * grao
        const f = Math.max(risco(v, 0.06, T.passo) * ((de + s) % 2.8 < 1.4 ? 1 : 0), 0.7 * risco(beira - 0.66, 0.05, T.passo))
        for (let k = 0; k < 3; k += 1) P[k] += ([226, 219, 200][k] - P[k]) * f * 0.85
        // A junta de dilatação de cada vão.
        if (riscos(de + s, 9, 0.06, T.passo) > 0.5) for (let k = 0; k < 3; k += 1) P[k] *= 0.76
      }
      const o = q * 3
      for (let k = 0; k < 3; k += 1) cor[o + k] += (P[k] - cor[o + k]) * a
      if (a > 0.5) alt[q] = z
      if (luz) emitir(q, 92, 226, 226, a * luz * 0.7)
    })
  }

  /** O escudo de energia: a base de metal e a cortina de luz por cima. */
  function pintarMuro(T, [ax, ay, bx, by]) {
    const l = comprimento(bx - ax, by - ay) || 1
    const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
    cadaPixel(T, caixaDosPontos([[ax, ay], [bx, by]], 2.2), (q, x, y) => {
      const s = (x - ax) * ux + (y - ay) * uy
      if (s < -0.05 || s > l + 0.05) return
      const v = Math.abs((y - ay) * ux - (x - ax) * uy)
      const o = q * 3
      const base = risco(v, 0.5, T.passo)
      const pulso = 0.8 + ruido(x * 1.4, y * 1.4) * 0.6
      const veu = (1 - suave(0, 2, v)) * 0.42 * pulso
      for (let k = 0; k < 3; k += 1) {
        cor[o + k] += ([120, 134, 146][k] - cor[o + k]) * base
        cor[o + k] += ([150, 232, 232][k] - cor[o + k]) * Math.max(veu, risco(v, 0.2, T.passo) * 0.9)
      }
      emitir(q, 92, 226, 226, veu * 1.3 + risco(v, 0.24, T.passo))
    })
  }

  function pintarPoste(T, [x, y, giro], scifi) {
    const [px, py] = [x + Math.cos(giro) * 0.95, y + Math.sin(giro) * 0.95]
    cadaPixel(T, caixaDosPontos([[x, y], [px, py]], 1), (q, wx, wy) => {
      const d = distanciaAoTrecho(wx, wy, x, y, px, py)
      const sombraDele = distanciaAoTrecho(wx - 0.35, wy - 0.55, x, y, px, py)
      const o = q * 3
      const f = 0.3 * risco(sombraDele, 0.07, T.passo)
      for (let k = 0; k < 3; k += 1) cor[o + k] += (COR_DA_SOMBRA_RGB[k] - cor[o + k]) * f
      const a = Math.max(risco(d, 0.055, T.passo), risco(comprimento(wx - x, wy - y), 0.13, T.passo))
      for (let k = 0; k < 3; k += 1) cor[o + k] += ([92, 96, 98][k] - cor[o + k]) * a
      const cabeca = risco(comprimento(wx - px, wy - py), 0.2, T.passo)
      const tinta = scifi ? [186, 232, 232] : [236, 226, 198]
      for (let k = 0; k < 3; k += 1) cor[o + k] += (tinta[k] - cor[o + k]) * cabeca
      emitir(q, ...(scifi ? [170, 240, 244] : LAMPADA), cabeca * 1.4)
    })
  }

  // -------------------------------------------------------------- árvores do parque e dos quintais

  /** As árvores que ninguém plantou: saem do lugar no mapa, longe do que já está ali. A jogadora vê as mesmas. */
  function brotar(T) {
    const achadas = []
    const { L, A, m, visto } = cena.chao
    const [i0, j0, i1, j1] = T.caixa.map((v, k) => Math.floor(v / ENTRE_ARVORES) + (k < 2 ? -1 : 1))
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      const chave = i * 8192 + j
      let a = nascidas.get(chave)
      if (a === undefined) {
        a = nascer(i, j)
        nascidas.set(chave, a)
      }
      if (a) achadas.push(a)
    }
    return achadas

    function nascer(i, j) {
      const q = (k) => sorte(61, i, j, k)
      const [x, y] = [(i + 0.12 + q(1) * 0.76) * ENTRE_ARVORES, (j + 0.12 + q(2) * 0.76) * ENTRE_ARVORES]
      if (x < 0 || y < 0 || x >= L || y >= A || (visto && !visto[Math.floor(y) * L + Math.floor(x)])) return null
      const codigo = m[Math.floor(y) * L + Math.floor(x)]
      const [qual, verde] = [codigo & 15, (codigo >> 4) / 15]
      if (cena.terreno && (qual === 0 || q(6) < 0.45 || perto.enfeites.perto([x - 2, y - 2, x + 2, y + 2]).length)) return null
      // Fora dos bairros elas se juntam em moitas; no parque, seguem o quanto de verde o mestre pediu.
      const beiraDoRio = qual === 0 && perto.aguas.perto([x - 4, y - 4, x + 4, y + 4]).some((a) => !a.mar)
      const chance = beiraDoRio ? 0.62 : qual === 0 ? entre(ruido(x * 0.045, y * 0.045) * 2.6 - 0.1, 0.04, 0.8) : qual === 2 ? verde * 0.95 : verde * 0.7
      if (q(3) > chance) return null
      const r = 0.9 + q(4) * q(4) * 1.5
      const caixa = [x - r, y - r, x + r, y + r]
      if (perto.ruas.perto(caixa).some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r + r * 0.4)) return null
      if (perto.aguas.perto(caixa).some((s) => (s.mar ? longeDaPraia(s, x, y) - 2 : s.lago ? longeDoContorno(s.p, x, y) : distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r - 1.4) < r * 0.4 + 0.4)) return null
      if (perto.trilhas.perto(caixa).some((t) => distanciaAoTrecho(x, y, t[0], t[1], t[2], t[3]) < t[4] + r * 0.5)) return null
      if (perto.trechos.perto(caixa).some((t) => distanciaAoTrecho(x, y, t[0], t[1], t[2], t[3]) < t[7] / 2 + r)) return null
      if (perto.lajes.perto(caixa).some((l) => longeDoContorno(l.p, x, y) < r)) return null
      for (const d of perto.lotes.perto(caixa)) for (const c of d.lote ? [partesDaCasa(d.lote[0])] : [...d.partes.corpos, ...d.partes.pisos]) {
        const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
        if (Math.abs((x - c.x) * co + (y - c.y) * si) < c.w / 2 + r * 0.35 && Math.abs((y - c.y) * co - (x - c.x) * si) < c.d / 2 + r * 0.35) return null
      }
      return { x, y, r, z: 0, jeito: Math.floor(q(5) * 1000) }
    }
  }

  // -------------------------------------------------------------- sombra

  function sombrear(T, corpos, lajes, trechos, arvores) {
    sombra.fill(0)
    contato.fill(0)
    for (const c of corpos) if (c.topo !== 'holo' && c.z1 - c.z0 > 0.1) sombraDoCorpo(T, c)
    if (T.passo < 1) for (const a of cena.terreno ? [] : arvores) sombraDoCorpo(T, { x: a.x, y: a.y, w: a.r * 1.7, d: a.r * 1.7, f: 1, giro: 0, z0: a.z + 0.2, z1: a.z + topoDaCopa(a) })
    for (const [ax, ay, bx, by, za, zb, , largura, classe] of trechos) {
      if (classe === 'passeio') continue
      const l = comprimento(bx - ax, by - ay)
      const z = (za + zb) / 2
      sombraDoCorpo(T, { x: (ax + bx) / 2, y: (ay + by) / 2, w: l + 0.3, d: largura, f: 0, giro: Math.atan2(by - ay, bx - ax), z0: Math.max(0, z - GROSSURA), z1: z, vao: GROSSURA * 1.6 })
    }
    for (const l of lajes) sombraDaLaje(T, l)
    for (let q = 0; q < S * S; q += 1) {
      const f = Math.max(sombra[q] * FORCA_DA_SOMBRA, contato[q] * (1 - sombra[q] * 0.5))
      if (f < 0.004) continue
      const c = q * 3
      cor[c] += (COR_DA_SOMBRA_RGB[0] - cor[c]) * f
      cor[c + 1] += (COR_DA_SOMBRA_RGB[1] - cor[c + 1]) * f
      cor[c + 2] += (COR_DA_SOMBRA_RGB[2] - cor[c + 2]) * f
    }
  }

  /** Anda da altura do ponto até o topo do corpo, contra a luz: o pedaço do caminho que fica dentro dele é a sombra. */
  function sombraDoCorpo(T, c) {
    const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
    const [mx, my] = c.f ? [c.w / 2, c.w / 2] : [(Math.abs(co) * c.w + Math.abs(si) * c.d) / 2, (Math.abs(si) * c.w + Math.abs(co) * c.d) / 2]
    const caixa = [c.x - mx - 0.5, c.y - my - 0.5, c.x + mx + 0.5 + SX * c.z1, c.y + my + 0.5 + SY * c.z1]
    if (!tocam(caixa, T.caixa)) return
    const [su, sv] = [SX * co + SY * si, SY * co - SX * si]
    const [hw, hd] = [c.w / 2, c.d / 2]
    const raio = c.f === 2 ? hw * 1.05 : hw
    const macio = Math.max(0.16, T.passo)
    cadaPixel(T, caixa, (q, x, y) => {
      const h = alt[q]
      // A rampa não faz sombra nela mesma: `vao` é o que falta de altura para o pedaço seguinte contar.
      if (h >= c.z1 - (c.vao || 0.04)) return
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      let [a, b] = [Math.max(c.z0 - h, 0), c.z1 - h]
      const fim = b
      if (c.f) {
        const tm = u * su + v * sv
        const falta = raio * raio - (u * u + v * v - tm * tm)
        if (falta <= 0) a = b + 1
        else {
          const meia = Math.sqrt(falta)
          a = Math.max(a, tm - meia)
          b = Math.min(b, tm + meia)
        }
      } else {
        const e0 = (u - hw) / (su || 1e-9)
        const e1 = (u + hw) / (su || 1e-9)
        const g0 = (v - hd) / (sv || 1e-9)
        const g1 = (v + hd) / (sv || 1e-9)
        a = Math.max(a, Math.min(e0, e1), Math.min(g0, g1))
        b = Math.min(b, Math.max(e0, e1), Math.max(g0, g1))
      }
      if (b > a) {
        // A ponta da sombra comprida é mais macia que o pé dela.
        const f = entre((b - a) / (macio + a * 0.045), 0, 1)
        if (f > sombra[q]) sombra[q] = f
      }
      if (c.z0 > h + 0.3 || fim < 0.3) return
      const fora = -dentroDe(c, u, v)
      if (fora < 0.6) {
        const f = 0.3 * (1 - suave(0, 0.6, fora))
        if (f > contato[q]) contato[q] = f
      }
    })
  }

  function sombraDaLaje(T, l) {
    const [x0, y0, x1, y1] = caixaDosPontos(l.p, 0.5)
    cadaPixel(T, [x0, y0, x1 + SX * l.z, y1 + SY * l.z], (q, x, y) => {
      const h = alt[q]
      if (h >= l.z - 0.04) return
      const t = l.z - h - GROSSURA / 2
      const f = 1 - suave(-0.25, 0.25, longeDoContorno(l.p, x - SX * t, y - SY * t))
      if (f > sombra[q]) sombra[q] = f
      const c = 0.34 * (1 - suave(0, 1.2, longeDoContorno(l.p, x, y)))
      if (c > contato[q]) contato[q] = c
    })
  }

  // -------------------------------------------------------------- luz da noite

  function emitir(q, r, g, b, f) {
    if (f <= 0.004) return
    const o = ((q >> 9) * LADO_DA_LUZ + ((q & 255) >> 1)) * 3
    const k = f * 0.25
    solta[o] += r * k
    solta[o + 1] += g * k
    solta[o + 2] += b * k
  }
  /** Como `cadaPixel`, na folha da luz; `h` é a altura do que está ali. */
  function cadaPonto(T, [x0, y0, x1, y1], f) {
    const p = T.passo * 2
    const [i0, i1] = [Math.max(0, Math.floor((x0 - T.x0) / p)), Math.min(LADO_DA_LUZ - 1, Math.ceil((x1 - T.x0) / p))]
    const j1 = Math.min(LADO_DA_LUZ - 1, Math.ceil((y1 - T.y0) / p))
    for (let j = Math.max(0, Math.floor((y0 - T.y0) / p)); j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      f((j * LADO_DA_LUZ + i) * 3, T.x0 + (i + 0.5) * p, T.y0 + (j + 0.5) * p, alt[j * 2 * S + i * 2])
    }
  }
  function somar(o, [r, g, b], f) {
    cai[o] += r * f
    cai[o + 1] += g * f
    cai[o + 2] += b * f
  }

  /** De longe a cidade se desenha pelas ruas: um risco de luz ao longo de cada uma, mais largo e mais forte na avenida. */
  function acenderRuas(T, trechos) {
    const quanto = suave(...EMENDA, T.passo)
    if (!quanto) return
    // Longe demais a rua é mais fina que um ponto da folha da luz: ela não some, só para de afinar.
    const fino = T.passo * 2.2
    for (const { a, b, largura, avenida } of trechos) {
      const r = Math.max(largura / 2 + 1.2, fino)
      const tinta = RUA_ACESA[cena.tema][avenida ? 0 : 1]
      const forca = quanto * (avenida ? 1.15 : 0.72)
      cadaPonto(T, caixaDosPontos([a, b], r), (o, x, y, h) => {
        if (h > 1.3) return
        const d = distanciaAoTrecho(x, y, ...a, ...b) / r
        if (d >= 1) return
        // O maior, não a soma: na esquina, e na emenda de dois trechos, a luz não dobra.
        const f = forca * (1 - d * d)
        for (let k = 0; k < 3; k += 1) cai[o + k] = Math.max(cai[o + k], tinta[k] * f)
      })
    }
  }

  function acender(T, corpos, postes, trechos) {
    acenderRuas(T, trechos)
    const scifi = cena.tema === 'scifi'
    for (const [x, y, giro, alcance] of postes) {
      const [px, py] = [x + Math.cos(giro) * 1.2, y + Math.sin(giro) * 1.2]
      cadaPonto(T, [px - alcance, py - alcance, px + alcance, py + alcance], (o, wx, wy, h) => {
        if (h > 1.3) return
        const d = comprimento(wx - px, wy - py) / alcance
        if (d < 1) somar(o, scifi ? [150, 214, 230] : LAMPADA, (1 - d * d) ** 2 * 0.92)
      })
    }
    if (T.nivel > 5) return
    // A janela acesa se vê pelo que ela clareia embaixo e em volta: cada vão joga a sua mancha.
    for (const c of corpos) {
      if (c.luz && c.topo !== 'neon' && c.topo !== 'holo' && c.z1 > 0.3) halo(T, c, 1.5, 0.4)
      if (c.topo === 'neon' || c.topo === 'holo' || c.topo === 'nucleo' || c.topo === 'letreiro') halo(T, { ...c, luz: c.luz || c.tom }, 3.2, 0.9)
      if (!c.habitado || c.colado || c.z1 - c.z0 < 0.4) continue
      const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
      const alcance = 1.9
      const r = comprimento(c.w, c.d) / 2 + alcance
      const quente = sorte(c.jeito, 40) < (scifi ? 0.3 : 0.72)
      const tinta = quente ? JANELA : scifi ? [140, 214, 236] : [206, 222, 240]
      cadaPonto(T, [c.x - r, c.y - r, c.x + r, c.y + r], (o, x, y, h) => {
        if (h >= c.z1 - 0.05 || h < c.z0 - 0.6) return
        const [dx, dy] = [x - c.x, y - c.y]
        const [u, v] = [dx * co + dy * si, dy * co - dx * si]
        const fora = -dentroDe(c, u, v)
        if (fora < -0.05 || fora > alcance) return
        const deLado = Math.abs(u) - c.w / 2 > Math.abs(v) - c.d / 2
        const s = c.f ? Math.atan2(v, u) * c.w * 0.5 : deLado ? v : u
        const vao = Math.floor(s / 1.15)
        if (sorte(c.jeito, vao, c.f ? 0 : deLado ? Math.sign(u) : 2 * Math.sign(v)) > 0.56) return
        const boca = Math.abs(s / 1.15 - vao - 0.5) * 2
        somar(o, tinta, 1.05 * (1 - suave(0.55, 1, boca)) * (1 - suave(0, alcance, fora)))
      })
      // A luz vermelha no alto da torre.
      if (c.z1 > 6.5 && !c.telha) cadaPonto(T, [c.x - 0.5, c.y - 0.5, c.x + 0.5, c.y + 0.5], (o, x, y) => { if (comprimento(x - c.x, y - c.y) < Math.max(0.24, T.passo)) solta[o] += 235 })
    }
  }

  function halo(T, c, alcance, forca) {
    const r = Math.max(c.w, c.d) / 2 + alcance
    const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
    cadaPonto(T, [c.x - r, c.y - r, c.x + r, c.y + r], (o, x, y, h) => {
      if (h > c.z1 + 0.6) return
      const [dx, dy] = [x - c.x, y - c.y]
      const fora = Math.max(0, -dentroDe(c, dx * co + dy * si, dy * co - dx * si))
      if (fora < alcance) somar(o, c.luz, forca * (1 - fora / alcance) ** 2)
    })
  }

  function entregar(T) {
    const bytes = new Uint8ClampedArray(S * S * 4)
    const cobre = new Uint8ClampedArray(S * S)
    for (let q = 0; q < S * S; q += 1) {
      bytes[q * 4] = cor[q * 3]
      bytes[q * 4 + 1] = cor[q * 3 + 1]
      bytes[q * 4 + 2] = cor[q * 3 + 2]
      bytes[q * 4 + 3] = 255
      // Onde há sombra o carro fica meio transparente: por cima do asfalto escuro ele escurece junto.
      cobre[q] = alt[q] > COBRE_O_CARRO ? 255 : sombra[q] * 96
    }
    const luz = new Uint8ClampedArray(LADO_DA_LUZ * LADO_DA_LUZ * 4)
    for (let j = 0, o = 0; j < LADO_DA_LUZ; j += 1) for (let i = 0; i < LADO_DA_LUZ; i += 1, o += 3) {
      const q = (j * 2 * S + i * 2) * 3
      const n = (o / 3) * 4
      const coberto = alt[q / 3] > COBRE_O_CARRO
      for (let k = 0; k < 3; k += 1) {
        const media = (cor[q + k] + cor[q + 3 + k] + cor[q + S * 3 + k] + cor[q + S * 3 + 3 + k]) / 4
        // A luz que cai tinge a cor do chão; a que sai soma a dela.
        luz[n + k] = (media / 255) * Math.min(300, cai[o + k]) * 0.95 + solta[o + k] - (coberto ? acesoNoChao[o + k] : 0)
      }
      luz[n + 3] = 255
    }
    if (cena.terreno) doTerreno.acender(T, luz)
    folhaDaMascara = cobre
    folhaDaLuz = luz
    return bytes
  }
}

const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const comSombra = ([x0, y0, x1, y1]) => [x0 - 2, y0 - 2, x1 + SOMBRA_MAIOR[0], y1 + SOMBRA_MAIOR[1]]
const noAzulejo = (T, x, y, r) => x + r > T.caixa[0] && x - r < T.caixa[2] && y + r > T.caixa[1] && y - r < T.caixa[3]
const centroDaRoda = (linha) => {
  const n = linha.length - 1
  const [x, y] = [0, 1].map((e) => linha.slice(0, n).reduce((s, p) => s + p[e], 0) / n)
  return [x, y, comprimento(linha[0][0] - x, linha[0][1] - y)]
}
const topoDaCopa = (a) => 0.7 + a.r * 0.5

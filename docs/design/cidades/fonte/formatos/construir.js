/**
 * O CONSTRUTOR: pega o plano de um formato e o ergue com os mesmos gestos do mestre (água, praças, ruas, muralha, bairros).
 * A rua de ronda corre por dentro de cada muro e de cada margem: toda rua que a água corta acaba nela, e por isso nenhuma
 * fica solta. O que ainda ficar separado pela água ganha ponte no fim.
 */
import { AGUA_PADRAO, aguaEm, beiraEm, campoDoEstado } from '../agua.js'
import { comARua, criarEstado, porBairro, porMuralha, porPraca, porRua } from '../cidade.js'
import { amostrar, comprimento, curto, dentroDoContorno, distanciaDoRetangulo, enxugar } from '../contas.js'
import { porCais, porMarco } from '../gestosDaAgua.js'
import { jeitoCompleto } from '../imperio/estilos.js'
import { cantosDoMonumento } from '../imperio/obstaculos.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'
import { arredores } from './arredores.js'
import { ATE_O_FIM, CHAO_DO_MONUMENTO, criarCapitalNoFormato } from './capitalNoFormato.js'
import { RAIO_DO_CASTELO } from './castelo.js'
import { amaciar, areaDaVolta, malhaDe, recortar, voltasDaMalha } from './contorno.js'
import { SEMPRE_MURADOS } from './escolhasDoFormato.js'
import { manchaDoLote, manchasDaCidade } from './manchas.js'
import { planoDoFormato, secoNoPlano } from './planos.js'
import { podar } from './podar.js'
import { sorteioDe } from './sorteio.js'
import { AVENIDA, RUA, espalhar } from './tracados.js'
import { criarVias, ligarGrupos, vestirPontes } from './vias.js'

const VOLTA = Math.PI * 2
/** Da água, por tipo de beira (praia, falésia, cais): até a muralha, até a rua da margem e até a primeira casa. */
const FOLGAS = { muro: [5.6, 3.8, 2.9], rua: [6.8, 4.6, 3.3], casa: [4.4, 1.4, 0.8] }
/** Do muro até a rua de ronda (uma fileira de casas dá as costas para ele) e até a casa mais perto. */
const [RONDA, CASA_DO_MURO] = [11.5, 2.4]
const LARGURA_DO_MURO = 3.2
/** Até aqui o muro sai: com três casas dentro ele parece um curral. */
const POUCAS_CASAS = 3
/** Casas por quadrado de chão seco dentro da cidade, medido nas prontas. */
const CASAS_POR_CHAO = 0.0168
/** Na capital as casas são maiores. O raio dela tem um mínimo: abaixo dele o palácio não cabe no meio. */
const [CASAS_POR_CHAO_DA_CAPITAL, MENOR_CAPITAL] = [0.0135, 236]
/** Cidade grande tem mais rua para cada casa: quanto de chão a mais ela pede, por tamanho. Medido nas cheias. */
const [DA_CAPITAL_CHEIA, FOLGA_DAS_CHEIAS] = [0.3, [[1700, 0], [3000, 0.13], [10000, 0.22]]]
/** Quanto a volta de dentro fica para dentro da de fora, quando ele pede duas muralhas. */
const SEGUNDA_VOLTA = 0.42
const COM_SEGUNDA_VOLTA = ['centro', 'rio', 'circulos', 'peninsula']
/** De quantos quadrados é o degrau da muralha: a sombra dela tem este tamanho. */
const degrauDe = (jeito) => curto(4 + 17 * (jeito.alturaDegrau ?? 0.5))

function folgaDaCheia(casas) {
  const k = FOLGA_DAS_CHEIAS.findIndex(([n]) => casas <= n)
  if (k === 0) return 0
  const [[a, de], [b, ate]] = k < 0 ? [FOLGA_DAS_CHEIAS.at(-1), FOLGA_DAS_CHEIAS.at(-1)] : [FOLGA_DAS_CHEIAS[k - 1], FOLGA_DAS_CHEIAS[k]]
  return b > a ? de + ((ate - de) * (casas - a)) / (b - a) : ate
}

/** O plano com o raio em que cabem as casas pedidas: quanto dele é chão seco de bairro, medido numa grade. */
export function planoParaCasas(formato, pedidas, semente, jeito, capital = null) {
  const casas = pedidas * (1 + folgaDaCheia(pedidas) * (capital ? DA_CAPITAL_CHEIA : 1))
  const contas = { ...sorteioDe(semente), jeito, capital: Boolean(capital) }
  const cabem = (plano) => {
    const passo = Math.max(5, plano.L / 64)
    let n = 0
    for (let y = passo / 2; y < plano.A; y += passo) for (let x = passo / 2; x < plano.L; x += passo) if (plano.nucleos.some((v) => v.f(x, y) > 0) && secoNoPlano(plano, x, y) > 6) n += 1
    const livre = n * passo * passo - (plano.castelo + 3) ** 2 * Math.PI
    return capital ? (livre - (jeito.monumentos ?? capital.monumentos) * CHAO_DO_MONUMENTO) * CASAS_POR_CHAO_DA_CAPITAL : livre * CASAS_POR_CHAO
  }
  // A área cresce com o quadrado do raio: em poucas voltas a conta assenta.
  let R = 11 * Math.sqrt(casas / 2)
  for (let k = 0; k < 4; k += 1) R *= Math.sqrt(casas / Math.max(20, cabem(planoDoFormato(formato, { R, ...contas }))))
  return planoDoFormato(formato, { R: capital ? Math.max(R, MENOR_CAPITAL) : R, ...contas })
}

/** Ergue a cidade; cada passo devolve `{ estado, parte }`, com `parte` de 0 a 1. */
export function* construirFormato(tipo, formato, semente, casas, guardado) {
  const E = tipo === 'imperio' ? jeitoCompleto(guardado) : null
  // As muralhas da capital de sempre são três, em volta do eixo dela; aqui quem conta são as do formato.
  const jeito = E ? { ...guardado, muralhas: guardado.voltas ?? 1 } : guardado
  const { q, h } = sorteioDe(semente)
  const plano = planoParaCasas(formato, casas, semente, jeito, E)
  const capital = E && criarCapitalNoFormato({ E, plano, jeito, h, q, semente })
  const { L, A, nucleos } = plano
  let e = { ...criarEstado(L, A, semente), ...(tipo === 'murada' ? null : { tipo }), jeito: guardado, ...(capital ? { monumentos: [{ id: 1, ...capital.palacio }], aquedutos: [], proximo: 2 } : null) }
  const novo = () => {
    e = { ...e, proximo: e.proximo + 1 }
    return e.proximo - 1
  }
  const gesto = (r) => { e = r.estado }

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
  const dentro = (x, y) => nucleos.reduce((m, n) => Math.max(m, n.f(x, y)), -999)
  yield { estado: e, parte: 0.01 }

  // ------------------------------------------------ o castelo, o parque e as praças
  const comMuro = SEMPRE_MURADOS.includes(formato) || (jeito.muralhas ?? 1) > 0
  for (const n of nucleos) n.murado = comMuro && !n.semMuro
  /** O que já tomou o lugar das ruas: `[x, y, raio]`. */
  const pracas = []
  const roda = (x, y, r, k, treme = 0.16, n = 7) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * VOLTA + q(k)) * r * (1 + q(k + i) * treme), y + Math.sin((i / n) * VOLTA + q(k)) * r * (1 + q(k + 9 + i) * treme)])
  const largo = (x, y, r, k) => {
    gesto(porPraca(e, roda(x, y, r, k)))
    pracas.push([x, y, r])
  }
  const longeDosOutros = (x, y, r) => pracas.every(([px, py, pr]) => comprimento(px - x, py - y) > pr + r + 16)
  const cabePraca = (n, x, y, r) => n.f(x, y) > r + (n.divisa ? 8 : RONDA + 6) && seco(x, y) > r + 20 && longeDosOutros(x, y, r)
  const largos = nucleos.flatMap((n) => n.traca.largos)
  if (capital) pracas.push([...nucleos[0].praca, plano.castelo])
  else if (plano.castelo) {
    const [x, y] = nucleos[0].praca
    const r = porMarco(e, 'castelo', x, y)
    const rumo = plano.rumoDoCastelo ?? Math.floor(h(610) * 8) * (VOLTA / 8)
    e = { ...r.estado, marcos: r.estado.marcos.map((m) => ({ ...m, tam: curto(plano.castelo / RAIO_DO_CASTELO), giro: curto(rumo) })) }
    pracas.push([x, y, plano.castelo])
  }
  if (jeito.parque) porParque()
  for (const [k, n] of nucleos.entries()) {
    if (!n.praca) continue
    const r = (n.pracaMenor ? 9 : 15) * ((jeito.praca ?? 100) / 100)
    if (cabePraca(n, ...n.praca, r)) largo(...n.praca, r, 600 + k * 20)
    else {
      const [onde] = espalhar(n.traca.largos, 1, (x, y) => cabePraca(n, x, y, 9))
      if (onde) largo(...onde, 9, 600 + k * 20)
    }
  }
  const quantas = jeito.pracas ?? Math.max(2, Math.round(casas / 420))
  for (const [k, onde] of espalhar(largos, quantas, (x, y) => nucleos.some((n) => cabePraca(n, x, y, 9)), pracas).entries()) largo(...onde, 7.5 + h(640 + k) * 2.5, 700 + k * 20)
  const redondas = capital ? pracas.slice(1) : pracas
  const foraDasPracas = (x, y) => redondas.reduce((m, [px, py, r]) => Math.min(m, comprimento(px - x, py - y) - r * 0.9), capital ? capital.foraDele(x, y) : 999)

  // ------------------------------------------------ as ruas
  const novasVias = () => criarVias(() => e, (rua, linha) => gesto(rua.reta ? porReta(rua, linha) : semEncostar(rua, linha)), { trocar, ...(capital ? { livre: (x, y) => capital.foraDele(x, y) > -1 } : null) })
  let vias = novasVias()
  function trocar(rua, pedacos) {
    e = { ...e, ruas: e.ruas.filter((r) => r !== rua) }
    for (const p of pedacos) gesto(porReta(rua, p))
  }
  /** A curva de uma rua pode avançar na quina do palácio: aí ela vai de ponto a ponto, sem arredondar. */
  function semEncostar(rua, linha) {
    const r = porRua(e, linha, rua)
    const posta = r.estado.ruas[r.estado.ruas.length - 1]
    return capital && r.estado.ruas.length > e.ruas.length && amostrar(linhaDaRua(posta), 1).some(([x, y]) => capital.foraDele(x, y) < Math.max(-1.2, rua.largura / 2 - ATE_O_FIM + 0.1)) ? porReta(rua, linha) : r
  }
  /** A rua que não faz curva: a avenida da capital e a que dá a volta no palácio, que arredondada encostaria nele. */
  function porReta({ largura, chao, avenida }, linha) {
    const reta = { id: e.proximo, chave: e.proximo, p: enxugar(linha, 0.6).map((v) => v.map(curto)), largura, chao, reta: true, ...(avenida ? { avenida } : null) }
    return comARua(e, reta, [...e.ruas, reta], e.proximo + 1)
  }
  /** Quanto falta deste ponto até a rua que corre por dentro do muro, da divisa com o vizinho e da margem. */
  const daRonda = (n) => (x, y) => {
    const doMuro = (n.muro || n.f)(x, y)
    const daDivisa = n.divisa ? n.divisa(x, y) - (n.recuo || 1.5) : Infinity
    return n.murado ? Math.min(doMuro - RONDA, daDivisa, seco(x, y) - folga('muro', x, y) - RONDA) : Math.min(doMuro - 1.5, daDivisa, seco(x, y) - folga('rua', x, y))
  }
  for (const n of nucleos) {
    n.ronda = daRonda(n)
    const largura = n.murado ? 2.5 : 3
    // Com a margem perto do palácio, a ronda abre no lugar em que encostaria nele.
    const noPalacio = (x, y) => (capital ? capital.foraDele(x, y) - (largura / 2 - ATE_O_FIM + 0.2) : 99)
    for (const v of voltasDe(n.ronda, 500)) vias.por([...v, v[0]], { ...RUA, largura }, { inteira: true, ...(amostrar(v, 1).every((p) => noPalacio(...p) > 0) ? null : { corte: noPalacio }) })
  }
  const noMapa = (x, y) => Math.min(x + 3, y + 3, L + 3 - x, A + 3 - y)
  if (capital) {
    vias.por(capital.volta, { ...RUA, chao: 'lajotas', reta: true }, { inteira: true })
    const { p, rua } = capital.avenida(L + A)
    // Com o mar em volta ela acaba na muralha; com o abismo na frente, quem segue é a ponte dele.
    vias.por(p, rua, { corte: (x, y) => Math.min(noMapa(x, y), foraDasPracas(x, y), plano.base === 'agua' || plano.rumoDoCastelo !== undefined ? dentro(x, y) - RONDA : 99), nasAguas: true, inteira: true, ponte: 'pedra' })
  } else if (plano.castelo) {
    const [x, y, r] = pracas[0]
    vias.por(Array.from({ length: 33 }, (_, k) => [x + Math.cos((k / 32) * VOLTA) * (r + 2.6), y + Math.sin((k / 32) * VOLTA) * (r + 2.6)]), { ...RUA, chao: 'lajotas' }, { inteira: true })
  }
  for (const a of plano.avenidas) vias.por(a.p, { ...AVENIDA, largura: a.largura || AVENIDA.largura }, { corte: (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y)), nasAguas: true, ponte: a.ponte })
  for (const n of nucleos) {
    /** Fora do pedaço dela, a avenida que vira estrada não entra na cidade do vizinho. */
    const outros = (x, y) => nucleos.reduce((m, o) => (o === n ? m : Math.min(m, -o.f(x, y))), 99)
    for (const { avenida, sai, p, ...rua } of n.traca.ruas) {
      // Na grade, a que passaria inteira do lado de fora não é rua de ninguém.
      if (!avenida || (sai && !amostrar(p, 6).some(([x, y]) => n.f(x, y) > RONDA + 6))) continue
      const corte = sai ? (x, y) => Math.min(foraDasPracas(x, y), noMapa(x, y), n.f(x, y) > -8 ? 99 : outros(x, y)) : (x, y) => Math.min(foraDasPracas(x, y), n.f(x, y) - (n.murado ? RONDA : 1.5))
      // Na margem da fortaleza quem atravessa são só as pontes dela.
      vias.por(p, rua, n.margem ? { corte: (x, y) => Math.min(corte(x, y), seco(x, y) - (n.f(x, y) > -8 ? folga('muro', x, y) + (n.murado ? RONDA : 0) : 1)) } : { corte, nasAguas: true })
    }
  }
  const manchas = manchasDaCidade(nucleos, { jeito, h, q, R: plano.raio, serve: (x, y) => seco(x, y) > 8, L, A, quadra: plano.quadra })
  if (capital) capital.classes(manchas, seco)
  // Onde fica cada bairro e a cor dele: é por aqui que o quadro do cartão os mostra.
  e = { ...e, manchas: manchas.map((m) => [curto(m.onde[0]), curto(m.onde[1]), m.paleta]) }
  const proprias = manchas.filter((m) => m.ruas)
  /** O chão que ficou com o traçado do formato: o que nenhum bairro de traçado próprio tomou. */
  const doFormato = (x, y) => proprias.reduce((m, v) => Math.min(m, -v.regiao(x, y)), 999)
  /** Cada pedaço de cada núcleo com o traçado dele. */
  const pedacos = nucleos.flatMap((n) => [{ n, traca: n.traca, meu: doFormato }, ...proprias.map((m) => ({ n, traca: m.ruas, meu: m.regiao, beira: true }))])
  for (const { n, meu, beira } of pedacos) if (beira) for (const v of voltasDe((x, y) => Math.min(meu(x, y), n.ronda(x, y)), 700)) vias.por([...v, v[0]], RUA, { corte: foraDasPracas })
  for (const { n, traca, meu, beira } of pedacos) for (const { avenida, sai: _sai, p, ...rua } of traca.ruas) if (!avenida || beira) vias.por(p, beira && avenida ? RUA : rua, { corte: (x, y) => Math.min(foraDasPracas(x, y), n.ronda(x, y), meu(x, y)) })
  const deFora = arredores({ plano, jeito, q, h, dentro, seco, vias, ruas: () => e.ruas }).map((v) => (capital ? { ...v, cara: capital.deFora(v.cara) } : v))
  ligarOQueSobrou()
  // Antes das casas: a ponte com casas em cima ocupa a cabeceira dela.
  e = vestirPontes(e, jeito.ponte, h)
  for (const n of nucleos) if (n.pieres) pieresEmRaio(n.pieres)
  yield { estado: e, parte: 0.04 }

  // ------------------------------------------------ as muralhas
  if (comMuro) {
    const muros = plano.muros.map((f) => ({ f, degrau: f.degrau }))
    if (jeito.muralhas > 1 && COM_SEGUNDA_VOLTA.includes(formato)) muros.push(segundaVolta(nucleos[0], plano.muros[0]))
    for (const { f, degrau } of muros) {
      for (const v of voltasDe((x, y) => Math.min(f(x, y), seco(x, y) - folga('muro', x, y)), 900)) {
        if (areaDaVolta(v) < 0) continue
        gesto(porMuralha(e, [...v, v[0]], { largura: LARGURA_DO_MURO, cadaTorre: jeito.torres ?? 26, quina: 38 }))
        const id = e.muralhas[e.muralhas.length - 1].id
        if (degrau) e = { ...e, muralhas: e.muralhas.map((m) => (m.id === id ? { ...m, degrau: degrauDe(jeito) } : m)) }
      }
    }
  }
  for (const linha of comMuro ? plano.divisas || [] : []) if (linha.every(([x, y]) => seco(x, y) > 6)) gesto(porMuralha(e, linha, { largura: LARGURA_DO_MURO * 0.8, cadaTorre: 60, quina: 38 }))
  if (capital) e = capital.monumentos(e, { dentro, seco, naBorda: (x, y) => Math.min(x, y, L - x, A - y) })
  yield { estado: e, parte: 0.06 }

  // ------------------------------------------------ os bairros
  const lotes = []
  for (const { n, traca, meu } of pedacos) {
    const chao = (x, y) => Math.min((n.muro || n.f)(x, y) + (n.murado ? -CASA_DO_MURO : 8), n.divisa ? n.divisa(x, y) + 8 : Infinity, seco(x, y) - folga('casa', x, y), meu(x, y))
    for (const cela of traca.celas) for (const p of recortar(cela, chao)) if (areaDaVolta(p) > 240) lotes.push({ p, cara: caraDoLote(p, n) })
  }
  for (const [k, { p, cara: { paleta, classe, ...escolhas } }] of [...lotes, ...deFora].entries()) {
    const r = porBairro(e, enxugar(p, 0.5), { semente: semente + k, paleta, classe, escolhas })
    // O bairro sem rua nenhuma abre uma só dele; se ela cai na água ou não chega às outras, ninguém chegaria naquelas casas.
    if (r.estado.ruas.every((rua) => rua.bairro !== r.id || !rua.fixa || (vias.encosta(rua) && amostrar(linhaDaRua(rua), 1).every((v) => seco(...v) > 0)))) gesto(r)
    yield { estado: e, parte: 0.06 + (0.93 * (k + 1)) / (lotes.length + deFora.length) }
  }
  // O muro que ficou em volta de um pedaço de terra sem casa não guarda ninguém.
  if (e.muralhas.length > 1) e = { ...e, muralhas: e.muralhas.filter((m) => !m.fechada || e.casas.filter((c) => dentroDoContorno(m.p, c[1], c[2])).length > POUCAS_CASAS) }
  e = podar(e)
  if (capital) estreitarBecos()
  yield { estado: { ...e, travessias: e.ruas.reduce((n, r) => n + (r.feitio ? 0 : partesDaRua(e, r).travessias.length), 0) }, parte: 1 }

  function caraDoLote(p, n) {
    const mancha = manchaDoLote(manchas, p)
    if (capital) return capital.lote(mancha, manchas.indexOf(mancha))
    const { paleta, aperto, torto, tamanho, pedida } = mancha
    return n.velho && !pedida ? { paleta, aperto: 1, torto, tamanho: 0.12 } : { paleta, aperto, torto, tamanho }
  }

  /** O parque fica no largo mais perto do meio em que ele cabe; se não couber inteiro, encolhe. */
  function porParque() {
    const pedido = (15 + 24 * (jeito.parqueTam ?? 0.5)) * plano.escala
    for (const f of [1, 0.8, 0.62, 0.48]) {
      const r = pedido * f
      // Sem castelo, o meio da cidade é dele.
      const noMeio = plano.castelo || !nucleos[0].praca ? [] : [nucleos[0].praca]
      const [onde] = [...noMeio, ...largos].filter(([x, y]) => nucleos.some((n) => cabePraca(n, x, y, r))).sort((a, b) => comprimento(a[0] - L / 2, a[1] - A / 2) - comprimento(b[0] - L / 2, b[1] - A / 2))
      if (!onde) continue
      gesto(porPraca(e, roda(...onde, r, 620, 0.22, 12)))
      e = { ...e, pracas: e.pracas.map((p, i) => (i === e.pracas.length - 1 ? { ...p, parque: true } : p)) }
      pracas.push([...onde, r])
      return
    }
  }

  /** O muro de dentro, na mesma forma do de fora: uma cidadela em volta do meio. */
  function segundaVolta(n, f) {
    const [x, y] = n.praca
    return { f: (px, py) => f(x + (px - x) / SEGUNDA_VOLTA, y + (py - y) / SEGUNDA_VOLTA) * SEGUNDA_VOLTA }
  }

  function pieresEmRaio({ c: [x, y], r, rumo }) {
    for (let k = -3; k <= 3; k += 1) {
      const a = rumo + k * 0.42
      const beira = (d) => [x + Math.cos(a) * d, y + Math.sin(a) * d]
      let d = r * 0.6
      while (d < r * 2 && seco(...beira(d)) > 0) d += 0.5
      if (d < r * 2 && seco(...beira(d + 16)) < -4) gesto(porCais(e, [beira(d - 7), beira(d + 11 + q(190 + k) * 5)], { feitio: 'pier' }))
    }
  }

  /** O que nenhuma avenida ligou ganha ponte ou rua curta. */
  function ligarOQueSobrou() {
    // Do meio de uma ponte não sai rua; e nenhuma passa por cima do castelo nem por dentro de uma praça.
    ligarGrupos(vias, { serve: (x, y) => seco(x, y) > 4, livre: (x, y) => foraDasPracas(x, y) > -1, rua: () => RUA })
    // O pedaço de avenida que a curva do rio deixou sozinho num canto do mapa não leva a lugar nenhum.
    const soltas = vias.soltas()
    if (!soltas.size) return
    e = { ...e, ruas: e.ruas.filter((r) => !soltas.has(r.id)) }
    vias = novasVias()
  }

  /** O beco que raspa na parede de um monumento fica mais estreito. */
  function estreitarBecos() {
    const obras = e.monumentos.map((m) => cantosDoMonumento(m))
    e = { ...e, ruas: e.ruas.map((r) => {
      if (!r.beco) return r
      const linha = linhaDaRua(r)
      const falta = obras.reduce((m, P) => linha.slice(1).reduce((d, b, i) => Math.min(d, distanciaDoRetangulo(P, linha[i], b)), m), 99) - r.largura / 2
      return falta < 0 && falta > -0.3 ? { ...r, largura: curto(r.largura + falta * 2 - 0.1) } : r
    }) }
  }
}

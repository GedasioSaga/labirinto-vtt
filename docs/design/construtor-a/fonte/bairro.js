/**
 * O BAIRRO COM FORMA: um contorno que ele desenhou e pode puxar. Dentro dele nascem as ruas que faltam, os dois lados de
 * cada rua são do bairro e as casas vêm sozinhas. O que ele fez à mão (rua, casa, praça) fica; o que nasceu sozinho cede.
 *
 * Uma zona só pintada na beira da rua não tem contorno: `darForma` desenha um em volta dela.
 */
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, dentroDoContorno, medirLinha } from '../../cidades/fonte/contas.js'
import { aguaEm, tracoDaForma } from '../../cidades/fonte/agua.js'
import { Recusa } from './mesa.js'
import { VAGO, caixasDaLinha, cantosDaCasa, contornoDoBairro, faixasCheias, linhaDaRua } from './cidade.js'
import { alargar, area, contornoEnxuto, distanciaAoContorno, giraEmVolta, juntarManchas, tirarContornos } from './indice.js'
import { ZONAS, zonaDeLote } from './catalogo.js'
import { nomeDaCasa } from './vestir.js'
import { arruar, chaoDaRua } from './arruar.js'
import { EM_VOLTA_DA_RUA, apagarVarios, apagarZonaInteira, assentar, colar, copiar, fazer, levarVarios, mudarZona, novaZona, partir, pintarLados, pintarZona, apagarZona, porQueNaoCabe, porRua, porRuas, tirarRua } from './gestos.js'
import { mudarArea, porArea } from './terreno.js'

/** Menos chão que isto, em quadrados, não cabe nem uma fila de casas. */
const MENOR_BAIRRO = 90
/** O traço à mão vira poucos pontos de puxar; o do pincel guarda mais, para não perder o que ele pintou. */
const [PONTOS_A_MAO, PONTOS_DO_PINCEL] = [20, 34]
/** Quanto uma rua do bairro pode sobrar para fora do contorno antes de ser aparada. */
const SOBRA_DA_RUA = 2.5
/** Pedaço de rua menor que isto, depois de aparado, sai. */
const TOCO = 6
/** A rua que ele puxa ao lado de uma que nasceu sozinha toma o lugar dela. */
const [AO_LADO, QUASE_TODA] = [8, 0.6]
/** Diferença de chão que é só o arredondamento do contorno, em quadrados. */
const NEM_MUDOU = 8
/** Cada casa de um lugar vazio, em quadrados de beira. */
const BEIRA_DE_UMA_CASA = 12

const noContorno = (contorno) => {
  const caixa = caixaDosPontos(contorno)
  return { caixa, dentro: (x, y) => x >= caixa[0] && x <= caixa[2] && y >= caixa[1] && y <= caixa[3] && dentroDoContorno(contorno, x, y) }
}
const doBairro = (zona) => noContorno(contornoDoBairro(zona))
const vazia = (zona) => Boolean(ZONAS[zona.tipo].vazia)
const ruasPerto = (c, caixa) => [...new Set(c.ruas.perto(caixa).map((s) => s.id))].map((id) => c.pega('ruas', id))

/** Nenhum ponto sai do mapa, e nenhum se repete. */
function noMapa(c, p) {
  const { largura: L, altura: A } = c.mesa
  return p.map(([x, y]) => [curto(Math.max(2, Math.min(L - 2, x))), curto(Math.max(2, Math.min(A - 2, y)))]).filter((v, i, t) => !i || v[0] !== t[i - 1][0] || v[1] !== t[i - 1][1])
}

// ---------------------------------------------------------------- desenhar e mudar a forma

/** O traço à mão se limpa: uma volta que se cruza vira o contorno do que ela cercou. */
export const formaAMao = (traco) => { const p = juntarManchas([traco], []); return p && contornoEnxuto(p, PONTOS_A_MAO) }
export const formaDoPincel = (linha, raio) => { const p = juntarManchas([], [{ linha, raio }]); return p && contornoEnxuto(p, PONTOS_DO_PINCEL) }

/** `jeito`: o de uma zona, mais `tracado` e `curva`. */
export function porBairro(c, contorno, jeito) {
  const nome = vazia(jeito) ? 'Deixar vazio' : `Desenhar ${ZONAS[jeito.tipo].nome.toLowerCase()}`
  return fazer(c, nome, contorno && meioDe(contorno), () => {
    const p = contorno && noMapa(c, contorno)
    if (!p || p.length < 3 || area(p) < MENOR_BAIRRO) throw new Recusa('O bairro ficou pequeno demais. Desenhe um pedaço maior.')
    const zona = c.mesa.poe('zonas', novaZona(c, jeito, { p, curva: Boolean(jeito.curva), tracado: jeito.tracado || 'torto', torto: jeito.torto ?? 0.3, ordem: c.mesa.proximo }))
    tomarChao(c, zona, () => true, true)
    encherDeRuas(c, zona)
    return zona.id
  })
}
const meioDe = (p) => { const [a, b, d, e] = caixaDosPontos(p); return [(a + d) / 2, (b + e) / 2] }

/** O contorno muda: o chão que saiu volta a quem era, e só o pedaço novo ganha rua e casa. */
export function mudarForma(c, id, partes, nome = 'Mudar a forma do bairro') {
  return fazer(c, nome, partes.p ? meioDe(partes.p) : null, () => {
    const antes = c.pega('zonas', id)
    const p = noMapa(c, partes.p || antes.p)
    if (p.length < 3 || area(p) < MENOR_BAIRRO) throw new Recusa('Sobraria pouco do bairro. Para tirar tudo, use Apagar.')
    const zona = c.mesa.troca('zonas', id, { ...partes, p })
    const velho = doBairro(antes)
    largarChao(c, antes, velho)
    const novo = contornoDoBairro(zona)
    apararRuas(c, (x, y) => velho.dentro(x, y) && distanciaAoContorno(novo, x, y) > SOBRA_DA_RUA, velho.caixa, (r) => r.da === id)
    tomarChao(c, zona, (x, y) => !velho.dentro(x, y))
    encherDeRuas(c, zona)
    return id
  })
}
export const moverPontoDoBairro = (c, id, k, alvo) => mudarForma(c, id, { p: c.pega('zonas', id).p.map((v, i) => (i === k ? alvo : v)) }, 'Puxar o ponto')
export function porPontoNoBairro(c, id, k, alvo) {
  const { p } = c.pega('zonas', id)
  return fazer(c, 'Pôr um ponto', null, () => c.mesa.troca('zonas', id, { p: [...p.slice(0, k), alvo.map(curto), ...p.slice(k)] }).id)
}
export function tirarPontoDoBairro(c, id, k) {
  const { p } = c.pega('zonas', id)
  if (p.length < 4) return { ok: false, frase: 'Um bairro precisa de pelo menos 3 pontos.' }
  return mudarForma(c, id, { p: p.filter((_, i) => i !== k) }, 'Tirar um ponto')
}
/** O traço que aumenta (`mais`) ou diminui o bairro: uma pincelada (`linha` e `raio`) ou um `contorno`. */
export function somarForma(c, id, { linha, raio, contorno }, mais) {
  const dele = contornoDoBairro(c.pega('zonas', id))
  const p = linha ? juntarManchas([dele], mais ? [{ linha, raio }] : [], mais ? [] : [{ linha, raio }]) : mais ? juntarManchas([dele, contorno], []) : tirarContornos(dele, [contorno])
  if (!p) return { ok: false, frase: 'Sobraria pouco do bairro. Para tirar tudo, use Apagar.' }
  if (Math.abs(area(p) - area(dele)) < NEM_MUDOU) return { ok: false, frase: mais ? 'Este pedaço já é do bairro. Pinte para fora da beira dele.' : 'O pincel não passou por cima do bairro.' }
  // O pedaço solto não aumenta nada: o contorno é um só, e o bairro pularia para lá.
  if (mais && dele.filter((v) => distanciaAoContorno(p, ...v) < 1.5).length < dele.length * QUASE_TODA) return { ok: false, frase: 'Comece encostado no bairro: o pedaço novo precisa tocar nele.' }
  return mudarForma(c, id, { p: contornoEnxuto(p, PONTOS_DO_PINCEL) }, mais ? 'Aumentar o bairro' : 'Diminuir o bairro')
}

// ---------------------------------------------------------------- de quem é o chão

/** O bairro toma o chão em que ele manda. `tudo`: também o que era só pintado e o que estava vazio de propósito. */
function tomarChao(c, zona, onde, tudo = false) {
  const { dentro, caixa } = doBairro(zona)
  const meu = (x, y) => dentro(x, y) && onde(x, y) && (c.donoDoChao(x, y) || zona).id === zona.id
  const cede = (outra) => tudo || c.bairros.has(outra)
  const lado = vazia(zona) ? [VAGO, 0] : [zona.id, 0]
  pintarLados(c, meu, caixa, (f) => (f[2] === zona.id && !vazia(zona) ? [f[2], f[3]] : !f[2] || cede(f[2]) ? lado : [f[2], f[3]]))
  for (const o of c.casas.perto(caixa)) {
    const casa = c.pega('casas', o.id)
    if (!casa || casa.zona === zona.id || !cede(casa.zona) || !meu(casa.x, casa.y)) continue
    if (!casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
    else if (!vazia(zona)) c.mesa.troca('casas', casa.id, { zona: zona.id })
  }
  if (vazia(zona)) apararRuas(c, meu, caixa, (r) => r.da)
}

/** O chão que era deste bairro e não é mais: a beira das ruas passa ao bairro de baixo, ou a ninguém. */
function largarChao(c, antes, { dentro, caixa }) {
  const perdeu = (x, y) => dentro(x, y) && (c.donoDoChao(x, y) || { id: 0 }).id !== antes.id
  pintarLados(c, perdeu, caixa, (f) => (f[2] === antes.id || (vazia(antes) && f[2] === VAGO) ? [0, 0] : [f[2], f[3]]))
  for (const o of c.casas.perto(caixa)) if (o.casa.zona === antes.id && !o.casa.mao && !o.casa.trancada && perdeu(o.casa.x, o.casa.y)) c.mesa.tira('casas', o.id)
  for (const { zona, caixa: dele } of [...c.bairrosComForma()]) if (zona.id !== antes.id && dele[0] < caixa[2] && dele[2] > caixa[0] && dele[1] < caixa[3] && dele[3] > caixa[1]) tomarChao(c, zona, perdeu)
}

// ---------------------------------------------------------------- as ruas de dentro

function encherDeRuas(c, zona, ate = performance.now() + c.folego) {
  const { dentro, caixa } = doBairro(zona)
  const novas = []
  const acabou = arruar(c, zona, (p, jeito) => {
    const rua = c.mesa.poe('ruas', { p, tipo: jeito.grande ? 'pedra' : 'cascalho', travessia: 'auto', faixas: { e: [], d: [] }, da: zona.id, ...jeito })
    novas.push(rua)
    return rua
  }, ate)
  if (acabou) c.porAbrir.delete(zona.id)
  else c.porAbrir.set(zona.id, null)
  if (!novas.length) return
  c.acomodar(novas.flatMap((r) => caixasDaLinha(linhaDaRua(r), r.largura / 2 + 3)))
  pintarLados(c, (x, y) => dentro(x, y) && (c.donoDoChao(x, y) || zona).id === zona.id, caixa, () => [zona.id, 0], novas.map((r) => r.id))
}

/** As ruas que não couberam no quadro do gesto. Devolve se ainda falta; com algo desfeito à espera, nada nasce. */
export function continuarRuas(c, ate = Infinity) {
  if (c.mesa.desfeitos.length) return false
  for (const [id, gesto] of c.porAbrir) {
    c.porAbrir.delete(id)
    if (!c.bairros.has(id) || !c.mesa.feitos.includes(gesto)) continue
    c.mesa.gesto('abrir as ruas', () => encherDeRuas(c, c.pega('zonas', id), ate), { junta: gesto })
    if (c.porAbrir.has(id)) c.porAbrir.set(id, gesto)
    break
  }
  c.atualizarLotes(ate)
  return c.porAbrir.size > 0
}

/** Tira das ruas que nasceram sozinhas o pedaço em que `dentro(x, y)`. O toco que sobrar sai junto. */
function apararRuas(c, dentro, caixa, serve) {
  for (const primeira of ruasPerto(c, caixa)) {
    if (!serve(primeira)) continue
    let rua = primeira
    for (let volta = 0; rua && volta < 9; volta += 1) {
      const medida = medirLinha(linhaDaRua(rua))
      const n = Math.max(2, Math.ceil(medida.total))
      const em = (i) => medida.em((i / n) * medida.total)
      let a = 0
      while (a <= n && !dentro(...em(a))) a += 1
      if (a > n) break
      let b = a
      while (b < n && dentro(...em(b + 1))) b += 1
      // O corte cai um passo antes: a ponta não pode ficar em cima do que ela contorna.
      const [corte, fim] = [em(Math.max(0, a - 1)), em(Math.min(n, b + 1))]
      const [antes, resto] = a - 1 <= n * 0.02 ? [null, rua] : partir(c, rua, ...corte)
      if (!resto) break
      const [meio, depois] = b + 1 >= n * 0.98 ? [resto, null] : partir(c, resto, ...fim)
      tirarRua(c, c.pega('ruas', meio.id))
      if (antes) tirarToco(c, antes)
      rua = depois && tirarToco(c, depois)
    }
  }
}
function tirarToco(c, rua) {
  if (medirLinha(linhaDaRua(rua)).total >= TOCO) return rua
  tirarRua(c, rua)
  return null
}

const naAgua = (c) => { const campo = c.campo(); return (x, y) => aguaEm(campo, x, y) > -0.5 }

/** Outras ruas e outras casas no mesmo contorno. O que ele mexeu ou trancou fica. */
export function refazerBairro(c, id) {
  const antes = c.pega('zonas', id)
  return fazer(c, 'Refazer o bairro', antes.p ? meioDe(antes.p) : null, () => {
    const zona = c.mesa.troca('zonas', id, { semente: antes.semente + 1 })
    tirarAsDele(c, zona)
    if (!zona.p) return id
    tomarChao(c, zona, () => true)
    encherDeRuas(c, zona)
    return id
  })
}
function tirarAsDele(c, zona) {
  for (const r of [...c.mesa.t.ruas.values()]) if (r.da === zona.id) tirarRua(c, r)
  for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === zona.id && !casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
}

/** Muda a ficha do bairro. O traçado e o tipo mexem nas ruas; o estilo troca o chão delas; o resto é só das casas. */
export function mudarBairro(c, id, partes, nome) {
  const antes = c.pega('zonas', id)
  if (!antes.p) return mudarZona(c, id, partes, nome)
  return fazer(c, nome, null, () => {
    mudarZona(c, id, partes, nome)
    const zona = c.pega('zonas', id)
    const outraMalha = (partes.tracado && partes.tracado !== antes.tracado) || vazia(zona) !== vazia(antes)
    if (outraMalha) {
      tirarAsDele(c, zona)
      tomarChao(c, zona, () => true, vazia(zona) || vazia(antes))
    }
    if (partes.estilo && partes.estilo !== antes.estilo) for (const r of [...c.mesa.t.ruas.values()]) if (r.da === id) {
      const nova = c.mesa.troca('ruas', r.id, chaoDaRua(zona, r.grande))
      c.acomodar(caixasDaLinha(linhaDaRua(nova), Math.max(r.largura, nova.largura) / 2 + EM_VOLTA_DA_RUA))
    }
    if (['tipo', 'tamanho', 'aperto', 'quintal', 'tracado'].some((k) => k in partes)) encherDeRuas(c, zona)
    return id
  })
}

/** Os lugares vazios de propósito dentro do bairro, contados em casas. */
export function vaziosDoBairro(c, id) {
  let n = 0
  beirasVazias(c, id, (quadrados) => { n += Math.max(1, Math.round(quadrados / BEIRA_DE_UMA_CASA)) })
  return n
}
function beirasVazias(c, id, f) {
  const zona = c.pega('zonas', id)
  const { dentro, caixa } = doBairro(zona)
  for (const rua of ruasPerto(c, caixa)) {
    const medida = medirLinha(linhaDaRua(rua))
    for (const lado of ['e', 'd']) for (const [a, b, z] of rua.faixas[lado]) {
      const [x, y] = medida.em(((a + b) / 2) * medida.total)
      if (z === VAGO && dentro(x, y) && c.donoDoChao(x, y).id === id) f((b - a) * medida.total)
    }
  }
}
export function encherVazios(c, id) {
  return fazer(c, 'Encher os vazios', meioDe(c.pega('zonas', id).p), () => {
    if (!vaziosDoBairro(c, id)) throw new Recusa('Não há lugar vazio neste bairro.')
    const zona = c.pega('zonas', id)
    const { dentro, caixa } = doBairro(zona)
    pintarLados(c, (x, y) => dentro(x, y) && c.donoDoChao(x, y).id === id, caixa, (f) => (f[2] === VAGO ? [id, 0] : [f[2], f[3]]))
    return id
  })
}

export function apagarBairro(c, id) {
  return fazer(c, 'Apagar o bairro', null, () => {
    const zona = c.pega('zonas', id)
    if (!zona.p) return apagarZonaInteira(c, id)
    const lugar = doBairro(zona)
    tirarAsDele(c, zona)
    // Sem contorno ela não manda em chão nenhum; se sobrou casa dele, continua existindo só para ela.
    c.mesa.troca('zonas', id, { p: undefined })
    largarChao(c, zona, lugar)
    return apagarZonaInteira(c, id)
  })
}

// ---------------------------------------------------------------- mover, girar, copiar

/** O que vai junto quando o bairro anda: o que nasceu com ele e o que está inteiro dentro do contorno. */
export function dentroDoBairro(c, id) {
  const zona = c.pega('zonas', id)
  const { dentro, caixa } = doBairro(zona)
  const inteiro = (r) => r.p.every(([x, y]) => dentro(x, y))
  const de = (tabela, serve) => [...c.mesa.t[tabela].values()].filter(serve).map((r) => ({ tabela, id: r.id }))
  const noChao = ({ x, y }) => x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3] && dentro(x, y) && c.donoDoChao(x, y).id === id
  return {
    ruas: de('ruas', (r) => r.da === id || inteiro(r)), areas: de('areas', inteiro), muros: de('muros', inteiro),
    casas: de('casas', (r) => (r.mao || r.trancada) && noChao(r)), plantas: de('plantas', (r) => r.mao && noChao(r)),
  }
}

/** Leva o bairro inteiro. As casas que nasceram sozinhas não viajam: o lote é o mesmo, e a mesma casa nasce no lugar novo. */
function levarBairro(c, id, leva, vira) {
  const antes = c.pega('zonas', id)
  const { ruas, areas, muros, casas, plantas } = dentroDoBairro(c, id)
  const trancada = casas.map((s) => c.pega('casas', s.id)).find((r) => r.trancada)
  if (trancada) throw new Recusa(`${nomeDaCasa(trancada)} está trancada e segura o bairro aqui. Destranque a casa para levar tudo.`, { tabela: 'casas', id: trancada.id })
  for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === id && !casa.mao) c.mesa.tira('casas', casa.id)
  const dele = casas.map((s) => c.pega('casas', s.id))
  for (const s of casas) c.mesa.tira('casas', s.id)
  const caixas = []
  for (const { tabela, id: n } of [...ruas, ...areas, ...muros]) {
    const r = c.pega(tabela, n)
    const novo = c.mesa.troca(tabela, n, { p: noMapa(c, r.p.map(leva)) })
    const folga = tabela === 'ruas' ? r.largura / 2 + EM_VOLTA_DA_RUA : 3
    for (const o of [r, novo]) caixas.push(...(tabela === 'areas' ? [caixaDosPontos(o.p, folga)] : caixasDaLinha(tabela === 'ruas' ? linhaDaRua(o) : o.p, folga)))
  }
  const lugar = doBairro(antes)
  const zona = c.mesa.troca('zonas', id, { p: noMapa(c, antes.p.map(leva)), ordem: c.mesa.novoId() })
  largarChao(c, antes, lugar)
  tomarChao(c, zona, () => true)
  if (caixas.length) c.acomodar(caixas)
  apararRuas(c, naAgua(c), doBairro(zona).caixa, (r) => r.da === id)
  for (const r of dele) {
    const [x, y] = leva([r.x, r.y])
    const nova = { ...r, x: curto(x), y: curto(y), giro: r.giro + vira }
    if (porQueNaoCabe(c, nova)) c.darUmPasso(nova)
    else assentar(c, nova)
  }
  for (const { id: n } of plantas) {
    const r = c.pega('plantas', n)
    if (!r) continue
    const [x, y] = leva([r.x, r.y])
    c.mesa.troca('plantas', n, { x: curto(x), y: curto(y), giro: r.giro + vira })
  }
  encherDeRuas(c, zona)
  return [{ tabela: 'zonas', id }, ...ruas, ...areas, ...muros, ...casas, ...plantas]
}

/** Move ou gira o que está selecionado, com bairro ou sem. O contorno para na beira do mapa. */
function levarTudo(c, selecao, leva, vira, nome) {
  const bairros = selecao.filter((s) => s.tabela === 'zonas' && c.bairros.has(s.id))
  if (!bairros.length) return levarVarios(c, selecao, leva, vira, nome)
  const { largura: L, altura: A } = c.mesa
  const [x0, y0, x1, y1] = caixaDosPontos(bairros.flatMap((s) => c.pega('zonas', s.id).p.map(leva)))
  if (x1 - x0 > L - 4 || y1 - y0 > A - 4) return { ok: false, frase: 'O bairro não cabe no mapa desse jeito.' }
  const [volta, desce] = [Math.max(0, 2 - x0) - Math.max(0, x1 - L + 2), Math.max(0, 2 - y0) - Math.max(0, y1 - A + 2)]
  const noLugar = (v) => { const [x, y] = leva(v); return [x + volta, y + desce] }
  return fazer(c, nome, [(x0 + x1) / 2 + volta, (y0 + y1) / 2 + desce], () => {
    const foram = new Set()
    for (const s of bairros) for (const o of levarBairro(c, s.id, noLugar, vira)) foram.add(`${o.tabela}|${o.id}`)
    const resto = selecao.filter((s) => s.tabela !== 'zonas' && !foram.has(`${s.tabela}|${s.id}`) && c.pega(s.tabela, s.id))
    if (resto.length) levarVarios(c, resto, noLugar, vira, nome)
    return foram.size
  })
}
export const moverTudo = (c, selecao, dx, dy) => levarTudo(c, selecao, ([x, y]) => [x + dx, y + dy], 0, selecao.length > 1 ? 'Mover a seleção' : 'Mover')
export const girarTudo = (c, selecao, meio, giro) => levarTudo(c, selecao, (p) => giraEmVolta(p, meio, giro), giro, 'Girar')

export function apagarTudo(c, selecao) {
  const bairros = selecao.filter((s) => s.tabela === 'zonas')
  if (!bairros.length) return apagarVarios(c, selecao)
  return fazer(c, bairros.length === selecao.length && bairros.length === 1 ? 'Apagar o bairro' : 'Apagar a seleção', null, () => {
    for (const s of bairros) if (c.pega('zonas', s.id)) apagarBairro(c, s.id)
    const resto = selecao.filter((s) => s.tabela !== 'zonas' && c.pega(s.tabela, s.id))
    if (resto.length) apagarVarios(c, resto)
  })
}

export function copiarTudo(c, selecao) {
  const bairros = selecao.filter((s) => s.tabela === 'zonas' && c.bairros.has(s.id))
  const dentro = bairros.flatMap((s) => Object.values(dentroDoBairro(c, s.id)).flat())
  const vistos = new Set()
  const tudo = [...selecao.filter((s) => s.tabela !== 'zonas'), ...dentro].filter((s) => !vistos.has(`${s.tabela}|${s.id}`) && vistos.add(`${s.tabela}|${s.id}`))
  const zonas = bairros.map((s) => c.pega('zonas', s.id))
  if (!zonas.length) return copiar(c, tudo)
  const [x0, y0, x1, y1] = caixaDosPontos(zonas.flatMap((z) => z.p))
  return { ...(tudo.length ? copiar(c, tudo) : { itens: [], zonas: [] }), bairros: zonas, meio: [(x0 + x1) / 2, (y0 + y1) / 2], caixa: [x0, y0, x1, y1] }
}

export function colarTudo(c, copia, [x, y]) {
  if (!copia.bairros) return colar(c, copia, [x, y])
  const leva = ([u, v]) => [u + x - copia.meio[0], v + y - copia.meio[1]]
  return fazer(c, 'Colar', [x, y], () => {
    const nova = new Map()
    for (const z of copia.bairros) {
      const p = noMapa(c, z.p.map(leva))
      if (area(p) < MENOR_BAIRRO) throw new Recusa('O bairro não cabe aqui: o mapa acaba perto demais.')
      const zona = c.mesa.poe('zonas', { ...z, id: 0, nome: '', p, ordem: c.mesa.proximo })
      nova.set(z.id, zona)
      tomarChao(c, zona, () => true, true)
    }
    // As ruas que nasceram no bairro copiado continuam sendo dele; as casas de sempre nascem sozinhas.
    const ruas = copia.itens.filter((s) => s.tabela === 'ruas' && nova.has(s.r.da)).map(({ r }) => {
      const troca = (fs) => fs.filter((f) => f[2] === r.da).map((f) => [f[0], f[1], nova.get(r.da).id, f[3]])
      return c.mesa.poe('ruas', { ...r, id: 0, p: noMapa(c, r.p.map(leva)), da: nova.get(r.da).id, faixas: { e: troca(r.faixas.e), d: troca(r.faixas.d) } })
    })
    if (ruas.length) c.acomodar(ruas.flatMap((r) => caixasDaLinha(linhaDaRua(r), r.largura / 2 + 3)))
    const resto = copia.itens.filter((s) => !(s.tabela === 'ruas' && nova.has(s.r.da)))
    const limpo = (r) => ({ ...r, zona: nova.has(r.zona) ? nova.get(r.zona).id : r.zona, ...(r.faixas ? { faixas: comAsNovas(r.faixas, nova) } : null) })
    const postos = resto.length ? colar(c, { ...copia, itens: resto.map((s) => ({ ...s, r: limpo(s.r) })), zonas: copia.zonas.filter((z) => !nova.has(z.id)) }, [x, y]) : null
    for (const zona of nova.values()) {
      apararRuas(c, naAgua(c), doBairro(zona).caixa, (r) => r.da === zona.id)
      tomarChao(c, zona, () => true)
      encherDeRuas(c, zona)
    }
    return [...[...nova.values()].map((z) => ({ tabela: 'zonas', id: z.id })), ...(postos && postos.valor ? postos.valor : [])]
  })
}
const comAsNovas = ({ e, d }, nova) => { const troca = (fs) => fs.map((f) => (nova.has(f[2]) ? [f[0], f[1], nova.get(f[2]).id, f[3]] : f)); return { e: troca(e), d: troca(d) } }

// ---------------------------------------------------------------- o que ele faz dentro do bairro

const cruzados = (c, linha) => { const ids = new Set(); for (const [x, y] of linha) { const z = c.donoDoChao(x, y); if (z) ids.add(z.id) } return [...ids].map((id) => c.pega('zonas', id)) }

/** A rua dele passa a ser a rua do lugar: a que corria ao lado sai, e a beira vira do bairro que ela atravessa. */
function acertarRua(c, id) {
  const linha = linhaDaRua(c.pega('ruas', id))
  const bairros = cruzados(c, linha)
  for (const zona of bairros) {
    for (const r of ruasPerto(c, caixaDosPontos(linha, AO_LADO))) if (r.da === zona.id && r.id !== id && correAoLado(linhaDaRua(r), linha)) tirarRua(c, r)
    const caixa = caixaDosPontos(linha, 8)
    const meu = (x, y) => (c.donoDoChao(x, y) || { id: 0 }).id === zona.id
    pintarLados(c, meu, caixa, () => (vazia(zona) ? [VAGO, 0] : [zona.id, 0]), [id])
  }
  for (const zona of bairros) encherDeRuas(c, zona)
}
function correAoLado(p, linha) {
  const perto = p.filter(([x, y]) => linha.some((b, i) => i && distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], b[0], b[1]) < AO_LADO))
  return perto.length > p.length * QUASE_TODA
}

export function puxarRua(c, traco, jeito) {
  return fazer(c, 'Puxar a rua', traco[traco.length - 1], () => {
    const { valor } = porRua(c, traco, jeito)
    acertarRua(c, valor)
    return valor
  })
}
export function puxarRuas(c, linhas, jeito, nome) {
  if (!linhas.length) return porRuas(c, linhas, jeito, nome)
  return fazer(c, nome || 'Fazer a grade', linhas[0][0], () => {
    const { valor } = porRuas(c, linhas, jeito, nome)
    for (const id of valor) if (c.pega('ruas', id)) acertarRua(c, id)
    return valor
  })
}

/** A praça ou a plantação abre lugar: a rua que nasceu sozinha embaixo dela sai, e o bairro liga as pontas de novo. */
function abrirLugar(c, id) {
  const a = c.pega('areas', id)
  if (!a) return
  const { dentro, caixa } = noContorno(a.p)
  apararRuas(c, dentro, caixa, (r) => r.da)
  for (const zona of cruzados(c, a.p)) encherDeRuas(c, zona)
}
export function fazerArea(c, tipo, forma, jeito) {
  return fazer(c, tipo === 'praca' ? 'Fazer a praça' : 'Fazer a plantação', null, () => {
    const { valor } = porArea(c, tipo, forma, jeito)
    abrirLugar(c, valor)
    return valor
  })
}
export function mudarLugar(c, id, partes, nome) {
  if (!partes.p) return mudarArea(c, id, partes, nome)
  return fazer(c, nome, null, () => {
    mudarArea(c, id, partes, nome)
    abrirLugar(c, id)
    return id
  })
}
/** O pincel de apagar: casas, plantas ou as duas. O que está trancado fica. */
export function apagarNaMancha(c, { dentro, caixa, meio }, { casas, plantas }) {
  return fazer(c, 'Apagar com o pincel', meio, () => {
    const some = []
    if (casas) for (const { casa } of c.casas.perto(caixa)) if (!casa.trancada && dentro(casa.x, casa.y)) some.push({ tabela: 'casas', id: casa.id })
    if (plantas) for (const p of c.plantas.perto(caixa)) if (dentro(p.x, p.y)) some.push({ tabela: 'plantas', id: p.id })
    if (!some.length) throw new Recusa('Não há nada disso aqui para apagar.')
    apagarVarios(c, some)
    return some.length
  })
}

/** Um pedaço do bairro vira outra coisa; com o tipo do próprio bairro, volta a ser dele. */
export function encherPedaco(c, mancha, jeito) {
  if (ZONAS[jeito.tipo].vazia) return apagarZona(c, mancha)
  const dono = c.donoDoChao(...mancha.comeco)
  if (!dono || dono.tipo !== jeito.tipo) return pintarZona(c, mancha, jeito)
  return fazer(c, 'Encher o quarteirão', mancha.meio, () => {
    if (!pintarLados(c, mancha.dentro, mancha.caixa, (f) => [dono.id, f[2] === dono.id ? f[3] : 0])) throw new Recusa('Não há beira de rua aqui para casa nenhuma.')
    for (const o of c.casas.perto(mancha.caixa)) if (o.casa.zona !== dono.id && mancha.dentro(o.casa.x, o.casa.y)) {
      if (o.casa.mao || o.casa.trancada) c.mesa.troca('casas', o.id, { zona: dono.id })
      else c.mesa.tira('casas', o.id)
    }
    return dono.id
  })
}

// ---------------------------------------------------------------- contorno para quem só foi pintado

/** Desenha o contorno em volta de uma zona pintada na beira da rua. `comAsRuas`: as ruas só dela passam a ser do bairro. */
export function darForma(c, id, { contorno = null, comAsRuas = false } = {}) {
  return fazer(c, 'Dar contorno ao bairro', null, () => {
    const zona = c.pega('zonas', id)
    const p = zonaDeLote(zona.tipo) && (contorno ? foraDoMar(c, contorno) : contornoDaPintura(c, zona))
    if (!p || area(p) < MENOR_BAIRRO) throw new Recusa('Este bairro é pequeno demais para ter contorno.')
    const nova = c.mesa.troca('zonas', id, { p: noMapa(c, p), curva: false, tracado: 'torto', torto: zona.torto || 0, ordem: c.mesa.novoId() })
    if (comAsRuas) {
      const { dentro, caixa } = doBairro(nova)
      for (const r of ruasPerto(c, caixa)) {
        const lados = [...r.faixas.e, ...r.faixas.d]
        if (!r.da && lados.some((f) => f[2] === id) && lados.every((f) => f[2] === id || f[2] === VAGO) && quaseTodaDentro(linhaDaRua(r), dentro)) c.mesa.troca('ruas', r.id, { da: id, grande: false })
      }
    }
    return id
  })
}
const quaseTodaDentro = (linha, dentro) => linha.filter(([x, y]) => dentro(x, y)).length > linha.length * 0.75
/** O gomo que avança no mar acaba na praia. O rio não corta: o bairro pode ter os dois lados dele. */
function foraDoMar(c, contorno) {
  const mar = [...c.mesa.t.aguas.values()].filter((a) => a.qual === 'mar').map((a) => ({ linha: tracoDaForma(a) }))
  const p = mar.some(({ linha }) => contorno.some(([x, y]) => dentroDoContorno(linha, x, y))) ? tirarContornos(contorno, mar.map((m) => m.linha)) : contorno
  return p && contornoEnxuto(p, PONTOS_A_MAO)
}
function contornoDaPintura(c, zona) {
  const { recuo, fundo, frentes } = ZONAS[zona.tipo]
  const fundura = recuo + Math.max(...frentes.map((f) => f[1])) + fundo * 0.5
  const pinceladas = []
  for (const rua of c.mesa.t.ruas.values()) {
    const lados = ['e', 'd'].filter((l) => rua.faixas[l].some((f) => f[2] === zona.id))
    if (!lados.length) continue
    const medida = medirLinha(linhaDaRua(rua))
    for (const lado of lados) {
      const sinal = lado === 'e' ? 1 : -1
      for (const [a, b, z] of faixasCheias(rua.faixas[lado])) {
        if (z !== zona.id) continue
        const n = Math.max(1, Math.ceil(((b - a) * medida.total) / 4))
        // A faixa inteira, do meio da rua ao fundo do quintal, passa como uma pincelada larga.
        const linha = Array.from({ length: n + 1 }, (_, i) => {
          const s = (a + ((b - a) * i) / n) * medida.total
          const [[x0, y0], [x1, y1], [x, y]] = [medida.em(Math.max(0, s - 0.6)), medida.em(Math.min(medida.total, s + 0.6)), medida.em(s)]
          const l = comprimento(x1 - x0, y1 - y0) || 1
          const f = (rua.largura / 2 + fundura) / 2
          return [x - ((y1 - y0) / l) * f * sinal, y + ((x1 - x0) / l) * f * sinal]
        })
        pinceladas.push({ linha, raio: (rua.largura / 2 + fundura) / 2 + 0.8 })
      }
    }
  }
  const p = pinceladas.length ? juntarManchas([], pinceladas) : null
  return p && contornoEnxuto(p, PONTOS_DO_PINCEL)
}

export const caixaDoBairro = (c, id) => { const b = c.bairros.get(id); return b ? b.caixa : caixaDasCasas(c, id) }
function caixaDasCasas(c, id) {
  const cantos = [...c.mesa.t.casas.values()].filter((o) => o.zona === id).flatMap(cantosDaCasa)
  return cantos.length ? alargar(caixaDosPontos(cantos), 1) : null
}

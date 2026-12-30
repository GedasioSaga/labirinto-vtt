/**
 * OS GESTOS NUMA ILHA SÓ: arrastar e girar levam tudo o que há nela como está; mudar o tamanho, a forma ou o que há nela
 * refaz só ela, no mesmo lugar e com as mesmas ligações; apagar tira tudo. As outras ilhas nunca se mexem.
 */
import { caixaDosPontos, comprimento, curto, entre, sorte } from '../contas.js'
import { BAIRRO, GIRO, N, X, Y, abrirEspaco, semMudar } from '../cidade.js'
import { campoDoEstado, passarDaMoldura } from '../agua.js'
import { acomodarNaAgua, porMarco } from '../gestosDaAgua.js'
import { linhaDaRua } from '../ruas.js'
import { ilhaDaForma } from './formas.js'
import { contarMoinhos, moinhoNoMeio, porMais } from './moinhos.js'
import { abrirObra, cidadeNaIlha, cidadeNoAnel, marcoNaIlha, vilaNaIlha } from './povoar.js'
import { oQueHaNaIlha, terrasDoEstado } from './terras.js'

/** O menor mar entre duas ilhas, e entre a ilha e a moldura do mapa. */
const MAR_ENTRE_ILHAS = 4
/** A margem treme com o lugar: a casa que andou com a ilha pode ficar um pouco mais perto da areia do que ao nascer. */
const AREIA_PERDOADA = 1.2
const VOLTA = Math.PI * 2
/** Raio de uma ilha pelo cartão: menor que isto não se clica, maior não cabe em mapa nenhum. */
export const RAIO_DA_ILHA = [6, 110]
const NAO_CABE = 'Ali ela não cabe: precisa de 4 quadrados de mar até a outra ilha e até a beira do mapa.'

const giroDaCasa = (v) => Math.round(Math.atan2(Math.sin(v), Math.cos(v)) * 10000) / 10000

/** O que é desta ilha e o que só passa por ela. */
function pertences(estado, terras, id) {
  const daqui = (p, alcance = 3) => terras.quem(p[0], p[1], alcance) === id
  const maioria = (pontos, alcance) => pontos.filter((p) => daqui(p, alcance)).length > pontos.length / 2
  /** `toda`: a rua inteira é da ilha; `liga`: por ponto, se ele está nela. */
  const daRua = (r) => {
    const donos = r.p.map((p) => terras.quem(p[0], p[1], 3))
    if (donos.some((d) => d && d !== id)) return donos.includes(id) ? { liga: donos.map((d) => d === id) } : null
    return donos.includes(id) || terras.quem(...r.p[0], 9) === id ? { toda: true } : null
  }
  return {
    formas: new Set(estado.agua.formas.filter((f) => terras.daForma(f) === id)),
    ruas: new Map(estado.ruas.map((r) => [r, daRua(r)]).filter(([, como]) => como)),
    pracas: new Set(estado.pracas.filter((p) => maioria(p.p))),
    muralhas: new Set(estado.muralhas.filter((m) => maioria(m.p))),
    bairros: new Set(estado.bairros.filter((b) => maioria(b.contorno, 5))),
    marcos: new Set((estado.marcos || []).filter((m) => daqui([m.x, m.y]))),
    casas: new Set(estado.casas.filter((c) => daqui([c[X], c[Y]], 1))),
  }
}

/** As terras com o campo da água feito na hora: quem mexe na ilha é a conta, que não espera por ele. */
const medidas = (estado) => estado.agua && campoDoEstado(estado) && terrasDoEstado(estado)

const cabeNoMapa = (estado, [x, y]) => x > 2 && y > 2 && x < estado.largura - 2 && y < estado.altura - 2

/** O que nasceu e o que saiu entre dois estados, pelo número das casas. */
function comparar(antes, depois) {
  const [deAntes, deDepois] = [new Set(antes.casas.map((c) => c[N])), new Set(depois.casas.map((c) => c[N]))]
  return { saiu: [...deAntes].filter((n) => !deDepois.has(n)), nasceu: [...deDepois].filter((n) => !deAntes.has(n)) }
}

/** Abre o caminho das ruas que ligam a ilha às outras, no traçado novo. */
function abrirLigacoes(estado, ruas) {
  return ruas.reduce((e, r) => ({ ...e, casas: abrirEspaco(e, linhaDaRua(r), r.largura / 2 + 0.15).casas }), estado)
}

/** Pode a ilha ir para lá? A tela pergunta isto a cada passo do arrasto. */
export function ilhaCabe(estado, id, { dx = 0, dy = 0, giro = 0 }) {
  const terras = terrasDoEstado(estado)
  const ilha = terras && terras.ilhas.get(id)
  if (!ilha) return false
  const leva = levarPontos(ilha, { dx, dy, giro })
  return terras.beiraDaIlha(id, 3).every((p) => {
    const q = leva(p)
    return cabeNoMapa(estado, q) && !terras.outraTerraPerto(id, ...q, MAR_ENTRE_ILHAS)
  })
}

function levarPontos({ x: cx, y: cy }, { dx, dy, giro }) {
  if (!giro) return ([x, y]) => [curto(x + dx), curto(y + dy)]
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  return ([x, y]) => [curto(cx + dx + (x - cx) * c - (y - cy) * s), curto(cy + dy + (x - cx) * s + (y - cy) * c)]
}

/**
 * A rua que liga: em terra ela fica com o desenho de antes, ponto a ponto, e só o trecho do mar se estica. Guardando só os
 * pontos do mestre, a curva mudava dentro da vila e levava as casas da frente dela.
 */
function esticar(estado, terras, id, rua, leva) {
  const linha = linhaDaRua(rua)
  const donos = linha.map(([x, y]) => terras.quem(x, y))
  const p = []
  linha.forEach((v, k) => {
    const naPonta = k === 0 || k === linha.length - 1
    if (!donos[k] && !naPonta) return
    const naMargem = donos[k - 1] !== donos[k] || donos[k + 1] !== donos[k]
    if (naPonta || naMargem || k % 3 === 0) p.push((donos[k] || terras.quem(...v, 3)) === id ? leva(v) : v.map(curto))
  })
  return p.filter((v, k) => !k || comprimento(v[0] - p[k - 1][0], v[1] - p[k - 1][1]) > 0.6)
}

/** Leva a ilha inteira: a terra, as ruas, o cais, as casas. Ponte e barco que chegam nela se esticam atrás. */
export function moverIlha(estado, id, { dx = 0, dy = 0, giro = 0 }) {
  const terras = medidas(estado)
  const ilha = terras && terras.ilhas.get(id)
  const anda = { dx: curto(dx), dy: curto(dy), giro }
  if (!ilha || (!anda.dx && !anda.dy && Math.abs(giro) < 0.001)) return semMudar(estado)
  if (!ilhaCabe(estado, id, anda)) return semMudar(estado, NAO_CABE)
  const leva = levarPontos(ilha, anda)
  const dela = pertences(estado, terras, id)
  const mapear = (lista, conjunto, f) => lista.map((v) => (conjunto.has(v) ? f(v) : v))
  const ligam = []
  const ruas = estado.ruas.map((r) => {
    const como = dela.ruas.get(r)
    if (!como) return r
    if (como.toda) return { ...r, p: r.p.map(leva), ...(r.traco ? { traco: r.traco.map(leva) } : null) }
    ligam.push(r.id)
    return { ...r, p: esticar(estado, terras, id, r, leva) }
  })
  const novo = {
    ...estado,
    agua: { ...estado.agua, formas: mapear(estado.agua.formas, dela.formas, (f) => ({ ...f, p: f.p.map(leva) })) },
    ruas,
    pracas: mapear(estado.pracas, dela.pracas, (v) => ({ ...v, p: v.p.map(leva) })),
    muralhas: mapear(estado.muralhas, dela.muralhas, (m) => ({ ...m, p: m.p.map(leva) })),
    bairros: mapear(estado.bairros, dela.bairros, (b) => ({ ...b, contorno: b.contorno.map(leva), vazios: b.vazios.map(([x, y, g, ...resto]) => [...leva([x, y]), giro ? giroDaCasa(g + giro) : g, ...resto]) })),
    marcos: mapear(estado.marcos || [], dela.marcos, (m) => {
      const [x, y] = leva([m.x, m.y])
      return { ...m, x, y }
    }),
    casas: mapear(estado.casas, dela.casas, (c) => {
      const casa = [...c]
      ;[casa[X], casa[Y]] = leva([c[X], c[Y]])
      if (giro) casa[GIRO] = giroDaCasa(c[GIRO] + giro)
      return casa
    }),
  }
  if (!estado.marcos) delete novo.marcos
  const guardada = (estado.ilhas || {})[id]
  if (giro || guardada) {
    const centro = guardada && guardada.x !== undefined ? leva([guardada.x, guardada.y]) : null
    novo.ilhas = { ...estado.ilhas, [id]: { ...guardada, ...(giro ? { giro: giroDaCasa((guardada?.giro || 0) + giro) } : null), ...(centro ? { x: centro[0], y: centro[1] } : null) } }
  }
  const pronto = acomodarNaAgua(novo, estado, [0, 0, estado.largura, estado.altura], AREIA_PERDOADA)
  const fim = abrirLigacoes(pronto.estado, pronto.estado.ruas.filter((r) => ligam.includes(r.id)))
  const { saiu } = comparar(estado, fim)
  const foram = saiu.length ? ` ${saiu.length === 1 ? '1 casa abriu' : `${saiu.length} casas abriram`} espaço.` : ''
  return { estado: fim, saiu, nasceu: [], avisos: pronto.avisos, nota: `${giro ? 'A ilha girou' : 'A ilha mudou de lugar'} com tudo o que há nela.${foram}` }
}

/** A ilha que já existe, com a boca das que o plano desenha: serve para povoá-la de novo do jeito que ela é. */
function ilhaDoContorno(p, { x, y, k }) {
  const largo = (a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    let longe = 4
    p.forEach((b, i) => {
      const o = p[i ? i - 1 : p.length - 1]
      const [ux, uy] = [b[0] - o[0], b[1] - o[1]]
      const det = c * uy - s * ux
      if (Math.abs(det) < 1e-9) return
      const [wx, wy] = [o[0] - x, o[1] - y]
      const t = (wx * uy - wy * ux) / det
      const v = (wx * s - wy * c) / det
      if (t > longe && v >= 0 && v <= 1) longe = t
    })
    return longe
  }
  const beira = (a, f = 1, folga = 0) => {
    const d = largo(a) * f + folga
    return [x + Math.cos(a) * d, y + Math.sin(a) * d]
  }
  const r = Array.from({ length: 24 }, (_, i) => largo((i / 24) * VOLTA)).reduce((s, v) => s + v, 0) / 24
  return { k, x, y, r, forma: 'natural', beira, largo, contorno: (_n, f, folga) => Array.from({ length: 26 }, (_, i) => beira((i / 26) * VOLTA, f, folga)), porta: (a) => a, meio: () => [x, y], aguas: [], espinha: null, miolo: [x, y], oca: false }
}

/** Tamanho, forma ou o que há nela. O centro, a beira e as ligações ficam. */
export function refazerIlha(estado, id, muda) {
  const terras = medidas(estado)
  const daqui = terras && terras.ilhas.get(id)
  if (!daqui) return semMudar(estado)
  const antes = (estado.ilhas || {})[id] || {}
  const quer = { forma: antes.forma || 'natural', r: raioDaIlha(estado, id), giro: antes.giro || 0, k: antes.k ?? id, tem: antes.tem || oQueHaNaIlha(estado, id).tem, ...muda }
  quer.r = entre(quer.r, ...RAIO_DA_ILHA)
  const mudaATerra = 'forma' in muda || 'r' in muda
  const dela = pertences(estado, terras, id)
  const primeira = estado.agua.formas.find((f) => f.id === id)
  // O centro é o do desenho dela, guardado: medido na terra ele mudaria com a forma, e a ilha andaria a cada tamanho.
  const { x, y } = antes.x === undefined ? { x: curto(daqui.x), y: curto(daqui.y) } : antes
  const natural = quer.forma === 'natural' && !('forma' in muda)
  const cresce = quer.r / raioDaIlha(estado, id)
  const escalar = ([u, v]) => [curto(x + (u - x) * cresce), curto(y + (v - y) * cresce)]
  const ilha = natural
    ? ilhaDoContorno(primeira.p.map(escalar), { x, y, k: quer.k })
    : ilhaDaForma({ forma: quer.forma, semente: estado.semente, k: quer.k, x, y, rx: quer.r, giro: quer.giro })
  let { proximo } = estado
  let { formas } = estado.agua
  if (mudaATerra) {
    const beira = ilha.contorno(26, 1)
    if (!beira.every((p) => cabeNoMapa(estado, p) && !terras.outraTerraPerto(id, ...p, MAR_ENTRE_ILHAS))) return semMudar(estado, 'Assim ela não cabe: encosta em outra ilha ou na beira do mapa. Arraste a ilha para longe ou escolha um tamanho menor.')
    const novaForma = (f) => ({ ...f, p: passarDaMoldura(f.p.map((v) => v.map(curto)), estado.largura, estado.altura) })
    if (natural) formas = formas.map((f) => (dela.formas.has(f) ? novaForma({ ...f, p: f.p.map(escalar), ...(f.raio ? { raio: curto(f.raio * cresce) } : null) }) : f))
    else {
      const novas = [novaForma({ id, faz: 'terra', p: ilha.contorno(quer.r > 40 ? 30 : 20, 1), beira: primeira.beira })]
      for (const { p, jeito, tamanho } of ilha.aguas) {
        novas.push(novaForma({ id: proximo, faz: 'agua', p, beira: primeira.beira, ...(jeito === 'pincel' ? { raio: tamanho / 2 } : null) }))
        proximo += 1
      }
      formas = formas.flatMap((f) => (f === primeira ? novas : dela.formas.has(f) ? [] : [f]))
    }
  }
  const murada = quer.tem === 'murada'
  const ligam = []
  const chega = []
  const ruas = estado.ruas.flatMap((r) => {
    const como = dela.ruas.get(r)
    if (!como) return [r]
    if (como.toda) return []
    const { p, rumos } = religar(r.p, como.liga, ilha, murada)
    chega.push(...rumos)
    ligam.push(r.id)
    return [{ ...r, p }]
  })
  const sem = (lista, conjunto) => lista.filter((v) => !conjunto.has(v))
  const base = {
    ...estado, proximo, ruas, agua: { ...estado.agua, formas },
    pracas: sem(estado.pracas, dela.pracas), muralhas: sem(estado.muralhas, dela.muralhas), bairros: sem(estado.bairros, dela.bairros),
    marcos: sem(estado.marcos || [], dela.marcos), casas: sem(estado.casas, new Set([...dela.casas, ...estado.casas.filter((c) => [...dela.bairros].some((b) => b.id === c[BAIRRO]))])),
    ilhas: { ...estado.ilhas, [id]: { forma: quer.forma, giro: curto(quer.giro), r: curto(quer.r), k: quer.k, x, y, tem: quer.tem } },
  }
  const pronto = acomodarNaAgua(base, estado, [0, 0, estado.largura, estado.altura], AREIA_PERDOADA)
  const obra = abrirObra(abrirLigacoes(pronto.estado, pronto.estado.ruas.filter((r) => ligam.includes(r.id))))
  const semente = estado.semente + id * 97
  const q = (k) => sorte(semente, 36, k) - 0.5
  const outras = [...terras.ilhas.values()].filter((o) => o.id !== id)
  if (murada && ilha.oca) cidadeNoAnel(obra, { ilha, semente, q, ligar: null })
  else if (murada) cidadeNaIlha(obra, { ilha, outras, daLiga: chega, deCostas: sorte(semente, 37) * VOLTA, semente, q, ligar: null, mexido: true })
  else if (quer.tem === 'vila') vilaNaIlha(obra, { ilha, k: id % 5, chega, semente, q, mexido: true })
  else if (quer.tem === 'moinho') obra.gesto(moinhoNoMeio(obra.e, id, ilha.miolo))
  else if (quer.tem === 'farol' || quer.tem === 'ruina') marcoNaIlha(obra, { ilha, chega, tipo: quer.tem })
  const faltou = devolverMarcos(obra, { dela: [...dela.marcos], id, tem: quer.tem, trocou: 'tem' in muda, escalar })
  const { saiu, nasceu } = comparar(estado, obra.e)
  const pequena = !nasceu.length && (murada || quer.tem === 'vila') ? ['Pequena demais para casas: aumente o tamanho dela.'] : []
  return { estado: obra.e, saiu, nasceu, avisos: pequena.length || faltou.length ? [...pequena, ...faltou] : pronto.avisos, nota: nasceu.length ? `A ilha foi refeita com ${nasceu.length === 1 ? '1 casa' : `${nasceu.length} casas`}. As outras não mudaram.` : 'A ilha foi refeita. As outras não mudaram.' }
}

/** Ilha que não tem casas porque ele quis assim: ali só fica o que ele pediu. */
const SO_ISTO = ['farol', 'ruina', 'mata', 'nada']
/**
 * O que estava de pé na ilha volta: os moinhos no melhor lugar dela, o farol e a ruína no mesmo canto de antes. Devolve o
 * que não coube, para ele não descobrir sozinho.
 */
function devolverMarcos(obra, { dela, id, tem, trocou, escalar }) {
  const daVez = (tipo) => obra.e.marcos.filter((m) => m.tipo === tipo).length
  const doPlano = tem === 'farol' || tem === 'ruina' ? dela.findIndex((m) => m.tipo === tem) : -1
  const faltou = []
  const moinhos = dela.filter((m) => m.tipo === 'moinho').length
  // Quem troca o que há na ilha por um farol, uma ruína ou mata não quer mais os moinhos: eles saem, e a página diz.
  const semMoinho = trocou && SO_ISTO.includes(tem)
  const querem = moinhos - (tem === 'moinho' ? 1 : 0)
  const antes = contarMoinhos(obra.e)
  if (querem > 0 && !semMoinho) obra.gesto(porMais(obra.e, querem, id))
  const perdidos = querem - (contarMoinhos(obra.e) - antes)
  const porque = semMoinho ? 'junto com o que havia na ilha' : 'por falta de lugar'
  if (perdidos > 0) faltou.push(perdidos === 1 ? `1 moinho saiu ${porque}.` : `${perdidos} moinhos saíram ${porque}.`)
  for (const [k, m] of dela.entries()) {
    if (k === doPlano || trocou || !['farol', 'ruina'].includes(m.tipo)) continue
    const havia = daVez(m.tipo)
    const lugar = escalar([m.x, m.y])
    if (terrasDoEstado(obra.e).quem(...lugar) === id) obra.gesto(porMarco(obra.e, m.tipo, ...lugar))
    if (daVez(m.tipo) === havia) faltou.push(m.tipo === 'farol' ? 'O farol saiu: o lugar dele virou água.' : 'A ruína saiu: o lugar dela virou água.')
  }
  return faltou
}

/** O tamanho que o cartão mostra: o que ele pediu ou, na ilha que nunca foi mexida, o que ela mede. */
export function raioDaIlha(estado, id) {
  const guardado = ((estado.ilhas || {})[id] || {}).r
  if (guardado) return guardado
  const f = estado.agua.formas.find((v) => v.id === id)
  const [x0, y0, x1, y1] = caixaDosPontos(f.p, f.raio || f.folga || 0)
  return curto((x1 - x0 + y1 - y0) / 4)
}

/** Os pontos da rua que estavam na ilha passam a entrar pela beira nova até o meio dela (ou até a praça). */
function religar(p, naIlha, ilha, murada) {
  const novos = []
  const rumos = []
  const entrar = (de) => {
    const rumo = ilha.porta(Math.atan2(de[1] - ilha.y, de[0] - ilha.x))
    rumos.push(rumo)
    const meio = ilha.meio(rumo)
    const pe = murada && !ilha.oca ? [ilha.x + Math.cos(rumo) * Math.min(9, ilha.r * 0.2), ilha.y + Math.sin(rumo) * Math.min(9, ilha.r * 0.2)] : meio
    return [ilha.beira(rumo, 0.92), pe]
  }
  for (let k = 0; k < p.length; k += 1) {
    if (!naIlha[k]) {
      novos.push(p[k])
      continue
    }
    let fim = k
    while (fim + 1 < p.length && naIlha[fim + 1]) fim += 1
    if (k > 0) novos.push(...entrar(p[k - 1]))
    if (fim < p.length - 1) {
      const sai = entrar(p[fim + 1]).reverse()
      novos.push(...(k > 0 ? sai.slice(1) : sai))
    }
    k = fim
  }
  return { p: novos.map((v) => v.map(curto)), rumos }
}

/** Tira a ilha com tudo o que há nela. A rua que vinha de outra acaba na margem de lá. */
export function apagarIlha(estado, id) {
  const terras = medidas(estado)
  if (!terras || !terras.ilhas.has(id)) return semMudar(estado)
  const dela = pertences(estado, terras, id)
  const ficaramSoltas = new Set()
  const ruas = estado.ruas.flatMap((r) => {
    const como = dela.ruas.get(r)
    if (!como) return [r]
    if (como.toda) return []
    // Só o trecho em terra da outra ilha continua: a ponte que não leva a lugar nenhum sai.
    const fica = linhaDaRua(r).filter(([x, y]) => terras.quem(x, y, 0.6) && terras.quem(x, y, 0.6) !== id)
    for (const p of r.p) if (terras.quem(...p, 3) > 0 && terras.quem(...p, 3) !== id) ficaramSoltas.add(terras.quem(...p, 3))
    const p = fica.filter((_, k) => k % 4 === 0 || k === fica.length - 1).map((v) => v.map(curto))
    if (p.length < 2 || comprimento(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 4) return []
    const { travessia: _travessia, ...resto } = r
    return [{ ...resto, p }]
  })
  const sem = (lista, conjunto) => lista.filter((v) => !conjunto.has(v))
  const { [id]: _daqui, ...ilhas } = estado.ilhas || {}
  const base = {
    ...estado, ruas, agua: { ...estado.agua, formas: sem(estado.agua.formas, dela.formas) },
    pracas: sem(estado.pracas, dela.pracas), muralhas: sem(estado.muralhas, dela.muralhas), bairros: sem(estado.bairros, dela.bairros),
    casas: sem(estado.casas, new Set([...dela.casas, ...estado.casas.filter((c) => [...dela.bairros].some((b) => b.id === c[BAIRRO]))])),
    ...(estado.marcos ? { marcos: sem(estado.marcos, dela.marcos) } : null),
  }
  if (Object.keys(ilhas).length) base.ilhas = ilhas
  else delete base.ilhas
  const pronto = acomodarNaAgua(base, estado, [0, 0, estado.largura, estado.altura], AREIA_PERDOADA)
  const ligadas = new Set(pronto.estado.ruas.flatMap((r) => {
    const donos = [...new Set(r.p.map((p) => terras.quem(...p, 3)).filter((d) => d > 0 && d !== id))]
    return donos.length > 1 ? donos : []
  }))
  const soltas = [...ficaramSoltas].filter((d) => !ligadas.has(d) && terras.ilhas.size > 2).length
  const { saiu } = comparar(estado, pronto.estado)
  return { estado: pronto.estado, saiu, nasceu: [], avisos: pronto.avisos, nota: `Ilha apagada.${soltas ? ` ${soltas === 1 ? 'Uma ilha ficou' : `${soltas} ilhas ficaram`} sem ligação: puxe uma rua até ${soltas === 1 ? 'ela' : 'elas'}.` : ''}` }
}

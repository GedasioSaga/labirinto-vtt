/**
 * AS OBRAS GRANDES da cidade (barragem, porto fechado, cidadela...): que escolhas cada uma tem, como entram na cidade que já
 * está de pé e como saem dela. No estado mora só isto: `estado.grandes = { quais, postas, tirou, semAgua? }`, com o que ele
 * escolheu, onde cada obra ficou e as casas que abriram espaço. Trocar uma escolha desfaz tudo e refaz com o valor novo;
 * tirar a última devolve a cidade de antes. Cidade sem obra grande não tem o campo, e sai como sempre.
 */
import { aguaNoPonto, campoDoEstado, molhaACasa } from '../agua.js'
import { N, abrirEspaco, cantosDaCasa, lugarDaCasa } from '../cidade.js'
import { ondeComeca } from '../chao/escolhasDoChao.js'
import { caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, retangulosSeTocam, sorte } from '../contas.js'
import { acomodarNaAgua } from '../gestosDaAgua.js'
import { linhaDaRua } from '../ruas.js'
import * as bacia from './bacia.js'
import * as barragem from './barragem.js'
import { ESCOLHAS_DAS_VILAS, ESCOLHAS_DO_MANGUE, ESCOLHAS_DOS_CANAIS, assentarCanais, assentarMangue, assentarVilas, enfeitesDoMangue, enfeitesDosCanais, pecasDasVilas, pecasDoMangue, pecasDosCanais } from './canais.js'
import { solidosDasMuralhas } from './armas.js'
import * as cidadela from './cidadela.js'
import * as defesa from './defesa.js'
import * as porto from './portoFechado.js'

/** Em que cidades elas cabem; o nível da água vale também no arquipélago. */
export const COM_GRANDES = ['murada', 'costeira', 'imperio']
export const COM_NIVEL = [...COM_GRANDES, 'arquipelago']
export const GRANDES = {
  barragem: { nome: 'Barragem', escolhas: barragem.ESCOLHAS_DA_BARRAGEM, assentar: barragem.assentar, pecas: barragem.pecas, sem: 'Não achei lugar para a barragem: ela precisa de um rio com espaço dos dois lados.' },
  porto: { nome: 'Porto fechado', escolhas: porto.ESCOLHAS_DO_PORTO, assentar: porto.assentar, pecas: porto.pecas, enfeites: porto.enfeites, sem: 'Não achei lugar para o porto fechado: ele precisa de mar ou lago aberto na frente da cidade.' },
  bacia: { nome: 'Baía dentro da muralha', escolhas: bacia.ESCOLHAS_DA_BACIA, assentar: bacia.assentar, pecas: bacia.pecas, enfeites: bacia.enfeites, sem: 'Não achei lugar para a baía: ela precisa de uma muralha fechada com água perto.' },
  cidadela: { nome: 'Cidadela no morro', escolhas: cidadela.ESCOLHAS_DA_CIDADELA, assentar: cidadela.assentar, pecas: cidadela.pecas, enfeites: cidadela.enfeites, sem: 'Não achei lugar para o morro: tente um tamanho menor.' },
  canais: { nome: 'Canais nas ruas', escolhas: ESCOLHAS_DOS_CANAIS, assentar: assentarCanais, pecas: pecasDosCanais, enfeites: enfeitesDosCanais, sem: 'Não achei rua comprida o bastante para um canal.' },
  defesa: { nome: 'Segunda muralha', escolhas: defesa.ESCOLHAS_DA_DEFESA, assentar: defesa.assentar, pecas: defesa.pecas, sem: 'A segunda muralha precisa de uma primeira, fechada, e de espaço até a beira do mapa. A Muralha dupla cabe em mais cidades; os dentes e a estrela pedem um dos formatos.' },
  mangue: { nome: 'Mangue', escolhas: ESCOLHAS_DO_MANGUE, assentar: assentarMangue, pecas: pecasDoMangue, enfeites: enfeitesDoMangue, sem: 'O mangue precisa de mar ou rio do lado de fora da cidade.' },
  vilas: { nome: 'Vilas na estrada', escolhas: ESCOLHAS_DAS_VILAS, assentar: assentarVilas, pecas: pecasDasVilas, sem: 'Não achei estrada livre fora da cidade para as vilas.' },
}
const tipoDe = (estado) => estado.tipo || 'murada'

/** As casas que saíram e ainda cabem onde estavam voltam, na ordem de sempre. */
function devolver(estado, tirou, certas = []) {
  const campo = campoDoEstado(estado)
  const muros = estado.muralhas.map((m) => [m.fechada ? [...m.p, m.p[0]] : m.p, m.largura / 2])
  const ruas = [...estado.ruas.map((r) => [linhaDaRua(r), r.largura / 2]), ...muros]
  const jaTem = new Set(estado.casas.map((c) => c[N]))
  const cabem = tirou.filter((c) => {
    if (jaTem.has(c[N])) return false
    if (certas.includes(c[N])) return true
    const P = cantosDaCasa(c)
    const { x, y } = lugarDaCasa(c)
    if (campo && [...P, [x, y]].some((p) => molhaACasa(campo, ...p, 0.4))) return false
    if (estado.casas.some((v) => Math.abs(v[1] - x) < 16 && Math.abs(v[2] - y) < 16 && retangulosSeTocam(P, cantosDaCasa(v), -0.05))) return false
    return !ruas.some(([p, r]) => {
      const caixa = caixaDosPontos(p, r + 10)
      return x > caixa[0] && y > caixa[1] && x < caixa[2] && y < caixa[3] && p.some((b, i) => i && distanciaDoRetangulo(P, p[i - 1], b) < r * 0.8)
    })
  })
  return cabem.length ? { ...estado, casas: [...estado.casas, ...cabem].sort((a, b) => a[N] - b[N]) } : estado
}

/** A cidade sem nenhuma obra grande. */
function semGrandes(estado) {
  if (!estado.grandes) return estado
  const { grandes, ...resto } = estado
  let base = resto
  if (base.agua) {
    const formas = base.agua.formas.filter((f) => !f.obra)
    if (grandes.semAgua && !formas.length) {
      const { agua: _agua, ...seca } = base
      base = seca
    } else if (formas.length < base.agua.formas.length) base = { ...base, agua: { ...base.agua, formas } }
  }
  for (const [quais, eram] of Object.entries(grandes.eram || {})) base = { ...base, [quais]: comoEram(base[quais], eram) }
  if (base.muralhas.some((m) => m.obra)) base = { ...base, muralhas: base.muralhas.filter((m) => !m.obra) }
  return devolver(base, grandes.tirou, grandes.certas)
}

/** Põe na cidade as obras de `quais`; devolve `{ estado, avisos }`. */
export function comGrandes(estado, quais) {
  let e = semGrandes(estado)
  const nomes = Object.keys(GRANDES).filter((k) => quais && quais[k])
  if (!nomes.length || !COM_GRANDES.includes(tipoDe(e))) return { estado: e, avisos: [] }
  const semAgua = !e.agua
  const base = e
  const [tirou, avisos, postas] = [[], [], {}]
  for (const qual of nomes) {
    const r = GRANDES[qual].assentar(e, quais[qual])
    if (!r) {
      avisos.push(GRANDES[qual].sem)
      continue
    }
    postas[qual] = r.posta
    if (r.tiraRuas && r.tiraRuas.length) {
      e = { ...e, ruas: e.ruas.filter((rua) => !r.tiraRuas.includes(rua.id)) }
    }
    if (r.muralhas) e = { ...e, muralhas: [...e.muralhas, ...r.muralhas.map((m, k) => ({ ...m, id: e.proximo + k, obra: qual }))], proximo: e.proximo + r.muralhas.length }
    if (r.formas && r.formas.length) {
      const agua = e.agua || { base: 'terra', cor: 'rio', ondas: 0.6, formas: [] }
      const novas = r.formas.map((f, k) => ({ ...f, id: e.proximo + k, obra: qual }))
      const antes = e
      const molhada = { ...e, agua: { ...agua, formas: [...agua.formas, ...novas] }, proximo: e.proximo + novas.length }
      const caixa = caixaDosPontos(novas.flatMap((f) => f.p), 14)
      const m = acomodarNaAgua(molhada, antes, caixa)
      const molhadas = new Set(m.estado.casas.filter((c) => c[1] > caixa[0] && c[1] < caixa[2] && c[2] > caixa[1] && c[2] < caixa[3] && naAgua(m.estado.agua, c)))
      tirou.push(...m.saiu, ...molhadas)
      e = molhadas.size ? { ...m.estado, casas: m.estado.casas.filter((c) => !molhadas.has(c)) } : m.estado
    }
    for (const chao of r.chao || []) {
      const caixa = caixaDosPontos(chao, 12)
      const sai = new Set(e.casas.filter((c) => c[1] > caixa[0] && c[1] < caixa[2] && c[2] > caixa[1] && c[2] < caixa[3] && noChao(chao, c)))
      tirou.push(...sai)
      if (sai.size) e = { ...e, casas: e.casas.filter((c) => !sai.has(c)) }
    }
    for (const [linha, margem] of r.linhas || []) {
      const espaco = abrirEspaco(e, linha, margem)
      tirou.push(...espaco.saiu)
      e = { ...e, casas: espaco.casas }
    }
  }
  if (!Object.keys(postas).length) return { estado: devolver(e, tirou), avisos }
  // A casa que já nasceu rente à água ou à rua não passaria na conferência da volta: o número dela fica anotado.
  const foram = new Set(tirou.map((c) => c[N]))
  const voltam = new Set(devolver({ ...base, casas: base.casas.filter((c) => !foram.has(c[N])) }, tirou).casas.map((c) => c[N]))
  const certas = [...foram].filter((n) => !voltam.has(n))
  const ficaram = Object.fromEntries(Object.keys(postas).map((k) => [k, quais[k]]))
  return { estado: { ...e, grandes: { quais: ficaram, postas, tirou, ...(certas.length ? { certas } : null), ...oQueEra(base, e), ...(semAgua ? { semAgua } : null) } }, avisos }
}
/** As ruas, praças e muralhas que a água nova recortou ou tirou, como eram antes e em que lugar da lista: `{ eram? }`. */
function oQueEra(antes, depois) {
  const eram = Object.fromEntries(['ruas', 'pracas', 'muralhas'].flatMap((quais) => {
    const agora = new Map(depois[quais].map((v) => [v.id, v]))
    const outras = antes[quais].flatMap((v, k) => (agora.get(v.id) === v ? [] : [[k, v]]))
    return outras.length ? [[quais, outras]] : []
  }))
  return Object.keys(eram).length ? { eram } : null
}
function comoEram(lista, eram) {
  const volta = lista.filter((v) => !eram.some(([, r]) => r.id === v.id))
  for (const [k, r] of eram) volta.splice(k, 0, r)
  return volta
}

/** Alguma beira da casa molha? */
function naAgua(agua, casa) {
  const P = cantosDaCasa(casa)
  return P.some((a, i) => [0, 0.25, 0.5, 0.75].some((t) => aguaNoPonto(agua, a[0] + (P[(i + 1) % 4][0] - a[0]) * t, a[1] + (P[(i + 1) % 4][1] - a[1]) * t)))
}
/** A casa pisa neste contorno? */
function noChao(chao, casa) {
  const P = cantosDaCasa(casa)
  if (P.some((p) => dentroDoContorno(chao, ...p)) || chao.some((p) => dentroDoContorno(P, ...p))) return true
  return chao.some((b, i) => distanciaDoRetangulo(P, chao[(i + chao.length - 1) % chao.length], b) < 0.3)
}

const pecasFeitas = new WeakMap()
/** Os sólidos de todas as obras e do alto das muralhas, de baixo para cima; os mesmos objetos enquanto nada mudar. */
export const solidosDoEstado = (estado) => [...solidosDasObras(estado), ...solidosDasMuralhas(estado)]
function solidosDasObras(estado) {
  if (!estado.grandes) return []
  let feitas = pecasFeitas.get(estado.grandes)
  if (!feitas) {
    const { quais, postas } = estado.grandes
    pecasFeitas.set(estado.grandes, (feitas = Object.keys(postas).flatMap((k) => GRANDES[k].pecas({ ...quais[k], posta: postas[k] }))))
  }
  return feitas
}

/** Os enfeites da cidade com os das obras: o barco de antes que ficou debaixo de uma doca sai, e o novo não encosta em nenhum. */
export function comEnfeitesDasGrandes(estado, deAntes, viradaPara, copa) {
  const novos = enfeitesDasGrandes(estado, viradaPara, copa)
  const { porto } = estado.grandes.postas
  const ehBarco = (v) => v.tipo === 'objeto' && NOMES_DE_BARCO.test(v.peca)
  const docas = porto ? porto.docas.map(([x, y, a]) => [x - Math.cos(porto.g) * a * 0.5, y - Math.sin(porto.g) * a * 0.5, x + Math.cos(porto.g) * a * 0.5, y + Math.sin(porto.g) * a * 0.5]) : []
  // No cais de laje e no pátio dos armazéns não fica árvore nem canteiro.
  const lajes = porto ? [...porto.dentes.map(([x, y, a, b]) => [x, y, a, b, porto.g]), ...porto.armazens.map(([x, y, longo, deQuina]) => [x, y, longo, 9, porto.g + (deQuina ? 0 : Math.PI / 2)])] : []
  const naLaje = (v) => lajes.some(([x, y, a, b, g]) => {
    const [c, s] = [Math.cos(g), Math.sin(g)]
    return Math.abs((v.x - x) * c + (v.y - y) * s) < a / 2 + 1 && Math.abs((v.y - y) * c - (v.x - x) * s) < b / 2 + 1
  })
  const ficam = porto ? deAntes.filter((v) => (ehBarco(v) ? !docas.some((d) => distanciaAoTrecho(v.x, v.y, ...d) < 3.2) : !naLaje(v))) : deAntes
  const barcos = ficam.filter(ehBarco)
  return [...ficam, ...novos.filter((v) => !ehBarco(v) || !barcos.some((b) => comprimento(b.x - v.x, b.y - v.y) < 6))]
}
const NOMES_DE_BARCO = /^(navio|pesqueiro|veleiro|cargueiro|velaAberta|balsa|bote)/
/** Os barcos e as árvores que vêm com as obras, no molde dos enfeites do quintal. */
function enfeitesDasGrandes(estado, viradaPara, copa) {
  const { quais, postas } = estado.grandes
  return Object.keys(postas).flatMap((k) => (GRANDES[k].enfeites ? GRANDES[k].enfeites({ ...quais[k], posta: postas[k] }, viradaPara, copa) : []))
}

/** O navio que passa não atravessa o molhe: a rota que encosta em um some. */
export function rotasLivres(estado, rotas) {
  const porto = estado.grandes && estado.grandes.postas.porto
  if (!porto) return rotas
  return rotas.filter((r) => !porto.bracos.some((p) => p.some((b, i) => i && r.linha.some((q) => distanciaAoTrecho(...q, ...p[i - 1], ...b) < 9))))
}

/** O nível da água e o rio baixo da barragem, para a cena; `null` quando a água é a de sempre. */
export function nivelDoEstado(estado) {
  const n = COM_NIVEL.includes(tipoDe(estado)) ? estado.nivel || 0 : 0
  const { quais, postas } = estado.grandes || {}
  const baixos = postas && postas.barragem ? barragem.rioBaixo({ ...quais.barragem, posta: postas.barragem }) : []
  if (!n && !baixos.length) return null
  const morros = [...(estado.marcos || []).filter((m) => m.tipo === 'castelo').map((m) => [m.x, m.y, 18 * (m.tam || 1)]), ...(postas && postas.cidadela ? [[postas.cidadela.x, postas.cidadela.y, postas.cidadela.r]] : []), ...(n > 0 ? morrosDoCampo(estado) : [])]
  return { n, semente: ondeComeca(estado.semente), ...(baixos.length ? { baixos, muro: [postas.barragem.x, postas.barragem.y, Math.cos(postas.barragem.g), Math.sin(postas.barragem.g)].map((v) => Math.round(v * 100) / 100) } : null), ...(n > 0 && morros.length ? { morros } : null) }
}

/** Dois morros em terra seca, pela semente: numa cidade pequena o relevo sorteado pode não ter nenhum, e a inundação cobriria tudo. */
function morrosDoCampo({ semente, largura: L, altura: A, agua }) {
  const achados = []
  for (let k = 0; k < 24 && achados.length < 2; k += 1) {
    const [x, y] = [L * (0.06 + sorte(semente, 830 + k) * 0.88), A * (0.06 + sorte(semente, 860 + k) * 0.88)].map(curto)
    const seco = !agua || [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([u, v]) => !aguaNoPonto(agua, x + u, y + v))
    if (seco && achados.every(([a, b]) => comprimento(a - x, b - y) > 40)) achados.push([x, y, 10 + Math.round(sorte(semente, 890 + k) * 6), 1])
  }
  return achados
}

/** O que a cena ganha com as obras e com o nível: nada, quando não há nenhum dos dois. */
export function grandesDaCena(estado) {
  const solidos = solidosDoEstado(estado)
  const nivel = nivelDoEstado(estado)
  return { ...(solidos.length ? { solidos } : null), ...(nivel ? { nivel } : null) }
}

/** A obra que está debaixo do ponto, para o clique: `{ tipo: 'grande', id }`. */
export function contornoDaGrande(estado, id) {
  const posta = estado.grandes?.postas[id]
  if (!posta || (id !== 'barragem' && !posta.r)) return null
  const [c, s] = [Math.cos(posta.g || 0), Math.sin(posta.g || 0)]
  if (id === 'barragem') return [[-7, -1], [7, -1], [7, 1], [-7, 1]].map(([u, lado]) => [posta.x + u * c - lado * (posta.larga / 2 + 4) * s, posta.y + u * s + lado * (posta.larga / 2 + 4) * c])
  return Array.from({ length: 48 }, (_, k) => [posta.x + Math.cos((k / 24) * Math.PI) * posta.r, posta.y + Math.sin((k / 24) * Math.PI) * posta.r])
}

export function grandeNoPonto(estado, x, y) {
  if (!estado.grandes) return null
  for (const [id, posta] of Object.entries(estado.grandes.postas)) {
    const [c, s] = [Math.cos(posta.g || 0), Math.sin(posta.g || 0)]
    const [dx, dy] = [x - posta.x, y - posta.y]
    if (id === 'barragem' ? Math.abs(dx * c + dy * s) < 7 && Math.abs(dy * c - dx * s) < posta.larga / 2 + 4 : comprimento(dx, dy) < posta.r) return { tipo: 'grande', id }
  }
  return null
}

// Um pedaço das 200 sementes do teste, num Worker: em fila seriam vários minutos.
import { parentPort, workerData } from 'node:worker_threads'
import { cenaDoMestre } from './fonte/cena.js'
import { conferir, lugarDaCasa } from './fonte/cidade.js'
import { sorte } from './fonte/contas.js'
import { porAgua, porBairroOuIlha, porCais, porRuaNaAgua } from './fonte/gestosDaAgua.js'
import { portoDoEstado } from './fonte/porto.js'
import { partesDaRua } from './fonte/ruas.js'
import { tipoPeloId } from './fonte/tipos.js'

const { tipo, de, ate, cheias } = workerData
const { pronta, grande } = tipoPeloId(tipo)

/** Depois da cidade pronta, quatro gestos do mestre na água dela: mar por cima, rua que atravessa, ilha nova e cais. */
function mexer(estado, s) {
  const q = (k) => sorte(s, 900, k)
  const lugar = (k) => [15 + q(k) * (estado.largura - 30), 15 + q(k + 1) * (estado.altura - 30)]
  let e = porAgua(estado, [lugar(1), lugar(3)], { faz: s % 3 ? 'agua' : 'terra', tamanho: 6 + q(5) * 22, beira: s % 2 ? 'praia' : 'falesia' }).estado
  e = porRuaNaAgua(e, [lugar(6), lugar(8)], { largura: 3 }).estado
  const [x, y] = lugar(10)
  const antes = e
  const ilha = porBairroOuIlha(e, Array.from({ length: 12 }, (_, k) => [x + Math.cos((k / 12) * Math.PI * 2) * 14, y + Math.sin((k / 12) * Math.PI * 2) * 12]), { semente: s })
  e = ilha.estado
  // A frase conta o que nasceu de verdade: píer só se ele está lá.
  const nasceuPier = e.ruas.some((r) => r.feitio === 'pier' && !antes.ruas.includes(r))
  if (ilha.nota && /casas? e um píer/.test(ilha.nota) !== nasceuPier) throw new Error(`semente ${s}: a página diz "${ilha.nota}" e o píer ${nasceuPier ? 'nasceu' : 'não nasceu'}`)
  if (ilha.nota) ilhas.push(nasceuPier)
  return porCais(e, [lugar(12), lugar(14)], { feitio: ['cais', 'pier', 'quebramar'][s % 3] }).estado
}

/** Mar por cima da praça, em duas pinceladas, e depois por cima da muralha inteira: é o que mais tira coisa do lugar. */
function afogar(estado, s) {
  const { p } = estado.pracas[0]
  const [x, y] = [0, 1].map((k) => p.reduce((soma, v) => soma + v[k], 0) / p.length)
  const a = sorte(s, 901) * Math.PI * 2
  const lado = [x + Math.cos(a) * 12, y + Math.sin(a) * 12]
  const meia = porAgua(estado, [lado, [lado[0] - Math.sin(a) * 9, lado[1] + Math.cos(a) * 9]], { tamanho: 14 }).estado
  const toda = porAgua(meia, [[x - 9, y], [x + 9, y]], { tamanho: 20 }).estado
  const muro = estado.muralhas[0].p
  const semMuro = porAgua(toda, muro.map(([u, v]) => [x + (u - x) * 1.25, y + (v - y) * 1.25]), { jeito: 'contorno' }).estado
  for (const e of [meia, toda, semMuro]) cenaDoMestre(e)
  return [meia, toda, semMuro]
}

/** O que o dono pediu para cada cidade e esta não tem. */
function oQueFalta(estado) {
  const { enfeites } = portoDoEstado(estado)
  const partes = estado.ruas.map((r) => partesDaRua(estado, r))
  const peca = (nome) => enfeites.some((e) => e.peca.startsWith(nome))
  const travessia = (qual) => partes.some((p) => p.travessias.some((t) => t.tipo === qual))
  const tem = {
    guindaste: peca('guindaste'), 'mercado de peixe': peca('banca'), 'dois armazéns': estado.casas.filter((c) => lugarDaCasa(c).modelo >= 12).length >= 2,
    farol: estado.marcos.some((m) => m.tipo === 'farol'), 'quebra-mar': partes.some((p) => p.obras.some((o) => o.tipo === 'quebramar')), muralha: estado.muralhas.length > 0,
    ...(tipo === 'arquipelago' ? { 'ponte de madeira': travessia('madeira'), 'ponte de pedra': travessia('pedra'), 'ponte com casas': travessia('casas'), balsa: travessia('balsa') } : null),
  }
  return Object.keys(tem).filter((k) => !tem[k]).join(', ')
}

const ilhas = []
for (let s = de; s <= ate; s += 1) {
  const cidade = pronta(s)
  const [meia, toda, semMuro] = afogar(cidade, s).map(conferir)
  parentPort.postMessage({ s, falta: oQueFalta(cidade), pronta: conferir(cidade), mexida: conferir(mexer(cidade, s)), meia, toda, semMuro })
}
parentPort.postMessage({ ilhas })
for (const casas of cheias) {
  let estado = null
  for (const passo of grande(casas, casas)) ({ estado } = passo)
  parentPort.postMessage({ pedidas: casas, feitas: estado.casas.length, lado: estado.largura, cheia: conferir(estado) })
}

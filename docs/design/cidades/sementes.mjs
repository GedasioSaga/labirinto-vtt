// Um pedaço das 200 sementes do teste, num Worker: em fila seriam vários minutos.
import { parentPort, workerData } from 'node:worker_threads'
import { conferir } from './fonte/cidade.js'
import { sorte } from './fonte/contas.js'
import { porAgua, porBairroOuIlha, porCais, porRuaNaAgua } from './fonte/gestosDaAgua.js'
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
  e = porBairroOuIlha(e, Array.from({ length: 12 }, (_, k) => [x + Math.cos((k / 12) * Math.PI * 2) * 14, y + Math.sin((k / 12) * Math.PI * 2) * 12]), { semente: s }).estado
  return porCais(e, [lugar(12), lugar(14)], { feitio: ['cais', 'pier', 'quebramar'][s % 3] }).estado
}

for (let s = de; s <= ate; s += 1) {
  const cidade = pronta(s)
  parentPort.postMessage({ s, pronta: conferir(cidade), mexida: conferir(mexer(cidade, s)) })
}
for (const casas of cheias) {
  let estado = null
  for (const passo of grande(casas, casas)) ({ estado } = passo)
  parentPort.postMessage({ pedidas: casas, feitas: estado.casas.length, lado: estado.largura, cheia: conferir(estado) })
}

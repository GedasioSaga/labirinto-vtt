/**
 * O MOTOR: o pintor atrás de mensagens. Roda num Worker criado de Blob (abre por dois cliques, sem servidor) e, se o
 * navegador não deixar criar um, na própria página, um azulejo por quadro (ver `azulejos.js`).
 */
import { criarPintor } from './pintor.js'

let pintor = null
let versao = 0

self.onmessage = async ({ data }) => {
  if (data.tipo === 'pecas') {
    pintor = criarPintor(data.pecas)
    return
  }
  if (data.tipo === 'cena') {
    versao = data.versao
    pintor.trocarCena(data.cena, data.caixas)
    return
  }
  const pintada = versao
  const prontas = data.tipo === 'ponte' ? [pintor.pintarPonte(data.ponte, data.nivel, data.vista)] : pintor.pintarAzulejo(data.vista, data.nivel, data.i, data.j)
  const partes = await Promise.all(prontas.map(async ({ px, ...resto }) => ({ ...resto, imagem: await createImageBitmap(new ImageData(px, resto.L, resto.A)) })))
  self.postMessage({ chave: data.chave, versao: pintada, partes }, partes.map((p) => p.imagem))
}

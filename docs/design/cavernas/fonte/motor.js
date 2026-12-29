/**
 * O MOTOR: o pintor atrás de mensagens. Roda num Worker criado de Blob (abre por dois cliques, sem servidor) e,
 * se o navegador não deixar criar um, na própria página, um azulejo por quadro (ver `azulejos.js`).
 */
import { LADO_DO_AZULEJO } from './cena.js'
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
    pintor.trocarCena(data.cena, data.mudou)
    return
  }
  const pintada = versao
  const pixels = pintor.pintarAzulejo(data.nivel, data.i, data.j)
  const imagem = await createImageBitmap(new ImageData(pixels, LADO_DO_AZULEJO, LADO_DO_AZULEJO))
  self.postMessage({ chave: data.chave, versao: pintada, imagem }, [imagem])
}

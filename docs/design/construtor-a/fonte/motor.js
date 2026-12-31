/**
 * O MOTOR: o pintor atrás de mensagens. Roda num Worker criado de Blob (abre por dois cliques, sem servidor) e, se o
 * navegador não deixar criar um, na própria página, um azulejo por quadro (ver `tela/azulejos.js`).
 */
import { LADO_DO_AZULEJO } from '../../cidades/fonte/cena.js'
import { criarPintor } from './pintura/pintor.js'

let pintor = null
let versao = 0
/** As imagens chegam uma a uma, antes das plantas das casas. */
const imagens = { objetos: [], ladrilhos: [] }

self.onmessage = ({ data }) => {
  if (data.tipo === 'imagem') imagens[data.grupo].push(data.imagem)
  else if (data.tipo === 'plantas') pintor = criarPintor({ plantas: data.plantas, ...imagens })
  else if (data.tipo === 'mudar') {
    versao = data.versao
    pintor.mudar(data)
  } else pintar(data)
}

/** Responde sempre: o pintor que parasse num azulejo ruim deixaria o mapa sem repintar para sempre. */
async function pintar({ chave, nivel, i, j }) {
  const pintada = versao
  try {
    const pixels = pintor.pintarAzulejo(nivel, i, j)
    const imagem = await createImageBitmap(new ImageData(pixels, LADO_DO_AZULEJO, LADO_DO_AZULEJO))
    self.postMessage({ chave, versao: pintada, imagem }, [imagem])
  } catch (erro) {
    self.postMessage({ chave, versao: pintada, erro: String(erro.stack) })
  }
}

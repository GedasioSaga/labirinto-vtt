/** O MOTOR: o pintor da mesa atrás de mensagens. Roda num Worker criado de Blob; sem Worker, na própria página. */
import { LADO_DO_AZULEJO } from '../../cidades/fonte/cena.js'
import { criarPintor } from './pintorDaMesa.js'

let pintor = null
let versao = 0
let espera = null
/** As imagens chegam uma a uma, antes das plantas (ver `aprontar`, em `azulejos.js`). */
const imagens = { objetos: [], ladrilhos: [] }

self.onmessage = ({ data }) => {
  if (data.tipo === 'imagem') imagens[data.grupo].push(data.imagem)
  else if (data.tipo === 'plantas') pintor = criarPintor({ plantas: data.plantas, ...imagens })
  else if (data.tipo === 'cena') {
    pintor.trocarCena(data.delta)
    versao = data.versao
    if (espera) { const pedido = espera; espera = null; pintar(pedido) }
  } else if (!versao) espera = data
  else pintar(data)
}

/** Responde sempre: o pintor que parasse num azulejo ruim deixaria o mapa sem repintar para sempre. */
async function pintar(data) {
  const pintada = versao
  try {
    const imagem = await createImageBitmap(new ImageData(pintor.pintarAzulejo(data.nivel, data.i, data.j), LADO_DO_AZULEJO, LADO_DO_AZULEJO))
    const daNoite = pintor.luz()
    const luz = daNoite && await createImageBitmap(new ImageData(daNoite, Math.sqrt(daNoite.length / 4)))
    self.postMessage({ chave: data.chave, versao: pintada, imagem, mascara: null, luz }, [imagem, luz].filter(Boolean))
  } catch (erro) {
    self.postMessage({ chave: data.chave, versao: pintada, erro: String(erro.stack) })
  }
}

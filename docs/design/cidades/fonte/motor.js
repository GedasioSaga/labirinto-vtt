/**
 * O MOTOR: o pintor atrás de mensagens. Roda num Worker criado de Blob (abre por dois cliques, sem servidor) e,
 * se o navegador não deixar criar um, na própria página, um azulejo por quadro (ver `azulejos.js`).
 */
import { LADO_DO_AZULEJO } from './cena.js'
import { criarPintor } from './pintor.js'

let pintor = null
let versao = 0
/** O último campo da água e o do relevo: a cena que não mexeu neles vem sem eles. */
const campos = { agua: null, relevo: null }
/** O pedido que chegou antes da cena dele: a cena vem da conta, por outra porta. */
let espera = null
/** As imagens chegam uma a uma, antes das plantas (ver `aprontar`, em `azulejos.js`). */
const imagens = { objetos: [], ladrilhos: [] }

self.onmessage = ({ data }) => {
  if (data.tipo === 'imagem') imagens[data.grupo].push(data.imagem)
  else if (data.tipo === 'plantas') pintor = criarPintor({ plantas: data.plantas, ...imagens })
  else if (data.tipo === 'porta') data.porta.onmessage = self.onmessage
  else if (data.tipo === 'cena') {
    // Cena atrasada não volta atrás: pintaria a cidade do mestre na tela da jogadora.
    if (data.versao < versao) return
    versao = data.versao
    const { cena } = data
    for (const qual of ['agua', 'relevo']) if (cena && cena[qual]) campos[qual] = cena[qual].campo ||= campos[qual]
    try {
      if (cena) pintor.trocarCena(cena)
    } finally {
      if (espera && espera.versao <= versao) {
        const pedido = espera
        espera = null
        pintar(pedido)
      }
    }
  } else if (data.versao > versao) espera = data
  else pintar(data)
}

/** Responde sempre: o pintor que parasse num azulejo ruim deixaria o mapa sem repintar para sempre. */
async function pintar(data) {
  const pintada = versao
  try {
    await entregar(data, pintada)
  } catch (erro) {
    self.postMessage({ chave: data.chave, versao: pintada, erro: String(erro.stack) })
  }
}

async function entregar(data, pintada) {
  const pixels = pintor.pintarAzulejo(data.nivel, data.i, data.j)
  const cobre = pintor.mascara()
  const imagem = await createImageBitmap(new ImageData(pixels, LADO_DO_AZULEJO, LADO_DO_AZULEJO))
  const daNoite = pintor.luz()
  const mascara = cobre && await createImageBitmap(comoImagem(cobre))
  const luz = daNoite && await createImageBitmap(new ImageData(daNoite, Math.sqrt(daNoite.length / 4)))
  self.postMessage({ chave: data.chave, versao: pintada, imagem, mascara, luz }, [imagem, mascara, luz].filter(Boolean))
}

/** O que cobre a água, em transparência: a página recorta o véu das ondas com ela. */
function comoImagem(cobre) {
  const lado = Math.sqrt(cobre.length)
  const pixels = new Uint8ClampedArray(cobre.length * 4)
  for (let q = 0; q < cobre.length; q += 1) pixels[q * 4 + 3] = cobre[q]
  return new ImageData(pixels, lado, lado)
}

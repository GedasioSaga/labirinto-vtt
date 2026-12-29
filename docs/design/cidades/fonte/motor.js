/**
 * O MOTOR: o pintor atrás de mensagens. Roda num Worker criado de Blob (abre por dois cliques, sem servidor) e,
 * se o navegador não deixar criar um, na própria página, um azulejo por quadro (ver `azulejos.js`).
 */
import { LADO_DO_AZULEJO } from './cena.js'
import { criarPintor } from './pintor.js'

let pintor = null
let versao = 0
/** O pedido que chegou antes da cena dele: a cena vem da conta, por outra porta. */
let espera = null

self.onmessage = ({ data }) => {
  if (data.tipo === 'pecas') pintor = criarPintor(data.pecas)
  else if (data.tipo === 'porta') data.porta.onmessage = self.onmessage
  else if (data.tipo === 'cena') {
    // Cena atrasada não volta atrás: pintaria a cidade do mestre na tela da jogadora.
    if (data.versao < versao) return
    versao = data.versao
    if (data.cena) pintor.trocarCena(data.cena)
    if (espera && espera.versao <= versao) {
      const pedido = espera
      espera = null
      pintar(pedido)
    }
  } else if (data.versao > versao) espera = data
  else pintar(data)
}

async function pintar(data) {
  const pintada = versao
  const pixels = pintor.pintarAzulejo(data.nivel, data.i, data.j)
  const imagem = await createImageBitmap(new ImageData(pixels, LADO_DO_AZULEJO, LADO_DO_AZULEJO))
  self.postMessage({ chave: data.chave, versao: pintada, imagem }, [imagem])
}

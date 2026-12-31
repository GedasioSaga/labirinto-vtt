/**
 * O TRABALHADOR: roda fora da página para ela nunca travar. Um deles ergue o mundo e acha caminhos; os outros pintam os
 * azulejos. É o mesmo arquivo para todos; quem decide o papel é a mensagem.
 */
import { acharCaminho } from './conta/caminhos.js'
import { erguerMundo, lembrar, mundoDeAntes, vestirMundo } from './conta/mundo.js'
import { usarTela } from './pintor/cores.js'
import { criarPintor } from './pintor/pintor.js'

const pintor = criarPintor({ Caminho: Path2D }), erguidos = []
let cena = -1, atual = null, antes = { chave: '', mundo: null }
// Pintar na memória, e não na placa de vídeo: com vários trabalhadores a fila da placa enchia e a tela parava segundos ao aproximar.
usarTela((w, h) => { const t = new OffscreenCanvas(w, h); t.getContext('2d', { willReadFrequently: true }); return t })

/** Os últimos mundos ficam guardados: desfazer e refazer voltam na hora. */
function mundoPronto(receita) {
  const chave = JSON.stringify([receita.semente, receita.escolhas, receita.gestos]), i = erguidos.findIndex((e) => e.chave === chave), e = i >= 0 ? erguidos.splice(i, 1)[0] : { chave, mundo: erguerMundo(receita, receita.gestos.length ? doMundoLimpo(receita) : null) }
  // O mundo que acabou de nascer sem desenho já é o de antes do primeiro traço: guardá-lo poupa erguê-lo outra vez.
  if (i < 0 && !receita.gestos.length) antes = { chave: chaveLimpa(receita), mundo: lembrar(vestirMundo(e.mundo)) }
  erguidos.unshift(e)
  erguidos.length = Math.min(erguidos.length, 4)
  return vestirMundo(e.mundo, receita.ajustes)
}
/** O mundo sem desenho serve a todos os traços seguintes: só o primeiro deles paga a conta. */
const chaveLimpa = (receita) => JSON.stringify([receita.semente, receita.escolhas])
function doMundoLimpo(receita) { const chave = chaveLimpa(receita); if (antes.chave !== chave) antes = { chave, mundo: mundoDeAntes(receita) }; return antes.mundo }
const TAREFAS = {
  async letras({ letras }) { await Promise.all(Object.entries(letras).map(async ([nome, dados]) => { const f = new FontFace(nome, dados); await f.load(); self.fonts.add(f) })) },
  mundo({ receita }) { atual = mundoPronto(receita); return { mundo: atual } },
  caminho({ a, b, modos }) { return Object.fromEntries(modos.map((m) => [m, acharCaminho(atual, atual, a, b, m)])) },
  cena(c) { if (c.mundo) pintor.trocarMundo(c.mundo, c.soNomes); pintor.trocarEstilo(c.estilo, c.ligas, c.fotos); cena = c.cena },
  azulejo({ cena: qual, x, y, lado, nivel, escala }) { if (qual !== cena) return null; const b = pintor.pintar(x, y, lado, lado, nivel, escala).transferToImageBitmap(); return { imagem: b, leva: [b] } },
  pecas({ cena: qual, escala, noPapel }) { if (qual !== cena) return null; const b = pintor.folhaDasPecas(escala, noPapel).transferToImageBitmap(); return { imagem: b, leva: [b] } },
  /** Junta os azulejos da imagem grande e a grava aqui: na página, gravar o PNG segurava a tela por dois segundos. */
  async juntar({ largura, altura, partes }) {
    const t = new OffscreenCanvas(largura, altura), g = t.getContext('2d', { willReadFrequently: true })
    for (const p of partes) { g.drawImage(p.imagem, p.x, p.y); p.imagem.close() }
    return { arquivo: await t.convertToBlob({ type: 'image/png' }) }
  },
  rotulos({ cena: qual, nivel }) { return qual === cena ? { lista: pintor.rotulosDo(nivel) } : null },
}
self.onmessage = async ({ data }) => {
  try {
    const { leva = [], ...r } = (await TAREFAS[data.tarefa](data)) || { nada: true }
    self.postMessage({ id: data.id, ...r }, leva)
  } catch (e) { self.postMessage({ id: data.id, erro: String(e?.stack || e) }) }
}

/** A CONTA NO WORKER: nada do que demora numa cidade cheia (casas, quintais, cena, vista dela) roda na página. */
import { criarCorreio } from './conta.js'

let portas = []
const correio = criarCorreio({ aosPintores: (msg) => portas.forEach((p) => p.postMessage(msg)) })

self.onmessage = ({ data }) => {
  if (data.portas) portas = data.portas
  else self.postMessage(correio.atender(data))
}

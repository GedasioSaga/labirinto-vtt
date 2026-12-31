// O QUE O MESTRE ESCOLHEU. Cada pino guarda as escolhas dele; a página inteira lê daqui.
import { ESTILOS } from '../estilos/indice.js'
import { OPCOES_DE_FABRICA } from '../conta/encenar.js'

export const imagens = JSON.parse(document.getElementById('imagens').textContent)
/** Quem já viu: toca inteira de novo, a versão de um segundo, ou só a imagem parada. */
export const VOLTAS = [['curta', 'Versão de 1 s'], ['inteira', 'Toca inteira'], ['parada', 'Não toca']]

const fabrica = () => ({ animacao: null, duracaoS: null, forca: OPCOES_DE_FABRICA.forca, cor: null, letreiro: null, particulas: 1, camera: 'propria', volta: 'curta' })
const pino = (id, nome, linha, tipo, em, img = id) => ({ id, nome, linha, tipo, em, img, foto: null, ...fabrica() })
export const estado = {
  pinos: [
    pino('vale', 'Vila do Vale Alto', 'onde o rio faz a curva', 'cidade', [0.385, 0.42]), pino('gruta', 'Gruta do Eco', 'a água responde', 'caverna', [0.72, 0.29]), pino('bosque', 'Bosque da Clareira', 'ninguém corta lenha aqui', 'floresta', [0.77, 0.72]),
    pino('costa', 'Costa das Velas', '', 'mar', [0.2, 0.52]), pino('farol', 'O Farol Velho', 'última luz antes do mar', 'lembranca', [0.075, 0.76]), pino('sala', 'A Sala Esquecida', 'não está em mapa nenhum', 'sonho', [0.46, 0.8], null),
  ],
  atual: 'vale', vista: 'palco', som: true, volume: 0.8, calma: matchMedia('(prefers-reduced-motion: reduce)').matches, vistos: new Set(), mais: false,
}
export const pinoAtual = () => estado.pinos.find((p) => p.id === estado.atual)
export const pinoDe = (id) => estado.pinos.find((p) => p.id === id)
/** A animação é a do tipo do pino, até o mestre escolher outra. */
export const estiloDoPino = (p) => ESTILOS.find((e) => e.apelido === (p.animacao ?? p.tipo))
export const voltarAFabrica = (p) => Object.assign(p, fabrica())
export const opcoesDe = (p, { curta = false } = {}) => ({ nome: p.nome, linha: p.linha, duracaoS: p.duracaoS, forca: p.forca, cor: p.cor, letreiro: p.letreiro, particulas: p.particulas, camera: p.camera, curta, reduzirMovimento: estado.calma, volume: estado.som ? estado.volume : 0 })

const ouvintes = new Set()
export const ouvir = (fn) => ouvintes.add(fn)
/** `porQue`: 'pino' (trocou de pino), 'cena' (muda o que se vê), 'letra' (só o nome), 'tela' (vista, som), 'visto'. */
export const avisar = (porQue) => { for (const fn of ouvintes) fn(porQue) }

const fotos = new Map()
export function abrirFoto(url) {
  if (!fotos.has(url)) fotos.set(url, new Promise((segue, falha) => { const i = new Image(); i.onload = () => segue(i); i.onerror = () => falha(new Error('esta imagem não abriu')); i.src = url }))
  return fotos.get(url)
}
/** A imagem do pino: a que o mestre trouxe, a de prova, ou nenhuma. */
export const fotoDo = (p) => (p.foto ? Promise.resolve(p.foto) : p.img ? abrirFoto(imagens[p.img]) : Promise.resolve(null))

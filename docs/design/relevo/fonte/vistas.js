/**
 * OS TRÊS JEITOS DE VER o mesmo relevo. Toda conta entre mapa e tela passa por aqui: cursor, traço, ficha, etiqueta e
 * véu. A medida da tela é o quadrado (a câmera multiplica depois).
 *
 * pintado: visto de cima, a tela é o mapa. andares: visto de cima, cada altura um pouco maior que a de baixo, a partir
 * de um centro (a câmera, com a paralaxe ligada). inclinada: a altura sobe na tela.
 */
import { pisoDaPonte, quadradoDaPonte } from './passagens.js'

export const VISTAS = ['pintado', 'andares', 'inclinada']
/** Quanto cresce cada 1 de altura no jeito em andares. */
export const CRESCE = 0.012
/** Quanto sobe na tela cada 1 de altura na vista inclinada. */
export const SUBIDA = 0.75
/** Espaço por cima do mapa na vista inclinada: a montanha mais alta (20) sobe 15 quadrados. */
export const MARGEM_DE_CIMA = 15
const PASSO = 0.1

/** Quanto da névoa cobre uma fatia que está `fundo` abaixo do foco. Nunca cobre tudo: lá embaixo ainda há mapa. */
const cobertura = (nevoa, fundo) => 0.72 * nevoa ** 0.6 * (1 - Math.exp(-Math.max(0, fundo) / 7))

/**
 * A força do véu que passa entre a fatia `antes` e a fatia `z`. É a conta do que falta para a de baixo chegar à
 * cobertura dela, então o fundo fica igual com fatias finas (de perto) ou grossas (de longe).
 */
export function veuEntre(nevoa, foco, antes, z) {
  return 1 - (1 - cobertura(nevoa, foco - antes)) / (1 - cobertura(nevoa, foco - z))
}

/** `{ vista, cx, cy }`: o jeito e o centro da paralaxe. */
export function paraTela({ vista, cx = 0, cy = 0 }, x, y, z) {
  if (vista === 'inclinada') return [x, y - z * SUBIDA]
  if (vista === 'andares') return [cx + (x - cx) * (1 + CRESCE * z), cy + (y - cy) * (1 + CRESCE * z)]
  return [x, y]
}

/** O ponto do mapa que se vê num ponto da tela: `[x, y]`. `altura(x, y)` é a do chão. */
export function doMapa({ vista, cx = 0, cy = 0 }, sx, sy, altura) {
  if (vista === 'inclinada') {
    // Do que está mais à frente para trás: o primeiro chão que cobre este ponto da tela é o que se vê.
    for (let y = sy + 20 * SUBIDA; y > sy - 5 * SUBIDA; y -= PASSO) if (y - altura(sx, y) * SUBIDA <= sy) return [sx, y]
    return [sx, sy]
  }
  if (vista === 'andares') {
    for (let z = 20; z > -5; z -= 0.5) {
      const k = 1 + CRESCE * z
      const [x, y] = [cx + (sx - cx) / k, cy + (sy - cy) / k]
      if (altura(x, y) >= z - 0.01) return [x, y]
    }
    const k = 1 - CRESCE * 5
    return [cx + (sx - cx) / k, cy + (sy - cy) / k]
  }
  return [sx, sy]
}

/** Na vista inclinada, o `y` do mapa de cada linha da tela (de cima para baixo) numa coluna, com uma varrida só. */
export function colunaDoMapa(x, linhas, altura) {
  const o = new Array(linhas.length)
  let k = linhas.length - 1
  for (let y = linhas[k] + 20 * SUBIDA; k >= 0; y -= PASSO) {
    const sobe = y - altura(x, y) * SUBIDA
    while (k >= 0 && sobe <= linhas[k]) {
      o[k] = y
      k -= 1
    }
  }
  return o
}

/** O ponto do mapa de um plano na altura `z`: é a conta de quem puxa uma montanha que ainda não existe. */
export function doPlano({ vista, cx = 0, cy = 0 }, sx, sy, z) {
  if (vista === 'inclinada') return [sx, sy + z * SUBIDA]
  const k = vista === 'andares' ? 1 + CRESCE * z : 1
  return [cx + (sx - cx) / k, cy + (sy - cy) / k]
}

/** A ponte que passa num ponto da tela e o ponto dela que está ali: `{ ponte, x, y }`, ou `null`. */
export function ponteNaTela(proj, sx, sy, pontes) {
  for (const ponte of pontes) {
    let z = (ponte.za + ponte.zb) / 2
    let [x, y] = doPlano(proj, sx, sy, z)
    // A ponte de corda pode ligar alturas diferentes: a altura do piso no ponto acerta o ponto, e assim por diante.
    for (let k = 0; k < 3; k += 1) {
      z = pisoDaPonte(ponte, x, y, 3) ?? z
      ;[x, y] = doPlano(proj, sx, sy, z)
    }
    if (pisoDaPonte(ponte, x, y, 0.1) !== null) return { ponte, x, y }
  }
  return null
}

/**
 * Onde um clique cai: na ponte, se é ela que se vê ali, ou no chão. `{ x, y, piso }`, com `piso` = a altura da ponte ou
 * `null` no chão. Na vista inclinada a ponte aparece longe do chão que há embaixo dela, e os dois não podem se confundir.
 */
export function lugarTocado(proj, sx, sy, pontes, altura) {
  const achada = ponteNaTela(proj, sx, sy, pontes)
  if (achada) {
    const [x, y] = quadradoDaPonte(achada.ponte, achada.x, achada.y)
    const piso = pisoDaPonte(achada.ponte, x, y, 0.3)
    if (piso !== null && !tapado(proj, x, y, piso, altura)) return { x, y, piso }
  }
  const [x, y] = doMapa(proj, sx, sy, altura)
  return { x, y, piso: null }
}

/** Há montanha na frente deste ponto, na vista inclinada? É quando a ficha vira um anel fraco. */
export function tapado({ vista }, x, y, z, altura) {
  if (vista !== 'inclinada') return false
  const sy = y - z * SUBIDA
  for (let v = y + 0.6; v < sy + 20 * SUBIDA; v += 0.2) if (v - altura(x, v) * SUBIDA < sy - 0.35) return true
  return false
}

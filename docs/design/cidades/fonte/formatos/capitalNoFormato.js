/**
 * A CAPITAL DO IMPÉRIO num formato da cidade: o palácio no lugar do castelo, com a rua dele em volta e a avenida reta na
 * frente, os monumentos ao longo das ruas e os bairros por classe em vez de por cor.
 */
import { amostrar, comprimento, curto, sorte } from '../contas.js'
import { linhaDaRua } from '../ruas.js'
import { CLASSES, JEITO_DA_CLASSE, paletaDaClasse } from '../imperio/estilos.js'
import { GESTOS_DO_IMPERIO } from '../imperio/gestosDoImperio.js'
import { DE_FORA, MONUMENTOS, REPETEM, filaDosMonumentos } from '../imperio/monumentos.js'
import { LARGURA_DA_AVENIDA, PALACIO } from '../imperio/planoDaCapital.js'
import { lerCara } from './manchas.js'

const VOLTA = Math.PI * 2
/** Do palácio até a rua que dá a volta nele, e até onde as outras ruas chegam. */
const ATE_A_VOLTA = 2.6
export const ATE_O_FIM = 2.9
/** A que distância do palácio cada monumento quer ficar: 0 é na porta dele, 1 é no muro. */
const ONDE = { forum: 0.32, templo: 0.36, jardim: 0.42, biblioteca: 0.46, termas: 0.56, mercado: 0.62, arena: 0.68, circo: 0.7, quartel: 0.86 }
const [TENTATIVAS, LONGE_UM_DO_OUTRO] = [9, 74]

export function criarCapitalNoFormato({ E, plano, jeito, h, q, semente }) {
  const [x, y] = plano.nucleos[0].praca
  // A frente olha para onde a primeira avenida sai.
  const rumo = plano.rumoDoCastelo ?? plano.nucleos[0].traca.rumo ?? Math.floor(h(610) * 8) * (VOLTA / 8)
  const giro = Math.round((rumo - Math.PI / 2) * 1000) / 1000
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const { w, d } = PALACIO
  const em = (u, v) => [x + u * co - v * si, y + u * si + v * co]
  /** Quanto falta do ponto até a parede do palácio. */
  const longe = (px, py) => Math.max(Math.abs((px - x) * co + (py - y) * si) - w / 2, Math.abs((py - y) * co - (px - x) * si) - d / 2)
  return { palacio: { tipo: 'palacio', x, y, giro, w, d }, foraDele: (px, py) => longe(px, py) - ATE_O_FIM, volta: volta(), avenida, monumentos, classes, lote, deFora }

  function volta() {
    const [a, b] = [w / 2 + ATE_A_VOLTA, d / 2 + ATE_A_VOLTA]
    // A quina cortada um pouco só: com mais que isto a rua encostaria na quina do palácio.
    const c = 1.6
    return [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b]].map((p) => em(...p))
  }

  /** Da porta do palácio para fora, reta até a moldura. */
  function avenida(ate) {
    const largura = curto(LARGURA_DA_AVENIDA * 0.8)
    return { p: [em(0, d / 2 + largura / 2 + 0.3), em(0, ate)], rua: { largura, chao: 'lajotas', avenida: true, reta: true } }
  }

  /** Põe cada monumento na rua que ele quer; o que não cabe em lugar nenhum dá a vez a um que se repete. */
  function monumentos(e, { dentro, seco, naBorda }) {
    const quantos = jeito.monumentos ?? E.monumentos
    const fila = filaDosMonumentos({ ...E, monumentos: 99, canal: false })
    const naRua = e.ruas.flatMap((r) => amostrar(linhaDaRua(r), 24)).filter(([px, py]) => seco(px, py) > 22 && naBorda(px, py) > 26)
    const daCidade = naRua.filter(([px, py]) => dentro(px, py) > 22 && longe(px, py) > 16)
    const doCampo = naRua.filter(([px, py]) => dentro(px, py) < -26)
    const postos = []
    const semLugar = new Set()
    let repetidos = 0
    for (const [k, tipo] of fila.entries()) {
      if (e.monumentos.length >= quantos) break
      // O que já não achou lugar uma vez não acha depois, com a cidade mais cheia.
      if (tipo === 'palacio' || semLugar.has(tipo)) continue
      const nota = ([px, py]) => {
        const perto = postos.reduce((m, o) => Math.min(m, comprimento(o[0] - px, o[1] - py)), LONGE_UM_DO_OUTRO) / LONGE_UM_DO_OUTRO
        return Math.abs(comprimento(px - x, py - y) / plano.raio - (REPETEM.includes(tipo) && repetidos > REPETEM.length ? 0.6 : ONDE[tipo] ?? 0.6)) + sorte(semente, 421, k, Math.round(px), Math.round(py)) * 0.35 + (1 - perto) * 1.4
      }
      const lugares = (DE_FORA.includes(tipo) ? doCampo : daCidade).map((p) => ({ p, n: nota(p) })).sort((a, b) => a.n - b.n)
      if (REPETEM.includes(tipo)) repetidos += 1
      const tinha = e.monumentos.length
      for (const { p } of lugares.slice(0, TENTATIVAS)) {
        const r = GESTOS_DO_IMPERIO.porMonumento(e, tipo, ...p)
        if (r.estado === e) continue
        e = r.estado
        postos.push(p)
        break
      }
      if (e.monumentos.length === tinha) semLugar.add(tipo)
    }
    return e
  }

  /** Os nobres moram perto do palácio, os comerciantes na beira da água, o povo longe; um bairro é dos estrangeiros. */
  function classes(manchas, seco) {
    const ordem = [...manchas].sort((a, b) => comprimento(a.onde[0] - x, a.onde[1] - y) - comprimento(b.onde[0] - x, b.onde[1] - y))
    const estrangeira = manchas.length > 3 ? ordem[ordem.length - 1 - Math.floor(h(860) * 2)] : null
    manchas.forEach((m, k) => {
      const pedida = lerCara(jeito[`b${k + 1}`]).cor
      const lugar = ordem.indexOf(m) / Math.max(1, ordem.length - 1)
      const sorteada = m === estrangeira ? 'estrangeiros' : lugar < 0.24 ? 'nobres' : seco(...m.onde) < 60 && q(870 + k) > -0.2 ? 'comerciantes' : lugar < 0.66 ? 'artesaos' : 'povo'
      m.classe = CLASSES.some(([id]) => id === pedida) ? pedida : sorteada
      m.paleta = paletaDaClasse(E.estilo, m.classe)
    })
  }

  function lote({ classe, paleta, aperto }, k) {
    const pedido = lerCara(jeito[`b${k + 1}`]).aperto
    return { ...JEITO_DA_CLASSE[classe], paleta, classe, ...(pedido === 'x' ? null : { aperto }) }
  }

  /** As vilas, a favela e as aldeias: o povo, com o aperto de cada lugar. */
  function deFora(cara) {
    return { ...JEITO_DA_CLASSE.povo, aperto: cara.aperto, torto: cara.torto, classe: 'povo', paleta: paletaDaClasse(E.estilo, 'povo') }
  }
}

/** Quantos quadrados de chão um monumento toma das casas. */
export const CHAO_DO_MONUMENTO = Object.values(MONUMENTOS).reduce((s, m) => s + m.w * m.d, 0) / Object.keys(MONUMENTOS).length * 0.6
/** A roda em volta do palácio: a primeira rua passa por fora das quinas dele. */
export const RAIO_DO_PALACIO = curto(comprimento(PALACIO.w, PALACIO.d) / 2 + 4)

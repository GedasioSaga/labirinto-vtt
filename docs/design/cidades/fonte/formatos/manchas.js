/**
 * OS BAIRROS com cara própria: a cidade se reparte em manchas, e cada uma tem a cor de telhado, o aperto e o traçado dela.
 * O que o mestre escolheu para um bairro vale; o resto a semente sorteia, e "Sortear as caras" troca o sorteio.
 */
import { caixaDosPontos, comprimento } from '../contas.js'
import { CLASSES } from '../imperio/estilos.js'
import { emGrade, emRoda, espalhar } from './tracados.js'

const VOLTA = Math.PI * 2
export const CORES_DO_BAIRRO = ['vinho', 'ardosia', 'palha', 'musgo', 'barro']
export const TRACADOS_DO_BAIRRO = [['x', 'Do formato'], ['redondo', 'Redondo'], ['grade', 'Em grade'], ['torto', 'Torto']]
export const BAIRROS_DE_FABRICA = 5
const PASSO_DO_CHAO = 18

/** A cara de um bairro num texto curto, `vinho-80-grade`; `x` é o que ficou para o sorteio. No império a cor é a classe de quem mora ali. */
export const caraEmTexto = ({ cor = 'x', aperto = 'x', traca = 'x' }) => ([cor, aperto, traca].every((v) => v === 'x') ? undefined : `${cor}-${aperto}-${traca}`)
export function lerCara(texto) {
  const [cor, aperto, traca] = String(texto || 'x-x-x').split('-')
  const cara = { cor: CORES_DO_BAIRRO.includes(cor) || CLASSES.some(([id]) => id === cor) ? cor : 'x', aperto: aperto !== 'x' && Number(aperto) >= 0 && Number(aperto) <= 100 ? Number(aperto) : 'x', traca: TRACADOS_DO_BAIRRO.some(([v]) => v === traca) ? traca : 'x' }
  return cara
}

/** O que cada bairro `k` é antes de a cidade existir: o painel mostra isto. */
export function caraDoBairro(k, jeito, h) {
  const pedida = lerCara(jeito[`b${k + 1}`])
  const s = (jeito.caras || 0) * 31
  const traca = pedida.traca === 'x' ? (jeito.caras ? ['x', 'redondo', 'grade', 'torto'][Math.floor(h(840 + k + s) * 4)] : 'x') : pedida.traca
  return {
    paleta: !CORES_DO_BAIRRO.includes(pedida.cor) ? CORES_DO_BAIRRO[(k + Math.floor(h(800 + s) * 5)) % 5] : pedida.cor,
    aperto: pedida.aperto === 'x' ? 1 - h(830 + k + s) * 0.12 : pedida.aperto / 100,
    torto: 0.15 + h(810 + k + s) * 0.5,
    tamanho: 0.08 + h(820 + k + s) * 0.3,
    traca, pedida: pedida.cor !== 'x' || pedida.aperto !== 'x',
  }
}

const meioDe = (p) => {
  const c = caixaDosPontos(p)
  return [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]
}

/** As manchas da cidade, espalhadas; cada uma sabe quanto um ponto é dela (`regiao`, positivo dentro). */
export function manchasDaCidade(nucleos, { jeito, h, q, R, serve, L, A, quadra = 1 }) {
  const quantas = jeito.bairros ?? BAIRROS_DE_FABRICA
  const cabe = ([x, y]) => nucleos.some((n) => n.f(x, y) > 6) && serve(x, y)
  const lugares = nucleos.flatMap((n) => n.traca.celas.map(meioDe).filter(([x, y]) => n.f(x, y) > 6 && serve(x, y)))
  // Com muitos rios o meio das quadras cai na água: aí vale qualquer chão seco da cidade.
  if (lugares.length < quantas * 2) for (let y = PASSO_DO_CHAO / 2; y < A; y += PASSO_DO_CHAO) for (let x = PASSO_DO_CHAO / 2; x < L; x += PASSO_DO_CHAO) if (cabe([x, y])) lugares.push([x, y])
  const manchas = espalhar(lugares, quantas, () => true).map((onde, k) => ({ onde, ...caraDoBairro(k, jeito, h) }))
  manchas.forEach((m, k) => {
    m.regiao = (x, y) => {
      const d = comprimento(m.onde[0] - x, m.onde[1] - y)
      return manchas.reduce((menor, o) => (o === m ? menor : Math.min(menor, comprimento(o.onde[0] - x, o.onde[1] - y))), 999) / 2 - d / 2
    }
    if (m.traca === 'x') return
    const alcance = R * 0.9
    const meu = (v) => q(v + 400 + k * 53)
    m.ruas = m.traca === 'redondo'
      ? emRoda({ quadra, x: m.onde[0], y: m.onde[1], de: 13, ate: alcance, q: meu, angulos: Array.from({ length: 6 }, (_, i) => ((i + meu(i) * 0.4) / 6) * VOLTA), passo: 31 })
      : emGrade({ quadra, x: m.onde[0], y: m.onde[1], alcance, q: meu, giro: h(850 + k) * 1.5, torto: m.traca === 'torto' ? 1 : 0 })
  })
  return manchas
}

/** A mancha de um bairro: a de meio mais perto. */
export function manchaDoLote(manchas, p) {
  const [x, y] = meioDe(p)
  return manchas.reduce((m, v) => (comprimento(v.onde[0] - x, v.onde[1] - y) < comprimento(m.onde[0] - x, m.onde[1] - y) ? v : m))
}

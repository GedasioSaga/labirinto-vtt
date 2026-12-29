/**
 * OS MOINHOS: cada um é um marco no mapa, de pé num lugar alto e aberto perto do mar. Quantos são se conta neles mesmos:
 * apagar um pelo cartão e baixar o número no controle dão na mesma.
 */
import { comprimento, curto, pontoMaisPerto, sorte } from '../contas.js'
import { TAMANHO_DO_MARCO, X, Y, N, abrirEspaco, linhaDaRua, semMudar, tracosDaMuralha } from '../cidade.js'
import { aguaEm, campoDoEstado } from '../agua.js'
import { terrasDoEstado } from './terras.js'

/** Entre um e outro cabem as pás dos dois. */
const LONGE_DO_OUTRO = 21
/** Do mar ele fica perto o bastante para o vento, e longe da areia. */
const [PERTO_DO_MAR, LONGE_DO_MAR] = [-6.2, -17]

/** Quanto as pás giram, de 0 (paradas) a 1. */
export const VENTO_DE_FABRICA = 0.4
export const ventoDoEstado = (estado) => estado.jeito?.vento ?? VENTO_DE_FABRICA

export const contarMoinhos = (estado) => (estado.marcos || []).filter((m) => m.tipo === 'moinho').length

export function porMoinhoAqui(estado, x, y) {
  const raio = TAMANHO_DO_MARCO.moinho
  const { casas, saiu, presas } = abrirEspaco(estado, [[x, y], [x + 0.01, y]], raio)
  if (presas.length) return semMudar(estado, 'Há uma casa aberta aqui. Feche o telhado ou escolha outro lugar.')
  const marco = { id: estado.proximo, tipo: 'moinho', x: curto(x), y: curto(y) }
  return { estado: { ...estado, casas, marcos: [...(estado.marcos || []), marco], proximo: estado.proximo + 1 }, saiu: saiu.map((c) => c[N]), nasceu: [], avisos: [], id: marco.id }
}

/** Fica com `quantos`: os que faltam nascem um por ilha com casas, e os que sobram saem do último para o primeiro. */
export function mudarMoinhos(estado, quantos) {
  const ha = (estado.marcos || []).filter((m) => m.tipo === 'moinho')
  if (ha.length === quantos) return semMudar(estado)
  if (ha.length > quantos) {
    const saem = new Set(ha.slice(quantos))
    return { ...semMudar(estado), estado: { ...estado, marcos: estado.marcos.filter((m) => !saem.has(m)) } }
  }
  let e = estado
  const saiu = []
  const lugares = lugaresParaMoinho(estado)
  for (let k = ha.length; k < quantos; k += 1) {
    const lugar = lugares(e)
    if (!lugar) break
    const r = porMoinhoAqui(e, ...lugar)
    if (r.estado === e) break
    e = r.estado
    saiu.push(...r.saiu)
  }
  const postos = contarMoinhos(e)
  return { estado: e, saiu, nasceu: [], avisos: postos < quantos ? [`Só há lugar para ${postos === 1 ? '1 moinho' : `${postos} moinhos`} neste mapa.`] : [], nota: null }
}

/** Devolve quem acha o melhor lugar livre a cada pedido: longe das ruas e dos outros, com poucas casas no chão dele. */
function lugaresParaMoinho(estado) {
  const campo = campoDoEstado(estado)
  const raio = TAMANHO_DO_MARCO.moinho
  const terras = terrasDoEstado(estado)
  const linhas = [
    ...estado.ruas.filter((r) => r.feitio !== 'quebramar').map((r) => ({ p: linhaDaRua(r), folga: r.largura / 2 + raio + 0.2 })),
    ...estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m).map((p) => ({ p, folga: m.largura / 2 + raio + 0.4 }))),
    ...estado.pracas.map(({ p }) => ({ p: [...p, p[0]], folga: raio + 1 })),
  ].map((l) => ({ ...l, caixa: [Math.min(...l.p.map((v) => v[0])) - l.folga, Math.min(...l.p.map((v) => v[1])) - l.folga, Math.max(...l.p.map((v) => v[0])) + l.folga, Math.max(...l.p.map((v) => v[1])) + l.folga] }))
  const casasDaTerra = new Map()
  const dono = (x, y) => (terras ? terras.quem(x, y, 1) : -1)
  for (const c of estado.casas) casasDaTerra.set(dono(c[X], c[Y]), (casasDaTerra.get(dono(c[X], c[Y])) || 0) + 1)
  const candidatos = []
  for (let y = raio + 3; y < estado.altura - raio - 3; y += 2.5) {
    for (let x = raio + 3; x < estado.largura - raio - 3; x += 2.5) {
      const d = campo ? aguaEm(campo, x, y) : -10
      if (d > PERTO_DO_MAR) continue
      const terra = dono(x, y)
      const moradores = casasDaTerra.get(terra) || 0
      if (!moradores || linhas.some((l) => x > l.caixa[0] && x < l.caixa[2] && y > l.caixa[1] && y < l.caixa[3] && pontoMaisPerto(l.p, x, y).d < l.folga)) continue
      const tira = estado.casas.filter((c) => comprimento(c[X] - x, c[Y] - y) < raio + 2.6).length
      const perto = estado.casas.some((c) => comprimento(c[X] - x, c[Y] - y) < 26)
      candidatos.push({ x, y, terra, moradores, nota: tira * 1.1 + Math.max(0, LONGE_DO_MAR - d) * 0.22 + (perto ? 0 : 6) + sorte(estado.semente, 41, Math.round(x), Math.round(y)) * 2.4 })
    }
  }
  return (e) => {
    const postos = (e.marcos || []).filter((m) => m.tipo === 'moinho')
    const naTerra = (t) => postos.filter((m) => dono(m.x, m.y) === t).length
    let melhor = null
    for (const c of candidatos) {
      if ((e.marcos || []).some((m) => comprimento(m.x - c.x, m.y - c.y) < (m.tipo === 'moinho' ? LONGE_DO_OUTRO : raio + TAMANHO_DO_MARCO[m.tipo]))) continue
      // Primeiro um em cada ilha, da mais povoada para a menos; só depois o segundo.
      const nota = c.nota + naTerra(c.terra) * 40 - Math.min(12, c.moradores / 12)
      if (!melhor || nota < melhor.nota) melhor = { nota, lugar: [c.x, c.y] }
    }
    return melhor && melhor.lugar
  }
}

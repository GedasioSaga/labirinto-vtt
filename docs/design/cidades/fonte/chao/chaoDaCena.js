/** O CHÃO DA CIDADE dentro da cena: o que o pintor recebe, a planta que troca em cada chão e o que mudou de uma cena para a outra. */
import { curto, sorte } from '../contas.js'
import { plantaDoCampo } from '../terreno/campos.js'
import { plantaNaAreia } from '../terreno/vidaDoTerreno.js'
import { areaConhecida, areaDoEstado, areaMudada, chaoNoPonto } from './areaDaCidade.js'
import { CHAOS, chaoDe, materiaisDoChao, ondeComeca } from './escolhasDoChao.js'

export function soloDaCena(estado) {
  const chao = chaoDe(estado)
  return chao && { solo: { area: areaDoEstado(estado), chaos: materiaisDoChao(estado), onde: ondeComeca(estado.semente), ruas: chao.ruas } }
}

/** O que a jogadora recebe: o chão dos quadrados que ela já viu, e só os materiais que aparecem neles. */
export function soloConhecido(estado, pisado) {
  const feito = soloDaCena(estado)
  if (!feito) return null
  const { area, chaos, ...resto } = feito.solo
  const { abre, celas } = areaConhecida(area, pisado, estado.largura)
  const vistos = new Set(celas.filter((_v, i) => i % 4 === 2))
  return { solo: { ...resto, abre, celas, chaos: Object.fromEntries(Object.entries(chaos).filter(([n]) => vistos.has(Number(n)))) } }
}

const LADO = 12.8
/** As caixas em que o chão mudou; `null` quando é o mapa inteiro. */
export function soloMudado(a, b) {
  if (a === b || (!a && !b)) return []
  if (!a || !b || a.onde !== b.onde || a.ruas !== b.ruas || JSON.stringify(a.chaos) !== JSON.stringify(b.chaos)) return null
  return areaMudada(a.area, b.area, Math.round(LADO))
}

/** Onde nem a sebe nem a horta pegam. */
const SEM_VERDE = new Set(['areia', 'ferro', 'metal', 'neve', 'cinza'])
/** Quanto do verde da cidade fica em cada chão: na chapa de metal não nasce quintal inteiro. */
const SOBRA = { terra: 0.9, areia: 0.8, ferro: 0.75, pedra: 0.6, laje: 0.62, metal: 0.42, neve: 0.9, cinza: 0.6 }
const VERDE = /^(copa|moita|palmeira|pinheiro|acacia|arbusto|laranjeira)/

/**
 * A planta que nasce num ponto da cidade com outro chão: `[peça, tamanho]`, `null` se fica a de sempre, `false` se ali não
 * nasce nada. Fora da cidade devolve `undefined`: quem manda é o terreno em volta.
 */
export function plantador(estado) {
  const chao = chaoDe(estado)
  if (!chao) return () => undefined
  const area = areaDoEstado(estado)
  return (nome, x, y, tam, daRua) => {
    const n = chaoNoPonto(area, x, y)
    if (!n) return undefined
    const qual = CHAOS[n][0]
    if (qual === 'grama') return null
    const h = sorte(631, Math.round(x * 4), Math.round(y * 4))
    if (/^horta/.test(nome)) return SEM_VERDE.has(qual) ? false : null
    if (!VERDE.test(nome)) return null
    // A árvore da rua foi plantada ali de propósito: fica.
    if (!daRua && h > SOBRA[qual] * Math.min(1, chao.verde / 0.7) + Math.max(0, chao.verde - 0.7)) return false
    if (qual === 'areia') return plantaNaAreia(false, nome, x, y, tam, daRua)
    if (qual === 'ferro' || qual === 'metal') return plantaNaAreia(true, nome, x, y, tam, daRua)
    if (qual === 'neve') return plantaDoCampo({ qual: 'neve' }, nome, x, y, tam)
    if (qual === 'cinza') return /^moita/.test(nome) ? [`espinheiro${Math.floor(h * 97) % 2}`, curto(tam * 0.6)] : h < 0.5 ? ['acacia2', curto(Math.min(1, tam * 0.7))] : [`escoria${Math.floor(h * 97) % 2}`, curto(tam * 0.8)]
    if (qual === 'pedra' && /^moita/.test(nome) && h < 0.34) return [`pedra${Math.floor(h * 97) % 3}`, curto(tam * 0.7)]
    return null
  }
}
/** A sebe entre os lotes vira mureta onde não nasce verde. */
export function semSebe(estado, enfeites) {
  if (!chaoDe(estado)) return enfeites
  const area = areaDoEstado(estado)
  return enfeites.map((e) => (e.sebe && SEM_VERDE.has((CHAOS[chaoNoPonto(area, e.a[0], e.a[1])] || [])[0]) ? { ...e, sebe: false } : e))
}

/**
 * OS CAMPOS: a neve, a mata fechada, o pântano e a terra seca. São a mesma grama de sempre com outra roupa: o chão se
 * repinta por cima dela e as árvores trocam. O deserto e a areia de ferro, que têm dunas e coisas próprias, moram ao lado.
 */
import { DA_PEDRA, DO_METAL } from '../chao/escolhasDoChao.js'
import { curto, ruido, sorte } from '../contas.js'

const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'naHora', ...resto })

export const CAMPOS = [['neve', 'Neve'], ['mata', 'Mata fechada'], ['pantano', 'Pântano'], ['seca', 'Terra seca'], ['pedra', 'Pedra'], ['metal', 'Metal']]
export const ESCOLHAS_DOS_CAMPOS = {
  neve: [
    faixa('camada', 'Neve no chão', ['Falhada', 'Funda'], 0.7, { aVista: true }),
    faixa('telhados', 'Neve nos telhados', ['Nenhuma', 'Muita'], 0.5, { aVista: true }),
    faixa('mata', 'Pinheiros', ['Poucos', 'Muitos'], 0.5, { aVista: true }),
  ],
  mata: [
    faixa('mata', 'Árvores', ['Ralas', 'Fechadas'], 0.75, { aVista: true }),
    faixa('clareiras', 'Clareiras', ['Nenhuma', 'Muitas'], 0.35, { aVista: true }),
  ],
  pantano: [
    faixa('pocas', 'Poças', ['Poucas', 'Muitas'], 0.55, { aVista: true }),
    faixa('mata', 'Árvores', ['Poucas', 'Muitas'], 0.45, { aVista: true }),
    faixa('bruma', 'Bruma rente ao chão', ['Nenhuma', 'Densa'], 0.35),
  ],
  seca: [
    faixa('rachado', 'Chão rachado', ['Nenhum', 'Muito'], 0.55, { aVista: true }),
    faixa('mata', 'Árvores', ['Poucas', 'Muitas'], 0.35, { aVista: true }),
    faixa('capim', 'Capim', ['Nenhum', 'Muito'], 0.45),
  ],
  pedra: [
    ...DA_PEDRA,
    faixa('blocos', 'Blocos soltos', ['Nenhum', 'Muitos'], 0.5, { aVista: true }),
    faixa('mata', 'Árvores', ['Nenhuma', 'Muitas'], 0.3),
  ],
  metal: [
    ...DO_METAL,
    faixa('blocos', 'Destroços e engrenagens', ['Nenhum', 'Muitos'], 0.4),
    faixa('mata', 'Plantas de metal', ['Nenhuma', 'Muitas'], 0.35),
  ],
}
const DE_FABRICA = Object.fromEntries(Object.entries(ESCOLHAS_DOS_CAMPOS).map(([qual, itens]) => [qual, Object.fromEntries(itens.map((i) => [i.id, i.fabrica]))]))

/** O campo do estado com todos os valores, ou `null` na grama, no deserto e no ferro. */
export const campoDe = (estado) => (estado.terreno && DE_FABRICA[estado.terreno.qual] ? { ...DE_FABRICA[estado.terreno.qual], ...estado.terreno } : null)

/** O que o pintor precisa saber. Vai igual para a jogadora: nada aqui conta onde há coisa. */
export function campoDaCena(estado) {
  const campo = campoDe(estado)
  return campo && { ...campo, onde: Math.floor(sorte(estado.semente, 501) * 64) }
}

/** O bloco de pedra e o destroço dividem os lugares com a planta. */
const PESO_DO_BLOCO = 0.8
/** Quanta vontade o campo tem de árvore neste ponto fora da cidade: em manchas, com clareiras. */
export function vontadeDeMata({ qual, mata: pedida, clareiras = 0, blocos = 0 }, x, y, semente, tudo) {
  const mata = Math.min(1, pedida + blocos * PESO_DO_BLOCO)
  const mancha = ruido(x * 0.022 + (semente % 91), y * 0.022) + ruido(x * 0.07, y * 0.07 + (semente % 37)) * 0.45
  if (qual === 'mata') return mancha < clareiras * 0.9 - 0.62 ? tudo * 0.06 : tudo * (0.35 + mata * 0.65)
  return mancha > 0.42 - mata * 0.62 ? tudo * (0.25 + mata * 0.6) : tudo * 0.05 * mata
}

const DESTROCOS = ['sucata0', 'sucata90', 'placa0', 'placa90', 'chapa0', 'chapa90', 'engrenagem', 'escoria0', 'escoria1']
/** A planta que cresce aqui no lugar da de sempre: `[peça, tamanho]`, ou `null` se a de sempre fica. */
export function plantaDoCampo({ qual, mata = 0, blocos = 0 }, nome, x, y, tam) {
  const [h, k] = [sorte(561, Math.round(x * 4), Math.round(y * 4)), sorte(562, Math.round(x * 4), Math.round(y * 4))]
  const copa = /^(copa|palmeira)/.test(nome)
  const grande = /^copa[456]/.test(nome) ? 1.35 : 1
  if (qual === 'neve') {
    if (copa) return [`pinheiro${Math.floor(k * 4)}Nevado`, curto(Math.min(1.25, tam * grande))]
    return nome.startsWith('moita') ? [`arbusto${Math.floor(k * 2)}`, tam * 0.7] : null
  }
  if (qual === 'mata') return copa && h < 0.3 ? [`pinheiro${Math.floor(k * 4)}`, curto(Math.min(1.2, tam * grande))] : null
  if (qual === 'seca') {
    if (copa) return h < 0.55 ? ['acacia2', Math.min(1.1, tam * 0.78 * grande)] : [`acacia${Math.floor(k * 2)}`, Math.min(1.1, tam * 0.74 * grande)]
    return nome.startsWith('moita') ? [`arbusto${Math.floor(k * 2)}`, tam * 0.8] : null
  }
  if (qual === 'pedra' || qual === 'metal') {
    const bloco = h * (mata + blocos * PESO_DO_BLOCO) < blocos * PESO_DO_BLOCO
    if (!copa && !nome.startsWith('moita')) return null
    if (qual === 'pedra') return bloco ? [`pedra${Math.floor(k * 30) % 3}`, curto(tam * (copa ? 0.8 + k * 0.8 : 0.7))] : copa ? [`pinheiro${Math.floor(k * 4)}`, curto(Math.min(1.1, tam * grande))] : null
    if (bloco) return [DESTROCOS[Math.floor(k * DESTROCOS.length)], curto(copa ? 0.8 + k * 0.4 : 0.6)]
    return copa && h < 0.8 ? ['acacia2', curto(Math.min(1, tam * 0.7 * grande))] : [`${k < 0.5 ? 'metalica' : 'espinheiro'}${Math.floor(k * 20) % 2}`, curto(tam * (copa ? 0.9 : 0.6))]
  }
  if (copa) return h < 0.3 ? ['acacia2', Math.min(1.1, tam * 0.8 * grande)] : null
  return null
}

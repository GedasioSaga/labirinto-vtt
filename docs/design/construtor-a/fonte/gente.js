/**
 * A GENTE: quem mora em cada casa sai da semente dela e da ficha da zona, sempre igual. Só o que o mestre mudou fica
 * gravado (na casa). Também conta a cidade: moradores, ofícios e o que falta.
 */
import { comprimento, sorte } from '../../cidades/fonte/contas.js'
import { LOJAS, OFICIOS, PRECISA, ZONAS } from './catalogo.js'
import { JEITOS, NOMES_DELA, NOMES_DELE, SOBRENOMES } from './nomes.js'
import { fazer } from './gestos.js'
import { Recusa } from './mesa.js'
import { lojaDaCasa, tituloDaCasa } from './vestir.js'

/** Casa deste tamanho (em quadrados de chão) tem a gente que a zona diz; a menor tem menos, a maior mais. */
const CASA_COMUM = 34
const NOITE_NA_TAVERNA = 0.4

/** A gente da zona: a do tipo dela, com o que ele mudou por cima. */
export const fichaDaGente = (zona) => ({ ...ZONAS[zona.tipo].gente, ...zona.gente })

const guardadas = new WeakMap()
/** `[{ k, nome, ela, idade, oficio, sai, volta, jeito, npc? }]` */
export function moradores(c, casa) {
  const zona = c.pega('zonas', casa.zona)
  if (!zona) return []
  const pronta = guardadas.get(casa)
  if (pronta && pronta.zona === zona) return pronta.gente
  const gente = contarGente(casa, zona)
  guardadas.set(casa, { zona, gente })
  return gente
}

function contarGente(casa, zona) {
  const ficha = casa.uso === zona.tipo ? fichaDaGente(zona) : ZONAS[casa.uso].gente
  const mudou = casa.pessoas || {}
  const q = (...k) => sorte(casa.semente, 71, ...k)
  const [menos, mais] = ficha.porCasa
  const cabe = Math.max(0.6, Math.min(1.8, ((casa.w * casa.d) / CASA_COMUM) * (0.6 + casa.andares * 0.25)))
  const natural = Math.max(ficha.porCasa[1] ? 1 : 0, Math.round((menos + q(1) * (mais - menos)) * (casa.uso === 'nobre' || casa.uso === 'porto' || casa.uso === 'templo' ? 1 : cabe)))
  const quantos = mudou.quantos ?? natural
  const pesos = Object.entries(ficha.oficios)
  const total = pesos.reduce((s, [, p]) => s + p, 0) || 1
  const loja = LOJAS[lojaDaCasa(casa)]
  const familia = SOBRENOMES[Math.floor(q(2) * SOBRENOMES.length)]
  const outra = SOBRENOMES[Math.floor(q(3) * SOBRENOMES.length)]
  return Array.from({ length: quantos }, (_, k) => {
    const h = (n) => q(10 + k, n)
    const ela = h(1) < 0.5
    const idade = k < 2 ? 22 + Math.floor(h(2) * 40) : h(3) < 0.5 ? 3 + Math.floor(h(2) * 12) : 15 + Math.floor(h(2) * 60)
    let resta = h(4) * total
    const [escolhido] = pesos.find(([, p]) => (resta -= p) <= 0) || pesos[0] || ['lavadeira']
    // O primeiro da casa é o dono do que funciona nela.
    const oficio = idade < 14 ? 'crianca' : k === 0 && loja ? loja[2] : escolhido
    const nomes = ela ? NOMES_DELA : NOMES_DELE
    const novo = (mudou.mudou && mudou.mudou[k]) || {}
    const feito = novo.oficio || oficio
    const o = OFICIOS[feito]
    const treme = Math.round((h(5) - 0.5) * 2)
    return {
      k, ela, idade, casa: casa.id, nome: `${nomes[Math.floor(h(6) * nomes.length)]} ${k > 3 && casa.uso === 'densas' ? outra : familia}`,
      sai: o ? o.sai + treme + (ficha.sai || 0) : 8, volta: o ? o.volta + treme + (ficha.volta || 0) : 17, taverna: idade > 17 && h(7) < NOITE_NA_TAVERNA, jeito: JEITOS[Math.floor(h(8) * JEITOS.length)], ...novo, oficio: feito, mudou: Boolean(mudou.mudou && mudou.mudou[k]),
    }
  })
}

export const nomeDoOficio = (p) => (p.oficio === 'crianca' ? 'criança' : (OFICIOS[p.oficio] || { nome: [p.oficio, p.oficio] }).nome[p.ela ? 1 : 0])

/** Os NPCs do mestre que moram nesta casa. */
export const npcsDaCasa = (c, id) => [...c.mesa.t.npcs.values()].filter((n) => n.casa === id)

// ---------------------------------------------------------------- onde cada um trabalha

/** As casas de cada uso, refeitas quando a cidade muda. */
function casasPorUso(c) {
  if (c.porUso && c.porUso.versao === c.versao) return c.porUso.usos
  const usos = new Map()
  for (const casa of c.mesa.t.casas.values()) {
    if (!usos.has(casa.uso)) usos.set(casa.uso, [])
    usos.get(casa.uso).push(casa)
  }
  usos.set('plantacao', [...c.mesa.t.areas.values()].filter((a) => a.tipo === 'plantacao'))
  usos.set('praca', [...c.mesa.t.areas.values()].filter((a) => a.tipo === 'praca'))
  c.porUso = { versao: c.versao, usos }
  return usos
}

/** O lugar de trabalho: dos parecidos, um perto de casa. `{ tipo: 'casa' | 'area' | 'rua' | 'casa-dela', r }` ou `null`. */
export function ondeTrabalha(c, casa, pessoa) {
  if (pessoa.oficio === 'crianca') return { tipo: 'rua' }
  const o = OFICIOS[pessoa.oficio]
  if (!o || o.onde === 'casa') return { tipo: 'em-casa', r: casa }
  if (o.onde === 'rua') return { tipo: 'rua' }
  const r = pertoDeCasa(casasPorUso(c).get(o.onde), casa, pessoa.k)
  return r ? { tipo: r.p ? 'area' : 'casa', r } : null
}
function pertoDeCasa(lista, casa, k) {
  if (!lista || !lista.length) return null
  let melhor = null
  for (let n = 0; n < Math.min(6, lista.length); n += 1) {
    const r = lista[Math.floor(sorte(casa.semente, k, 90 + n) * lista.length)]
    const [x, y] = r.p ? r.p[0] : [r.x, r.y]
    const d = comprimento(x - casa.x, y - casa.y)
    if (!melhor || d < melhor.d) melhor = { d, r }
  }
  return melhor.r
}
/** Para onde se vai à noite: a praça ou a loja mais à mão. */
export const ondePassaANoite = (c, casa, pessoa) => pertoDeCasa(casasPorUso(c).get('comercio'), casa, pessoa.k + 40) || pertoDeCasa(casasPorUso(c).get('praca'), casa, pessoa.k + 40)

const hora = (h) => `${((h % 24) + 24) % 24}h`
/** O dia de uma pessoa em frases curtas: `[[hora, frase]]`. */
export function rotina(c, casa, pessoa) {
  const { sai, volta } = pessoa
  if (pessoa.oficio === 'crianca') return [['7h', 'Acorda e come'], ['8h', 'Brinca na rua, perto de casa'], ['18h', 'Volta para jantar'], ['20h', 'Dorme']]
  const lugar = ondeTrabalha(c, casa, pessoa)
  const onde = !lugar ? 'procura trabalho: não há onde trabalhar nesta cidade' : lugar.tipo === 'rua' ? 'trabalha pelas ruas' : lugar.tipo === 'em-casa' ? 'trabalha em casa' : lugar.tipo === 'area' ? 'trabalha na plantação' : `trabalha: ${tituloDaCasa(lugar.r).toLowerCase()}${bairroDaCasa(c, lugar.r)}`
  const o = [[hora(sai - 1), 'Acorda'], [hora(sai), `Sai e ${onde}`], [hora(volta), 'Volta para casa']]
  if (pessoa.taverna && volta < 21) o.push([hora(volta + 2), 'Encontra os amigos na taverna'], [hora(volta + 4), 'Dorme'])
  else o.push([hora(volta + 3), 'Dorme'])
  return o
}
const bairroDaCasa = (c, casa) => {
  const z = c.pega('zonas', casa.zona)
  return z && z.nome ? `, em ${z.nome}` : ''
}

/** Onde a pessoa está nesta hora (0 a 24): `casa`, `indo`, `trabalho`, `voltando`, `taverna`, com `t` do caminho. */
export function agora(pessoa, h) {
  const dentro = (a, b) => (h - a + 48) % 24 < b - a
  const anda = 1
  const { sai, volta } = pessoa
  if (dentro(sai, sai + anda)) return { onde: 'indo', t: ((h - sai + 48) % 24) / anda }
  if (dentro(sai + anda, volta)) return { onde: 'trabalho' }
  if (dentro(volta, volta + anda)) return { onde: 'voltando', t: ((h - volta + 48) % 24) / anda }
  if (pessoa.taverna && volta < 21) {
    if (dentro(volta + 2, volta + 2.8)) return { onde: 'para-a-taverna', t: ((h - volta - 2 + 48) % 24) / 0.8 }
    if (dentro(volta + 2.8, volta + 3.4)) return { onde: 'taverna' }
    if (dentro(volta + 3.4, volta + 4.2)) return { onde: 'da-taverna', t: ((h - volta - 3.4 + 48) % 24) / 0.8 }
  }
  return { onde: 'casa' }
}

// ---------------------------------------------------------------- os números

/** `{ casas, moradores, trabalham, npcs, oficios: Map, faltam: [[oficio, quantos]], porZona: Map id -> { casas, moradores } }` */
export function numeros(c) {
  const oficios = new Map()
  const porZona = new Map()
  let gente = 0
  for (const casa of c.mesa.t.casas.values()) {
    const lista = moradores(c, casa)
    gente += lista.length
    const z = porZona.get(casa.zona) || { casas: 0, moradores: 0 }
    z.casas += 1
    z.moradores += lista.length
    porZona.set(casa.zona, z)
    for (const p of lista) oficios.set(p.oficio, (oficios.get(p.oficio) || 0) + 1)
  }
  let npcs = 0
  for (const n of c.mesa.t.npcs.values()) {
    if (!c.pega('casas', n.casa)) continue
    npcs += 1
    if (n.oficio) oficios.set(n.oficio, (oficios.get(n.oficio) || 0) + 1)
  }
  const faltam = Object.entries(PRECISA).map(([o, cada]) => [o, Math.ceil((gente + npcs) / cada) - (oficios.get(o) || 0)]).filter(([, n]) => n > 0 && gente > 40).sort((a, b) => b[1] - a[1])
  const trabalham = [...oficios].reduce((s, [o, n]) => s + (o === 'crianca' ? 0 : n), 0)
  return { casas: c.mesa.t.casas.size, moradores: gente + npcs, trabalham, npcs, oficios, faltam, porZona }
}

// ---------------------------------------------------------------- gestos

const comPessoas = (c, id, nome, muda) => fazer(c, nome, null, () => c.mesa.troca('casas', id, { mao: true, pessoas: muda(c.pega('casas', id).pessoas || {}) }).id)

export const mudarPessoa = (c, id, k, partes) => comPessoas(c, id, 'Mudar a pessoa', (p) => ({ ...p, mudou: { ...p.mudou, [k]: { ...(p.mudou && p.mudou[k]), ...partes } } }))
/** Outro nome para a pessoa, sorteado do mesmo censo. */
export function outroNome(pessoa) {
  const nomes = pessoa.ela ? NOMES_DELA : NOMES_DELE
  const [k, f] = [nomes, SOBRENOMES].map((l) => Math.floor(Math.random() * l.length))
  const novo = `${nomes[k]} ${SOBRENOMES[f]}`
  return novo === pessoa.nome ? `${nomes[(k + 1) % nomes.length]} ${SOBRENOMES[f]}` : novo
}
/** O pincel de gente: põe ou tira moradores das casas da mancha. */
export function pincelDeGente(c, { dentro, caixa }, quanto) {
  return fazer(c, quanto > 0 ? 'Pôr mais gente' : 'Tirar gente', null, () => {
    let n = 0
    for (const { casa: { id } } of c.casas.perto(caixa)) {
      const casa = c.pega('casas', id)
      if (casa.trancada || !dentro(casa.x, casa.y)) continue
      const tem = moradores(c, casa).length
      const fica = Math.max(0, Math.min(40, tem + quanto))
      if (fica === tem) continue
      c.mesa.troca('casas', id, { mao: true, pessoas: { ...casa.pessoas, quantos: fica } })
      n += 1
    }
    if (!n) throw new Recusa(quanto > 0 ? 'Não há casa com lugar aqui. Pinte por cima das casas.' : 'Não há morador para tirar aqui.')
    return n
  })
}
/** Quantos moram nesta casa, por cima do que a zona diz. */
export const quantosMoram = (c, id, quantos) => comPessoas(c, id, 'Mudar quantos moram', (p) => ({ ...p, quantos: Math.max(0, Math.min(40, quantos)) }))

/** A gente da zona inteira: moradores por casa, ofícios, horários. As casas ficam onde estão. */
export function mudarGenteDaZona(c, id, partes) {
  return fazer(c, 'Mudar a gente da zona', null, () => {
    const zona = c.pega('zonas', id)
    return c.mesa.troca('zonas', id, { gente: { ...zona.gente, ...partes } }).id
  })
}

export function porNpc(c, idDoNpc, idDaCasa) {
  return fazer(c, 'Pôr o NPC na casa', null, () => {
    c.mesa.troca('npcs', idDoNpc, { casa: idDaCasa })
    // A casa de um NPC não pode sumir quando o quarteirão se refaz.
    if (idDaCasa && !c.pega('casas', idDaCasa).mao) c.mesa.troca('casas', idDaCasa, { mao: true })
    return idDoNpc
  })
}
export const criarNpc = (c, npc) => fazer(c, 'Criar o NPC', null, () => c.mesa.poe('npcs', { casa: 0, jeito: '', oficio: 'mercador', ela: false, ...npc }).id)
export const mudarNpc = (c, id, partes) => fazer(c, 'Mudar o NPC', null, () => c.mesa.troca('npcs', id, partes).id)

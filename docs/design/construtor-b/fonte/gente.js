/**
 * A GENTE: quem mora em cada casa, no que trabalha e a que horas sai. Calculada da casa e da zona (a mesma casa tem sempre a
 * mesma gente) até ele mexer em alguém; aí o que ele escreveu fica guardado na casa.
 */
import { comprimento, entre, sorte } from '../../cidades/fonte/contas.js'
import { LOJAS, USOS, areaPeloId } from './modelo.js'

/** `[ele, ela, ramo, onde]`: `onde` é uma loja ou um uso de bairro; é para lá que a pessoa vai de manhã. */
export const OFICIOS = {
  lavrador: ['Lavrador', 'Lavradora', 'roca', 'plantacao'], pastor: ['Pastor', 'Pastora', 'roca', 'plantacao'], moleiro: ['Moleiro', 'Moleira', 'comida', 'moinho'],
  padeiro: ['Padeiro', 'Padeira', 'comida', 'padaria'], taverneiro: ['Taverneiro', 'Taverneira', 'comida', 'taverna'], peixeiro: ['Peixeiro', 'Peixeira', 'comida', 'peixaria'],
  vendedor: ['Vendedor', 'Vendedora', 'comercio', 'comercio'], ambulante: ['Ambulante', 'Ambulante', 'comercio', 'comercio'], mercador: ['Mercador', 'Mercadora', 'comercio', 'comercio'], alfaiate: ['Alfaiate', 'Alfaiate', 'comercio', 'alfaiataria'], costureira: ['Costureiro', 'Costureira', 'comercio', 'alfaiataria'], boticario: ['Boticário', 'Boticária', 'cura', 'botica'],
  ferreiro: ['Ferreiro', 'Ferreira', 'oficina', 'ferraria'], carpinteiro: ['Carpinteiro', 'Carpinteira', 'oficina', 'carpintaria'], oleiro: ['Oleiro', 'Oleira', 'oficina', 'olaria'], curtidor: ['Curtidor', 'Curtidora', 'oficina', 'curtume'], pedreiro: ['Pedreiro', 'Pedreira', 'oficina', 'oficina'], aprendiz: ['Aprendiz', 'Aprendiz', 'oficina', 'oficina'],
  pescador: ['Pescador', 'Pescadora', 'mar', 'porto'], estivador: ['Estivador', 'Estivadora', 'mar', 'porto'], marinheiro: ['Marinheiro', 'Marinheira', 'mar', 'porto'], calafate: ['Calafate', 'Calafate', 'mar', 'estaleiro'],
  carregador: ['Carregador', 'Carregadora', 'servico', 'comercio'], lavadeira: ['Lavadeiro', 'Lavadeira', 'servico', 'praca'], criado: ['Criado', 'Criada', 'servico', 'nobre'], escrivao: ['Escrivão', 'Escrivã', 'servico', 'livraria'], juiz: ['Juiz', 'Juíza', 'servico', 'nobre'],
  guarda: ['Guarda', 'Guarda', 'guarda', 'guarita'], capitao: ['Capitão da guarda', 'Capitã da guarda', 'guarda', 'guarita'],
  sacerdote: ['Sacerdote', 'Sacerdotisa', 'templo', 'templo'], acolito: ['Acólito', 'Acólita', 'templo', 'templo'], curandeiro: ['Curandeiro', 'Curandeira', 'cura', 'curandeiro'],
}
export const RAMOS = {
  roca: ['Roça', '#b5b04e'], comida: ['Comida', '#e0913c'], comercio: ['Comércio', '#e8cf72'], oficina: ['Oficina', '#c0634a'], mar: ['Mar', '#4aa3b5'], servico: ['Serviço', '#a98bc4'], guarda: ['Guarda', '#6f86d6'], templo: ['Templo e cura', '#e9e2cf'],
}
export const ramoDo = (oficio) => { const r = OFICIOS[oficio]?.[2]; return r === 'cura' ? 'templo' : r || null }

/** O que uma cidade não vive sem: uma pessoa deste ofício para cada tantos moradores, e o que põe esse ofício no mapa. */
const ESSENCIAIS = [['padeiro', 260, { loja: 'padaria' }], ['lavrador', 14, { uso: 'plantacao' }], ['ferreiro', 380, { loja: 'ferraria' }], ['curandeiro', 420, { loja: 'curandeiro' }], ['guarda', 90, { loja: 'guarita' }], ['taverneiro', 320, { loja: 'taverna' }], ['sacerdote', 700, { loja: 'templo' }], ['moleiro', 800, { loja: 'moinho' }], ['boticario', 650, { loja: 'botica' }]]
/** Com menos gente que isto ainda é um sítio: não falta ninguém. */
const CIDADE_DE_VERDADE = 60

const ELES = ['Anselmo', 'Bento', 'Caetano', 'Damião', 'Elói', 'Firmino', 'Gaspar', 'Heitor', 'Inácio', 'Joaquim', 'Lázaro', 'Martim', 'Nuno', 'Osório', 'Pascoal', 'Quirino', 'Romão', 'Silvério', 'Tibério', 'Ulisses', 'Valério', 'Zeferino', 'Amaro', 'Baltasar', 'Cosme', 'Duarte', 'Estêvão', 'Fausto', 'Gil', 'Honório']
const ELAS = ['Adelina', 'Branca', 'Celeste', 'Dalva', 'Eulália', 'Filipa', 'Graça', 'Helena', 'Isaura', 'Joana', 'Leonor', 'Matilde', 'Natália', 'Olinda', 'Petra', 'Quitéria', 'Rosaura', 'Sabina', 'Teodora', 'Úrsula', 'Violante', 'Zulmira', 'Aurora', 'Benedita', 'Catarina', 'Doroteia', 'Emília', 'Florinda', 'Guiomar', 'Hortência']
const FAMILIAS = ['Varela', 'do Poço', 'Arruda', 'Moleiro', 'da Ponte', 'Salgueiro', 'Quaresma', 'Pedrosa', 'das Redes', 'Fontana', 'Brandão', 'Ventura', 'Cordeiro', 'do Sino', 'Lobato', 'Teixo', 'Carvalhal', 'Barroso', 'da Colina', 'Figueira', 'Rebelo', 'Tavares', 'da Bigorna', 'Seixas']

/** Os personagens do mestre, à espera de uma casa. São exemplos: no programa vêm da lista dele. */
export const NPCS = [
  { id: 'n1', nome: 'Mestra Odila', oficio: 'curandeiro', ela: true, sai: 8, volta: 20, nota: 'Sabe de quem é o anel.' },
  { id: 'n2', nome: 'Capitão Rufo', oficio: 'capitao', sai: 18, volta: 6, nota: 'Cobra pelo silêncio.' },
  { id: 'n3', nome: 'Tereza Manca', oficio: 'taverneiro', ela: true, sai: 11, volta: 1, nota: 'Esconde gente no porão.' },
  { id: 'n4', nome: 'O Escrivão Pálido', oficio: 'escrivao', sai: 9, volta: 17, nota: 'Copia cartas que não são dele.' },
  { id: 'n5', nome: 'Irmãos Coruja', oficio: 'estivador', sai: 21, volta: 4, nota: 'Descarregam de noite.' },
]

/** Os andares que uma casa desta zona costuma ter: é com eles que "7 por casa" quer dizer mesmo uns 7. */
const andaresDe = new Map(Object.entries(USOS).map(([v, { andares }]) => [v, andares ? andares.reduce((s, n) => s + n, 0) / andares.length : 1.6]))
const semGente = { porCasa: 0, sai: 7, volta: 18, riqueza: 0.4, perigo: 0.3, trabalho: { carregador: 1 } }
/** A casa fora de bairro vive como o tipo dela. */
export const genteDaCasa = (casa, area) => (area && !USOS[area.uso].semCasa ? area.gente : USOS[casa.uso]?.gente || semGente)

export function moradoresDe(casa, area) {
  if (casa.moradores !== undefined) return casa.moradores
  const { porCasa } = genteDaCasa(casa, area)
  if (casa.especial) return porCasa ? 4 : 0
  return porCasa ? Math.max(1, Math.round(porCasa * (0.72 + sorte(casa.id, 41) * 0.56) * (0.55 + (0.45 * casa.andares) / andaresDe.get(casa.uso)))) : 0
}

const guardados = new WeakMap()
/** `{ n, oficios, ramo }` da casa, lembrado enquanto nem ela nem a gente da zona mudarem. `oficios[i]`: o da pessoa `i`, ou `null` se não trabalha. */
export function resumoDaCasa(casa, area) {
  const gente = genteDaCasa(casa, area)
  const velho = guardados.get(casa)
  if (velho && velho.gente === gente) return velho
  const n = moradoresDe(casa, area)
  const lista = Object.entries(gente.trabalho)
  const total = lista.reduce((s, [, p]) => s + p, 0)
  const oficios = []
  for (let i = 0; i < n; i += 1) {
    const dele = casa.pessoas?.[i]
    if (dele?.oficio !== undefined) { oficios.push(dele.oficio); continue }
    if (i === 0 && casa.loja) { oficios.push(LOJAS[casa.loja][1]); continue }
    if (idadeDe(casa, i) < 12 || idadeDe(casa, i) > 68 || !total) { oficios.push(null); continue }
    let r = sorte(casa.id, i, 42) * total
    oficios.push(lista.find(([, p]) => (r -= p) < 0)?.[0] || lista[0][0])
  }
  for (const id of casa.hospedes || []) oficios.push(NPCS.find((p) => p.id === id).oficio)
  const conta = new Map()
  for (const o of oficios) if (o) conta.set(ramoDo(o), (conta.get(ramoDo(o)) || 0) + 1)
  const resumo = { gente, n: oficios.length, oficios, ramo: casa.loja ? ramoDo(LOJAS[casa.loja][1]) : [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] || null }
  guardados.set(casa, resumo)
  return resumo
}
const idadeDe = (casa, i) => (i === 0 ? 24 + Math.floor(sorte(casa.id, 0, 43) * 40) : i === 1 ? 22 + Math.floor(sorte(casa.id, 1, 43) * 42) : 1 + Math.floor(sorte(casa.id, i, 43) ** 1.3 * 77))

const hora = (h) => ((h % 24) + 24) % 24
export const comoHora = (h) => { const m = Math.round(hora(h) * 60) % 1440; return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` }

/** Quem mora na casa, com nome e rotina. `i`: o lugar dela na casa; personagem do mestre vem com `npc`. */
export function pessoasDe(casa, area) {
  const { gente, oficios } = resumoDaCasa(casa, area)
  const proprios = oficios.length - (casa.hospedes?.length || 0)
  const familia = FAMILIAS[Math.floor(sorte(casa.id, 44) * FAMILIAS.length)]
  const deles = (casa.hospedes || []).map((id) => { const p = NPCS.find((v) => v.id === id); return { ...p, npc: p.id, titulo: nomeDoOficio(p.oficio, p.ela) } })
  const usados = new Set()
  /** Na mesma casa ninguém repete o nome do outro. */
  const nomear = (nomes, q) => { let k = Math.floor(q * nomes.length); while (usados.has(nomes[k])) k = (k + 1) % nomes.length; usados.add(nomes[k]); return nomes[k] }
  return [...deles, ...Array.from({ length: proprios }, (_, i) => {
    const q = (v) => sorte(casa.id, i, v)
    const ela = q(45) < 0.5
    const oficio = oficios[i]
    const idade = idadeDe(casa, i)
    const nomes = ela ? ELAS : ELES
    if (usados.size > nomes.length) usados.clear()
    const torto = (v) => Math.round((q(v) - 0.5) * 6) / 4
    const base = { i, nome: `${nomear(nomes, q(46))} ${familia}`, ela, idade, oficio, sai: oficio ? hora(gente.sai + torto(47)) : null, volta: oficio ? hora(gente.volta + torto(48)) : null }
    const pronta = { ...base, ...casa.pessoas?.[i] }
    return { ...pronta, titulo: pronta.oficio ? nomeDoOficio(pronta.oficio, ela) : idade < 12 ? 'Criança' : idade > 68 ? (ela ? 'Avó' : 'Avô') : 'Cuida da casa' }
  })]
}
export const nomeDoOficio = (oficio, ela) => OFICIOS[oficio]?.[ela ? 1 : 0] || oficio

/** "3 lavradores", "1 padeiro". */
export const quantosDe = (n, oficio) => { const nome = nomeDoOficio(oficio).toLowerCase(); return `${n.toLocaleString('pt-BR')} ${n === 1 ? nome : nome.endsWith('r') ? `${nome}es` : `${nome}s`}` }

/** Os números da cidade, de um bairro (`so`: ids das áreas) ou de tudo. */
export function contas(estado, so = null) {
  const areas = new Map(estado.areas.map((a) => [a.id, a]))
  const r = { casas: 0, moradores: 0, trabalham: 0, oficios: new Map(), faltam: [] }
  for (const c of estado.casas) {
    if (so && !so.has(c.area)) continue
    const { n, oficios } = resumoDaCasa(c, areas.get(c.area) || null)
    r.casas += 1
    r.moradores += n
    for (const o of oficios) if (o) { r.trabalham += 1; r.oficios.set(o, (r.oficios.get(o) || 0) + 1) }
  }
  if (!so && r.moradores >= CIDADE_DE_VERDADE) for (const [oficio, porCada, cria] of ESSENCIAIS) {
    const [tem, precisa] = [r.oficios.get(oficio) || 0, Math.round(r.moradores / porCada)]
    if (tem < precisa) r.faltam.push({ oficio, tem, precisa, cria })
  }
  r.faltam.sort((a, b) => a.tem / a.precisa - b.tem / b.precisa)
  return r
}

/** A riqueza e o perigo de cada casa, de 0 a 1. A casa da guarda acalma a vizinhança. */
const ALCANCE_DA_GUARDA = 55
export function criarNotas(estado) {
  const guardas = estado.casas.filter((c) => c.loja === 'guarita')
  return {
    riqueza: (c, area) => entre(genteDaCasa(c, area).riqueza + (sorte(c.id, 51) - 0.5) * 0.14 + (c.w * c.d > 70 ? 0.08 : 0), 0, 1),
    perigo: (c, area) => {
      const longe = guardas.reduce((d, g) => Math.min(d, comprimento(g.x - c.x, g.y - c.y)), Infinity)
      return entre((genteDaCasa(c, area).perigo + (sorte(c.id, 52) - 0.5) * 0.12) * (1 - 0.65 * Math.exp(-longe / ALCANCE_DA_GUARDA)), 0, 1)
    },
  }
}
/** Dá um lar ao personagem do mestre; ele só mora num lugar. `idCasa` nulo tira ele do mapa. */
export function hospedar(estado, idCasa, npc) {
  const casas = estado.casas.map((c) => {
    const tinha = c.hospedes?.includes(npc)
    if (c.id === idCasa) return tinha ? c : { ...c, mao: true, hospedes: [...(c.hospedes || []), npc] }
    return tinha ? { ...c, hospedes: c.hospedes.filter((v) => v !== npc) } : c
  })
  return { estado: { ...estado, casas }, refs: idCasa === null ? [] : [{ tipo: 'casa', id: idCasa }] }
}
/** Guarda o que ele escreveu sobre a pessoa `i` da casa. */
export const escreverPessoa = (casa, i, campos) => ({ pessoas: { ...casa.pessoas, [i]: { ...casa.pessoas?.[i], ...campos } } })
export const areaDaCasa = (estado, casa) => (casa.area === null || casa.area === undefined ? null : areaPeloId(estado, casa.area))

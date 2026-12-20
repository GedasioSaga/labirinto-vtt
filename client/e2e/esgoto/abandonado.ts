/**
 * O ESGOTO ABANDONADO (ordem do dono, 19/12/2026 22h2x): nenhum inimigo e nenhuma gente viva. Só o Tri (quem o
 * grupo resgata) fica como ficha. As fichas de criatura da fatia saem; as salas delas ficam, com os mesmos
 * nomes, e o gancho de cada uma vira um perigo de ambiente ou uma pista, num pino no mesmo lugar. O gás que dá
 * dano ganha 2 bolsões nos setores novos (a enfermaria do mercado e o depósito do croque). E nenhum pino novo
 * conta história: só rótulo funcional (a tabela ROTULOS).
 */
import type { MapData } from '../../src/types/map'
import { LARGURA } from './base'
import { item, pino } from './geometria'
import { METADES_DO_COFRE } from './mercado'

const [METADE_1, METADE_2] = METADES_DO_COFRE

/** A única ficha que fica no mapa. */
const FICA = 'tri'

/** Onde estava cada criatura da fatia (casas, já deslocadas) e o que fica no lugar. */
const VESTIGIOS: { de: string; id: string; x: number; y: number; nome: string; texto: string; pista?: string }[] = [
  { de: 'rato-2', id: 'perigo-ninho-vazio', x: 98.5, y: 50.5, nome: 'Perigo: piso fraco', texto: '1d4 em quem passar sem cuidado.' },
  { de: 'rato-rei', id: 'perigo-teto-fragil', x: 103, y: 60, nome: 'Perigo: teto frágil', texto: 'Barulho alto: 1d6 em quem estiver embaixo.' },
  { de: 'lodo', id: 'perigo-lodo-que-sobe', x: 67, y: 66, nome: 'Perigo: lodo', texto: 'Na Alta: teste ou cai no rio.' },
  { de: 'algo-grande', id: 'perigo-destroco-submerso', x: 78, y: 53.5, nome: 'Perigo: destroço submerso', texto: 'Na Alta, prende quem nada: teste para soltar; +1 no relógio por falha.' },
]

/**
 * ORDEM DO DONO (19/12/2026, por voz): "Não é para colocar nenhuma história para ler. A história sou eu que faço."
 * Todo pino novo desta etapa fica com rótulo funcional curto ou sem texto (o dono escreve depois). Item que só
 * contava história deixa de ser item; ferramenta continua item, com o que faz. `null` = tira o item.
 */
const ROTULOS: Record<string, { nome: string; texto: string; item?: string | null }> = {
  'roda-da-grande-comporta': { nome: 'Roda da Grande Comporta', texto: '' },
  'suporte-vazio': { nome: 'Suporte vazio', texto: '' },
  'bilhete-do-boro': { nome: 'Bilhete', texto: '', item: null },
  'marcas-de-arrasto': { nome: 'Marcas de arrasto', texto: '' },
  'marcas-de-arrasto-antecamara': { nome: 'Marcas de arrasto', texto: '' },
  'pino-poco-mercado': { nome: 'Poço de visita (saída)', texto: '' },
  'boatos-da-taverna': { nome: 'Taverna', texto: '' },
  'corda-do-ferreiro': { nome: 'Corda com gancho', texto: '', item: 'Atravessa um vão, ou o anel a nado (teste).' },
  'mascara-da-boticaria': { nome: 'Máscara de fuga', texto: '', item: 'Protege do gás.' },
  'tocha-do-cambista': { nome: 'Tocha de piche', texto: '', item: 'Ilumina.' },
  'boatos-da-praca': { nome: 'Praça', texto: '' },
  tribuna: { nome: 'Tribuna', texto: '' },
  'registro-da-enfermaria': { nome: 'Enfermaria: gás', texto: 'Bolsão de gás: dano sem máscara.', item: null },
  'canal-do-capataz': { nome: 'Anel: pontes inundadas', texto: 'Na Alta a água cobre as 2 pontes. A Descarga de emergência baixa o anel.' },
  'diario-do-boro': { nome: 'Senha do cofre: metade 1', texto: METADE_1, item: null },
  'livro-de-contas': { nome: 'Escritório', texto: '', item: null },
  'descarga-de-emergencia': { nome: 'Descarga de emergência', texto: 'Alavanca: baixa o anel (as pontes aparecem) e tranca a porta da escadaria. Puxar de novo volta.' },
  'bombas-manuais': { nome: 'Bombas', texto: 'Manivela: destranca a porta da enfermaria para a casa das máquinas. Girar de novo volta.' },
  'perigo-da-onda': { nome: 'Perigo: onda da descarga', texto: 'Descarga solta: a galeria empurra 3 casas para o oeste por rodada. Nichos ao norte.' },
  'marcas-da-cheia': { nome: 'Galeria da descarga', texto: '' },
  'caixa-dos-mercadores': { nome: 'Caixa', texto: '', item: '' },
  'nicho-do-meio': { nome: 'Nicho', texto: '' },
  'grade-de-respiro': { nome: 'Grade de respiro', texto: '' },
  'registro-da-descarga': { nome: 'Registro da descarga', texto: 'Alavanca: baixa o tanque e abre a comporta para a galeria. Puxar de novo volta.' },
  'poco-oeste': { nome: 'Poço da chuva oeste', texto: '' },
  'poco-leste': { nome: 'Poço da chuva leste', texto: '' },
  'leitura-das-reguas': { nome: 'Senha do cofre: metade 2', texto: METADE_2, item: null },
  croque: { nome: 'Croque', texto: '', item: 'Força um mecanismo travado (2 sucessos).' },
  'mecanismo-do-portao': { nome: 'Portão: falta 1 engrenagem', texto: '' },
  'pino-portao-castelo': { nome: 'Portão do Castelo (saída)', texto: '' },
}

/** Pinos novos SEM texto (o dono escreve): só marcam o lugar nas salas grandes. */
const SEM_TEXTO: [string, number, number, string][] = [
  ['ponte-do-anel-oeste-rotulo', 33.5, 10.5, 'Ponte oeste'],
  ['ponte-do-anel-leste-rotulo', 46.5, 9, 'Ponte leste'],
  ['leitos-da-enfermaria', 37, 19, 'Leitos'],
  ['barraca-da-praca', 29.5, 13, 'Barraca'],
]

function rotulosFuncionais(mapa: MapData): MapData {
  const faltam = Object.keys(ROTULOS).filter((id) => !mapa.pins.some((p) => p.id === id))
  if (faltam.length > 0) throw new Error(`pino do rótulo não existe: ${faltam.join(', ')}`)
  const pins = mapa.pins.map((p) => {
    const r = ROTULOS[p.id]
    if (!r) return p
    const { item: _item, ...sem } = p
    const novo = { ...sem, nome: r.nome, description: r.texto }
    if (r.item === null || !p.item) return novo
    if (r.item === undefined) return { ...novo, item: p.item }
    return { ...novo, item: { nome: p.item.nome, ...(r.item ? { descricao: r.item } : {}), ...(p.item.categoria ? { categoria: p.item.categoria } : {}), ...(p.item.livre ? { livre: true as const } : {}) } }
  })
  let m: MapData = { ...mapa, pins }
  for (const [id, x, y, nome] of SEM_TEXTO) m = pino(m, id, x, y, 'interrogacao', nome, '')
  return m
}

const CRIATURAS = ['mirta', 'rato-1', 'rato-2', 'rato-3', 'rato-rei', 'lodo', 'algo-grande']

/** Tira as fichas de criatura e de gente (fica só o Tri) e põe o vestígio de cada uma no lugar. */
function semCriaturas(mapa: MapData): MapData {
  const sobram = mapa.tokens.filter((t) => t.id !== FICA)
  const estranhas = sobram.filter((t) => !CRIATURAS.includes(t.id))
  if (estranhas.length > 0) throw new Error(`ficha que não é criatura conhecida: ${estranhas.map((t) => t.id).join(', ')}`)
  let m: MapData = { ...mapa, tokens: mapa.tokens.filter((t) => t.id === FICA) }
  for (const v of VESTIGIOS) {
    const extra = v.pista ? item(v.nome, v.pista, 'Pista', true) : {}
    m = pino(m, v.id, v.x, v.y, v.pista ? 'exclamacao' : 'interrogacao', v.nome, v.texto, extra)
  }
  return m
}

/** Casas (x1..x2-1, y1..y2-1) dos bolsões de gás novos. */
const BOLSOES_DE_GAS: [number, number, number, number][] = [
  [31, 16, 38, 26], // enfermaria do mercado (o registro da enfermaria fica dentro)
  [62, 12, 66, 16], // depósito do croque
]

type GasCru = { colunas: number; gases: { casas: { bits: string }[] }[] }

/** Soma os bolsões ao gás que a fatia já tinha (mesma grade de bits, o mesmo dano). */
function gasNosSetores(mapa: MapData): MapData {
  const gas = (mapa as unknown as { gas?: GasCru }).gas
  const casa = gas?.gases[0]?.casas[0]
  if (!gas || !casa || gas.colunas !== LARGURA) throw new Error('a fatia deslocada perdeu o gás')
  const bits = Uint8Array.from(atob(casa.bits), (ch) => ch.charCodeAt(0))
  for (const [x1, y1, x2, y2] of BOLSOES_DE_GAS) {
    for (let y = y1; y < y2; y += 1) {
      for (let x = x1; x < x2; x += 1) {
        const i = y * LARGURA + x
        bits[i >> 3] = (bits[i >> 3] ?? 0) | (1 << (i & 7))
      }
    }
  }
  const novaCasa = { ...casa, bits: btoa(String.fromCharCode(...bits)) }
  const gases = gas.gases.map((g, i) => (i === 0 ? { ...g, casas: g.casas.map((c, j) => (j === 0 ? novaCasa : c)) } : g))
  return { ...mapa, gas: { ...gas, gases } } as unknown as MapData
}

export function esgotoAbandonado(mapa: MapData): MapData {
  return rotulosFuncionais(gasNosSetores(semCriaturas(mapa)))
}

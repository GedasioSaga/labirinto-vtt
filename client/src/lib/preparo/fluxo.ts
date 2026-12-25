import { idNovo } from './enciclopedia'
import { dadosDaSessao, eventoDoAcontecimento } from './sessoes'
import type { Acontecimento, CaixaDoFluxo, Evento, Fluxo, SetaDoFluxo, Verbete } from './tipos'

/**
 * O FLUXO DA SESSÃO (plano de 25/12/2026, parte 2), sem tela: as caixas (cena,
 * escolha, encontro, pista e fim), as setas entre elas e o caminho que o grupo
 * fez. Mora no verbete da sessão (`sessao.fluxo`), que nunca vai ao jogador.
 *
 * O que se vê aceso ou apagado sai do caminho na hora, e nada disso é gravado.
 */

export type TipoDeCaixa = CaixaDoFluxo['tipo']

export const TIPOS_DE_CAIXA: readonly TipoDeCaixa[] = ['cena', 'escolha', 'encontro', 'pista', 'fim']

export const ROTULO_DA_CAIXA: Readonly<Record<TipoDeCaixa, string>> = { cena: 'Cena', escolha: 'Escolha', encontro: 'Encontro', pista: 'Pista', fim: 'Fim' }

const FLUXO_VAZIO: Fluxo = Object.freeze({ caixas: [], setas: [], caminho: [] }) as Fluxo

export function fluxoDaSessao(sessao: Verbete): Fluxo {
  return dadosDaSessao(sessao).fluxo ?? FLUXO_VAZIO
}

/** A sessão com o fluxo novo. Sem caixa nenhuma o campo sai: a sessão volta a ser como era antes dele. */
export function comFluxo(sessao: Verbete, fluxo: Fluxo): Verbete {
  if (fluxo === fluxoDaSessao(sessao)) return sessao
  const { fluxo: _antes, ...resto } = dadosDaSessao(sessao)
  return { ...sessao, sessao: fluxo.caixas.length === 0 ? resto : { ...resto, fluxo } }
}

// ─── Mudar ───────────────────────────────────────────────────────────────────

export function caixaNova(tipo: TipoDeCaixa, x: number, y: number): CaixaDoFluxo {
  return { id: idNovo('cx'), tipo, texto: '', x: Math.round(x), y: Math.round(y) }
}

export function comCaixa(fluxo: Fluxo, caixa: CaixaDoFluxo): Fluxo {
  return { ...fluxo, caixas: [...fluxo.caixas, caixa] }
}

/** Muda uma caixa. Trocar o tipo leva o que ainda cabe nele: o mapa da cena segue no encontro, e não numa pista; do fim não sai seta. */
export function comCaixaMudada(fluxo: Fluxo, id: string, mudanca: Partial<Omit<CaixaDoFluxo, 'id'>>): Fluxo {
  const saemDele = mudanca.tipo === 'fim' && fluxo.setas.some((seta) => seta.de === id)
  return {
    ...fluxo,
    ...(saemDele ? { setas: fluxo.setas.filter((seta) => seta.de !== id) } : {}),
    caixas: fluxo.caixas.map((caixa) => {
      if (caixa.id !== id) return caixa
      const { cena, verbetes, ...resto } = { ...caixa, ...mudanca }
      const temCena = cena !== undefined && (resto.tipo === 'cena' || resto.tipo === 'encontro')
      const temVerbete = verbetes !== undefined && verbetes.length > 0 && (resto.tipo === 'pista' || resto.tipo === 'encontro')
      return { ...resto, ...(temCena ? { cena } : {}), ...(temVerbete ? { verbetes: resto.tipo === 'pista' ? verbetes.slice(0, 1) : verbetes } : {}) }
    }),
  }
}

export function comLugares(fluxo: Fluxo, lugares: ReadonlyMap<string, { readonly x: number; readonly y: number }>): Fluxo {
  return {
    ...fluxo,
    caixas: fluxo.caixas.map((caixa) => {
      const lugar = lugares.get(caixa.id)
      return lugar === undefined ? caixa : { ...caixa, x: Math.round(lugar.x), y: Math.round(lugar.y) }
    }),
  }
}

export function semCaixa(fluxo: Fluxo, id: string): Fluxo {
  return { caixas: fluxo.caixas.filter((caixa) => caixa.id !== id), setas: fluxo.setas.filter((seta) => seta.de !== id && seta.para !== id), caminho: fluxo.caminho.filter((passo) => passo !== id) }
}

/** Liga duas caixas. A mesma seta duas vezes, ou de uma caixa para ela mesma, não muda nada; o fim não tem depois. */
export function comSeta(fluxo: Fluxo, de: string, para: string, rotulo = ''): Fluxo {
  const saida = fluxo.caixas.find((caixa) => caixa.id === de)
  const naoCabe = de === para || saida === undefined || saida.tipo === 'fim' || !fluxo.caixas.some((caixa) => caixa.id === para) || fluxo.setas.some((seta) => seta.de === de && seta.para === para)
  return naoCabe ? fluxo : { ...fluxo, setas: [...fluxo.setas, { id: idNovo('st'), de, para, rotulo }] }
}

export function comRotulo(fluxo: Fluxo, setaId: string, rotulo: string): Fluxo {
  return { ...fluxo, setas: fluxo.setas.map((seta) => (seta.id === setaId ? { ...seta, rotulo } : seta)) }
}

export function semSeta(fluxo: Fluxo, setaId: string): Fluxo {
  return { ...fluxo, setas: fluxo.setas.filter((seta) => seta.id !== setaId) }
}

/** Sem seta nem passo para caixa que não existe mais, e uma seta só de uma caixa a outra. Já inteiro, volta o mesmo objeto. */
export function semPontaSolta(fluxo: Fluxo): Fluxo {
  const existe = new Set(fluxo.caixas.map(({ id }) => id))
  const fins = new Set(fluxo.caixas.flatMap(({ id, tipo }) => (tipo === 'fim' ? [id] : [])))
  const setas = fluxo.setas.filter(({ id, de, para }) => existe.has(de) && !fins.has(de) && existe.has(para) && fluxo.setas.find((outra) => outra.de === de && outra.para === para)?.id === id)
  const caminho = fluxo.caminho.filter((id) => existe.has(id))
  return setas.length === fluxo.setas.length && caminho.length === fluxo.caminho.length ? fluxo : { ...fluxo, setas, caminho }
}

// ─── No jogo ─────────────────────────────────────────────────────────────────

/** O grupo passou por aqui: entra no fim do caminho. Já estando nele, sai (o clique errado). */
export function alternarPasso(fluxo: Fluxo, id: string): Fluxo {
  return { ...fluxo, caminho: fluxo.caminho.includes(id) ? fluxo.caminho.filter((passo) => passo !== id) : [...fluxo.caminho, id] }
}

/** Um jeito de seguir: a caixa e a seta que leva a ela (`undefined` = é por onde a sessão começa). */
export interface Seguinte {
  readonly caixa: CaixaDoFluxo
  readonly seta: SetaDoFluxo | undefined
}

export interface NoJogo {
  /** A última caixa por onde o grupo passou. */
  readonly agora: CaixaDoFluxo | undefined
  readonly seguintes: readonly Seguinte[]
  /** A ordem de cada caixa no caminho, de 1 em diante. */
  readonly passos: ReadonlyMap<string, number>
  /** As setas por onde ele andou. */
  readonly setasAcesas: ReadonlySet<string>
  /** O que já não dá para acontecer a partir de onde ele está; sem caminho, nada se apaga. */
  readonly apagadas: ReadonlySet<string>
}

export function noJogo(fluxo: Fluxo): NoJogo {
  const caixas = new Map(fluxo.caixas.map((caixa) => [caixa.id, caixa]))
  const caminho = fluxo.caminho.filter((id) => caixas.has(id))
  const passos = new Map(caminho.map((id, indice) => [id, indice + 1]))
  const saidas = new Map<string, SetaDoFluxo[]>()
  for (const seta of fluxo.setas) saidas.set(seta.de, [...(saidas.get(seta.de) ?? []), seta])

  // Por onde ele chegou a cada uma: a seta que vem da caixa mais recente antes dela.
  const setasAcesas = new Set<string>()
  for (const [id, passo] of passos) {
    const chegada = fluxo.setas.filter((seta) => seta.para === id && (passos.get(seta.de) ?? Infinity) < passo).sort((a, b) => (passos.get(b.de) ?? 0) - (passos.get(a.de) ?? 0))[0]
    if (chegada !== undefined) setasAcesas.add(chegada.id)
  }

  const agora = caixas.get(caminho.at(-1) ?? '')
  if (agora === undefined) {
    const comEntrada = new Set(fluxo.setas.map((seta) => seta.para))
    const portas = fluxo.caixas.filter((caixa) => !comEntrada.has(caixa.id)).sort((a, b) => a.y - b.y || a.x - b.x)
    // Tudo em volta (cada uma tem quem leve a ela): começa pela de cima.
    const inicio = portas.length > 0 ? portas : [...fluxo.caixas].sort((a, b) => a.y - b.y || a.x - b.x).slice(0, 1)
    return { agora, seguintes: inicio.map((caixa) => ({ caixa, seta: undefined })), passos, setasAcesas, apagadas: new Set() }
  }
  const alcance = new Set([agora.id])
  for (const id of alcance) for (const seta of saidas.get(id) ?? []) alcance.add(seta.para)
  const seguintes = (saidas.get(agora.id) ?? []).flatMap((seta): Seguinte[] => {
    const caixa = caixas.get(seta.para)
    return caixa === undefined || passos.has(caixa.id) ? [] : [{ caixa, seta }]
  })
  return { agora, seguintes, passos, setasAcesas, apagadas: new Set(fluxo.caixas.flatMap(({ id }) => (passos.has(id) || alcance.has(id) ? [] : [id]))) }
}

/**
 * O que foi jogado, para "O que aconteceu" e a linha do tempo: uma linha por
 * caixa do caminho que tem nome, na ordem. A escolha conta o que o grupo
 * escolheu. O id sai do da caixa: levar de novo não repete o evento.
 */
export function acontecidosDoFluxo(fluxo: Fluxo, nomeDe: (caixa: CaixaDoFluxo) => string): { readonly linha: Acontecimento; readonly caixa: CaixaDoFluxo }[] {
  const { passos, setasAcesas } = noJogo(fluxo)
  return fluxo.caixas
    .filter((caixa) => passos.has(caixa.id) && nomeDe(caixa).trim() !== '')
    .sort((a, b) => (passos.get(a.id) ?? 0) - (passos.get(b.id) ?? 0))
    .map((caixa) => {
      const nome = nomeDe(caixa).trim()
      const escolhido = caixa.tipo === 'escolha' ? (fluxo.setas.find((seta) => seta.de === caixa.id && setasAcesas.has(seta.id))?.rotulo.trim() ?? '') : ''
      const texto = escolhido === '' ? nome : `${nome}${/[?:!.]$/.test(nome) ? ' ' : ': '}${escolhido}`
      return { linha: { id: `ev-${caixa.id}`, texto }, caixa }
    })
}

export function eventoDaCaixa(linha: Acontecimento, caixa: CaixaDoFluxo, sessao: Verbete): Evento {
  return { ...eventoDoAcontecimento(linha, sessao), verbetes: caixa.verbetes ?? [] }
}

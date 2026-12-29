/**
 * A CONDIÇÃO CUJA REGRA MORA NA TÉCNICA (B34, 28/12/2026): criada dentro dela, ajustada só nela, ou posta "só com o nome".
 * O selo chegava à tela da jogadora só com o nome, e a mira lia a de fábrica: "Intangível: chega 0" num golpe com Haki que
 * tirava 40. Uma leitura só para os dois lados:
 * - o recorte (`seloNaCarta`, lib/batalha/daVista/cartas.ts) põe a parte que a mira usa, quando quem olha já lê aquela ficha;
 *   em todo o resto diz só que a regra não é a do nome, sempre do mesmo jeito (`'incerta'`);
 * - B33: também a condição cujo dano a tela leria errado (o número próprio da técnica, a força, a criada mudada depois), a
 *   marca com regra própria e a guarda, que depende de onde está quem a pôs;
 * - o leitor do fio (`lerSeloVisto`, net/batalha/estadoDaBatalhaNoFio.ts) confere o que chegou.
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import { corteLido, excecaoLida, TIPOS_DA_EXCECAO } from '../../lib/batalha/anulaODano'
import type { AnulaDoSelo, DanoDeUmTipo, DanoFixoDoSelo, SeloDaBatalha } from '../../lib/batalha/combate'
import { danoRecebidoDoSelo, regrasDoSelo, type SeloComARegra } from '../../lib/batalha/condicoes'
import { multiplicadorDaMarca, type SeloQueMarca } from '../../lib/batalha/marca'
import { PORCENTO_DO_DANO_MAX, PORCENTO_DO_DANO_MIN, VALOR_DO_DANO_CURA_MAX } from '../../lib/condicoes/modelo'
import { PREFIXO_DA_PROPRIA } from '../../lib/condicoes/seloResultante'

/** O que uma condição faz no dano: o que quem a tem recebe (em %, em % de um tipo, em número) e o que causa. Campo ausente = nada. */
export interface DanoDaRegra {
  recebido?: number
  porTipo?: readonly DanoDeUmTipo[]
  fixo?: readonly DanoFixoDoSelo[]
  causado?: number
  causadoFixo?: number
}

/** O que a tela sabe da regra: o "Anula o dano" e o dano dela (`{}` = não mexe no golpe), ou que não dá para prometer número nenhum. */
export type RegraDaFicha = 'incerta' | { anula?: Pick<AnulaDoSelo, 'exceto' | 'corte'>; dano?: DanoDaRegra }

type SeloDeUmaTecnica = SeloComARegra & SeloQueMarca & Pick<SeloDaBatalha, 'regraDe'>

/** O que este selo faz no dano, pela leitura do golpe; `{}` = nada. */
export function danoDaRegra(selo: SeloComARegra): DanoDaRegra {
  const regras = regrasDoSelo(selo)
  const recebido = danoRecebidoDoSelo(selo)
  const porTipo = (regras?.danoPorTipo ?? []).filter(({ porcento }) => porcento !== 0).map(({ tipo, porcento }): DanoDeUmTipo => ({ tipo, porcento }))
  const fixo = (regras?.danoFixo ?? []).filter(({ valor }) => valor !== 0).map(({ valor, tipo }): DanoFixoDoSelo => (tipo === undefined ? { valor } : { valor, tipo }))
  const causado = regras?.danoCausado ?? 0
  const causadoFixo = regras?.danoCausadoFixo ?? 0
  const dano: DanoDaRegra = {}
  if (recebido !== 0) dano.recebido = recebido
  if (porTipo.length > 0) dano.porTipo = porTipo
  if (fixo.length > 0) dano.fixo = fixo
  if (causado !== 0) dano.causado = causado
  if (causadoFixo !== 0) dano.causadoFixo = causadoFixo
  return dano
}

export function mexeNoDano(dano: DanoDaRegra): boolean {
  return Object.keys(dano).length > 0
}

/** A regra deste selo mora numa técnica? A de fábrica vale pelo nome, e a criada pelo mestre vai no recorte por outro caminho (`criada`). */
export function moraNaTecnica({ regras, semRegra }: Pick<SeloComARegra, 'regras' | 'semRegra'>): boolean {
  return semRegra === true || (regras !== undefined && (regras.base !== undefined || regras.variacao !== undefined || regras.condId.startsWith(PREFIXO_DA_PROPRIA)))
}

/**
 * A regra como vai ao jogador; `undefined` = a tela já a lê certo. `leAFicha` = quem olha já lê a ficha deste personagem;
 * `naTela` = o selo como a tela dele o leria sem este campo (pelo nome, ou pela criada). Sem ler a ficha, a resposta é a
 * mesma seja qual for a regra. O "só em" do Anula depende de fatos que só o host tem: também incerta. A marca que a tela já lê
 * certo (a de fábrica pelo nome, a da criada) não sai daqui; qualquer outra, e toda guarda, é incerta, também para quem lê a ficha.
 */
export function regraDaFichaNaTela(selo: SeloDeUmaTecnica, leAFicha: (personagemId: string) => boolean, naTela: SeloComARegra & SeloQueMarca): RegraDaFicha | undefined {
  const dano = danoDaRegra(selo)
  const marca = multiplicadorDaMarca(selo)
  const { anula, guarda } = regrasDoSelo(selo) ?? {}
  // As duas leituras montam os campos sempre na mesma ordem: o texto igual é a regra igual.
  const aTelaLeCerto = guarda === undefined && JSON.stringify([dano, marca]) === JSON.stringify([danoDaRegra(naTela), multiplicadorDaMarca(naTela)])
  if (aTelaLeCerto && !moraNaTecnica(selo)) return undefined
  if (marca !== null || guarda !== undefined || selo.regraDe === undefined || !leAFicha(selo.regraDe)) return 'incerta'
  if (anula?.so !== undefined) return 'incerta'
  const regra: Exclude<RegraDaFicha, 'incerta'> = {}
  if (anula !== undefined) regra.anula = { ...(anula.exceto === undefined ? {} : { exceto: anula.exceto }), ...(anula.corte === undefined ? {} : { corte: anula.corte }) }
  if (mexeNoDano(dano)) regra.dano = dano
  return regra
}

/** A regra como chegou pelo fio. Torta, ou com o que esta versão não conhece (um host mais novo), vira incerta: nunca um número errado. */
export function regraDaFichaLida(cru: unknown): RegraDaFicha {
  if (!soComAsChaves(cru, ['anula', 'dano'])) return 'incerta'
  const doDano: unknown = Reflect.get(cru, 'dano')
  const dano = doDano === undefined ? undefined : danoLido(doDano)
  if (dano === null) return 'incerta'
  const comDano = dano === undefined ? {} : { dano }
  const anula: unknown = Reflect.get(cru, 'anula')
  if (anula === undefined) return comDano
  if (!soComAsChaves(anula, ['exceto', 'corte'])) return 'incerta'
  const doExceto: unknown = Reflect.get(anula, 'exceto')
  const doCorte: unknown = Reflect.get(anula, 'corte')
  const exceto = doExceto === undefined ? undefined : excecaoLida(doExceto)
  const corte = doCorte === undefined ? undefined : corteLido(doCorte)
  if (exceto === null || corte === null) return 'incerta'
  return { anula: { ...(exceto === undefined ? {} : { exceto }), ...(corte === undefined ? {} : { corte }) }, ...comDano }
}

/** O dano da regra vindo do fio, com cada número no teto do editor; `null` = torto. */
function danoLido(cru: unknown): DanoDaRegra | null {
  if (!soComAsChaves(cru, ['recebido', 'porTipo', 'fixo', 'causado', 'causadoFixo'])) return null
  const dano: DanoDaRegra = {}
  for (const campo of ['recebido', 'causado'] as const) { // as const: os dois nomes de campo, não conversão
    const valor: unknown = Reflect.get(cru, campo)
    if (valor === undefined) continue
    if (!ehPorcentoDoDano(valor)) return null
    dano[campo] = valor
  }
  const causadoFixo: unknown = Reflect.get(cru, 'causadoFixo')
  if (causadoFixo !== undefined) {
    if (!ehValorDoDano(causadoFixo)) return null
    dano.causadoFixo = causadoFixo
  }
  const porTipo = umPorTipo(Reflect.get(cru, 'porTipo'), (item): DanoDeUmTipo | null => {
    const tipo = tipoLido(item)
    const porcento: unknown = Reflect.get(item, 'porcento')
    return soComAsChaves(item, ['tipo', 'porcento']) && tipo !== undefined && tipo !== null && ehPorcentoDoDano(porcento) ? { tipo, porcento } : null
  })
  const fixo = umPorTipo(Reflect.get(cru, 'fixo'), (item): DanoFixoDoSelo | null => {
    const tipo = tipoLido(item)
    const valor: unknown = Reflect.get(item, 'valor')
    if (!soComAsChaves(item, ['tipo', 'valor']) || tipo === null || !ehValorDoDano(valor)) return null
    return tipo === undefined ? { valor } : { valor, tipo }
  })
  if (porTipo === null || fixo === null) return null
  if (porTipo !== undefined) dano.porTipo = porTipo
  if (fixo !== undefined) dano.fixo = fixo
  return dano
}

const noTeto = (valor: unknown, minimo: number, maximo: number): valor is number => typeof valor === 'number' && valor >= minimo && valor <= maximo
const ehPorcentoDoDano = (valor: unknown): valor is number => noTeto(valor, PORCENTO_DO_DANO_MIN, PORCENTO_DO_DANO_MAX)
const ehValorDoDano = (valor: unknown): valor is number => noTeto(valor, -VALOR_DO_DANO_CURA_MAX, VALOR_DO_DANO_CURA_MAX)

/** O tipo do dano do item; `undefined` = qualquer; `null` = torto. */
function tipoLido(item: object): DanoDeUmTipo['tipo'] | null | undefined {
  const tipo: unknown = Reflect.get(item, 'tipo')
  return tipo === undefined ? undefined : (TIPOS_DA_EXCECAO.find((candidato) => candidato === tipo) ?? null)
}

/** A lista inteira lida, no máximo um item por tipo e um sem tipo; `undefined` = ausente; `null` = torta. */
function umPorTipo<Item>(cru: unknown, ler: (item: object) => Item | null): Item[] | null | undefined {
  if (cru === undefined) return undefined
  if (!Array.isArray(cru) || cru.length > TIPOS_DA_EXCECAO.length + 1) return null
  const itens: Item[] = []
  for (const item of cru) {
    const lido = typeof item === 'object' && item !== null ? ler(item) : null
    if (lido === null) return null
    itens.push(lido)
  }
  return itens
}

function soComAsChaves(cru: unknown, chaves: readonly string[]): cru is object {
  return typeof cru === 'object' && cru !== null && !Array.isArray(cru) && Object.keys(cru).every((chave) => chaves.includes(chave))
}

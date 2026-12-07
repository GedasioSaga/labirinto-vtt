import { numeroDaFicha, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { CUSTO_MAX, DANO_MAX } from '../combate'
import { cdDaExpressao, cdPedeOAlvo } from '../disputa'
import { CAMPO_DO_DANO, lerFormula } from '../formula'
import { formaDoAlcanceGuardada } from '../alcanceDoCartao'
import { CAMPO_DO_CUSTO, CAMPO_DO_EFEITO, type LeituraDaAcao, type LeituraDoCusto, type LeituraDoTempo } from '../leituraDaFicha'
import { leituraDaTecnica } from '../leituraDaTecnica'
import { formulaDaMecanica } from '../mecanicasAMao'
import { CD_MAX, FORMULA_MAX, LIMITE_MAX, golpeQueVale, lerMecanica, migrarV1ParaV2, precisaDaVersao2, precisaDaVersao3, precisaDaVersao4, precisaDaVersao5, precisaDaVersao6, precisaDaVersao7, precisaDaVersao8, precisaDaVersao9, precisaDaVersao10, precisaDaVersao11, precisaDaVersao12, precisaDaVersao13, precisaDaVersao14, precisaDaVersao15, precisaDaVersao16, criticoNaCondicaoDaTecnica, REGRA_DE_PARTIDA, testeRolado, VERSAO_GRAVADA, type AlvoDaMecanica, alcanceAceitaOValor, areaAceitaOValor, centroDaArea, type CdDoTeste, type Custo, type FormaDoAlvo, type MecanicaV1, type Numero, type NumeroSimples, type QuemOAlvoPega, type ReacaoDaMecanica, type Teste, type UsoDaMecanica, type Efeito } from './modelo'
import { ELEMENTOS_DE_FABRICA, PECA_DE_PARTIDA, pecasParaGuardar, type FamiliaDaPeca, type PecaDaMecanica, type PecaTransformacao } from './pecas'
import type { FichaDaPrevia } from './resumo'

/**
 * OS MODELOS PRONTOS e as regras de edição da tela de montar (construtor de
 * mecânicas, fatia C2). Um NPC sai em 3 cliques: "Montar mecânica", um modelo,
 * o número. Os modelos só usam as peças que o motor já executa (C1); a
 * leitura (`lerMecanica`) aceita cada um sem ajuste.
 *
 * Puro: sem store, sem rede.
 */

export type IdDoModelo =
  | 'golpe'
  | 'area'
  | 'giro'
  | 'linha'
  | 'explosao'
  | 'perfurante'
  | 'duplo'
  | 'sangra'
  | 'debuff'
  | 'enfraquecer'
  | 'cura'
  | 'curaEmArea'
  | 'purificar'
  | 'reviver'
  | 'buff'
  | 'barreira'
  | 'drenoDeVida'
  | 'overload'
  | 'esquivaPerfeita'
  | 'bloqueio'
  | 'aparar'
  | 'contraGolpe'

/** Fase 5 (SISTEMA §8, degrau 1): os grupos de botões do "O que esta habilidade faz?". */
export type GrupoDoModelo = 'ataque' | 'apoio' | 'condicao' | 'reacao'

export const GRUPOS_DOS_MODELOS: readonly { grupo: GrupoDoModelo; nome: string }[] = [
  { grupo: 'ataque', nome: 'Ataque' },
  { grupo: 'apoio', nome: 'Cura e apoio' },
  { grupo: 'condicao', nome: 'Condição' },
  { grupo: 'reacao', nome: 'Reação' },
]

export interface ModeloPronto {
  id: IdDoModelo
  nome: string
  /** O que ele monta, numa frase (a dica do botão). */
  dica: string
  grupo: GrupoDoModelo
}

/** Os modelos da seção 9.1 do SISTEMA (H01 a H22), na ordem da tabela dentro de cada grupo. */
export const MODELOS_PRONTOS: readonly ModeloPronto[] = [
  { id: 'golpe', nome: 'Golpe simples', dica: '1 inimigo, que reage normal; dano por fórmula', grupo: 'ataque' },
  { id: 'area', nome: 'Golpe em área', dica: 'Todos os inimigos num quadrado 3x3 à frente', grupo: 'ataque' },
  { id: 'giro', nome: 'Giro', dica: 'Os inimigos a 1 casa em volta de quem usa', grupo: 'ataque' },
  { id: 'linha', nome: 'Disparo em linha', dica: 'Todos numa linha de 6 casas', grupo: 'ataque' },
  // Fase 6 (H05): a área longe, num ponto a até 6 casas; pega todos em volta (o mestre desmarca, C21).
  { id: 'explosao', nome: 'Explosão à distância', dica: 'Todos a 1 casa de um ponto a até 6; teste de Agilidade, metade se passar', grupo: 'ataque' },
  { id: 'perfurante', nome: 'Golpe perfurante', dica: '1 inimigo; o dano passa direto pelo Escudo', grupo: 'ataque' },
  { id: 'duplo', nome: 'Golpe duplo', dica: '2 golpes: o 2º com metade do dano, perfurante', grupo: 'ataque' },
  { id: 'sangra', nome: 'Corte que sangra', dica: 'Dano com a arma e Sangrando por 3 vezes', grupo: 'ataque' },
  { id: 'drenoDeVida', nome: 'Dreno de vida', dica: 'Dano; quem usa recupera metade em HP', grupo: 'ataque' },
  { id: 'overload', nome: 'Overload', dica: 'Não erra, perfurante, Atordoado 2; 1 por batalha', grupo: 'ataque' },
  { id: 'cura', nome: 'Cura', dica: 'Cura HP de 1 aliado, sem teste', grupo: 'apoio' },
  { id: 'curaEmArea', nome: 'Cura em área', dica: 'Cura os aliados a 2 casas em volta', grupo: 'apoio' },
  { id: 'purificar', nome: 'Purificar', dica: 'Tira as condições negativas e cura 30', grupo: 'apoio' },
  // Fase 6 (H14): só em aliado caído (0 de vida); ele volta e joga na próxima vez dele.
  { id: 'reviver', nome: 'Reviver', dica: '1 aliado caído volta com 25% do HP; 1 uso por batalha', grupo: 'apoio' },
  { id: 'buff', nome: 'Buff em aliado', dica: 'Fortalecido por 2 vezes: Força +20', grupo: 'apoio' },
  { id: 'barreira', nome: 'Barreira', dica: '+50 de Escudo em 1 aliado', grupo: 'apoio' },
  { id: 'debuff', nome: 'Atordoar com teste', dica: '1 inimigo testa contra CD 12; se falhar, fica Atordoado', grupo: 'condicao' },
  { id: 'enfraquecer', nome: 'Enfraquecer', dica: 'Enfraquecido por 2 vezes: Força -20, Dano -10', grupo: 'condicao' },
  // Fase 4 (H18 a H21 do SISTEMA): técnicas no lugar da reação.
  { id: 'esquivaPerfeita', nome: 'Esquiva perfeita', dica: 'Reação: anula o golpe e marca quem atacou (Marcado)', grupo: 'reacao' },
  { id: 'bloqueio', nome: 'Bloqueio', dica: 'Reação: fica com metade do dano', grupo: 'reacao' },
  { id: 'aparar', nome: 'Aparar', dica: 'Reação: d20 + Força ou Agilidade; 15 ou mais anula', grupo: 'reacao' },
  { id: 'contraGolpe', nome: 'Contra-golpe', dica: 'Reação: fica com 90% e devolve metade em quem atacou', grupo: 'reacao' },
]

/** "Força + 20" com o 1º atributo do sistema; sem atributos, um número. */
function formulaDeExemplo(sistema: SistemaDeRpg): string {
  const atributo = sistema.atributos[0]?.nome.trim()
  return atributo === undefined || atributo === '' ? '50' : `${atributo} + 20`
}

/**
 * Fase 5: a fórmula do modelo com os atributos pedidos pelo id ("Força +
 * Espírito + 20"), pelo nome que o sistema da ficha usa. O que o sistema não
 * tem fica de fora; sem nenhum, o número sozinho (a conta fecha sempre).
 */
function formulaComAtributos(sistema: SistemaDeRpg, ids: readonly string[], soma: number | null): string {
  const nomes = ids.flatMap((id) => {
    const nome = sistema.atributos.find((atributo) => atributo.id === id)?.nome.trim()
    return nome === undefined || nome === '' ? [] : [nome]
  })
  const primeiro = sistema.atributos[0]?.nome.trim() ?? ''
  const partes = nomes.length > 0 ? nomes : primeiro === '' ? [] : [primeiro]
  if (partes.length === 0) return String(soma ?? NUMERO_SEM_ATRIBUTO)
  return soma === null ? partes.join(' + ') : `${partes.join(' + ')} + ${soma}`
}

/** O número do modelo no sistema sem atributos (a conta fecha sempre). */
const NUMERO_SEM_ATRIBUTO = 50

/** O id de um atributo do sistema para o número do selo: o pedido, ou o 1º; `null` = sistema sem atributos. */
function atributoDoSelo(sistema: SistemaDeRpg, preferido: string): string | null {
  return atributoDePartida(sistema, preferido)
}

const MULTIPLICADORES_DE_SEMPRE = { concentracao: true, surpresa: true } as const

/** CD de partida do modelo com teste (construtor C4). */
const CD_DO_MODELO = 12

/** Fase G do alcance (ALCANCE.md §8): o golpe de um alvo, a cura e o reviver chegam no colado. */
const ALCANCE_COLADO = 1
/** Fase G do alcance: o buff, a barreira e o que atrapalha alcançam um pouco mais longe. */
const ALCANCE_DE_APOIO = 3
/** Fase 6 (H05): a CD do teste de Agilidade e o alcance do ponto. */
const CD_DA_EXPLOSAO = 13
const ALCANCE_DA_EXPLOSAO = 6
/** Fase 6 (H14): a parte do HP máximo com que o caído volta. */
const PARTE_DO_REVIVER = 25

/** O atributo de partida de um teste: o pedido (`forca`, `resistencia`) ou, sem ele no sistema, o 1º; `null` = sistema sem atributos. */
export function atributoDePartida(sistema: SistemaDeRpg, preferido: string): string | null {
  const achado = sistema.atributos.find((atributo) => atributo.id === preferido) ?? sistema.atributos.at(0)
  return achado === undefined ? null : achado.id
}

/**
 * Construtor C4: o teste novo ao trocar o tipo no bloco 4, com números de
 * partida (o alvo testa Resistência contra CD 12; a disputa é Força contra
 * Resistência). Sistema sem atributos: o alvo reage normal (a tela não
 * oferece teste).
 */
export function testeNovo(tipo: Teste['tipo'], atual: Teste, sistema: SistemaDeRpg): Teste {
  if (tipo === atual.tipo) return atual
  const resiste = atributoDePartida(sistema, 'resistencia')
  const forca = atributoDePartida(sistema, 'forca')
  switch (tipo) {
    case 'reacao':
    case 'naoErra':
      return { tipo }
    case 'resistencia':
      return resiste === null ? { tipo: 'reacao' } : { tipo, alvo: { atributo: resiste }, cd: { fixo: CD_DO_MODELO }, sePassar: 'nada' }
    case 'disputa':
      return resiste === null || forca === null ? { tipo: 'reacao' } : { tipo, usuario: { atributo: forca }, alvo: { atributo: resiste } }
  }
}

/** O teste do "Debuff com teste" (construtor C4): o alvo testa Resistência contra CD 12. */
function testeDoModelo(sistema: SistemaDeRpg): Teste {
  return testeNovo('resistencia', { tipo: 'reacao' }, sistema)
}

/** A mecânica do modelo, pronta para o motor (os números são ponto de partida). */
export function mecanicaDoModelo(id: IdDoModelo, sistema: SistemaDeRpg): MecanicaV1 {
  const base = { versao: VERSAO_GRAVADA, limite: {}, teste: { tipo: 'reacao' }, efeitos: [] } as const
  const custo30 = [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }] as const
  switch (id) {
    case 'golpe':
      return { ...base, acao: 'simples', custos: [...custo30], alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO }, dano: { base: { formula: formulaDeExemplo(sistema) }, multiplicadores: { ...MULTIPLICADORES_DE_SEMPRE } }, efeitos: [] }
    case 'area':
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 50 }, quando: 'aoUsar' }],
        limite: { recarga: 2 },
        alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 3, centro: 'frente' } },
        dano: { base: { formula: formulaDeExemplo(sistema) }, multiplicadores: { ...MULTIPLICADORES_DE_SEMPRE } },
        efeitos: [],
      }
    case 'cura':
      return { ...base, acao: 'simples', custos: [...custo30], alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 100 }, emQuem: 'alvo' }] }
    case 'debuff':
      return { ...base, acao: 'simples', custos: [...custo30], limite: { recarga: 2 }, alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_DE_APOIO }, teste: testeDoModelo(sistema), efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' }] }
    case 'buff': {
      // H15: Força +20 de verdade (fase 5, `selo.mods`); sem atributo no sistema, +20 no dano.
      const forca = atributoDoSelo(sistema, 'forca')
      return {
        ...base,
        acao: 'bonus',
        custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }],
        alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: ALCANCE_DE_APOIO },
        efeitos: [{ tipo: 'selo', nome: 'Fortalecido', duracao: 2, natureza: 'buff', mods: [{ alvo: forca ?? 'dano', delta: { fixo: 20 } }] }],
      }
    }
    case 'giro':
      return { ...base, acao: 'simples', custos: [...custo30], limite: { recarga: 1 }, alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1 } }, dano: danoDe(formulaComAtributos(sistema, ['forca', 'agilidade'], 30)) }
    case 'linha':
      return { ...base, acao: 'simples', custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], limite: { recarga: 1 }, alvo: { quem: 'todos', forma: { tipo: 'linha', casas: 6, diagonal: true } }, dano: danoDe(formulaComAtributos(sistema, ['espirito'], 20)) }
    case 'explosao': {
      // H05: teste de Agilidade CD 13, metade se passar; sem atributo no sistema, o alvo reage normal.
      const agilidade = atributoDePartida(sistema, 'agilidade')
      const teste: Teste = agilidade === null ? { tipo: 'reacao' } : { tipo: 'resistencia', alvo: { atributo: agilidade }, cd: { fixo: CD_DA_EXPLOSAO }, sePassar: 'metade' }
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 40 }, quando: 'aoUsar' }],
        limite: { recarga: 2 },
        alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: ALCANCE_DA_EXPLOSAO },
        teste,
        dano: danoDe(formulaComAtributos(sistema, ['espirito'], 30)),
      }
    }
    case 'reviver':
      // H14: volta com 25% do HP máximo dele, 1 uso por batalha.
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 60 }, quando: 'aoUsar' }],
        limite: { usosPorBatalha: 1 },
        alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO, estado: 'caido' },
        efeitos: [{ tipo: 'reviver', volta: { porcento: PARTE_DO_REVIVER, de: 'hpMaximo', deQuem: 'alvo' } }],
      }
    case 'perfurante':
      return { ...base, acao: 'completa', custos: [{ recurso: 'sp', quanto: { fixo: 35 }, quando: 'aoUsar' }], limite: { recarga: 3 }, alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO }, dano: { ...danoDe(formulaComAtributos(sistema, ['forca'], 50)), perfurante: true } }
    case 'duplo':
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 40 }, quando: 'aoUsar' }],
        limite: { recarga: 3 },
        alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO },
        dano: { ...danoDe(formulaComAtributos(sistema, ['forca', 'espirito'], 20)), segundoGolpe: { fracao: 0.5, perfurante: true } },
      }
    case 'sangra':
      return {
        ...base,
        acao: 'simples',
        custos: [...custo30],
        alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO },
        dano: { ...danoDe(`${formulaComAtributos(sistema, ['forca'], 20)} + Dano da Arma`), arma: 'padrao' },
        // Sangrando já tira 10 por vez pelo nome (`condicoes.ts`); a peça não repete.
        efeitos: [{ tipo: 'selo', nome: 'Sangrando', duracao: 3, natureza: 'debuff' }],
      }
    case 'enfraquecer': {
      const forca = atributoDoSelo(sistema, 'forca')
      const mods = forca === null ? [{ alvo: 'dano', delta: { fixo: -10 } }] : [{ alvo: forca, delta: { fixo: -20 } }, { alvo: 'dano', delta: { fixo: -10 } }]
      return { ...base, acao: 'simples', custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_DE_APOIO }, efeitos: [{ tipo: 'selo', nome: 'Enfraquecido', duracao: 2, natureza: 'debuff', mods }] }
    }
    case 'curaEmArea':
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 50 }, quando: 'aoUsar' }],
        limite: { recarga: 3 },
        alvo: { quem: 'aliados', forma: { tipo: 'raio', casas: 2 } },
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: formulaComAtributos(sistema, ['espirito'], null) }, emQuem: 'alvo' }],
      }
    case 'purificar':
      return {
        ...base,
        acao: 'simples',
        custos: [...custo30],
        limite: { usosPorBatalha: 2 },
        alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO },
        efeitos: [
          { tipo: 'cura', recurso: 'hp', quanto: { fixo: 30 }, emQuem: 'alvo' },
          { tipo: 'tirarSelos', quais: 'negativos' },
        ],
      }
    case 'barreira':
      return { ...base, acao: 'simples', custos: [...custo30], limite: { recarga: 2 }, alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: ALCANCE_DE_APOIO }, efeitos: [{ tipo: 'cura', recurso: 'escudo', quanto: { fixo: 50 }, emQuem: 'alvo' }] }
    case 'drenoDeVida':
      return {
        ...base,
        acao: 'simples',
        custos: [{ recurso: 'sp', quanto: { fixo: 35 }, quando: 'aoUsar' }],
        limite: { recarga: 2 },
        alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO },
        dano: danoDe(formulaComAtributos(sistema, ['espirito'], 20)),
        efeitos: [{ tipo: 'dreno', recurso: 'hp', porcentoDoDano: 50 }],
      }
    case 'overload':
      return {
        ...base,
        acao: 'completa',
        custos: [{ recurso: 'sp', quanto: { fixo: 100 }, quando: 'aoUsar' }],
        limite: { overload: true },
        alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: ALCANCE_COLADO },
        teste: { tipo: 'naoErra' },
        dano: { ...danoDe(`(${formulaComAtributos(sistema, ['forca', 'espirito'], null)}) + 100`), perfurante: true },
        efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 2, natureza: 'debuff' }],
      }
    case 'esquivaPerfeita':
      // O Marcado é a MARCA do motor (o próximo golpe que acertar dá o dobro; dura até ser usada): o "3" do H18 não teria efeito.
      return { ...daReacao(25, 3, { defesa: { tipo: 'anula' } }), efeitos: [{ tipo: 'selo', nome: 'Marcado', duracao: 'ateTirar', natureza: 'debuff', em: 'atacante' }] }
    case 'bloqueio':
      return daReacao(20, 2, { defesa: { tipo: 'fica', porcento: 50 } })
    case 'aparar':
      return daReacao(30, 3, { defesa: defesaDeAparar(sistema) })
    case 'contraGolpe':
      // L3 (uma coisa, um lugar): o que volta mora só na peça Devolve o golpe; sem escolha, ÷ 2 do que ficou, como o "devolve" de antes da reação.
      return { ...daReacao(25, 4, { defesa: { tipo: 'fica', porcento: 90 } }), versao: 5, pecas: [{ tipo: 'devolve', escolha: false, divide: 2, soma: '' }] }
  }
}

/** O dano de um modelo: a fórmula com a Concentração e a Surpresa de sempre. */
function danoDe(formula: string): NonNullable<MecanicaV1['dano']> {
  return { base: { formula }, multiplicadores: { ...MULTIPLICADORES_DE_SEMPRE } }
}

/** O total que o Aparar (H20) pede no d20 para anular. */
const ANULA_DO_APARAR = 15

/** H20: d20 + o maior entre Força e Agilidade; sistema sem os dois usa o primeiro atributo; sem atributo nenhum, fica com metade. */
function defesaDeAparar(sistema: SistemaDeRpg): ReacaoDaMecanica['defesa'] {
  const doSistema = ['forca', 'agilidade'].filter((id) => sistema.atributos.some((atributo) => atributo.id === id))
  const atributos = doSistema.length > 0 ? doSistema : sistema.atributos.slice(0, 1).map((atributo) => atributo.id)
  return atributos.length === 0 ? { tipo: 'fica', porcento: 50 } : { tipo: 'rola', atributos, anulaCom: ANULA_DO_APARAR }
}

/** Fase 4: a base dos modelos de reação (só no lugar da reação, em si, sem teste, gasta a ação livre que não conta). */
function daReacao(sp: number, recarga: number, reacao: ReacaoDaMecanica): MecanicaV1 {
  return {
    versao: 2,
    uso: 'reacao',
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: sp }, quando: 'aoUsar' }],
    limite: { recarga },
    alvo: { quem: 'si', forma: { tipo: 'um' } },
    teste: { tipo: 'naoErra' },
    efeitos: [],
    reacao,
  }
}

// ─── Os 10 modelos com as mecânicas novas (rework das habilidades, D15) ─────
// Os exemplos montados do protótipo aprovado (`catalogoDeExemplo`, `MODELOS_NOVOS`), um por mecânica
// do pedido do dono. Ficam numa lista própria, ao lado dos 22 de hoje: estes saem da versão 5 (o app
// de antes os lê como "atualize o app") e não leem o texto do cartão (os números são os do exemplo).

export type IdDoModeloNovo = 'grandeChifre' | 'imbuirElementos' | 'folegoDeBatalha' | 'sangueDeOgro' | 'aCacadaComeca' | 'focoDoAtirador' | 'formaHibrida' | 'furiaDoDragao' | 'corteGelado' | 'armaduraHumana'

export interface ModeloNovo {
  id: IdDoModeloNovo
  nome: string
  dica: string
  /** A peça que dá a cara do modelo (o ícone e a cor no "Começar de um modelo"). */
  familia: FamiliaDaPeca
}

export const MODELOS_NOVOS: readonly ModeloNovo[] = [
  { id: 'grandeChifre', nome: 'Grande Chifre', dica: 'Pergunta na hora como pega: Impacto, Perfurante ou Cortante', familia: 'pergunta' },
  { id: 'imbuirElementos', nome: 'Imbuir Elementos', dica: 'Liga e mantém; cada golpe pode levar Fogo, Gelo ou Eletricidade', familia: 'imbuir' },
  { id: 'folegoDeBatalha', nome: 'Fôlego de Batalha', dica: 'Passiva: recupera na vez, endurece abaixo de 50% e não cai de primeira', familia: 'gatilho' },
  { id: 'sangueDeOgro', nome: 'Sangue de Ogro', dica: 'Raça: corta 30% do dano, +20 nos golpes físicos, não desvia', familia: 'raca' },
  { id: 'aCacadaComeca', nome: 'A Caçada Começa', dica: 'Overload de forma: 3 vezes, +1 ação, +20 de Agilidade, marca a cada acerto, Fadiga no fim', familia: 'transformacao' },
  { id: 'focoDoAtirador', nome: 'Foco do Atirador', dica: 'Em si: +10 de Percepção por 3 turnos e metade da Determinação na Força', familia: 'status' },
  { id: 'formaHibrida', nome: 'Forma Híbrida', dica: 'Forma do grupo Dragão: +10 de Força e Resistência, 2 usos por batalha', familia: 'transformacao' },
  { id: 'furiaDoDragao', nome: 'Fúria do Dragão', dica: 'Forma do grupo Dragão: +20 de Força e 10% a menos de dano recebido', familia: 'transformacao' },
  { id: 'corteGelado', nome: 'Corte Gelado', dica: 'Corta; a partir da 1ª vez o alvo perde 5 de Velocidade por vez, até 15', familia: 'diminui' },
  { id: 'armaduraHumana', nome: 'Armadura Humana', dica: 'Reação: segura 90% e devolve o dano ÷ 7 + Força', familia: 'devolve' },
]

/** Em quem usa, sem teste: o alvo da passiva, do "Ligar e manter" e da forma. */
const ALVO_EM_SI: AlvoDaMecanica = { quem: 'si', forma: { tipo: 'um' } }

/** O custo dos exemplos do protótipo (`custo.v` do `habEmBranco` e de cada um). */
function custoEmSp(sp: number): readonly Custo[] {
  return sp === 0 ? [] : [{ recurso: 'sp', quanto: { fixo: sp }, quando: 'aoUsar' }]
}

/** A base sem golpe (passiva, "Ligar e manter", forma): em quem usa, não erra, sem efeito. */
function semGolpeEmSi(uso: UsoDaMecanica | undefined, sp: number, pecas: readonly PecaDaMecanica[]): MecanicaV1 {
  return { versao: 5, ...(uso === undefined ? {} : { uso }), acao: 'livre', custos: custoEmSp(sp), limite: {}, alvo: ALVO_EM_SI, teste: { tipo: 'naoErra' }, efeitos: [], pecas }
}

/** M3 (D6): a mecânica da Passiva que a forma mantém por baixo: só o gatilho, em si, sem custo. */
export function mecanicaDaPassivaDaForma(gatilho: PecaDaMecanica): MecanicaV1 {
  return semGolpeEmSi('passiva', 0, [gatilho])
}

/** A forma do grupo Dragão do protótipo (Híbrida e Fúria): dura até desligar, sem ação a mais, sem Fadiga. */
function formaDoDragao(mudar: Partial<Omit<PecaTransformacao, 'tipo'>>): PecaTransformacao {
  return { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, fadiga: false, naoErra: false, grupo: 'Dragão', ...mudar }
}

/** A mecânica de um dos 10 modelos novos (os números do exemplo do protótipo). */
export function mecanicaDoModeloNovo(id: IdDoModeloNovo, sistema: SistemaDeRpg): MecanicaV1 {
  const golpe = mecanicaDoModelo('golpe', sistema)
  const custo10 = custoEmSp(10)
  switch (id) {
    case 'grandeChifre': {
      const pergunta = PECA_DE_PARTIDA.pergunta
      return {
        ...golpe,
        versao: 5,
        custos: custo10,
        dano: danoDe(formulaComAtributos(sistema, ['forca'], 35)),
        golpe: { bate: { tipo: 'impacto', regra: REGRA_DE_PARTIDA.impacto } },
        pecas: [{ ...pergunta, perguntas: pergunta.perguntas.map((uma) => ({ ...uma, texto: 'Como o chifre pega?' })) }],
      }
    }
    case 'imbuirElementos':
      return { ...semGolpeEmSi('manter', 10, [{ tipo: 'imbuir', elementos: ELEMENTOS_DE_FABRICA.filter((elemento) => ['fogo', 'gelo', 'eletricidade'].includes(elemento.id)) }]), acao: 'bonus' }
    case 'folegoDeBatalha':
      return semGolpeEmSi('passiva', 0, [
        { tipo: 'gatilho', quando: 'comeco', n: 2, vezes: 'sempre', pergunta: false, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] },
        {
          tipo: 'gatilho',
          quando: 'vidaAbaixo',
          n: 50,
          vezes: 'umaPorBatalha',
          pergunta: false,
          efeitos: [
            { tipo: 'escudo', valor: 40 },
            { tipo: 'atributo', atributo: 'resistencia', valor: 15, turnos: 2 },
          ],
        },
        { tipo: 'gatilho', quando: 'aoCair', n: 2, vezes: 'umaPorBatalha', pergunta: false, ficaCom: 1, efeitos: [{ tipo: 'aviso', texto: 'Recuperação Espantosa: ficou de pé com 1 de vida.' }] },
      ])
    case 'sangueDeOgro':
      return semGolpeEmSi('passiva', 0, [{ ...PECA_DE_PARTIDA.raca, naoDesvia: true, naoDesviaQuem: 'dono' }])
    case 'aCacadaComeca':
      return {
        ...semGolpeEmSi(undefined, 30, [
          {
            ...PECA_DE_PARTIDA.transformacao,
            dura: 3,
            acoes: 1,
            marca: true,
            mods: [{ atributo: 'agilidade', valor: 20 }],
            fadigaTurnos: 2,
            fadigaMods: [
              { atributo: 'agilidade', valor: -10 },
              { atributo: 'forca', valor: -10 },
            ],
          },
        ]),
        acao: 'completa',
        limite: { overload: true },
      }
    case 'focoDoAtirador':
      return {
        ...semGolpeEmSi(undefined, 10, [
          {
            tipo: 'status',
            quem: 'si',
            itens: [
              { atributo: 'percepcao', modo: 'fixo', valor: 10, porcento: 50, de: 'determinacao', dura: 'turnos', turnos: 3 },
              { atributo: 'forca', modo: 'formula', valor: 0, porcento: 50, de: 'determinacao', dura: 'batalha', turnos: 3 },
            ],
          },
        ]),
        acao: 'simples',
      }
    case 'formaHibrida':
      return {
        ...semGolpeEmSi('manter', 15, [
          formaDoDragao({
            deslocamento: 1,
            mods: [
              { atributo: 'forca', valor: 10 },
              { atributo: 'resistencia', valor: 10 },
            ],
          }),
        ]),
        limite: { usosPorBatalha: 2 },
      }
    case 'furiaDoDragao':
      return { ...semGolpeEmSi('manter', 20, [formaDoDragao({ danoRecebido: -10, mods: [{ atributo: 'forca', valor: 20 }] })]), limite: { usosPorBatalha: 1 } }
    case 'corteGelado':
      return {
        ...golpe,
        versao: 5,
        custos: custo10,
        dano: danoDe(formulaComAtributos(sistema, ['agilidade'], 25)),
        golpe: { bate: { tipo: 'cortante', regra: REGRA_DE_PARTIDA.cortante } },
        pecas: [{ ...PECA_DE_PARTIDA.diminui, valor: 5, ritmo: 'depois', depoisDe: 1, depoisVezes: 'cada', teto: true, tetoValor: 15, volta: 'turnos', voltaEm: 4 }],
      }
    case 'armaduraHumana':
      return { ...daReacao(15, 0, { defesa: { tipo: 'fica', porcento: 10 } }), versao: 5, limite: {}, pecas: [PECA_DE_PARTIDA.devolve] }
  }
}

/** O cartão como o texto o lê: sem as peças (a leitura do cartão montado não olha o texto). */
function soOTexto(cartao: CartaoDaFicha): CartaoDaFicha {
  const { mecanica: _pecas, mecanicaProposta: _proposta, ...texto } = cartao
  return texto
}

/** A ficha não tem SP nenhum (sem máximo e sem SP agora, ou máximo 0): um custo em SP travaria a técnica. */
function fichaSemSp(personagem: Personagem): boolean {
  return (personagem.maximos.sp ?? numeroDaFicha(personagem.recursos, 'sp')) <= 0
}

/** A ação que o campo Ação diz, quando é uma das peças (a Reação sozinha não é: a peça ainda não tem reação). */
function acaoDoCartao(modelo: MecanicaV1, lida: LeituraDaAcao): Pick<MecanicaV1, 'acao' | 'limite'> {
  const acao = lida.soReacao === true ? null : lida.acao
  const daPeca = acao === 'simples' || acao === 'bonus' || acao === 'completa' || acao === 'livre' ? acao : modelo.acao
  return { acao: daPeca, limite: lida.overload ? { ...modelo.limite, overload: true } : modelo.limite }
}

/**
 * O custo que o cartão diz: o número (0 = sem custo), "-" = sem custo, a
 * fórmula que fecha na ficha; vazio ou conta que não fecha = o do modelo,
 * menos na ficha sem SP, que entra sem custo.
 */
function custosDoCartao(modelo: MecanicaV1, lido: LeituraDoCusto, cartao: CartaoDaFicha, ficha: FichaDaPrevia): readonly Custo[] {
  const texto = (cartao.campos[CAMPO_DO_CUSTO] ?? '').trim()
  if (texto === '-') return []
  if (lido.tipo === 'valor') {
    if (lido.valor === 0) return []
    if (lido.valor <= CUSTO_MAX) return [{ recurso: lido.recurso, quanto: { fixo: lido.valor }, quando: lido.porTurno ? 'porTurno' : 'aoUsar' }]
  }
  if (lido.tipo === 'pergunta' && texto.length <= FORMULA_MAX && lerFormula(texto, { personagem: ficha.personagem, sistema: ficha.sistema, arma: null, vidaDoAlvo: null }).tipo === 'valor') {
    return [{ recurso: lido.recurso, quanto: { formula: texto }, quando: 'aoUsar' }]
  }
  return fichaSemSp(ficha.personagem) ? [] : modelo.custos
}

/**
 * O dano que o cartão diz (o da tabela à mão vence o campo Dano, como na batalha), quando a fórmula fecha; senão, o do modelo.
 * O modelo sem dano que ataca (o Debuff) leva o Dano escrito; a ajuda e a reação sozinha não dão dano.
 */
function danoDoCartao(modelo: MecanicaV1, cartao: CartaoDaFicha, ficha: FichaDaPrevia): Pick<MecanicaV1, 'dano'> {
  const doModelo: Pick<MecanicaV1, 'dano'> = modelo.dano === undefined ? {} : { dano: modelo.dano }
  const base = modelo.dano ?? (ehAjuda(modelo.alvo.quem) || modelo.uso === 'reacao' ? undefined : danoDe(''))
  if (base === undefined) return {}
  const formula = (formulaDaMecanica(cartao.id) ?? cartao.campos[CAMPO_DO_DANO] ?? '').trim()
  if (formula === '' || formula.length > FORMULA_MAX) return doModelo
  const lido = lerFormula(formula, { personagem: ficha.personagem, sistema: ficha.sistema, arma: null, vidaDoAlvo: null })
  // Célula com "Dano 1: … Dano 2: …" (o `aviso`) fica com o modelo: a peça leria só a primeira parte.
  if (lido.tipo === 'valor' && lido.aviso === undefined) return { dano: { ...base, base: { formula } } }
  if (lido.tipo === 'precisaArma') return { dano: { ...base, base: { formula }, arma: 'padrao' } }
  if (lido.tipo === 'precisaAlvo') return { dano: { ...base, base: { formula } } }
  return doModelo
}

/** O Tempo que o cartão diz (a recarga, os usos, a Overload); vazio, texto que não se lê ou número fora do teto = o do modelo. */
function limiteDoCartao(limite: MecanicaV1['limite'], tempo: LeituraDoTempo): MecanicaV1['limite'] {
  const { recarga: _recarga, usosPorBatalha: _usos, ...semTempo } = limite
  const cabe = (numero: number): boolean => numero >= 1 && numero <= LIMITE_MAX
  switch (tempo.tipo) {
    case 'recarga':
      return cabe(tempo.turnos) ? { ...semTempo, recarga: tempo.turnos } : limite
    case 'usos':
      return cabe(tempo.vezes) ? { ...semTempo, usosPorBatalha: tempo.vezes } : limite
    case 'overload':
      // "OVERLOAD" no Tempo é o limite inteiro (1 por batalha): a recarga do modelo diria outro Tempo.
      return { ...semTempo, overload: true }
    case 'livre':
    case 'texto':
      return limite
  }
}

/** "Cura Espírito*3 de HP" no Efeito do cartão: a quantia é o que fica entre "cura" e "de HP". */
const CURA_NO_TEXTO = /\bcurar?\s+(.+?)\s+(?:de\s+)?(?:hp|vida|pv)\b/i

/** A cura de HP que o Efeito escrito diz, quando a conta fecha na ficha; senão, a do modelo. */
function efeitosDoCartao(modelo: MecanicaV1, cartao: CartaoDaFicha, ficha: FichaDaPrevia): MecanicaV1['efeitos'] {
  const escrito = CURA_NO_TEXTO.exec(cartao.campos[CAMPO_DO_EFEITO] ?? '')?.[1]?.trim() ?? ''
  if (escrito === '' || escrito.length > FORMULA_MAX) return modelo.efeitos
  const lido = lerFormula(escrito, { personagem: ficha.personagem, sistema: ficha.sistema, arma: null, vidaDoAlvo: null })
  if (lido.tipo !== 'valor' || lido.aviso !== undefined) return modelo.efeitos
  const quanto: NumeroSimples = /^\d+$/.test(escrito) ? { fixo: Number.parseInt(escrito, 10) } : { formula: escrito }
  return modelo.efeitos.map((efeito) => (efeito.tipo === 'cura' && efeito.recurso === 'hp' ? { ...efeito, quanto } : efeito))
}

/**
 * O alvo que o campo `alcance` do cartão de texto diz (a mesma forma que a mira desenha, `alcanceDoCartao`):
 * o alvo escolhido leva o número (e o anel); a área vira a forma da peça. `null` = o cartão não diz (ou a forma
 * não cabe neste modelo): fica o do modelo.
 */
function alvoDoCartao(modelo: MecanicaV1, cartao: CartaoDaFicha): AlvoDaMecanica | null {
  const forma = cartao.alcance === undefined ? null : formaDoAlcanceGuardada(cartao.alcance)
  if (forma === null) return null
  const { alcance: _alcance, alcanceMinimo: _minimo, ...semAlcance } = modelo.alvo
  const escolhe = semAlcance.forma.tipo === 'um' || semAlcance.forma.tipo === 'varios'
  switch (forma.tipo) {
    case 'si':
      return ehAjuda(modelo.alvo.quem) ? { ...semAlcance, quem: 'si', forma: { tipo: 'um' } } : null
    case 'alvo':
      if (!escolhe) return null
      return forma.de === undefined ? { ...semAlcance, alcance: forma.ate } : { ...semAlcance, alcance: forma.ate, alcanceMinimo: forma.de }
    case 'linha':
      return { ...semAlcance, forma: forma.diagonal === true ? { tipo: 'linha', casas: forma.ate, diagonal: true } : { tipo: 'linha', casas: forma.ate } }
    case 'cruz':
    case 'leque':
      return { ...semAlcance, forma: { tipo: forma.tipo, casas: forma.ate } }
    case 'volta':
      return { ...semAlcance, forma: { tipo: 'raio', casas: forma.ate } }
    case 'frente':
      return { ...semAlcance, forma: { tipo: 'quadrado', lado: forma.lado, centro: 'frente' } }
    case 'ponto':
      return forma.raio !== undefined ? { ...semAlcance, forma: { tipo: 'raio', casas: forma.raio, centro: 'ponto' }, alcance: forma.ate } : { ...semAlcance, forma: { tipo: 'quadrado', lado: forma.lado, centro: 'ponto' }, alcance: forma.ate }
    case 'ficha':
      return forma.raio !== undefined ? { ...semAlcance, forma: { tipo: 'raio', casas: forma.raio, centro: 'alvo' }, alcance: forma.ate } : null
  }
}

/** A troca só entra se a mecânica continua valendo (a peça que o editor recusaria fica a do modelo). */
function seVale(antes: MecanicaV1, depois: MecanicaV1, ficha: FichaDaPrevia): MecanicaV1 {
  return problemaDaMecanica(depois, ficha) === null ? depois : antes
}

/**
 * B02 (docs/design/habilidades/ANALISE.md): o modelo pronto NO CARTÃO. Os
 * números de fábrica (Força + 20, 30 SP) só ficam onde o cartão não diz nada:
 * a Ação, o Custo, o Tempo, o Dano, a cura e o alcance vêm do que a batalha lê
 * hoje do texto e da tabela à mão (`leituraDaTecnica`). O NPC com Dano "80" e
 * 0 de SP sai com 80 e sem custo. Regra do dono: o Montar não diz uma coisa e
 * o texto outra ("Ação Simples" continua Simples, "Tempo 2" continua 2).
 */
export function mecanicaDoModeloNoCartao(id: IdDoModelo, ficha: FichaDaPrevia, cartao: CartaoDaFicha): MecanicaV1 {
  const modelo = mecanicaDoModelo(id, ficha.sistema)
  const texto = soOTexto(cartao)
  const lido = leituraDaTecnica(texto, { personagem: ficha.personagem, sistema: ficha.sistema })
  const daAcao = acaoDoCartao(modelo, lido.acaoDaFicha)
  const noCartao: MecanicaV1 = { ...modelo, acao: daAcao.acao, limite: limiteDoCartao(daAcao.limite, lido.tempo), custos: custosDoCartao(modelo, lido.custo, texto, ficha), efeitos: efeitosDoCartao(modelo, texto, ficha), ...danoDoCartao(modelo, texto, ficha) }
  const alvo = alvoDoCartao(noCartao, texto)
  const comAlvo = alvo === null ? noCartao : seVale(noCartao, { ...noCartao, alvo }, ficha)
  // "Reação/Ação Simples": também no lugar da reação (a defesa de partida do editor). A Reação sozinha já escolheu o modelo de reação.
  const tambemReacao = lido.acaoDaFicha.tambemReacao && lido.acaoDaFicha.soReacao !== true && comAlvo.uso === undefined
  return tambemReacao ? seVale(comAlvo, trocarUso(comAlvo, 'ativaOuReacao'), ficha) : comAlvo
}

/**
 * Fase 4: troca o "Quando usa". Na reação entra uma defesa (a que já havia,
 * ou "anula"); só no lugar da reação saem o dano e os efeitos da vez (lá eles
 * não rodariam), ficando o selo em quem atacou e os lembretes. De volta à vez,
 * a reação e o "em quem atacou" saem.
 */
export function trocarUso(mecanica: MecanicaV1, uso: UsoDaMecanica): MecanicaV1 {
  const { uso: _uso, reacao: _reacao, dano: _dano, ...base } = mecanica
  if (uso === 'ativa') return { ...base, ...(mecanica.dano === undefined ? {} : { dano: mecanica.dano }), efeitos: mecanica.efeitos.map(semAtacante) }
  if (uso === 'passiva' || uso === 'manter') {
    // Versão 5 (D6, D7): a passiva e o "Ligar e manter" não batem. Saem o dano, o tipo do golpe e a reação;
    // o alvo vira quem usa (a tela não mostra o Alcance nelas). Sai a Overload: a forma Overload é a
    // Overload com a peça Transformação, não esta.
    const { golpe: _golpe, ...semGolpe } = base
    const { overload: _overload, ...limite } = mecanica.limite
    return { ...semGolpe, uso, limite, alvo: ALVO_EM_SI, teste: { tipo: 'naoErra' }, efeitos: mecanica.efeitos.map(semAtacante) }
  }
  const reacao: ReacaoDaMecanica = mecanica.reacao ?? { defesa: { tipo: 'anula' } }
  if (uso === 'ativaOuReacao') return { ...base, ...(mecanica.dano === undefined ? {} : { dano: mecanica.dano }), uso, reacao }
  const efeitos = mecanica.efeitos.filter((efeito) => efeito.tipo === 'aMao' || (efeito.tipo === 'selo' && efeito.em === 'atacante'))
  // Fase ED1: só no lugar da reação não há golpe da vez, então o tipo do golpe sai junto.
  const { golpe: _golpe, ...semGolpe } = base
  return { ...semGolpe, uso, reacao, efeitos }
}

/** O selo volta a pegar no alvo do golpe. */
function semAtacante(efeito: Efeito): Efeito {
  if (efeito.tipo !== 'selo' || efeito.em === undefined) return efeito
  const { em: _em, ...noAlvo } = efeito
  return noAlvo
}

/** A mecânica como o cartão a guarda (cópia funda, só JSON). */
export function guardarMecanica(mecanica: MecanicaV1): MecanicaGuardada {
  // Fase 4: só a mecânica com peça da versão 2 (a reação) grava 2; o resto continua 1 e abre no app de antes e no Lobby.
  // "Na vez" é o padrão: sem a chave, a mecânica volta a caber na versão 1.
  // Fase B do alcance: a cruz, o leque, o anel e o selo do alcance gravam 3; sem eles, a de antes (a 3 lida que perdeu a peça volta a 2 ou 1).
  // Fase ED1: o tipo do golpe grava 4 (a ESCOLHA, nunca as peças montadas); sem tipo, a chave sai e vale a de antes.
  // Rework das habilidades (D1): a peça nova ou o uso novo gravam 5, com as peças só no que difere do
  // padrão (`pecasParaGuardar`); sem elas, a lista sai e vale a de antes (1 a 4, o app de antes lê).
  const { golpe: _golpe, pecas, ...semGolpe } = mecanica
  const golpe = golpeQueVale(mecanica.golpe)
  const { uso: _uso, ...semUso } = semGolpe
  const comGolpe = { ...semGolpe, ...(golpe === undefined ? {} : { golpe }) }
  // Kit magnético (D1): a Ação de Movimento, o corpo a corpo, a etiqueta, os valores e as peças da 6 gravam 6; sem eles, a de antes.
  const comPecas = { ...comGolpe, ...(pecas === undefined || pecas.length === 0 ? {} : { pecas: pecasParaGuardar(pecas) }) }
  // Condições personalizáveis (E2): a condição escolhida, as pilhas, a força e as opções novas das peças gravam 7; sem elas, a de antes.
  // Laboratório (L2): a Invocação completa grava 8; a Invocação de antes, a de antes.
  // LC-2: a condição criada na técnica com o símbolo digitado grava 9; sem ele, a de antes.
  // Laboratório (L3): o Devolve o golpe combinável grava 10; o Devolve de antes, a de antes.
  // Laboratório (L5 GAT): os gatilhos novos gravam 11. L6 (LAD): o alvo caído fora dos aliados (o Erguer) grava 12.
  // Laboratório (L7 MOV): os rumos novos do Mover gravam 13.
  // L10d: e a condição posta com o crítico de peça grava 13 (a 0.6.22 a lê); o que entrou depois da 0.6.22 (o bando do
  // Reviver, as partes novas da Transformação) grava 14.
  // Transformações (M1): as partes novas da forma (a Fadiga em %, o multiplica, o "não deixa desligar") gravam 15.
  // Pedido de 07/12/2026: o "até tirarem" da condição do gatilho grava 16.
  const versionada = precisaDaVersao16(mecanica)
    ? { ...comPecas, versao: 16 }
    : precisaDaVersao15(mecanica)
    ? { ...comPecas, versao: 15 }
    : precisaDaVersao14(mecanica)
    ? { ...comPecas, versao: 14 }
    : precisaDaVersao13(mecanica) || criticoNaCondicaoDaTecnica(mecanica)
    ? { ...comPecas, versao: 13 }
    : precisaDaVersao12(mecanica)
    ? { ...comPecas, versao: 12 }
    : precisaDaVersao11(mecanica)
    ? { ...comPecas, versao: 11 }
    : precisaDaVersao10(mecanica)
    ? { ...comPecas, versao: 10 }
    : precisaDaVersao9(mecanica)
    ? { ...comPecas, versao: 9 }
    : precisaDaVersao8(mecanica)
    ? { ...comPecas, versao: 8 }
    : precisaDaVersao7(mecanica)
    ? { ...comPecas, versao: 7 }
    : precisaDaVersao6(mecanica)
    ? { ...comPecas, versao: 6 }
    : precisaDaVersao5(mecanica)
    ? { ...comPecas, versao: 5 }
    : precisaDaVersao4(mecanica)
      ? { ...comGolpe, versao: 4 }
      : precisaDaVersao3(semGolpe)
        ? { ...semGolpe, versao: 3 }
        : precisaDaVersao2(semGolpe)
          ? migrarV1ParaV2(semGolpe)
          : { ...semUso, versao: VERSAO_GRAVADA }
  const copia: unknown = JSON.parse(JSON.stringify(versionada))
  return typeof copia === 'object' && copia !== null && !Array.isArray(copia) ? { ...copia } : {}
}

const vazio = (texto: string): boolean => texto.trim() === ''

/** Os números da CD (sem o "pega sem teste"). */
function numerosDaCd(cd: CdDoTeste): NumeroSimples[] {
  if (!('porCarga' in cd)) return [cd]
  return cd.porCarga.filter((numero): numero is NumeroSimples => numero !== 'automatico')
}

/**
 * Construtor C4: o que o teste pede com a ficha de quem usa, em frase: o
 * atributo que o sistema tem e a fórmula da CD que fecha ("12 + mod(Carisma)").
 */
function problemaDoTeste(teste: Teste, ficha: FichaDaPrevia): string | null {
  if (!testeRolado(teste)) return null
  const quem = teste.tipo === 'resistencia' ? [teste.alvo] : [teste.usuario, teste.alvo]
  if (quem.some((lado) => !ficha.sistema.atributos.some((atributo) => atributo.id === lado.atributo))) return 'o atributo do teste não existe neste sistema'
  if (teste.tipo !== 'resistencia') return null
  // 'Ficou da 9b-FOR' (a): a CD com 'do alvo' fecha alvo a alvo, na batalha.
  const fecha = numerosDaCd(teste.cd).every((numero) => 'fixo' in numero || cdDaExpressao(numero.formula, { personagem: ficha.personagem }, ficha.sistema) !== null || cdPedeOAlvo(numero.formula, { personagem: ficha.personagem }, ficha.sistema))
  return fecha ? null : 'a fórmula da CD não fecha com esta ficha'
}

/** O que falta preencher, em frase de quem monta (antes do motivo técnico da leitura). */
function faltaPreencher(mecanica: MecanicaV1): string | null {
  const custo = mecanica.custos.find((item) => 'formula' in item.quanto && vazio(item.quanto.formula))
  if (custo !== undefined) return 'falta a fórmula do custo'
  if (mecanica.teste.tipo === 'resistencia' && numerosDaCd(mecanica.teste.cd).some((numero) => 'formula' in numero && vazio(numero.formula))) return 'falta a fórmula da CD'
  const { dano } = mecanica
  if (dano !== undefined && 'formula' in dano.base && vazio(dano.base.formula)) return 'falta a fórmula do dano'
  if (dano?.multiplicadores.extra?.some((extra) => vazio(extra.nome)) === true) return 'falta o nome de um multiplicador'
  for (const efeito of mecanica.efeitos) {
    if (efeito.tipo === 'selo' && vazio(efeito.nome)) return 'falta o nome do selo'
    if (efeito.tipo === 'aMao' && vazio(efeito.texto)) return 'um lembrete à mão está vazio'
    if (efeito.tipo === 'cura') {
      const numeros = 'porCarga' in efeito.quanto ? efeito.quanto.porCarga : [efeito.quanto]
      if (numeros.some((numero) => 'formula' in numero && vazio(numero.formula))) return 'falta quanto a cura cura'
    }
  }
  return null
}

/** Os números de um `Numero` (o de sempre ou os 4 da Concentração). */
function numerosDe(numero: Numero): readonly NumeroSimples[] {
  return 'porCarga' in numero ? numero.porCarga : [numero]
}

/** Só dígitos acima do teto: o editor guarda como "fórmula" (`numeroDoTexto`), e a leitura das peças não confere fórmula contra o teto. */
function numeroAcimaDoTeto(numero: NumeroSimples, teto: number): boolean {
  if (!('formula' in numero)) return false
  const limpo = numero.formula.trim()
  return /^\d+$/.test(limpo) && Number(limpo) > teto
}

const tetoEscrito = (teto: number): string => teto.toLocaleString('pt-BR')

/** B19: o número digitado acima do teto (CD 150, cura 9999999) é recusado com a frase, em vez de passar como fórmula. */
function acimaDoTeto(mecanica: MecanicaV1): string | null {
  if (mecanica.custos.some((custo) => !('porcento' in custo.quanto) && numeroAcimaDoTeto(custo.quanto, CUSTO_MAX))) return `o custo passa do teto de ${tetoEscrito(CUSTO_MAX)}`
  if (mecanica.teste.tipo === 'resistencia' && numerosDaCd(mecanica.teste.cd).some((numero) => numeroAcimaDoTeto(numero, CD_MAX))) return `a CD passa do teto de ${CD_MAX}`
  if (mecanica.dano !== undefined && !('porcento' in mecanica.dano.base) && numeroAcimaDoTeto(mecanica.dano.base, DANO_MAX)) return `o dano passa do teto de ${tetoEscrito(DANO_MAX)}`
  const curaDemais = mecanica.efeitos.some((efeito) => efeito.tipo === 'cura' && !('porcento' in efeito.quanto) && numerosDe(efeito.quanto).some((numero) => numeroAcimaDoTeto(numero, DANO_MAX)))
  return curaDemais ? `a cura passa do teto de ${tetoEscrito(DANO_MAX)}` : null
}

/**
 * O motivo de a mecânica do editor não valer ainda; `null` = o motor aceita.
 * Com a `ficha` (construtor C4), também o que o teste pede dela.
 */
export function problemaDaMecanica(mecanica: MecanicaV1, ficha?: FichaDaPrevia): string | null {
  const falta = faltaPreencher(mecanica) ?? acimaDoTeto(mecanica)
  if (falta !== null) return falta
  const lida = lerMecanica(guardarMecanica(mecanica))
  if (lida.tipo === 'invalida') return lida.motivo
  return ficha === undefined ? null : problemaDoTeste(mecanica.teste, ficha)
}

/** Mesma mecânica (ordem das chaves conta pouco: as duas saem do mesmo editor ou do mesmo fio). */
export function mesmaMecanica(a: MecanicaGuardada | undefined, b: MecanicaGuardada | undefined): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

// ─── As regras que a tela segue ao trocar uma peça ──────────────────────────

/** Ajuda: o golpe pega em quem usa ou num aliado (cura e tirar selos só valem aí). */
export function ehAjuda(quem: QuemOAlvoPega): boolean {
  return quem === 'aliados' || quem === 'si'
}

/** A mecânica tem cura ou tira selos (prende o alvo em aliado ou em si). */
export function temLimpeza(mecanica: MecanicaV1): boolean {
  // Fase 5: a cura em quem usa (o golpe que cura quem bate) não prende o alvo.
  return mecanica.efeitos.some((efeito) => (efeito.tipo === 'cura' && efeito.em === undefined) || efeito.tipo === 'tirarSelos')
}

/**
 * Por que este "quem" não pode ser escolhido agora; `null` = pode. A forma
 * se ajusta sozinha (`trocarQuem`), a cura não: ela é do mestre.
 */
export function motivoDoQuem(mecanica: MecanicaV1, quem: QuemOAlvoPega): string | null {
  // L6 (LAD): o reviver também pega o inimigo caído (o Erguer, com a condição "Luta por quem pôs"); em si e em todos, não.
  if ((quem === 'si' || quem === 'todos') && mecanica.efeitos.some((efeito) => efeito.tipo === 'reviver')) return 'Reviver só pega num caído escolhido (aliado ou inimigo).'
  return null
}

/**
 * Troca quem o golpe pega: "em si" é um alvo só (o resto guarda a forma).
 * Natureza do selo acompanha. Ajuda não testa (C4): o teste rolado volta a
 * "reage normal", que na ajuda não pede reação.
 */
export function trocarQuem(mecanica: MecanicaV1, quem: QuemOAlvoPega): MecanicaV1 {
  const forma: FormaDoAlvo = quem === 'si' ? { tipo: 'um' } : mecanica.alvo.forma
  const natureza: 'buff' | 'debuff' = ehAjuda(quem) ? 'buff' : 'debuff'
  const efeitos = mecanica.efeitos.map((efeito) => (efeito.tipo === 'selo' ? { ...efeito, natureza } : efeito))
  const teste: Teste = ehAjuda(quem) && testeRolado(mecanica.teste) ? { tipo: 'reacao' } : mecanica.teste
  // Fase 6: o alcance segue fora de "em si" (onde a forma ainda o aceita); o caído só nos aliados.
  const { alcance, alcanceMinimo } = mecanica.alvo
  // Fase B do alcance: o anel vai junto com o alcance (`alvoComForma` confere onde ele cabe).
  const alcances = quem === 'si' || alcance === undefined ? {} : { alcance, ...(alcanceMinimo === undefined ? {} : { alcanceMinimo }) }
  const alvo = alvoComForma({ quem, forma, ...alcances, ...(quem === 'aliados' && mecanica.alvo.estado !== undefined ? { estado: mecanica.alvo.estado } : {}), ...doAlvoQueFica(mecanica.alvo, quem) }, forma)
  return { ...mecanica, alvo, efeitos, teste }
}

/**
 * Kit magnético (editor): trocar em quem pega não apaga o que a pessoa marcou e ainda vale. O selo e a etiqueta
 * exigidos ficam sempre; o corpo a corpo fica fora de "em si" (o leitor o recusa lá); o alcance e a área "do valor"
 * passam pelo `alvoComForma`, que confere onde cabem.
 */
function doAlvoQueFica(antes: AlvoDaMecanica, quem: QuemOAlvoPega): Partial<AlvoDaMecanica> {
  const { exigeSelo, exigeEtiqueta, corpoACorpo, alcanceDoValor, areaDoValor } = antes
  return {
    ...(exigeSelo === undefined ? {} : { exigeSelo }),
    ...(exigeEtiqueta === undefined ? {} : { exigeEtiqueta }),
    ...(corpoACorpo === undefined || quem === 'si' ? {} : { corpoACorpo }),
    ...(alcanceDoValor === undefined ? {} : { alcanceDoValor }),
    ...(areaDoValor === undefined ? {} : { areaDoValor }),
  }
}

/** A forma nova com números de partida razoáveis (3x3 à frente, linha de 5, raio de 1, até 3). */
export function formaNova(tipo: FormaDoAlvo['tipo'], atual: FormaDoAlvo): FormaDoAlvo {
  if (tipo === atual.tipo) return atual
  switch (tipo) {
    case 'um':
      return { tipo }
    case 'varios':
      return { tipo, max: 3 }
    case 'linha':
      // "Inclui diagonal" ligada na linha nova (29/11/2026).
      return { tipo, casas: 5, diagonal: true }
    case 'quadrado':
      return { tipo, lado: 3, centro: 'frente' }
    case 'raio':
      return { tipo, casas: 1 }
    // Fase B do alcance: os números do protótipo (cruz de 3, leque de 3).
    case 'cruz':
    case 'leque':
      return { tipo, casas: 3 }
  }
}

/** Lado do quadrado em volta de quem usa: só ímpar (3x3 = 1 casa para cada lado). */
export function ladoValido(lado: number, centro: 'si' | 'frente' | 'ponto'): number {
  const inteiro = Math.max(1, Math.round(lado))
  // Fase 6: em volta de um ponto também (a casa do ponto no meio).
  return centro !== 'frente' && inteiro % 2 === 0 ? inteiro + 1 : inteiro
}

/**
 * Fase 6: o alvo com a forma nova; o alcance só fica onde ele mede algo (o
 * alvo escolhido ou o centro da área longe) e o caído só no alvo escolhido.
 */
export function alvoComForma(alvo: AlvoDaMecanica, forma: FormaDoAlvo): AlvoDaMecanica {
  const { alcance, alcanceMinimo, estado, alcanceDoValor, areaDoValor, ...resto } = alvo
  const escolhido = forma.tipo === 'um' || forma.tipo === 'varios'
  const novo: AlvoDaMecanica = { ...resto, forma }
  if (alcance !== undefined && (escolhido || centroDaArea(forma) !== null)) novo.alcance = alcance
  // Fase B do alcance: o anel só no alvo escolhido, e só com o alcance que ele limita.
  if (alcanceMinimo !== undefined && escolhido && novo.alcance !== undefined) novo.alcanceMinimo = alcanceMinimo
  if (estado !== undefined && escolhido) novo.estado = estado
  // Kit magnético (D8): o "do valor" só fica onde o número de reserva dele fica (o leitor recusa o resto).
  if (alcanceDoValor !== undefined && alcanceAceitaOValor(novo)) novo.alcanceDoValor = alcanceDoValor
  if (areaDoValor !== undefined && areaAceitaOValor(forma)) novo.areaDoValor = areaDoValor
  return novo
}

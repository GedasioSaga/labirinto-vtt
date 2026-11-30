import { tecnicasNoMenu, type TecnicaNoMenu } from '../batalha/acoes'
import { lerMarca } from '../batalha/marca'
import { pecasDoCartao } from '../batalha/mecanica/leitura'
import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { AindaNaoFaz, CoberturaDoBalanco, FichaDeFora } from './balanceadorComum'
import { COBERTURA_DAS_FORMAS, COBERTURA_DAS_PECAS, COBERTURA_DOS_EFEITOS, COBERTURA_DOS_USOS, type Cobertura } from './coberturaDoRobo'
import type { LutadoresDoTreino } from './mesaEmMemoria'
import { OPCOES_NO_MENU, opcoesDesligadas, type OpcoesDoRobo } from './opcoesDoRobo'
import { motivoDoPulo, opcaoDaTecnica } from './robo'

/**
 * O INVENTÁRIO DA LUTA (B4 do balanceador completo, docs/design/balanceador-completo/PLANO.md §3.3): o que cada ficha
 * da luta tem e o robô deixa de fora, lido UMA vez antes das lutas, com as mesmas leituras do robô (`tecnicasNoMenu`
 * fora da luta, `motivoDoPulo`, o registro de cobertura). Depois das N lutas, `coberturaDoBalanco` junta os usos e diz o
 * que nunca saiu. Puro: sem React, sem store.
 */

/** Uma técnica que o robô sabe usar, com a opção do menu que a liga (`null` = sai sempre). */
export interface TecnicaUsavel {
  id: string
  nome: string
  opcao: keyof OpcoesDoRobo | null
}

/** O inventário de uma ficha de origem (as cópias dela na luta somam os usos). */
export interface FichaNoInventario {
  origem: string
  nome: string
  /** Os ids das vagas desta ficha na luta. */
  vagas: readonly string[]
  puladas: FichaDeFora['tecnicas']
  usaveis: readonly TecnicaUsavel[]
}

export interface InventarioDaLuta {
  fichas: readonly FichaNoInventario[]
  aindaNao: readonly AindaNaoFaz[]
}

/** As linhas do registro que a técnica usa (o uso, a forma do alvo, os efeitos e as peças). */
function coberturasDaTecnica(tecnica: TecnicaNoMenu): Cobertura[] {
  const mecanica = pecasDoCartao(tecnica.cartao)
  if (mecanica === null) return []
  return [
    COBERTURA_DOS_USOS[mecanica.uso ?? 'ativa'],
    COBERTURA_DAS_FORMAS[mecanica.alvo.forma.tipo],
    ...mecanica.efeitos.map((efeito) => COBERTURA_DOS_EFEITOS[efeito.tipo]),
    ...(mecanica.pecas ?? []).map((peca) => COBERTURA_DAS_PECAS[peca.tipo]),
  ]
}

function temInvocacao(tecnica: TecnicaNoMenu): boolean {
  return (pecasDoCartao(tecnica.cartao)?.pecas ?? []).some((peca) => peca.tipo === 'invocacao')
}

/** A opção que liga a técnica que o robô usa: a marca, a passiva, a invocação, a cura e o apoio têm a sua; o golpe sai sempre. */
function opcaoDaUsavel(tecnica: TecnicaNoMenu, sistema: SistemaDeRpg): keyof OpcoesDoRobo | null {
  if (tecnica.acao === 'passiva') return lerMarca(tecnica.cartao, sistema) === null ? 'passivas' : 'marca'
  if (temInvocacao(tecnica)) return 'invocacao'
  return opcaoDaTecnica(tecnica)
}

/** As técnicas da ficha, uma vez cada (o menu repete a técnica por arma). */
function tecnicasDaFicha(personagem: Personagem, sistema: SistemaDeRpg): TecnicaNoMenu[] {
  const vistas = new Set<string>()
  return tecnicasNoMenu(personagem, sistema, undefined, null, null).filter((tecnica) => {
    if (vistas.has(tecnica.cartao.id)) return false
    vistas.add(tecnica.cartao.id)
    return true
  })
}

/** Lê as técnicas de uma ficha: as puladas (com o motivo), as usáveis, e põe em `aindaNao` o que o robô não faz delas. */
function lerAFicha(copia: Personagem, sistema: SistemaDeRpg, aindaNao: Map<string, Set<string>>): Pick<FichaNoInventario, 'puladas' | 'usaveis'> {
  const puladas: { nome: string; motivo: string }[] = []
  const usaveis: TecnicaUsavel[] = []
  for (const tecnica of tecnicasDaFicha(copia, sistema)) {
    // A invocação não tem dano nem cura: o `motivoDoPulo` a daria por "sem papel", e quem a usa é o robô dos invocados.
    const motivo = temInvocacao(tecnica) ? null : motivoDoPulo(tecnica, copia, sistema)
    if (motivo !== null) {
      puladas.push({ nome: tecnica.cartao.nome, motivo })
      continue
    }
    usaveis.push({ id: tecnica.cartao.id, nome: tecnica.cartao.nome, opcao: opcaoDaUsavel(tecnica, sistema) })
    for (const cobertura of coberturasDaTecnica(tecnica)) {
      if (cobertura.como !== 'pula') continue
      const onde = aindaNao.get(cobertura.motivo) ?? new Set<string>()
      onde.add(`${tecnica.cartao.nome} (${copia.nome})`)
      aindaNao.set(cobertura.motivo, onde)
    }
  }
  return { puladas, usaveis }
}

/** O inventário das fichas da luta. Sem sistema, o menu não lê técnica nenhuma: as fichas entram sem técnicas. */
export function inventarioDaLuta(lutadores: LutadoresDoTreino, sistema: SistemaDeRpg | null): InventarioDaLuta {
  const porId = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  const fichas = new Map<string, FichaNoInventario>()
  const aindaNao = new Map<string, Set<string>>()
  for (const vaga of lutadores.vagas) {
    const ja = fichas.get(vaga.origem)
    if (ja !== undefined) {
      fichas.set(vaga.origem, { ...ja, vagas: [...ja.vagas, vaga.id] })
      continue
    }
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) continue
    const lidas = sistema === null ? { puladas: [], usaveis: [] } : lerAFicha(copia, sistema, aindaNao)
    fichas.set(vaga.origem, { origem: vaga.origem, nome: copia.nome, vagas: [vaga.id], ...lidas })
  }
  return { fichas: [...fichas.values()], aindaNao: [...aindaNao].map(([motivo, onde]) => ({ motivo, onde: [...onde] })) }
}

/** O rótulo da opção no menu (o mesmo do "Desligado por você"). */
function rotuloDaOpcao(chave: keyof OpcoesDoRobo): string {
  return OPCOES_NO_MENU.find((linha) => linha.chave === chave)?.rotulo ?? chave
}

/**
 * O "O que ficou de fora" do balanço: o inventário mais os usos das N lutas (`usosDaVaga`: o id do cartão = vezes, de
 * todas as lutas). A técnica usável com 0 usos é "nunca usada", com a opção desligada que a tirou, quando é o caso.
 */
export function coberturaDoBalanco(inventario: InventarioDaLuta, opcoes: OpcoesDoRobo, n: number, usosDaVaga: (vaga: string) => ReadonlyMap<string, number> | undefined): CoberturaDoBalanco {
  const nuncaUsadas: FichaDeFora[] = []
  for (const ficha of inventario.fichas) {
    const usou = (id: string): boolean => ficha.vagas.some((vaga) => (usosDaVaga(vaga)?.get(id) ?? 0) > 0)
    const tecnicas = ficha.usaveis
      .filter((tecnica) => !usou(tecnica.id))
      .map((tecnica) => ({
        nome: tecnica.nome,
        motivo: tecnica.opcao !== null && !opcoes[tecnica.opcao] ? `${rotuloDaOpcao(tecnica.opcao)} desligado` : `nunca usada em ${n} ${n === 1 ? 'luta' : 'lutas'}`,
      }))
    if (tecnicas.length > 0) nuncaUsadas.push({ origem: ficha.origem, nome: ficha.nome, tecnicas })
  }
  return {
    desligadas: opcoesDesligadas(opcoes),
    aindaNao: inventario.aindaNao,
    puladas: inventario.fichas.filter((ficha) => ficha.puladas.length > 0).map((ficha) => ({ origem: ficha.origem, nome: ficha.nome, tecnicas: ficha.puladas })),
    nuncaUsadas,
  }
}

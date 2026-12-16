/** Fatia da store do mapa: pintar, apagar e mudar o GÁS PINTADO (`types/mapa/gas.ts`), cada passo com desfazer. */
import type { MapData } from '../../types/map'
import type { GasDaCena, RespostaProntaDoGas } from '../../types/mapa/gas'
import { comPincelada, respostaDoGas, type Casa } from '../../regras/gas'
import type { ContextoDaStore } from './contexto'

export interface PinceladaDoMestre {
  casas: readonly Casa[]
  modo: 'pincel' | 'borracha'
  cor: string
}

/** O que o painel muda num gás: `resposta: null` volta à de fábrica (desligada). */
export interface MudancaDoGas {
  resposta?: RespostaProntaDoGas | null
  secret?: boolean
}

export interface AcoesDoGas {
  /** Uma pincelada inteira, no piso em edição: um passo só do desfazer. Devolve se algo mudou (`false` = nada, ou o teto de gases). */
  pintarGas: (pincelada: PinceladaDoMestre) => boolean
  /** `juntar`: a mesma chave em sequência é um passo só do desfazer (o número do dano digitado). */
  mudarGas: (id: string, mudanca: MudancaDoGas, juntar?: string) => void
  /** "Tirar todo o gás da cena": todos os gases, de todos os andares, num passo só. */
  tirarTodoOGas: () => void
}

function comGas(map: MapData, gas: GasDaCena | undefined): MapData {
  if (gas !== undefined) return { ...map, gas }
  const semGas = { ...map }
  delete semGas.gas
  return semGas
}

export function criarFatiaDoGas(ctx: ContextoDaStore): AcoesDoGas {
  const { get, withHistory } = ctx
  return {
    pintarGas: (pincelada) => {
      const { map, pisoAtivo } = get()
      // O mapa mede em casas; a grade do gás, em px de mundo.
      const nova = comPincelada(map.gas, { ...pincelada, piso: pisoAtivo }, { casa: map.grid, largura: map.width * map.grid, altura: map.height * map.grid }, () => crypto.randomUUID())
      if (nova === null) return false
      // O passo nasce no piso 0: o andar de cada casa já está dentro do gás, e o gás não é uma entidade com `piso`.
      withHistory((m) => comGas(m, nova), undefined, 0)
      return true
    },
    mudarGas: (id, mudanca, juntar) => {
      const gas = get().map.gas
      if (gas === undefined || !gas.gases.some((g) => g.id === id)) return
      const gases = gas.gases.map((g) => {
        if (g.id !== id) return g
        const novo = { ...g }
        if (mudanca.resposta === null) delete novo.resposta
        else if (mudanca.resposta !== undefined) novo.resposta = respostaDoGas(mudanca.resposta)
        if (mudanca.secret === true) novo.secret = true
        else if (mudanca.secret === false) delete novo.secret
        return novo
      })
      withHistory((m) => comGas(m, { ...gas, gases }), juntar)
    },
    tirarTodoOGas: () => {
      if (get().map.gas === undefined) return
      withHistory((m) => comGas(m, undefined))
    },
  }
}

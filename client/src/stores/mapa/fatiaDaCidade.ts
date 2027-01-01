/** Fatia da store do mapa: a cidade de casas leves (P30). A conta corre fora daqui (`stores/cidade/fazerACidade.ts`); aqui só entra o resultado. */
import { camadaTravada } from '../../lib/camadas/trava'
import { pecasPorCimaDaPintura } from '../../lib/pinturaDeCima'
import { comCasasMostradas, comPortaDaCasaAberta, comTelhadoFechado } from '../../regras/cidade/abertas'
import { comACasaAberta } from '../../regras/cidade/abrirCasa'
import { comACidade } from '../../regras/cidade/noMapa'
import type { MapStoreState } from './estado'
import type { ContextoDaStore } from './contexto'

export function criarFatiaDaCidade({ set, get, withHistory, barradoPelaCamada, terrenoBarrado }: ContextoDaStore) {
  /** As casas são da camada Telhados, e as ruas delas, da Terreno: o cadeado de qualquer uma segura o bairro. */
  const barrada = (): boolean => {
    const travada = camadaTravada(get().map, 'telhados')
    return barradoPelaCamada(travada === null ? [] : [travada]) || terrenoBarrado()
  }
  return {
    porACidade: (resposta, { juntar, noPasso, tempestade } = {}) => {
      if (resposta.igual || barrada()) return false
      if (noPasso !== undefined && noPasso === get().past) set((s) => ({ map: comACidade(s.map, resposta, tempestade), future: [] }))
      // A cidade só existe no térreo, mesmo com o mestre construindo noutro andar: o portão nasce nele.
      else withHistory((m) => comACidade(m, resposta, tempestade), juntar, 0)
      return true
    },
    mudarNaObra: (mudar, noPasso) => {
      if (barrada()) return false
      // A rua desta leva cobre a pintura que já estava ali, como a que nasce num passo novo.
      if (noPasso !== undefined && noPasso === get().past) set((s) => ({ map: pecasPorCimaDaPintura(s.map, mudar(s.map), { soOndeCobre: true }), future: [] }))
      else withHistory(mudar, undefined, 0)
      return true
    },
    porDoConstrutor: (mudar, juntar) => {
      if (barrada()) return false
      withHistory(mudar, juntar, 0)
      return true
    },
    porCasaAberta: (casa, pronta) => {
      if (get().map.cidade?.casas.includes(casa) !== true || barrada()) return false
      // No térreo, como em `porACidade`.
      withHistory((m) => comACasaAberta(m, casa, pronta, () => crypto.randomUUID()), undefined, 0)
      return true
    },
    fecharTelhadoDaCasa: (n, fechado) => {
      if (comTelhadoFechado(get().map, n, fechado) !== get().map) withHistory((m) => comTelhadoFechado(m, n, fechado))
    },
    abrirPortaDaCasa: (n) => {
      if (comPortaDaCasaAberta(get().map, n) !== get().map) withHistory((m) => comPortaDaCasaAberta(m, n))
    },
    mostrarCasa: (n) => {
      if (comCasasMostradas(get().map, [n]) !== get().map) withHistory((m) => comCasasMostradas(m, [n]))
    },
    porLuzesDaCidade: (luzes, juntar) => {
      const { cidade } = get().map
      if (cidade === undefined || cidade.luzes === luzes) return
      withHistory((m) => ({ ...m, cidade: { ...cidade, luzes } }), juntar)
    },
    porRuasAcesas: (ruasAcesas, juntar) => {
      const { cidade } = get().map
      if (cidade === undefined || (cidade.ruasAcesas ?? 0) === ruasAcesas) return
      const { ruasAcesas: _antes, ...resto } = cidade
      withHistory((m) => ({ ...m, cidade: ruasAcesas === 0 ? resto : { ...resto, ruasAcesas } }), juntar)
    },
    porCorDaHora: (corDaHora, juntar) => {
      const { cidade } = get().map
      if (cidade === undefined || (cidade.corDaHora ?? 0) === corDaHora) return
      withHistory((m) => ({ ...m, cidade: { ...cidade, corDaHora } }), juntar)
    },
    nomearBairro: (id, nome, juntar) => {
      const { cidade } = get().map
      const bairro = cidade?.bairros.find((b) => b.id === id)
      if (cidade === undefined || bairro === undefined || (bairro.nome ?? '') === nome) return
      const { nome: _antes, ...resto } = bairro
      const novo = nome === '' ? resto : { ...resto, nome }
      withHistory((m) => ({ ...m, cidade: { ...cidade, bairros: cidade.bairros.map((b) => (b === bairro ? novo : b)) } }), juntar)
    },
    mudarQuemMora: (id, quemMora, juntar) => {
      const { cidade } = get().map
      const bairro = cidade?.bairros.find((b) => b.id === id)
      if (cidade === undefined || bairro === undefined || (bairro.quemMora?.zona === quemMora?.zona && bairro.quemMora?.porCasa === quemMora?.porCasa)) return
      const { quemMora: _antes, ...resto } = bairro
      const novo = quemMora === null ? resto : { ...resto, quemMora }
      withHistory((m) => ({ ...m, cidade: { ...cidade, bairros: cidade.bairros.map((b) => (b === bairro ? novo : b)) } }), juntar)
    },
  } satisfies Partial<MapStoreState>
}

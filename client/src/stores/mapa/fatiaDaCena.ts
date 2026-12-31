/** Fatia da store do mapa: as escolhas da cena (escala, medida, regras de movimento, mapa-múndi, relevo, nomes, nuvens, período, visão, chão, tamanho das fichas, ligações dos objetos). */
import { comCliqueParaAndar } from '../../lib/cliqueParaAndar'
import { comRuidoDaCena } from '../../lib/vida/ruidoDoMestre'
import { comFurtividadeDaCena } from '../../lib/vida/furtividade'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao } from '../../lib/tamanhoAoEntrar'
import { comBarraPassagemNoMapa, comTapaVisaoNoMapa } from '../../lib/obstaculosDeObjeto'
import { comAlarmeNoMapa, comBrilhoNoMapa, comSomNoMapa } from '../../lib/brilhoESomDoObjeto'
import { comSomDaSalaNoMapa } from '../../regras/somPelaPorta'
import { comComportaTrocada, comCorteDaComporta } from '../../lib/agua/comporta'
import { comFichasEmpurradas } from '../../lib/agua/empurraoDaComporta'
import { comLuzViva } from '../../lib/luzViva'
import { comMetalicoNoMapa } from '../../lib/metalDoMapa'
import { comAlturaDaMuralha } from '../../regras/muralha/altura'
import * as mapFactory from '../../lib/mapFactory'
import { comAmbienteDoPeriodo, comAtalhoDaNoite, comCenaExterna, comPeriodoFixo, comVisaoDoPeriodo, semAjusteDoPeriodo } from '../../lib/periodo'
import { setArrivalText as setArrivalTextOnMap } from '../../lib/arrivalText'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'

export function criarFatiaDaCena(ctx: ContextoDaStore) {
  const { set, get, withHistory, passoSeMudou } = ctx
  return {
    setMapScale: (scale) => withHistory((map) => mapFactory.setMapScale(map, scale)),
    setMeasurementMode: (mode) => withHistory((map) => mapFactory.setMeasurementMode(map, mode)),
    setMovementRules: (movement) => withHistory((map) => mapFactory.setMovementRules(map, movement)),
    setWorldMap: (worldMap) => withHistory((map) => mapFactory.setWorldMap(map, worldMap)),
    setTipoDeMapa: (tipo) => {
      // O mesmo tipo devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setTipoDeMapa(get().map, tipo) === get().map) return
      withHistory((map) => mapFactory.setTipoDeMapa(map, tipo))
    },
    setRelevo: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setRelevo(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setRelevo(map, ligado))
    },

    setNomesDosLugares: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setNomesDosLugares(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setNomesDosLugares(map, ligado))
    },
    setNuvens: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setNuvens(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setNuvens(map, ligado))
    },
    setCliqueParaAndar: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comCliqueParaAndar(get().map, ligado) === get().map) return
      withHistory((map) => comCliqueParaAndar(map, ligado))
    },
    setRuidoDaCena: (modo) => {
      if (comRuidoDaCena(get().map, modo) === get().map) return
      withHistory((map) => comRuidoDaCena(map, modo))
    },
    setFurtividadeDaCena: (f, typingKey) => passoSeMudou((map) => comFurtividadeDaCena(map, f), typingKey),
    setArrivalText: (text) => {
      // O mesmo texto devolve o mesmo mapa: sem passo vazio no desfazer.
      if (setArrivalTextOnMap(get().map, text) === get().map) return
      withHistory((map) => setArrivalTextOnMap(map, text))
    },
    setOutdoor: (outdoor) => withHistory((map) => comCenaExterna(map, outdoor)),
    setPeriodoFixo: (periodo) => passoSeMudou((map) => comPeriodoFixo(map, periodo)),
    setAmbienteDaCena: (periodo, patch, typingKey) => passoSeMudou((map) => comAmbienteDoPeriodo(map, periodo, patch), typingKey),
    setAmbienteDaCenaLive: (periodo, patch) => {
      const map = get().map
      const next = comAmbienteDoPeriodo(map, periodo, patch)
      if (next !== map) set({ map: next })
    },
    setLuzViva: (parte, typingKey) => passoSeMudou((map) => comLuzViva(map, parte), typingKey),
    setLuzVivaLive: (parte) => {
      const map = get().map
      const next = comLuzViva(map, parte)
      if (next !== map) set({ map: next })
    },
    setVisaoDoPeriodo: (periodo, casas) => passoSeMudou((map) => comVisaoDoPeriodo(map, periodo, casas), `ambiente:${periodo}:visao`),
    aplicarAtalhoDaNoite: (id) => passoSeMudou((map) => comAtalhoDaNoite(map, id)),
    voltarAoPadraoDoPeriodo: (periodo) => passoSeMudou((map) => semAjusteDoPeriodo(map, periodo)),
    setSceneFloor: (andar) => withHistory((map) => mapFactory.setSceneFloor(map, andar)),
    setSceneVisionCells: (cells) => withHistory((map) => mapFactory.setSceneVisionCells(map, cells)),
    setSceneDark: (dark) => {
      if (mapFactory.setSceneDark(get().map, dark) === get().map) return
      withHistory((map) => mapFactory.setSceneDark(map, dark))
    },
    setSceneOffFloor: (offFloor) => passoSeMudou((map) => mapFactory.setSceneOffFloor(map, offFloor)),
    setFaceRangeCells: (cells) => withHistory((map) => mapFactory.setFaceRangeCells(map, cells)),
    setTamanhoDaFichaAoEntrar: (tamanho) => passoSeMudou((map) => comTamanhoAoEntrar(map, tamanho)),
    setJumpscareDoMapa: (ligado) =>
      passoSeMudou((map) => {
        if (ligado === (map.semJumpscare !== true)) return map
        if (!ligado) return { ...map, semJumpscare: true }
        const { semJumpscare: _desligado, ...semCampo } = map
        return semCampo
      }),
    aplicarTamanhoDaCenaAsFichas: () => {
      const quantas = fichasForaDoPadrao(get().map)
      if (quantas > 0) withHistory(comFichasNoPadrao)
      return quantas
    },
    setScenarioLink: (value) => withHistory((map) => mapFactory.setScenarioLink(map, value)),
    setPropBarraPassagem: (ids, barra) => passoSeMudou((map) => comBarraPassagemNoMapa(map, ids, barra)),
    setPropTapaVisao: (id, tapa) => passoSeMudou((map) => comTapaVisaoNoMapa(map, id, tapa)),
    setAlturaDaMuralha: (id, altura) => passoSeMudou((map) => comAlturaDaMuralha(map, id, altura), `altura-da-muralha-${id}`),
    setPropMetalico: (id, metalico) => passoSeMudou((map) => comMetalicoNoMapa(map, id, metalico)),
    setPropBrilho: (id, brilho, arrasto) => passoSeMudou((map) => comBrilhoNoMapa(map, id, brilho), arrasto === undefined ? undefined : `brilho-${arrasto}-${id}`),
    // A água que volta (abrir, ou desligar o "Corta a água") empurra a ficha do leito seco para a margem, no mesmo
    // passo: o Ctrl+Z devolve a comporta e as fichas juntas (decisão do dono de 14/12/2026 23:03).
    trocarComporta: (id, versao) => passoSeMudou((map) => comFichasEmpurradas(map, comComportaTrocada(mapFactory.trocarVersaoDoMovel(map, id, versao), id))),
    setPropCortaAgua: (id, corte, arrasto) => passoSeMudou((map) => comFichasEmpurradas(map, comCorteDaComporta(map, id, corte)), arrasto === undefined ? undefined : `cortaAgua-${arrasto}-${id}`),
    setPropSom: (id, som, arrasto) => passoSeMudou((map) => comSomNoMapa(map, id, som), arrasto === undefined ? undefined : `som-${arrasto}-${id}`),
    setPropAlarme: (id) => passoSeMudou((map) => comAlarmeNoMapa(map, id)),
    // SOM PELA PORTA (ideia 7): o arrasto de um deslizante vira um passo só no desfazer.
    setRegionSom: (id, som, arrasto) => passoSeMudou((map) => comSomDaSalaNoMapa(map, id, som), arrasto === undefined ? undefined : `som-sala-${arrasto}-${id}`),
    setPropLinkedPath: (id, path) => withHistory((map) => ({
      ...map,
      props: map.props.map((p) => (p.id === id ? { ...p, linkedMapPath: path } : p)),
    })),
  } satisfies Partial<MapStoreState>
}

/** Fatia da store do mapa: o estilo de cada desenho (texto, cor, espessura, preenchimento, ponta, traço), as paredes presas ao desenho, linha e curva, e o endireitar. */
import { aplicarParedesDoDesenho, soltarParedesDoDesenho as soltarParedesNoMapa } from '../../lib/paredesPresas'
import { chaveDeArrastoDeCor } from '../../lib/historicoDeCor'
import { convertLineToCurve, convertCurveToLine } from '../../lib/drawingFactory'
import { avisoDoEndireitar } from '../../components/labels'
import { endireitarNoMapa } from '../../lib/endireitar'
import { useToastStore } from '../toastStore'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { isValidDrawingWidth } from './escolhasDasFerramentas'
import { endireitarSalas } from './ajudantes'

export function criarFatiaDosDesenhos(ctx: ContextoDaStore) {
  const { set, get, withHistory } = ctx
  return {
    updateTextLabel: (id, patch) => withHistory(
      (map) => ({
        ...map,
        drawings: map.drawings.map((d) =>
          d.id === id && d.kind === 'text' ? { ...d, ...patch } : d,
        ),
      }),
      // Só digitar agrupa; cor e tamanho continuam um passo por mudança.
      patch.text !== undefined && patch.color === undefined && patch.fontSize === undefined ? `text:${id}` : undefined,
    ),
    setTextFontFamily: (id, fontFamily) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === id && d.kind === 'text' ? { ...d, fontFamily } : d,
      ),
    })),
    setDrawingFillAlpha: (id, fillAlpha) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && 'fillAlpha' in d ? { ...d, fillAlpha } : d)),
    })),
    setDrawingColor: (id, color) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? { ...d, color } : d)),
    })),
    setDrawingColorLive: (id, color) => set((state) => ({
      map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id ? { ...d, color } : d)) },
    })),
    setDrawingWidth: (id, width) => {
      if (!isValidDrawingWidth(width)) return
      withHistory((map) => ({
        ...map,
        drawings: map.drawings.map((d) => (d.id === id && d.kind !== 'text' ? { ...d, width } : d)),
      }))
    },
    setDrawingWidthLive: (id, width) => {
      if (!isValidDrawingWidth(width)) return
      set((state) => ({
        map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id && d.kind !== 'text' ? { ...d, width } : d)) },
      }))
    },
    setParedesDoDesenho: (id, patch) => {
      const map = get().map
      // Opção que já estava assim (ou desenho que não aceita paredes): nem passo de desfazer.
      if (aplicarParedesDoDesenho(map, id, patch) === map) return
      withHistory((m) => aplicarParedesDoDesenho(m, id, patch), chaveDeArrastoDeCor(`paredes-do-desenho:${id}`, patch, ['cor']))
    },
    soltarParedesDoDesenho: (id) => {
      const map = get().map
      const solto = soltarParedesNoMapa(map, id, () => crypto.randomUUID())
      if (solto !== map) withHistory(() => solto)
    },
    setDrawingFilled: (id, filled) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && 'filled' in d ? { ...d, filled } : d)),
    })),
    setDrawingCap: (id, cap) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === id && (d.kind === 'line' || d.kind === 'freehand' || d.kind === 'curve') ? { ...d, cap } : d,
      ),
    })),
    setDrawingDash: (id, dash) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && (d.kind === 'line' || d.kind === 'curve') ? { ...d, dash } : d)),
    })),
    convertDrawingToCurve: (id) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? convertLineToCurve(d) : d)),
    })),
    convertDrawingToLine: (id) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? convertCurveToLine(d) : d)),
    })),
    endireitarSelecionados: () => {
      const { map, selection } = get()
      const resultado = endireitarNoMapa(map, selection)
      // SALAS (17/11/2026): a sala selecionada, e a dona da parede de sala
      // selecionada, endireitam inteiras, no mesmo passo de desfazer das soltas.
      const salas = endireitarSalas(resultado.map, selection)
      if (salas.map !== map) withHistory(() => salas.map)
      // A parede de sala deixou de "ficar de fora": quem cuida dela é a sala.
      const ignorados = { ...resultado.ignorados, sala: 0, travados: resultado.ignorados.travados + salas.travadas }
      const aviso = avisoDoEndireitar(ignorados)
      if (aviso !== null) useToastStore.getState().push('info', aviso)
      return { alterados: resultado.alterados + salas.alteradas, ignorados }
    },
  } satisfies Partial<MapStoreState>
}

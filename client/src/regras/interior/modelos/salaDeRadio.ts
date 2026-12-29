import type { ModeloDeInterior } from '../modelos'
import { c, cadeiras, CANTO, MEIO, OBRIG_UNICA, PAREDE, PAREDE_LONGE, peca, RICO_E_MEDIO, sob } from './variantes/pecas'

/** Quem opera cada bancada: uma ou duas cadeiras. */
const OPERADORES = cadeiras([c('cadeiraGiratoria')], 1, 2)

/*
 * A SALA DE RÁDIO (29/12/2026), do pedido "objetos de escritório mas maquinários de transmissão": as bancadas de rádio na parede, cada
 * uma com o operador, o radar na parede defronte da primeira (o operador gira a cadeira e o vê) e, na sala grande, a mesa de mapas no meio, em cima do tapete.
 *
 * Serve às duas épocas com as mesmas peças: o grupo "Rádio e transmissão" é das duas. A cadeira sai de couro e o arquivo, de madeira
 * (`VERSOES_DO_MODELO`, em `acabamento/vestirDeHoje.ts`); os aparelhos soltos vão para o tampo da bancada (`acabamento/miudos.ts`).
 */
export const SALA_DE_RADIO: ModeloDeInterior = {
  id: 'salaDeRadio',
  nome: 'Sala de rádio',
  epoca: 'ambas',
  principal: 'bancadas',
  cadeiraSaiComAMesa: true,
  ideal: [9, 7],
  pecas: [
    peca('bancadas', 'mesaComCadeiras', PAREDE, [1, 1], [c('bancadaDeRadio')], { ...OBRIG_UNICA, cadeiras: OPERADORES }),
    // Defronte da primeira, e antes das outras bancadas: no mesmo canto de uma sala de 5 casas os dois não cabem, e era ele que saía.
    peca('radar', 'armario', { em: 'parede', oposta: 'bancadas' }, [1, 1], [c('radarDeParede')], OBRIG_UNICA),
    peca('maisBancadas', 'mesaComCadeiras', PAREDE, [0, 3, 30], [c('bancadaDeRadio')], { cadeiras: OPERADORES }),
    peca('mapas', 'mesa', MEIO, [0, 1, 40], [c('mesaDeMapas')]),
    peca('console', 'bancada', PAREDE_LONGE, [0, 1, 40], [c('consoleDeControle')]),
    peca('arquivo', 'armario', PAREDE, [1, 1], [c('gaveteiroDeArquivo')]),
    peca('rolos', 'armario', PAREDE, [1, 1], [c('estanteDeRolos')]),
    peca('mapaNaParede', 'enfeite', PAREDE, [0, 1, 14], [c('mapaDeParede')]),
    peca('bau', 'guarda', CANTO, [0, 2, 24], [c('bauDeViagem')]),
    peca('cabos', 'guarda', CANTO, [0, 1, 14], [c('feixeDeCabos')]),
    peca('globo', 'enfeite', CANTO, [0, 1, 24], [c('globoTerrestre')]),
    peca('corneta', 'enfeite', CANTO, [0, 1, 24], [c('cornetaDeSom')]),
    peca('bandeira', 'enfeite', PAREDE, [0, 1, 24], [c('bandeiraComprida')]),
    peca('lanterna', 'enfeite', PAREDE, [0, 2, 18], [c('lanternaDeLatao')]),
    peca('tapete', 'enfeite', sob('mapas'), [0, 1, 40], [c('tapeteComBarra')], { padroes: RICO_E_MEDIO }),
  ],
}

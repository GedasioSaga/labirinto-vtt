import type { ModeloDeInterior } from '../modelos'
import { c, cadeiras, CANTO, MEIO, OBRIG_UNICA, PAREDE, PAREDE_LONGE, peca, RICO_E_MEDIO } from './variantes/pecas'

/** Quem opera cada bancada: uma ou duas cadeiras. */
const OPERADORES = cadeiras([c('cadeiraGiratoria')], 1, 2)

/** A partir de quantas casas de chão entram a mesa de mapas e o tapete: numa sala menor eles tapam a frente do radar e do arquivo. */
const CASAS_PARA_A_MESA = 46

/*
 * A SALA DE RÁDIO (29/12/2026), do pedido "objetos de escritório mas maquinários de transmissão": as bancadas de rádio na parede, cada
 * uma com o operador, o radar na parede defronte da primeira (o operador gira a cadeira e o vê) e, da sala média para cima, a mesa de
 * mapas no meio, em cima do tapete.
 *
 * A ORDEM DA LISTA é a de pôr, e o que dá a cara da sala vem antes: o tapete (que guarda o lugar dele, embaixo da mesa), o mapa na parede e
 * os cabos. Postos no fim, quase nunca achavam chão nem parede. O que se lê ou se abre de frente leva `frenteLivre`.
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
    peca('radar', 'armario', { em: 'parede', oposta: 'bancadas' }, [1, 1], [c('radarDeParede')], { ...OBRIG_UNICA, frenteLivre: true }),
    peca('mapas', 'bancada', MEIO, [0, 1, CASAS_PARA_A_MESA], [c('mesaDeMapas')]),
    peca('tapete', 'enfeite', { em: 'sob', de: 'mapas', cobre: 1, guardaOLugar: true }, [0, 1, CASAS_PARA_A_MESA], [c('tapeteComBarra')], { padroes: RICO_E_MEDIO }),
    peca('mapaNaParede', 'enfeite', PAREDE, [0, 1, 30], [c('mapaDeParede')]),
    peca('maisBancadas', 'mesaComCadeiras', PAREDE, [0, 2, 30], [c('bancadaDeRadio')], { cadeiras: OPERADORES }),
    peca('cabos', 'guarda', CANTO, [0, 1, 30], [c('feixeDeCabos')]),
    peca('arquivo', 'armario', PAREDE, [1, 1], [c('gaveteiroDeArquivo')], { frenteLivre: true }),
    peca('rolos', 'armario', PAREDE, [1, 1], [c('estanteDeRolos')], { frenteLivre: true }),
    peca('console', 'bancada', PAREDE_LONGE, [0, 1, 60], [c('consoleDeControle')], { frenteLivre: true }),
    peca('bau', 'guarda', CANTO, [0, 2, 24], [c('bauDeViagem')]),
    peca('globo', 'enfeite', CANTO, [0, 1, 24], [c('globoTerrestre')]),
    peca('corneta', 'enfeite', CANTO, [0, 1, 24], [c('cornetaDeSom')]),
    peca('bandeira', 'enfeite', PAREDE, [0, 1, 24], [c('bandeiraComprida')]),
    peca('lanterna', 'enfeite', PAREDE, [0, 2, 18], [c('lanternaDeLatao')]),
  ],
}

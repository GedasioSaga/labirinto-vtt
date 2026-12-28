/**
 * O CASSINO (K1, 26/12/2026) no teste da campanha: um salão com a máquina pirata e o balcão ligados, o antigo desligado, as
 * fichas compradas com moedas e o prêmio que cresce. Todo valor foge do padrão. `salaoComTudo` junta o que a 0.6.64 trouxe: as
 * partes da festa, o fundo da cena e o carro que vira veículo, no mesmo mapa.
 */
import { cassinoDaPeca } from '../../minigames/cassino/tipos'
import type { Desafio, MapData, Prop } from '../../types/map'
import { FUNDOS_DA_CENA } from '../../types/mapa/vista'
import { ADVENTURE_VERSION, type Adventure } from '../adventure'
import { novaPecaDoCassino } from '../desafios'
import { createEmptyMap } from '../mapFactory'
import { CARRO_NO_CAIS } from './campanhaDoVeiculo'

const peca = (id: string, mobilia: NonNullable<Prop['mobilia']>, x: number): Prop => ({ id, src: '', x, y: 128, width: 64, height: 64, rotation: 0, linkedMapPath: null, mobilia })

export const MAQUINA_DO_SALAO: Desafio = {
  ...novaPecaDoCassino('d_pirata', 'o_pirata', 'pirata'),
  minigame: { ...cassinoDaPeca('pirata'), fala: 'Uma moeda, marujo?', nivel: 'impiedoso', apostaMinima: 5, premioItemId: 'bussola-antiga', som: 40, festa: 0 },
}
export const BALCAO_DO_SALAO = novaPecaDoCassino('d_balcao', 'o_balcao', 'balcao')
export const FICHAS_DO_SALAO: NonNullable<MapData['cassino']> = {
  modo: 'moedas',
  comeca: 250,
  cotacao: 7,
  pote: 12_345,
  contas: [{ de: 'p_kai', nome: 'Kai', mentira: 31, compradas: 640, pilhas: 2 }, { de: 't_npc', nome: 'Rosa', compradas: 0 }],
}
export const AVENTURA_DO_CASSINO: Adventure = { version: ADVENTURE_VERSION, id: 'adv_cassino', name: 'Noite de sorte', startSceneId: 's_salao', scenes: [{ id: 's_salao', name: 'Salão', file: 'map.json' }] }

/** O salão sem ninguém ter ligado nada: como um mapa de antes do cassino. */
export const salaoDeAntes = (): MapData => ({ ...createEmptyMap('map_salao', 'Salão', 1280, 960, 64), props: [peca('o_pirata', 'cacaNiquelPirata', 128), peca('o_balcao', 'balcaoDeFichas', 320), peca('o_antigo', 'cacaNiquelAntigo', 512)] })
export const salaoDoCassino = (): MapData => ({ ...salaoDeAntes(), desafios: [MAQUINA_DO_SALAO, BALCAO_DO_SALAO], cassino: FICHAS_DO_SALAO })

/** A mesma máquina, com a festa dosada parte por parte. */
const MAQUINA_DOSADA: Desafio = { ...MAQUINA_DO_SALAO, minigame: { ...cassinoDaPeca('pirata'), festa: 80, partes: { pausa: 0, tremor: 35, somNoMapa: 60 } } }
export const salaoComPartesDaFesta = (): MapData => ({ ...salaoDoCassino(), desafios: [MAQUINA_DOSADA, BALCAO_DO_SALAO] })
/** O painel de keno ligado, no salão que já tinha a máquina dosada: o mapa sobe para o formato 16. */
export const KENO_DO_SALAO: Desafio = {
  ...novaPecaDoCassino('d_keno', 'o_keno', 'keno'),
  minigame: { ...cassinoDaPeca('keno'), fala: 'Façam suas apostas.', nivel: 'normal', apostaMinima: 10, premioItemId: 'bussola-antiga', som: 30, partes: { tremor: 50 } },
}
export const salaoComKeno = (): MapData => ({ ...salaoComPartesDaFesta(), props: [...salaoDeAntes().props, peca('o_keno', 'painelDeKeno', 704)], desafios: [MAQUINA_DOSADA, BALCAO_DO_SALAO, KENO_DO_SALAO] })
/** O globo de bingo ligado, no salão que já tinha o keno: o mapa sobe para o formato 21. */
export const BINGO_DO_SALAO: Desafio = {
  ...novaPecaDoCassino('d_bingo', 'o_bingo', 'bingo'),
  minigame: { ...cassinoDaPeca('bingo'), fala: 'Quem dá mais por uma cartela?', nivel: 'amigavel', apostaMinima: 5, premioItemId: 'bussola-antiga', bingo: { sala: 36, cantador: 'mestre', ritmo: 'calmo', mostraFaltas: true, castigo: 6 } },
}
export const salaoComBingo = (): MapData => ({ ...salaoComKeno(), props: [...salaoComKeno().props, peca('o_bingo', 'globoDeBingo', 832)], desafios: [...(salaoComKeno().desafios ?? []), BINGO_DO_SALAO] })
/** A máquina de pachinko ligada, com todo número mexido, e o que ela deixou nas contas: a festa pela metade e a sobra de uma ficha. O mapa sobe para o formato 27. */
export const PACHINKO_DO_SALAO: Desafio = {
  ...novaPecaDoCassino('d_pachinko', 'o_pachinko', 'pachinko'),
  minigame: { ...cassinoDaPeca('pachinko'), fala: 'Bolinhas novas hoje.', nivel: 'normal', apostaMinima: 5, premioItemId: 'bussola-antiga', pachinko: { ritmo: 80, peso: 120, quique: 60, folga: 110, meio: 4, lados: 9, portao: 20, aberturas: 8, rastro: 0, faisca: 45, tique: 70, suspense: 20 } },
}
export const FICHAS_COM_FESTA: NonNullable<MapData['cassino']> = {
  ...FICHAS_DO_SALAO,
  contas: [{ de: 'p_kai', nome: 'Kai', mentira: 31, compradas: 640, pilhas: 2, pachinko: { moedas: { quintos: 3, festa: { tipo: 'grande', aberturas: 4, entraram: 2, valor: 5, de: 8, ganhou: 1_310 } }, mentira: { quintos: 1, festa: { tipo: 'curta', aberturas: 1, entraram: 0, valor: 10, de: 3, ganhou: 420, trinca: 5 } } } }],
}
export const salaoComPachinko = (): MapData => ({ ...salaoComBingo(), props: [...salaoComBingo().props, peca('o_pachinko', 'maquinaDePachinko', 960)], desafios: [...(salaoComBingo().desafios ?? []), PACHINKO_DO_SALAO], cassino: FICHAS_COM_FESTA })
/** A viatura que vira veículo com o giroflex fraco e apagado (28/12/2026): a escolha das luzes viaja dentro do objeto guardado. */
export const CARRO_NO_SALAO: Prop = { ...CARRO_NO_CAIS, x: 960, y: 640, mobilia: 'viaturaDePolicia', luminoso: { forca: 0.35, desligado: true } }
/** A placa da esquina com o nome da rua: o texto do mestre viaja no mesmo campo do letreiro (28/12/2026). */
export const PLACA_DA_ESQUINA: Prop = { ...peca('o_placa', 'placaDeRua', 1100), luminoso: { texto: 'Rua das Palmeiras' } }
export const salaoComTudo = (): MapData => ({
  ...salaoComPartesDaFesta(),
  props: [...salaoDeAntes().props, CARRO_NO_SALAO, PLACA_DA_ESQUINA],
  ladoDeFora: { paisagem: FUNDOS_DA_CENA[0], altura: 'rente', cor: '#3a7f5c', hora: 'noite', fino: { tamanho: 120, escuro: 30 }, noEscuro: false },
})

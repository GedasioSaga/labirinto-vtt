/**
 * O MONTADOR do esgoto grande (T1). Lê a fatia (só leitura), desloca, tira a roda da sala da roda,
 * monta o Mercado (M) e a Montante (N), prepara (trancados) os vãos da T2/T3 e devolve os textos do
 * `map.json` e do `adventure.json`. Ids fixos: a montagem roda com o `crypto.randomUUID` trocado por
 * um contador (ids.ts). Não lê nem grava nada fora do repo.
 */
import { aplicarEstadoNoMapa } from '../../src/lib/estadoDoMundo'
import { serializeMap } from '../../src/lib/mapFile'
import type { MapData } from '../../src/types/map'
import { esgotoAbandonado } from './abandonado'
import { fatiaDeslocada, ID_DO_MAPA, NOME_DO_MAPA, rodaParaOCofre } from './base'
import { mudarPorta, porta } from './geometria'
import { comIdsFixos, prefixoDosIds } from './ids'
import { ESTADO_BOMBAS, ESTADO_REPRESA, montarMercado } from './mercado'
import { ESTADO_DESCARGA, montarMontante } from './montante'
import { ESTADO_DO_ESGOTO } from './pecasDaT1b'
import { ESTADOS_DA_T3B } from './pecasDaT3b'
import { ESTADOS_DA_T3B2 } from './pecasDaT3b2'
import { retocarAguasDaFatia, retocarObjetos, texturasDeEsgoto } from './retoques'
import { montarT1b } from './t1b'
import { montarT2 } from './t2'
import { montarT3 } from './t3'
import { montarT3c } from './t3c'
import { montarT3b } from './t3b'
import { montarT3b2 } from './t3b2'
import { montarT3d } from './t3d'

export const ID_DA_AVENTURA = 'adv_esgoto_grande'
export const ID_DA_CENA = 'scene_esgoto_grande'

/**
 * Os vãos para os setores que vêm depois, já postos e TRANCADOS (a cola diz "vem na T2/T3"): o mapa
 * nasce 140 x 96 e a T2/T3 só acrescentam as salas do outro lado.
 */
export const PORTAS_PREPARADAS: ReadonlyArray<readonly [string, number, number, string]> = [
  ['porta-o-1', 34, 31, 'casa das máquinas | Fornalha (T2)'],
  ['porta-o-2', 34, 44, 'sala da válvula de desvio | Fornalha (T2)'],
  ['porta-o-3', 34, 66, 'vertedouro | Fornalha (T2)'],
  ['porta-e-1', 108, 35, 'sala do relógio de pressão | Eclusas (T2)'],
  ['porta-e-2', 106, 60, 'ninho do rato-rei | Eclusas (T2)'],
  ['porta-r-1', 60, 73, 'caverna de fungos | Rio de Baixo (T3)'],
  ['porta-r-2', 38, 71, 'vertedouro | Rio de Baixo (T3)'],
  ['porta-r-3', 90, 69, 'galeria do lodo | Rio de Baixo (T3)'],
]

function portasPreparadas(mapa: MapData): MapData {
  prefixoDosIds('p')
  let m = mapa
  for (const [id, x, y] of PORTAS_PREPARADAS) {
    m = porta(m, id, x, y)
    m = mudarPorta(m, id, { locked: true })
  }
  return m
}

/** Os estados da aventura desta etapa (ids próprios; não usa `novoEstadoDoMundo`). */
export const ESTADOS = [
  { id: ESTADO_REPRESA, nome: 'Represa do mercado (descarga de emergência)', valores: ['Fechada', 'Aberta'], atual: 'Fechada' },
  { id: ESTADO_BOMBAS, nome: 'Bombas do mercado', valores: ['Paradas', 'Trabalhando'], atual: 'Paradas' },
  { id: ESTADO_DESCARGA, nome: 'Descarga da Montante', valores: ['Presa', 'Solta'], atual: 'Presa' },
  ESTADO_DO_ESGOTO,
  ...ESTADOS_DA_T3B,
  ...ESTADOS_DA_T3B2,
]

export interface Montagem {
  mapa: MapData
  textoDoMapa: string
  textoDaAventura: string
}

export function textoDaAventura(): string {
  const aventura = {
    version: 1,
    id: ID_DA_AVENTURA,
    name: NOME_DO_MAPA,
    startSceneId: ID_DA_CENA,
    scenes: [{ id: ID_DA_CENA, name: NOME_DO_MAPA, file: 'map.json' }],
    estados: ESTADOS,
    mesa: {
      cronometros: [
        {
          id: 'relogio-da-cheia',
          rotulo: 'Relógio da Cheia',
          totalMs: 480000,
          restanteMs: 480000,
          rodandoDesde: null,
          cena: ID_DA_CENA,
          quemVe: 'cena',
          estilo: 'digital',
          tique: { ligado: false, volume: 0.5 },
          pulso: true,
          segurar: false,
          zerado: false,
          aoZerar: [
            // Sem história (ordem do dono de 19/12 22:43): a 8ª marca do relógio, dita como regra (plano 10, seção 3).
            { tipo: 'frase', ligada: true, texto: 'Oitava marca: o bolsão encheu. O resgate fica mais caro.' },
            { tipo: 'tremer', ligada: true },
          ],
        },
      ],
    },
  }
  return `${JSON.stringify(aventura, null, 2)}\n`
}

/** Monta tudo a partir do texto da fatia. Mesma entrada = mesma saída, byte a byte. */
export function montarEsgoto(textoDaFatia: string): Montagem {
  const mapa = comIdsFixos(() => {
    prefixoDosIds('b')
    let m = fatiaDeslocada(textoDaFatia)
    if (m.id !== ID_DO_MAPA) throw new Error('id do mapa errado')
    m = rodaParaOCofre(m)
    m = retocarAguasDaFatia(m)
    m = montarMercado(m)
    m = montarMontante(m)
    m = esgotoAbandonado(m)
    m = portasPreparadas(m)
    // T1b: o estado Esgoto, as válvulas atrás das grades, o eixo-mestre, G1 a G4, as trancas e os textos ao teto.
    m = montarT1b(m)
    // T2: a Fornalha e as Eclusas (G5, G6, as Linhas Oeste e Leste), o código do cofre e o gás do Ninho.
    m = montarT2(m)
    // T3: o Rio de Baixo e a Obra Velha (a Linha Sul), a Linha Norte, a alavanca da Grande Comporta e os nomes neutros.
    m = montarT3(m)
    // T3c: puzzles de tela e fechaduras nas portas, as placas dos painéis de manômetros.
    m = montarT3c(m)
    // T3d: os 12 selos e o cofre dos selos, os 6 desafios opcionais e a janela do escritório (o segundo caminho).
    m = montarT3d(m)
    // T3b, rodada 1: o que era à mão pela lista de cada acionável (relógio, onda, bolsão, sifão, kit, trava da Grande
    // Comporta, manômetros que leem, a válvula vermelha) e os retoques de texto.
    m = montarT3b(m)
    // T3b, rodada 2: as cadeias novas do norte e do oeste (Linhas Norte e Oeste de 5 elos, a ventilação, a cadeia da
    // represa), os painéis que leem, a chave-mestra pela lista e os rótulos da Montante.
    m = montarT3b2(m)
    m = texturasDeEsgoto(retocarObjetos(m))
    // O arquivo nasce coerente com o valor inicial de cada estado (portas e luzes amarradas).
    return ESTADOS.reduce((acc, e) => aplicarEstadoNoMapa(acc, e.id, e.atual), m)
  })
  // `serializeMap` grava a sala que inunda no nível de agora: a do bolsão está parada, então o texto não depende da hora.
  return { mapa, textoDoMapa: serializeMap(mapa), textoDaAventura: textoDaAventura() }
}

/**
 * O VISUAL NOVO (22/12/2026): um lugar só para o que o mapa que nasce agora traz ligado e para o que o botão "Ligar o
 * visual novo" liga num mapa de antes. Cada `com...` só acrescenta o campo AUSENTE (nunca religa o que o mestre desligou)
 * e devolve a mesma referência quando não há nada a fazer. Hoje todos são neutros: cada frente liga o seu, no arquivo dela.
 *
 * NUNCA pôr em `createEmptyMap` (`lib/mapFactory.ts`) nem no mapa inicial da store: os dois são o mapa vazio de sempre.
 */
import { comBordasNovas } from '../regras/bordas/limites'
import { comCoberturasNovas } from '../regras/coberturas'
import { comOMovimentoNovo } from '../regras/movimento/padrao'
import { comSombrasNovas } from '../regras/sombra/leitura'
import { comGolpesNovos } from '../regras/visualDoGolpe'
import type { MapData } from '../types/map'
import { comLuzVivaPadrao } from './luzViva'
import { comVisualNovoDasFichas } from './visualDasFichas'

/** Só aparência: sombras, luz viva, bordas, coberturas, visual das fichas e golpes. É o que o botão liga. */
export function comVisualNovo(map: MapData): MapData {
  return comGolpesNovos(comVisualNovoDasFichas(comCoberturasNovas(comBordasNovas(comLuzVivaPadrao(comSombrasNovas(map))))))
}

/** O mapa que nasce agora: o visual novo mais o custo do terreno e os efeitos de condição, que mudam regra e o botão não liga. */
export function comMapaNovo(map: MapData): MapData {
  return comOMovimentoNovo(comVisualNovo(map))
}

/** O botão "Ligar o visual novo" aparece? */
export function faltaVisualNovo(map: MapData): boolean {
  return comVisualNovo(map) !== map
}

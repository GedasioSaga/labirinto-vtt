/**
 * ONDE ELA POUSA (30/12/2026): o chão embaixo do veículo que voa como a tela de quem o pilota mostra. É a única resposta do pouso, da saída de
 * quem está nele e do que ele larga (`volanteNaSessao.ts`, `fichaNaSessao.ts` e `guindasteNaSessao.ts`, em `net/sessao/`): o que a tela dela
 * mostra livre está livre, e o que ela vê segura. O mestre lê à parte o que há ali (`lib/veiculo/avisoDoPouso.ts`).
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { soNaImagem } from '../importarMapa/paredesDaImagem'
import { mapaDoPiso, pisoDe } from '../pisos'
import type { QuemChega } from './chegadaDela'
import { comOChaoDela } from './clarosDeFora'
import { paredesComASecretaFechada, salasFechadasPara } from './escondidoDela'
import { comCamadaApagadaOcultaDoJogador, embaixoParaQuemJoga, mapaDoPouso, type EscondidosDosJogadores } from './escondidoDosJogadores'
import { secretRoomsOf, semAsZonasAbertasA } from './salaSecreta'

export interface PousoDela {
  mapa: MapData
  escondidos: EscondidosDosJogadores
  telhados: RegionPoint[][]
}

/**
 * O que há embaixo e o mapa em que se assenta no `piso`: o Chão que ela não tem na tela não é chão. As salas de `map` que já abriram não têm mais a
 * marca (`comAsSecretasAbertas`).
 */
export function assentoDela(map: MapData, piso: number): PousoDela {
  const embaixo = embaixoParaQuemJoga(map, piso)
  if (secretRoomsOf(map).length === 0) return { mapa: map, ...embaixo }
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const mapa = comOChaoDela(map, salasFechadasPara(mapaDoPiso(map, piso), undefined), (tipo, itens) => itens.filter((item) => camadas.jogadorVeItem(tipo, item)))
  return { mapa, ...embaixo }
}

export function pousoDela(map: MapData, veiculo: Token, { playerId, secretReveals, salasDescobertas, paredesEsbarradas, portasVistas, fichasDela }: QuemChega): PousoDela {
  const piso = pisoDe(veiculo)
  const dela = mapaDoPouso(semAsZonasAbertasA(map, playerId, secretReveals), veiculo, {
    olhos: [],
    descobertas: salasDescobertas,
    dela: map.tokens.filter((t) => fichasDela.includes(t.id)),
  })
  // A parede invisível ela só conhece depois de esbarrar; a da imagem está desenhada na tela dela.
  const naTela = paredesComASecretaFechada(mapaDoPiso(dela, piso), { salasDescobertas, paredesEsbarradas, portasVistas }).filter((w) => w.hidden !== true || soNaImagem(w) || paredesEsbarradas?.has(w.id) === true)
  return assentoDela({ ...dela, walls: naTela }, piso)
}

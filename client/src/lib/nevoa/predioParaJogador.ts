/**
 * O PRÉDIO COMO A JOGADORA O RECEBE (Cidade viva, A5): lista do que vai, e só com o telhado que ela vê. Fica no mestre que a sala tem
 * placa, o "Ver dentro" (que nem está no mapa) e o figurante que abre a porta. A porta secreta já chega como parede.
 */
import { pontosDaFrente } from '../../regras/predioNaCena'
import type { Region, RegionPoint } from '../../types/map'
import type { EfeitosDosPredios, PredioDaSala } from '../../types/mapa/predios'

/**
 * `nomeEscondido`: "Jogadores veem o nome" desligado, na sala que ela lembra ou na de agora. O nome da placa só vai depois de ela ter
 * visto a frente do prédio: dos fundos, ou de longe, ela não tem como ter lido.
 */
export function predioParaJogador(sala: Pick<Region, 'points' | 'room'>, grade: number, nomeEscondido: boolean, conhecido: (ponto: RegionPoint) => boolean): PredioDaSala | undefined {
  const predio = sala.room?.predio
  if (predio === undefined) return undefined
  const { jeito, andares, material, corDaParede, alturaDoAndar } = predio
  const nome = predio.placa === true && !nomeEscondido ? (sala.room?.name ?? '').trim() : ''
  return {
    jeito,
    andares,
    ...(material === undefined ? {} : { material }),
    ...(corDaParede === undefined ? {} : { corDaParede }),
    ...(alturaDoAndar === undefined ? {} : { alturaDoAndar }),
    ...(nome !== '' && pontosDaFrente(sala, grade).some(conhecido) ? { nomeDaPlaca: nome } : {}),
  }
}

/** Os efeitos que o desenho dela usa, e só com um prédio no recorte: sem ele, dizê-los contaria que a cena tem um. */
export function efeitosParaJogador(efeitos: EfeitosDosPredios | undefined, temPredio: boolean): EfeitosDosPredios | undefined {
  if (efeitos === undefined || !temPredio) return undefined
  const { altura, sombra, corte, veu } = efeitos
  return {
    ...(altura === undefined ? {} : { altura }),
    ...(sombra === undefined ? {} : { sombra }),
    ...(corte === undefined ? {} : { corte }),
    ...(veu === undefined ? {} : { veu }),
  }
}

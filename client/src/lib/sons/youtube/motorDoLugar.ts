import type { SomDoObjeto } from '../../../types/map'
import type { VideoDoYoutube } from '../biblioteca'
import { obterSaidaAoVivoDoNavegador, quandoOAudioRodar } from '../contexto'
import { criarMotorDoYoutube, type FonteDoYoutube, type MotorDoYoutube } from './motorDoYoutube'
import { criarPalcoDoYoutube } from './playerEscondido'

/**
 * O player escondido dos sons de lugar (sala e objeto) e da amostra do painel: o mesmo motor da aba Sons, à parte dele
 * (o vídeo da taverna não toma a vaga da música do mestre), e sem o volume do aparelho: quem o usa já manda o volume
 * final.
 */
const VOLUME_INTEIRO = { volume: 1, mudo: false } as const

export function abrirMotorDoLugar(aoGesto?: (ouvinte: () => void) => () => void): MotorDoYoutube {
  const palco = criarPalcoDoYoutube()
  return criarMotorDoYoutube({
    abrirPlayer: (video, eventos) => palco.abrirPlayer(video, eventos),
    destravado: () => obterSaidaAoVivoDoNavegador() !== null,
    aoDestravar: quandoOAudioRodar,
    ...(aoGesto === undefined ? {} : { aoGesto }),
    lerPreferencia: () => VOLUME_INTEIRO,
    assinarPreferencia: () => () => undefined,
    agora: () => performance.now(),
    fecharPalco: () => palco.fechar(),
  })
}

/** O vídeo com o trecho que o mestre escolheu na aba Sons. */
export function fonteDoLugar(video: VideoDoYoutube, corte: SomDoObjeto['corte']): FonteDoYoutube {
  return { tipo: 'youtube', video, ...corte }
}

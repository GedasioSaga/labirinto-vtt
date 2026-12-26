import { ROTULO_DO_TIPO } from '../lib/preparo/enciclopedia'
import { lugarDeCima, usePreludio, type Lugar } from './estado/preludio'
import { useQuadros } from './quadro/estadoDosQuadros'
import { TITULO_DO_PRELUDIO } from './textos'

/** A TRILHA DO TOPO: onde a pessoa está no Prelúdio, na tela cheia, na janela e no painel ao lado do mapa. */

type NomeDe = (id: string) => string | undefined

/** Um pedaço da trilha do topo: o nome e o lugar aonde ele leva. */
export interface PassoDaTrilha {
  readonly rotulo: string
  readonly lugar: Lugar
}

/** O nome de cada lugar na trilha do topo. */
function rotuloDe(lugar: Lugar, tituloDe: NomeDe, nomeDoQuadro: NomeDe): string {
  switch (lugar.secao) {
    case 'inicio':
      return TITULO_DO_PRELUDIO
    case 'enciclopedia':
      if (lugar.verbeteId !== null) return tituloDe(lugar.verbeteId) || 'Sem nome'
      return lugar.tipo === 'todos' ? 'Enciclopédia' : ROTULO_DO_TIPO[lugar.tipo].varios
    case 'escrita':
      return lugar.paginaId === null ? 'Escrita' : (tituloDe(lugar.paginaId) || 'Sem nome')
    case 'sessoes':
      if (lugar.sessaoId === null) return 'Sessões'
      return lugar.aba === 'quadro' ? 'Quadro' : lugar.aba === 'fluxo' ? 'Fluxo' : (tituloDe(lugar.sessaoId) || 'Sessão sem nome')
    case 'quadros': {
      if (lugar.quadroId === null) return 'Quadros'
      // A lista dos quadros ainda não lida diz só "Quadro"; o quadro sem nome se diz assim.
      const nome = nomeDoQuadro(lugar.quadroId)
      return nome === undefined ? 'Quadro' : nome || 'Quadro sem nome'
    }
    case 'campanhas':
      return 'Campanhas e sistemas'
    case 'tempo':
      return 'Linha do tempo'
    case 'teia':
      return 'Teia'
  }
}

/** Onde a pessoa está, para a trilha do topo: do Prelúdio (o Início) até o lugar, um nível por vez. */
function trilhaDe(lugar: Lugar, tituloDe: NomeDe, nomeDoQuadro: NomeDe): PassoDaTrilha[] {
  const trilha: PassoDaTrilha[] = []
  for (let nivel: Lugar | null = lugar; nivel !== null; nivel = lugarDeCima(nivel)) trilha.unshift({ rotulo: rotuloDe(nivel, tituloDe, nomeDoQuadro), lugar: nivel })
  return trilha
}

export function useTrilha(lugar: Lugar): PassoDaTrilha[] {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const lista = useQuadros((estado) => estado.lista)
  return trilhaDe(
    lugar,
    (id) => verbetes.get(id)?.titulo,
    (id) => (lista.t === 'pronta' ? lista.quadros.find((quadro) => quadro.id === id)?.nome : undefined),
  )
}

import { listSavedMaps } from '../../lib/mapFileIO'
import type { LigaCena, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import type { MesaAgora } from './mesaAgora'
import { perguntarQualMapa } from './perguntas'
import { abrirNaMesaPeloPreludio } from './ponte'

/**
 * "JOGAR ESTA SESSÃO" ABRE O MAPA (24/12/2026): marca a sessão em jogo e abre a
 * primeira cena ligada que ainda existe. Sem nenhuma, pergunta "Qual mapa?",
 * liga o escolhido à sessão e abre. Desistir de qualquer pergunta deixa tudo
 * como estava.
 */

function mesmoLugar(a: LigaCena, b: LigaCena): boolean {
  return a.chave === b.chave && a.sceneId === b.sceneId && a.pinoId === b.pinoId
}

/** Liga a cena à sessão, uma vez só. */
export function ligarCena(sessaoId: string, cena: LigaCena): void {
  usePreludio.getState().mudarVerbete(sessaoId, (atual) => {
    const cenas = atual.liga?.cenas ?? []
    return cenas.some((uma) => mesmoLugar(uma, cena)) ? atual : { ...atual, liga: { fichas: atual.liga?.fichas ?? [], cenas: [...cenas, cena] } }
  })
}

/** Voltar a um mapa da sessão que já está na mesa (ou foi o último) não tira o mestre da cena em que ele parou. */
function ondeParou(cenas: readonly LigaCena[], mesa: MesaAgora): LigaCena | undefined {
  if (mesa.t !== 'aberto' && mesa.t !== 'ultimo') return undefined
  const { alvo } = mesa.cena
  return cenas.some((cena) => cena.chave === alvo.chave) ? alvo : undefined
}

const NAO_GRAVOU = 'O Prelúdio ainda não gravou o que você escreveu, e por isso o mapa não abriu. Veja o aviso do rodapé e tente de novo.'

/** Joga (ou volta a jogar) a sessão. Devolve o motivo quando não deu; `null` = abriu, ou o mestre desistiu. */
export async function jogarNaMesa(sessao: Verbete, mesa: MesaAgora): Promise<string | null> {
  const loja = usePreludio.getState
  // O Prelúdio de tela cheia sai quando o mapa abre: nada pode ficar por gravar.
  if (!(await loja().salvarPendentes())) return NAO_GRAVOU
  const jaEmJogo = loja().emJogo
  const cenas = loja().verbetes.get(sessao.id)?.liga?.cenas ?? []
  const mapas = new Set((await listSavedMaps()).map((mapa) => mapa.id))
  const parou = jaEmJogo === sessao.id ? ondeParou(cenas, mesa) : undefined
  let alvo = parou ?? cenas.find((cena) => mapas.has(cena.chave)) ?? null
  if (alvo === null) {
    alvo = await perguntarQualMapa({
      titulo: 'Qual mapa?',
      descricao: `${cenas.length === 0 ? 'Esta sessão ainda não tem mapa' : 'O mapa ligado a esta sessão não existe mais'}. O que você escolher fica ligado a ela, e o próximo Jogar já abre nele.`,
      sessaoId: sessao.id,
    })
    if (alvo === null) return null
    ligarCena(sessao.id, alvo)
    // O mestre escolheu o mapa para esta sessão: o Roteiro dele abre nela.
    const motivo = await loja().ligarSessaoAoMapa(alvo.chave, sessao.id)
    if (motivo !== null) return motivo
    if (!(await loja().salvarPendentes())) return NAO_GRAVOU
  } else if (!loja().sessoesDosMapas.has(alvo.chave)) {
    const motivo = await loja().ligarSessaoAoMapa(alvo.chave, sessao.id)
    if (motivo !== null) return motivo
  }
  if (jaEmJogo !== sessao.id) {
    const motivo = await loja().jogarSessao(sessao.id)
    if (motivo !== null) return motivo
  }
  const como = await abrirNaMesaPeloPreludio(alvo)
  if (como === 'desistiu' && jaEmJogo !== sessao.id) return loja().jogarSessao(jaEmJogo)
  return null
}

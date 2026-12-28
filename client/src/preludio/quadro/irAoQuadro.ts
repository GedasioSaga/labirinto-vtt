import type { Verbete } from '../../lib/preparo/tipos'
import { lugarDoVerbete } from '../enciclopedia/ListaDeVerbetes'
import type { AlvoDaCitacao } from '../editor/citacao'
import { usePreludio, type Lugar } from '../estado/preludio'
import { quadroDaSessao, useQuadros } from './estadoDosQuadros'
import { quadroAberto } from './quadroAtivo'

/** De um quadro para fora e de volta: o verbete do cartão, a menção no texto dele e a citação de um ponto de outro quadro. */

/** De onde se volta à página do verbete: o quadro como está (sem alvo, a câmera volta onde estava). */
function voltaDoQuadro(lugar: Lugar): Lugar {
  if (lugar.secao === 'quadros') return { secao: 'quadros', quadroId: lugar.quadroId }
  if (lugar.secao === 'sessoes') return { secao: 'sessoes', sessaoId: lugar.sessaoId, aba: 'quadro' }
  return lugar
}

/** Abre o verbete com a volta ao quadro na página dele. */
export function abrirVerbeteDoQuadro(verbete: Verbete): void {
  const { lugar, verbetes, ir } = usePreludio.getState()
  ir(lugarDoVerbete(verbete, verbetes), { lugar: voltaDoQuadro(lugar), rotulo: 'Voltar ao quadro' })
}

/**
 * Abre o quadro citado naquele ponto: o da sessão, na aba Quadro dela; os outros,
 * em Quadros. O que já está na tela só leva a câmera, ao ponto ou ao quadro
 * inteiro: o lugar seria o mesmo, e pedir de novo não faria nada.
 */
export function abrirCitacao(alvo: AlvoDaCitacao): void {
  const naTela = quadroAberto()
  if (naTela?.id === alvo.quadroId) {
    if (alvo.formaId === null) naTela.verTudo()
    else naTela.irAoCartao(alvo.formaId)
    return
  }
  const { verbetes, ir } = usePreludio.getState()
  const lista = useQuadros.getState().lista
  const resumo = lista.t === 'pronta' ? lista.quadros.find((quadro) => quadro.id === alvo.quadroId) : undefined
  const ponto = alvo.formaId === null ? {} : { alvo: alvo.formaId }
  const sessao = resumo?.sessaoId == null ? undefined : verbetes.get(resumo.sessaoId)
  if (sessao?.tipo === 'sessao' && quadroDaSessao(lista, sessao.id)?.id === alvo.quadroId) {
    ir({ secao: 'sessoes', sessaoId: sessao.id, aba: 'quadro', ...ponto })
    return
  }
  ir({ secao: 'quadros', quadroId: alvo.quadroId, ...ponto })
}

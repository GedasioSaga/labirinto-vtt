import type { CondicaoPropria } from '../../types/map'
import { pecasDaRegraDeAntes } from './montadaDaAntiga'

/**
 * LC-2 (i) do laboratório, o 23 e o E6 (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC): a condição CRIADA PELO
 * MESTRE como sai ao jogador, a mesma na pastilha da ficha do mapa (`semARegra`, lib/fogFilter.ts) e na lista da batalha
 * (`EstadoParaJogador.condicoesCriadas`, lib/batalha/vistaDoJogador.ts). Lista do que PASSA, para campo novo do mestre
 * nunca atravessar por esquecimento: a pastilha (o id, o nome, a cor, o desenho de reserva, o símbolo digitado e o desenho
 * novo), o tipo e as regras que a batalha aplica (as peças, o prazo e as saídas). A regra de antes (`regra`, `n`,
 * `gatilho`) sai já em peças (`pecasDaRegraDeAntes`), nunca crua. Ficam com o mestre o "Confira" (a nota da leitura) e a
 * `origem` (de que jogador e de que ficha veio). Campo ausente continua ausente: a criada só pastilha chega como chegava.
 */
export function condicaoParaOJogador(propria: CondicaoPropria): CondicaoPropria {
  const { id, nome, cor, simbolo, texto, desenho, tipo, prazo, saidas } = propria
  const vista: CondicaoPropria = { id, nome, cor, simbolo }
  if (texto !== undefined) vista.texto = texto
  if (desenho !== undefined) vista.desenho = desenho
  if (tipo !== undefined) vista.tipo = tipo
  const pecas = propria.pecas ?? pecasDaRegraDeAntes(propria)
  if (propria.pecas !== undefined || pecas.length > 0) vista.pecas = pecas
  if (prazo !== undefined) vista.prazo = prazo
  if (saidas !== undefined) vista.saidas = saidas
  // O CORPO NA TELA: o efeito vai à página da jogadora, que o acende só na ficha dela (`regras/corpoNaTela.ts`).
  if (propria.efeitoNaTela !== undefined) vista.efeitoNaTela = propria.efeitoNaTela
  return vista
}

/**
 * O MODELO PRONTO NO MAPA (automação dos acionáveis, fatia d2; plano §4): "O modelo pede os alvos um por um" ("Clique
 * na água que baixa... agora na que sobe"). Arma o próximo clique no mapa (a mesma escolha do "Ligar a um evento",
 * `stores/escolhaNoMapaStore.ts`) e acha o alvo pelo mesmo teste (`alvoNoPonto`). A vaga só aceita o alvo do tipo dela;
 * a de vários alvos (portas, luzes) fecha no máximo ou no "Pronto". No fim, a lista entra no mapa num passo só do
 * Ctrl+Z (`somarModelo`). Esc ou Cancelar largam tudo, sem gravar nada.
 */
import { alvoServeAVaga, emperradaDoModelo, listaDoModelo, type ModeloPronto, type PedidoDaVaga } from '../../regras/automacao/modelos'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import { useMenuDoAlvoStore } from '../../stores/menuDoAlvoStore'
import { useModeloEmCursoStore, type ModeloEmCurso } from '../../stores/modeloEmCursoStore'
import { useToastStore } from '../../stores/toastStore'
import { alvoNoPonto, desarmarLigacao } from './ligarAoEvento'

/** Quem armou a escolha no mapa: o aviso do modelo só mostra a sua. */
export const DONO_DO_MODELO = 'aoAcionar:modelo'

const NOME_DO_PEDIDO: Readonly<Record<PedidoDaVaga, string>> = {
  porta: 'uma porta',
  agua: 'uma água',
  aguaQueEnche: 'a água de uma sala que inunda (com "Água sobe" ligado na sala)',
  comporta: 'uma comporta',
  sala: 'o chão de uma sala',
  luz: 'uma luz',
  ralo: 'um ralo de masmorra',
}

const avisar = (texto: string) => useToastStore.getState().push('info', texto)

/** Larga o modelo sem gravar nada (Esc, Cancelar, outra ligação). */
export function cancelarModelo(): void {
  useModeloEmCursoStore.getState().definir(null)
  if (useEscolhaNoMapaStore.getState().escolha?.dono === DONO_DO_MODELO) useEscolhaNoMapaStore.getState().desarmar()
}

/** Grava a lista do modelo no acionável, num passo só, e larga o modelo. */
function terminar(curso: ModeloEmCurso): void {
  const efeitos = listaDoModelo(curso.modelo, curso.escolhas)
  cancelarModelo()
  const entraram = useMapStore.getState().somarModelo(curso.acionavel, { efeitos })
  if (entraram !== null && entraram < efeitos.length) avisar(`Só ${entraram} de ${efeitos.length} eventos couberam: esta alavanca chegou ao teto de 12.`)
}

/** A vaga de agora está pronta: vai à próxima ou termina. */
function seguir(curso: ModeloEmCurso): void {
  if (curso.vaga + 1 < curso.modelo.vagas.length) useModeloEmCursoStore.getState().definir({ ...curso, vaga: curso.vaga + 1 })
  else terminar(curso)
}

/** "Pronto" (ou Enter) na vaga de vários alvos: vale a partir do mínimo. */
export function prontoNaVaga(): void {
  const curso = useModeloEmCursoStore.getState().curso
  const vaga = curso?.modelo.vagas[curso.vaga]
  if (curso === null || vaga === undefined || (curso.escolhas[curso.vaga]?.length ?? 0) < vaga.minimo) return
  seguir(curso)
}

function aoClicar(ponto: { x: number; y: number }): void {
  const curso = useModeloEmCursoStore.getState().curso
  const vaga = curso?.modelo.vagas[curso.vaga]
  if (curso === null || vaga === undefined) return
  const { map, pisoAtivo } = useMapStore.getState()
  const alvo = alvoNoPonto(map, ponto, pisoAtivo, curso.acionavel)
  if (alvo === null || !alvoServeAVaga(vaga, alvo)) {
    avisar(`Aí não serve: clique em ${NOME_DO_PEDIDO[vaga.pede]}.`)
    return
  }
  const daVaga = curso.escolhas[curso.vaga] ?? []
  if (daVaga.includes(alvo.id)) {
    avisar('Esse já foi escolhido. Clique em outro, ou em Pronto.')
    return
  }
  const escolhas = curso.escolhas.map((lista, i) => (i === curso.vaga ? [...lista, alvo.id] : lista))
  const novo = { ...curso, escolhas }
  if (daVaga.length + 1 >= vaga.maximo) seguir(novo)
  else useModeloEmCursoStore.getState().definir(novo)
}

/**
 * Começa o modelo no acionável. O de "emperrada" não pede clique: liga o "emperrada quando" no primeiro estado, num
 * passo só, e devolve `true` para a ficha abrir "Mais opções" (o mestre escolhe o estado e a frase lá).
 */
export function comecarModelo(acionavel: AcionavelDoMapa, modelo: ModeloPronto, estados: readonly EstadoDoMundo[]): boolean {
  useMenuDoAlvoStore.getState().fechar()
  desarmarLigacao()
  cancelarModelo()
  if (modelo.emperrada === true) {
    const emperrada = emperradaDoModelo(estados)
    if (emperrada !== null) useMapStore.getState().somarModelo(acionavel, { efeitos: [], emperrada })
    return emperrada !== null
  }
  useModeloEmCursoStore.getState().definir({ acionavel, modelo, vaga: 0, escolhas: modelo.vagas.map(() => []) })
  useEscolhaNoMapaStore.getState().armar({ dono: DONO_DO_MODELO, aoEscolher: aoClicar })
  return false
}

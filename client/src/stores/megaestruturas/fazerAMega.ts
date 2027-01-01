/**
 * FAZER A MEGAESTRUTURA: a planta sai fora da tela (o worker) e as peças entram no mapa em levas, um quadro para cada uma, num passo só do desfazer.
 * O mesmo jeito das bases da Marinha (`../marinha/fazerABase.ts`): se a cena trocou enquanto ela era feita, ela não entra; o clique ou a tecla no
 * meio das levas põe o resto na hora, e gesto nenhum começa num mapa pela metade.
 */
import { TETO_DO_NOME_DA_MEGA } from '../../lib/doMapFile/megaestruturasDoArquivo'
import type { OndeCai } from '../../regras/lugares/terrenoLivre'
import { escolhasDoVeiculo, LADOS_DO_VEICULO, type CidadeNoMapa } from '../../regras/megaestruturas/cidadeNoMapa'
import type { PedidoDaConta, VoltaDaConta } from '../../regras/megaestruturas/conta.worker'
import { comOTipoDeMega, nomeDaMega } from '../../regras/megaestruturas/escolhas'
import { ladosVirados } from '../../regras/megaestruturas/levantar'
import type { PlantaDaMega } from '../../regras/megaestruturas/obra'
import { plantaDaMega } from '../../regras/megaestruturas/planta'
import type { Token } from '../../types/map'
import { ENTRADAS_DO_LUGAR } from '../../types/mapa/lugares'
import type { EscolhasDaMega } from '../../types/mapa/megaestruturas'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDasMegas } from '../ferramentaDasMegas'
import type { MegaFeita, RecusaDaMega } from '../mapa/fatiaDasMegas'
import { levarAoFim, umQuadro } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'

let worker: Worker | null = null
let semWorker = typeof Worker === 'undefined'
let contador = 0
const esperando = new Map<number, { readonly escolhas: EscolhasDaMega; readonly entregar: (planta: PlantaDaMega) => void }>()

function abrir(): Worker | null {
  if (semWorker || worker !== null) return worker
  try {
    worker = new Worker(new URL('../../regras/megaestruturas/conta.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
    return null
  }
  worker.onmessage = ({ data: { numero, planta } }: MessageEvent<VoltaDaConta>) => {
    esperando.get(numero)?.entregar(planta)
    esperando.delete(numero)
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala o botão: a mesma conta corre aqui (segura a tela, mas sai).
    evento.preventDefault()
    worker?.terminate()
    worker = null
    semWorker = true
    for (const { escolhas, entregar } of esperando.values()) entregar(plantaDaMega(escolhas))
    esperando.clear()
  }
  return worker
}

function planejar(escolhas: EscolhasDaMega): Promise<PlantaDaMega> {
  const fio = abrir()
  if (fio === null) return Promise.resolve(plantaDaMega(escolhas))
  contador += 1
  const numero = contador
  return new Promise((entregar) => {
    esperando.set(numero, { escolhas, entregar })
    fio.postMessage({ numero, escolhas } satisfies PedidoDaConta)
  })
}

export type VoltaDoPedidoDaMega = MegaFeita | RecusaDaMega | 'cenaTrocada'

async function naMesmaCena(escolhas: EscolhasDaMega, por: (planta: PlantaDaMega) => MegaFeita | RecusaDaMega): Promise<VoltaDoPedidoDaMega> {
  const { map: { id: cena }, pisoAtivo } = useMapStore.getState()
  const planta = await planejar(escolhas)
  // A planta acabou de chegar do worker: levantá-la é outra tarefa.
  await umQuadro()
  const agora = useMapStore.getState()
  if (agora.map.id !== cena || agora.pisoAtivo !== pisoAtivo) return 'cenaTrocada'
  const volta = por(planta)
  if (typeof volta !== 'string') await levarAoFim()
  return volta
}

export type VoltaDaCidade = (Omit<CidadeNoMapa, 'map'> & { readonly comConves: boolean }) | RecusaDaMega | 'cenaTrocada'

/** A cidade que anda: o veículo neste mapa e o convés numa cena nova. Num mapa que ainda não é de uma aventura, só o veículo: criar cena ali pede o arquivo dele, e isso é da ficha. */
export async function porACidade(escolhas: EscolhasDaMega, onde: OndeCai, nome: string): Promise<VoltaDaCidade> {
  const { id: cena } = useMapStore.getState().map
  const planta = await planejar(escolhas)
  await umQuadro()
  if (useMapStore.getState().map.id !== cena) return 'cenaTrocada'
  const posta = useMapStore.getState().porCidadeQueAnda(escolhas, onde, nome)
  if (typeof posta === 'string') return posta
  const { adventure, criarMapaDeDentro } = useAdventureStore.getState()
  return { ...posta, comConves: adventure !== null && criarMapaDeDentro(posta.tokenId, `${posta.nome} por dentro`, null, { escolhas, planta, nome: posta.nome }) !== null }
}

/** O convés de uma cidade que já está no mapa, com o tamanho, o estado e a cor do veículo. `false` = não deu. */
export async function porOConves(token: Token, nome: string, caminhoDoMapa: string | null): Promise<boolean> {
  const escolhas = escolhasDoVeiculo(token, comOTipoDeMega(useFerramentaDasMegas.getState().escolhas, 'cidadeQueAnda'))
  if (escolhas === null) return false
  const { id: cena } = useMapStore.getState().map
  const planta = await planejar(escolhas)
  if (useMapStore.getState().map.id !== cena) return false
  const doNome = token.name.trim() === '' ? nomeDaMega(escolhas) : token.name.trim().slice(0, TETO_DO_NOME_DA_MEGA)
  return useAdventureStore.getState().criarMapaDeDentro(token.id, nome, caminhoDoMapa, { escolhas, planta, nome: doNome }) !== null
}

export const porAMega = (escolhas: EscolhasDaMega, onde: OndeCai, nome: string): Promise<VoltaDoPedidoDaMega> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().porMega(escolhas, planta, onde, nome, true))

export const refazerAMega = (id: string, escolhas: EscolhasDaMega, nome?: string): Promise<VoltaDoPedidoDaMega> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().refazerMega(id, escolhas, planta, nome, true))

/** O tamanho, a porta e os andares do que as escolhas vão levantar. A cidade que anda é só o veículo, e a marca dela é a frente, que começa à direita. */
async function sombraDaMega(escolhas: EscolhasDaMega): Promise<Pick<LugarNaMao, 'lados' | 'porta' | 'desniveis'>> {
  const { tipo, tamanho, entrada } = escolhas
  if (tipo === 'cidadeQueAnda') {
    const [largura, altura] = LADOS_DO_VEICULO[tamanho]
    return { lados: ladosVirados({ largura, altura }, entrada), porta: { lado: ENTRADAS_DO_LUGAR[(entrada + 3) % ENTRADAS_DO_LUGAR.length], nome: 'frente' }, desniveis: [0] }
  }
  const planta = await planejar(escolhas)
  return { lados: ladosVirados(planta, entrada), porta: { lado: entrada, nome: 'entrada' }, desniveis: [0, ...(planta.andares ?? []).map((a) => a.desnivel)] }
}

/** A megaestrutura das escolhas da tela vai para a mão; `por` a põe onde ele clicar. */
export async function pegarAMega(por: LugarNaMao['por']): Promise<void> {
  const { escolhas, nome, mudar } = useFerramentaDasMegas.getState()
  const { map: { id: cena }, activeTool } = useMapStore.getState()
  const jaNaMao = useSombraDoLugar.getState().naMao?.dono === 'mega'
  const sombra = await sombraDaMega(escolhas)
  const agora = useMapStore.getState()
  // No meio da conta ele desistiu, trocou de cena ou mudou outra escolha: a sombra de agora é outra.
  if (useFerramentaDasMegas.getState().escolhas !== escolhas || agora.map.id !== cena || agora.activeTool !== activeTool || (jaNaMao && useSombraDoLugar.getState().naMao?.dono !== 'mega')) return
  useSombraDoLugar.getState().pegar({
    dono: 'mega', nome: nome.trim() === '' ? nomeDaMega(escolhas) : nome.trim(), ...sombra, por,
    girar: () => mudar({ entrada: ENTRADAS_DO_LUGAR[(escolhas.entrada + 1) % ENTRADAS_DO_LUGAR.length] }),
  })
}

// Mudar uma escolha com ela na mão muda a sombra.
useFerramentaDasMegas.subscribe((agora, antes) => {
  const { naMao } = useSombraDoLugar.getState()
  if (agora.escolhas !== antes.escolhas && naMao?.dono === 'mega') void pegarAMega(naMao.por)
})

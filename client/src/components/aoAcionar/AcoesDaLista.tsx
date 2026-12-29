/**
 * AS AÇÕES DA LISTA "AO ACIONAR" (automação dos acionáveis, fatia d2; plano §4): os eventos que não se apontam no mapa
 * ("Outros eventos": um estado, um relógio pelo nome, um aviso), os 6 modelos prontos ("Modelos") e copiar e colar a
 * ligação entre alavancas. Cada uma grava num passo só do Ctrl+Z (`fatiaDaAutomacao`); o erro sai num aviso, fora do
 * menu, que some ao escolher.
 */
import { useShallow } from 'zustand/react/shallow'
import { acionaveisDaCena } from '../../regras/automacao/alavancasDoMapa'
import { EFEITOS_MAX } from '../../regras/automacao/limites'
import { MODELOS_PRONTOS } from '../../regras/automacao/modelos'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { useLigacaoCopiadaStore } from '../../stores/ligacaoCopiadaStore'
import { automacaoDe, useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { EfeitoDaAutomacao } from '../../types/map'
import { IconeDoLivro } from '../livro/icones'
import { irParaAMesa, irParaOMestre } from '../livro/irPara'
import { MenuDaFicha, type ItemDoMenu } from './MenuDaFicha'
import { comecarModelo } from './modeloNoMapa'
import type { NomesDaFicha } from './nomesDeFora'
import * as R from './rotulosDoAoAcionar'

export interface AcoesDaListaProps {
  acionavel: AcionavelDoMapa
  nomes: NomesDaFicha
  /** O modelo "emperrada" liga a opção: a ficha abre "Mais opções" para o mestre escolher o estado e a frase. */
  abrirMaisOpcoes: () => void
}

const IR_AOS_ESTADOS = { rotulo: R.IR_PARA_AVENTURA, onClick: irParaOMestre('aventura') }
const IR_AOS_RELOGIOS = { rotulo: R.IR_PARA_MESA, onClick: irParaAMesa('mesa') }

const avisar = (texto: string) => useToastStore.getState().push('info', texto)

function nomeDoAcionavel(acionavel: AcionavelDoMapa): string {
  return acionaveisDaCena(useMapStore.getState().map).find((a) => a.acionavel.tipo === acionavel.tipo && a.acionavel.id === acionavel.id)?.nome ?? 'a alavanca'
}

function adicionar(acionavel: AcionavelDoMapa, efeito: EfeitoDaAutomacao): void {
  if (!useMapStore.getState().adicionarEfeito(acionavel, efeito)) avisar(R.NAO_COUBE)
}

export function AcoesDaLista({ acionavel, nomes, abrirMaisOpcoes }: AcoesDaListaProps) {
  const quantos = useMapStore((s) => automacaoDe(s.map, acionavel)?.efeitos.length ?? 0)
  const copiada = useLigacaoCopiadaStore(useShallow((s) => (s.copiada === null ? null : { tipo: s.copiada.de.tipo, id: s.copiada.de.id, nome: s.copiada.nome })))
  const cheio = quantos >= EFEITOS_MAX
  const mesma = copiada !== null && copiada.tipo === acionavel.tipo && copiada.id === acionavel.id
  const { estados, relogios } = nomes

  const outros: ItemDoMenu[] = [
    {
      id: 'estado',
      rotulo: R.EVENTO_ESTADO,
      ...(estados.length === 0 ? { indisponivel: true, detalhe: R.SEM_ESTADOS, ir: IR_AOS_ESTADOS } : {}),
      onEscolher: () => {
        const estado = estados[0]
        if (estado !== undefined) adicionar(acionavel, { ligado: true, tipo: 'estado', alvo: estado.id, valor: estado.valores.find((v) => v !== estado.atual) ?? estado.atual })
      },
    },
    {
      id: 'relogio',
      rotulo: R.EVENTO_RELOGIO,
      ...(relogios.length === 0 ? { indisponivel: true, detalhe: R.SEM_RELOGIOS, ir: IR_AOS_RELOGIOS } : {}),
      onEscolher: () => {
        const relogio = relogios[0]
        if (relogio !== undefined) adicionar(acionavel, { ligado: true, tipo: 'relogio', alvo: relogio.id, valor: 'pausar' })
      },
    },
    // O aviso nasce DESLIGADO (pedido da d2): ligado e sem frase, ele não diria nada mesmo.
    { id: 'avisar', rotulo: R.EVENTO_AVISAR, detalhe: R.DETALHE_AVISAR, onEscolher: () => adicionar(acionavel, { ligado: false, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: '' }) },
  ]

  const modelos: ItemDoMenu[] = MODELOS_PRONTOS.map((modelo) => {
    const semEstado = modelo.emperrada === true && estados.length === 0
    return {
      id: modelo.id,
      rotulo: modelo.nome,
      detalhe: semEstado ? R.SEM_ESTADOS : `Pede ${modelo.pede}`,
      ...(semEstado || (cheio && modelo.emperrada !== true) ? { indisponivel: true } : {}),
      ...(semEstado ? { ir: IR_AOS_ESTADOS } : {}),
      onEscolher: () => {
        if (comecarModelo(acionavel, modelo, estados)) abrirMaisOpcoes()
      },
    }
  })

  const copiar = () => {
    const automacao = automacaoDe(useMapStore.getState().map, acionavel)
    if (automacao === undefined || automacao.efeitos.length === 0) return
    const nome = nomeDoAcionavel(acionavel)
    useLigacaoCopiadaStore.getState().copiar({ de: acionavel, nome, automacao })
    avisar(R.copiada(nome))
  }

  const colar = () => {
    const guardada = useLigacaoCopiadaStore.getState().copiada
    if (guardada === null || mesma) return
    const { map } = useMapStore.getState()
    // O alvo é id da cena: o que não existe aqui fica, marcado "que sumiu", e o mestre fica sabendo na hora.
    const faltam = guardada.automacao.efeitos.filter((e) => !(e.tipo === 'avisar' && e.valor === 'quemTocou') && nomeDoAlvo(map, e, nomes) === null).length
    if (!useMapStore.getState().colarAutomacao(acionavel, guardada.automacao)) return
    avisar(R.colada(guardada.nome, faltam))
  }

  return (
    <div className="lb-ao-acionar__acoes">
      <MenuDaFicha rotulo={R.OUTROS_EVENTOS} icone="relogio" titulo={R.TITULO_DOS_OUTROS} itens={cheio ? outros.map(({ ir: _ir, ...item }) => ({ ...item, indisponivel: true, detalhe: R.NO_TETO })) : outros} />
      <MenuDaFicha rotulo={R.MODELOS} icone="estrela" titulo={R.TITULO_DOS_MODELOS} itens={modelos} />
      <button type="button" className="gr-bt gr-bt--fantasma" disabled={quantos === 0} onClick={copiar}>
        <IconeDoLivro nome="copiar" />
        {R.COPIAR}
      </button>
      <button type="button" className="gr-bt gr-bt--fantasma" disabled={copiada === null || mesma} title={copiada === null ? R.DICA_SEM_COPIA : mesma ? R.DICA_MESMA : `De ${copiada.nome}`} onClick={colar}>
        <IconeDoLivro nome="elo" />
        {R.COLAR}
      </button>
    </div>
  )
}

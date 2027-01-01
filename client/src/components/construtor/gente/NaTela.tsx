/** A GENTE FORA DA FICHA DA CASA: a gaveta Gente, a ficha do NPC solto, o placar no alto do mapa e a lista do que falta. */
import type { ReactNode } from 'react'
import { selectionOfItem } from '../../../lib/selectionModel'
import { OFICIOS } from '../../../regras/construtor/catalogo'
import { nomeDaCasa } from '../../../regras/construtor/vestir'
import type { Olhar } from '../../../regras/construtor/olhar'
import { useConstrutorStore } from '../../../stores/construtor/construtorStore'
import { fazerNoConstrutor } from '../../../stores/construtor/fazerNoConstrutor'
import { apagarNpc, copiarNpc, oQueTraz, pegarOficio } from '../../../stores/construtor/genteDaTela'
import { useMaoDoConstrutor } from '../../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../../stores/mapStore'
import type { Token } from '../../../types/map'
import { Escolha } from '../../cidade/Escolha'
import { Botao, Contador, Nome, Secao } from '../pecas'
import { useConta } from '../useOlhar'
import './gente.css'

const contar = (n: number, um: string, varios: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

// ---------------------------------------------------------------- a gaveta

const FAZ = [{ id: 'ver' as const, nome: 'Vê quem mora' }, { id: 'poe' as const, nome: 'Põe gente' }, { id: 'tira' as const, nome: 'Tira gente' }, { id: 'npc' as const, nome: 'Põe NPC' }] // as const: cada id é um jeito do clique
export const FRASE_DA_GENTE = {
  ver: 'Clique numa casa para ver quem mora. O número em cima dela é quantos são.',
  poe: 'Pinte por cima das casas para pôr moradores.',
  tira: 'Pinte por cima das casas para tirar moradores.',
  npc: 'Clique na rua ou na praça para pôr um NPC. Arraste um que já está no mapa para mudar ele de lugar.',
}
/** Os controles da gaveta. As formas do pincel são as das outras gavetas, e vêm de lá. */
export function ControlesDaGente({ formas }: { readonly formas: ReactNode }) {
  const o = useMaoDoConstrutor((s) => s.gente)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  return (
    <div className="lb-ctr-controles">
      <Escolha rotulo="O clique" opcoes={FAZ} valor={o.faz} aoEscolher={(faz) => mexer('gente', { faz })} />
      {(o.faz === 'poe' || o.faz === 'tira') && (
        <>
          {formas}
          <div className="lb-ctr-coluna"><Contador rotulo="Moradores por passada" valor={o.quanto} limites={[1, 10]} aoMudar={(quanto) => mexer('gente', { quanto })} /></div>
        </>
      )}
      {o.faz === 'npc' && <Nome rotulo="Nome do NPC" valor={o.nome} aoMudar={(nome) => mexer('gente', { nome })} />}
    </div>
  )
}

// ---------------------------------------------------------------- a ficha do NPC

/** O NPC solto: o nome, a casa dele e o lugar. O resto está na ficha de sempre, que abre daqui. */
export function FichaDoNpc({ olhar, npc, cabeca }: { readonly olhar: Olhar; readonly npc: Token; readonly cabeca: (titulo: string, frase: string) => ReactNode }) {
  const pedir = useMaoDoConstrutor((s) => s.pedir)
  const dele = olhar.dados.tabelas.npcs.find((n) => n.ficha === npc.id)
  const casa = dele === undefined ? null : olhar.pega('casas', dele.casa)
  const abrirAFicha = (): void => {
    const { setActiveTool, setSelection } = useMapStore.getState()
    setActiveTool('select')
    setSelection(selectionOfItem({ kind: 'token', id: npc.id }))
  }
  return (
    <>
      {cabeca(npc.name || 'NPC', 'Arraste para mover. Os jogadores veem a ficha quando ela está à vista, sem o nome.')}
      <Nome rotulo="Nome" valor={npc.name} aoMudar={(nome) => useMapStore.getState().renameToken(npc.id, nome)} />
      <div className="lb-ctr-acoes">
        <Botao ic="mover" texto="Mover" titulo="Clique aqui e depois no lugar novo" ao={() => pedir({ tipo: 'moverNpc', ficha: npc.id })} />
        <Botao ic="copiar" texto="Copiar" titulo="Põe outro ao lado. Ctrl+D" ao={() => copiarNpc(npc.id)} />
        <Botao ic="apagar" texto="Apagar" titulo="Delete" perigo ao={() => apagarNpc(npc.id)} />
      </div>
      <Secao titulo="Onde mora">
        <p className="lb-ctr-nota">{casa === null ? 'Ele não tem casa nesta cidade.' : `Mora em: ${nomeDaCasa(casa)}.`}</p>
        <div className="lb-ctr-linha">
          <Botao ic="predios" texto={casa === null ? 'Escolher a casa dele' : 'Mudar de casa'} ao={() => pedir({ tipo: 'casaDoNpc', ficha: npc.id })} />
          {casa !== null && <Botao texto="Ver a casa" ao={() => useConstrutorStore.getState().escolher([{ tabela: 'casas', id: casa.id }])} />}
          {dele !== undefined && casa !== null && <Botao texto="Ficar sem casa" ao={() => fazerNoConstrutor({ tipo: 'tirarNpc', id: dele.id })} />}
        </div>
      </Secao>
      <div className="lb-ctr-linha"><Botao texto="Abrir a ficha dele" titulo="Larga a Cidade e abre a ficha de sempre, com vida, mochila e o resto" ao={abrirAFicha} /></div>
    </>
  )
}

// ---------------------------------------------------------------- o placar

/** Quantas etiquetas cabem na faixa; o resto está na ficha da cidade. */
const NA_FAIXA = 4
const emPlural = (nome: string): string => (/[rz]$/.test(nome) ? `${nome}es` : `${nome}s`)
const nomeDo = (oficio: string, quantos: number): string => {
  const nome = OFICIOS[oficio]?.nome[0] ?? oficio
  return quantos === 1 ? nome : emPlural(nome)
}

export function PlacarDaCidade() {
  const conta = useConta()
  if (conta === null || conta.casas === 0) return null
  const { faltam } = conta
  const verTudo = (): void => {
    useMaoDoConstrutor.getState().abrir('selecionar')
    useConstrutorStore.getState().escolher([])
  }
  return (
    <section className="lb-ctr-placar" aria-label="A cidade em números">
      <p>
        <span><b>{conta.casas.toLocaleString('pt-BR')}</b> {conta.casas === 1 ? 'casa' : 'casas'}</span>
        <span><b>{conta.moradores.toLocaleString('pt-BR')}</b> {conta.moradores === 1 ? 'morador' : 'moradores'}</span>
        <span><b>{conta.trabalham.toLocaleString('pt-BR')}</b> {conta.trabalham === 1 ? 'trabalha' : 'trabalham'}</span>
      </p>
      {faltam.length > 0 && (
        <p className="lb-ctr-placar__faltam">
          <span>Faltam</span>
          {faltam.slice(0, NA_FAIXA).map(([oficio, n]) => <button key={oficio} type="button" title={`Pegar ${oQueTraz(oficio)}`} onClick={() => pegarOficio(oficio)}><b>{n.toLocaleString('pt-BR')}</b> {nomeDo(oficio, n)}</button>)}
          {faltam.length > NA_FAIXA && <button type="button" title="Ver a lista inteira na ficha da cidade" onClick={verTudo}>{`e mais ${faltam.length - NA_FAIXA}`}</button>}
        </p>
      )}
    </section>
  )
}

/** Na ficha da cidade: a lista inteira do que falta, cada um com o botão que põe na mão o que o traz. */
export function OficiosQueFaltam() {
  const conta = useConta()
  if (conta === null || conta.casas === 0) return null
  return (
    <Secao titulo="Ofícios que faltam">
      {conta.faltam.length === 0 ? <p className="lb-ctr-nota">{conta.moradores > PEQUENA ? 'A cidade tem todos os ofícios de que precisa.' : `Com mais de ${PEQUENA} moradores, a lista do que falta aparece aqui.`}</p> : (
        <ul className="lb-ctr-faltam">
          {conta.faltam.map(([oficio, n]) => (
            <li key={oficio}>
              <span>{contar(n, nomeDo(oficio, 1), nomeDo(oficio, 2))}</span>
              <Botao texto={`Pôr ${oQueTraz(oficio)}`} ao={() => pegarOficio(oficio)} />
            </li>
          ))}
        </ul>
      )}
    </Secao>
  )
}
/** O mesmo da conta (`gente.ts`): cidade menor não sente falta de ofício. */
const PEQUENA = 40

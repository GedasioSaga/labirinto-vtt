/** QUEM MORA NA CASA ESCOLHIDA: os personagens do mestre, os moradores, quantos são e a loja dela. Só o mestre vê. */
import { useState } from 'react'
import { LOJAS } from '../../../regras/construtor/catalogo'
import { CASA_CHEIA, chaveDoMorador, nomeDoOficio, npcsDaCasa } from '../../../regras/construtor/gente'
import { ligacaoDaCasa, ligacaoDoBairro, quemMora } from '../../../regras/construtor/genteDoMapa'
import type { Olhar } from '../../../regras/construtor/olhar'
import type { Casa, Npc } from '../../../regras/construtor/tipos'
import { lojaDaCasa } from '../../../regras/construtor/vestir'
import { fazerNoConstrutor } from '../../../stores/construtor/fazerNoConstrutor'
import { abrirALoja } from '../../../stores/construtor/genteDaTela'
import { useMapStore } from '../../../stores/mapStore'
import type { Token } from '../../../types/map'
import { acharAFicha } from '../../cidade/porNaRua'
import { nomeDaZona } from '../../gente/rotulosDaZona'
import { Botao, Contador, Lista, Nome, Secao } from '../pecas'
import { useCidadesDaPopulacao } from '../useOlhar'
import { LinhaDoMorador } from './Morador'
import './gente.css'

const nomeDoNpc = (npc: Npc, tokens: readonly Token[]): string => tokens.find((t) => t.id === npc.ficha)?.name ?? npc.nome

export function QuemMoraNaCasa({ olhar, casa }: { readonly olhar: Olhar; readonly casa: Casa }) {
  const map = useMapStore((s) => s.map)
  const cidades = useCidadesDaPopulacao()
  const [aberto, setAberto] = useState<string | null>(null)
  const de = { map, cidades }
  const gente = quemMora(olhar, de, casa)
  const npcs = npcsDaCasa(olhar, casa.id)
  const ligacao = ligacaoDaCasa(de, casa)
  const deFora = ligacao === null || ligacao.zona.id === ligacaoDoBairro(de, casa.zona)?.zona.id ? null : nomeDaZona(ligacao.zona.nome, ligacao.zona.padrao)
  const loja = LOJAS[lojaDaCasa(casa) ?? '']
  return (
    <>
      <Secao titulo={`Quem mora aqui (${gente.length + npcs.length})`}>
        {npcs.length > 0 && (
          <ul className="lb-ctr-moradores">
            {npcs.map((n) => {
              const { ficha } = n
              const nome = nomeDoNpc(n, map.tokens)
              const noMapa = ficha !== undefined && map.tokens.some((t) => t.id === ficha)
              return (
                <li key={n.id} className="lb-ctr-morador lb-ctr-morador--seu">
                  <span><b>{nome}</b><small>{n.oficio === '' ? 'personagem seu' : `${nomeDoOficio(n)}, personagem seu`}</small></span>
                  {noMapa && <Botao texto="Achar" titulo={`Ir até a ficha de ${nome}`} ao={() => acharAFicha(ficha)} />}
                  <Botao texto="Tirar" titulo={`${nome} deixa de morar aqui. A ficha continua no mapa`} parado={casa.trancada} ao={() => fazerNoConstrutor({ tipo: 'tirarNpc', id: n.id })} />
                </li>
              )
            })}
          </ul>
        )}
        {gente.length > 0 ? (
          <ul className="lb-ctr-moradores">
            {gente.map((p) => {
              const chave = chaveDoMorador(p)
              return <LinhaDoMorador key={chave} olhar={olhar} casa={casa} pessoa={p} ligacao={ligacao} aberto={aberto === chave} aoAbrir={() => setAberto(aberto === chave ? null : chave)} />
            })}
          </ul>
        ) : <p className="lb-ctr-nota">{npcs.length === 0 ? 'Ninguém mora aqui.' : 'Além dele, ninguém mora aqui.'}</p>}
        {deFora !== null && <p className="lb-ctr-nota">{`Esta família é da zona ${deFora} e veio junto com a casa.`}</p>}
        <Contador rotulo="Quantos moram" valor={gente.length} limites={[0, CASA_CHEIA]} parado={casa.trancada} aoMudar={(v) => fazerNoConstrutor({ tipo: 'porMorador', casa: casa.id, quanto: v - gente.length })} />
        {!casa.trancada && <PersonagemSeu key={npcs.length} olhar={olhar} casa={casa} tokens={map.tokens} />}
      </Secao>
      {loja !== undefined && (
        <Secao titulo={loja.nome}>
          <div className="lb-ctr-linha"><Botao ic="predios" texto="Abrir a loja" titulo="O que ela vende, por quanto e com que cara" ao={() => abrirALoja(casa)} /></div>
          <p className="lb-ctr-nota">Na primeira vez nasce um ponto na porta. Os jogadores só veem quando você mostrar o ponto.</p>
        </Secao>
      )}
    </>
  )
}

/** Um NPC que já está no mapa, um que ficou sem casa, ou um nome novo. */
function PersonagemSeu({ olhar, casa, tokens }: { readonly olhar: Olhar; readonly casa: Casa; readonly tokens: readonly Token[] }) {
  const { npcs } = olhar.dados.tabelas
  const comCasa = new Set(npcs.flatMap((n) => n.ficha ?? []))
  const opcoes: readonly (readonly [string, string])[] = [
    ['', 'Escolher'],
    ...npcs.filter((n) => n.casa !== casa.id).map((n) => [`n${n.id}`, nomeDoNpc(n, tokens)] as const), // as const: o par é o valor e o nome
    ...tokens.filter((t) => t.npc === true && t.censo === undefined && !comCasa.has(t.id)).map((t) => [`t${t.id}`, t.name || 'NPC sem nome'] as const), // as const: o par é o valor e o nome
  ]
  const morar = (valor: string): void => {
    const npc = npcs.find((n) => `n${n.id}` === valor)
    const ficha = tokens.find((t) => `t${t.id}` === valor)
    if (npc !== undefined) fazerNoConstrutor({ tipo: 'npcNaCasa', casa: casa.id, npc: { id: npc.id, nome: npc.nome } })
    else if (ficha !== undefined) fazerNoConstrutor({ tipo: 'npcNaCasa', casa: casa.id, npc: { nome: ficha.name, ficha: ficha.id } })
  }
  return (
    <>
      {opcoes.length > 1 && <Lista rotulo="Pôr um personagem seu" opcoes={opcoes} valor="" aoEscolher={morar} />}
      <Nome rotulo={opcoes.length > 1 ? 'Ou escreva o nome dele' : 'Pôr um personagem seu'} valor="" dica="Nome do personagem" aoMudar={(nome) => fazerNoConstrutor({ tipo: 'npcNaCasa', casa: casa.id, npc: { nome, oficio: '' } })} />
    </>
  )
}

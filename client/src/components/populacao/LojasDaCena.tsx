/**
 * AS LOJAS DESTA CENA na aba População (26/12/2026): todo lugar com balcão (ou com cômodo de loja na planta) pode abrir; na
 * hora dela um morador fica atrás do balcão e depois vai para casa. Sem balcão ou sem dono, a loja diz isso. Só tela: a
 * conta é de `regras/moradia/quemMoraOnde.ts`.
 */
import { useId, useState } from 'react'
import type { Periodo } from '../../types/map'
import type { LugarDaCena } from '../../regras/moradia/lugares'
import { type CasaComGente, chaveDoMorador, type LojaComDono, moradiaDaCena, type Morador } from '../../regras/moradia/quemMoraOnde'
import { horaDaCena } from '../../lib/periodo'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSel } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { ChevronDownIcon } from '../icons'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'
import { LOJA_COMPLETA } from '../../regras/populacao/loja/chave'
import { enquadrarOLugar } from './CasasDaCena'
import { useEventosDaqui } from './cenaDaqui'
import { LojaPorDentro } from './loja/LojaPorDentro'
import { useNomesDaCena } from './nomesDaCena'
import './moradia.css'
import * as M from './rotulosDaMoradia'
import { FECHADA_PELO_TOQUE } from './rotulosDosEventos'

const HORAS: readonly Periodo[] = ['dia', 'tarde', 'noite']
const AUTOMATICO = ''

/** Uma linha da lista: o lugar, com a loja dele (uma linha por loja, se duas o dividem), ou a loja que ficou sem lugar. */
interface LinhaDeLoja {
  readonly chave: string
  readonly nome: string
  readonly lugar: LugarDaCena | null
  readonly loja: LojaComDono | null
}

export function LojasDaCena() {
  const map = useMapStore((s) => s.map)
  const { casas, lojas, lugares } = moradiaDaCena(map)
  const [aberta, setAberta] = useState<string | null>(null)
  const daLista = M.lugaresDeLoja({ lojas, lugares })
  const eventos = useEventosDaqui()
  const periodo = horaDaCena(map, useAdventureStore(periodoDaSessao))
  // O toque de recolher fecha a loja que abriria nesta hora; a que já não abre continua dizendo por quê.
  const estadoDe = (loja: LojaComDono | null): string => {
    if (loja === null) return 'fechada'
    if (eventos?.todosEmCasa === true && loja.falta === null && loja.abre.includes(periodo)) return FECHADA_PELO_TOQUE
    return M.estadoDaLoja(loja, quemAtende(loja))
  }
  const linhas: LinhaDeLoja[] = [
    ...lojas.filter((l) => l.lugar === null).map((loja, i) => ({ chave: loja.loja.id, nome: M.nomeDoLugar(null, daLista.length + i, 'Loja'), lugar: null, loja })),
    ...daLista.flatMap((lugar, i): LinhaDeLoja[] => {
      const [nome, dele] = [M.nomeDoLugar(lugar, i, 'Loja'), lojas.filter((j) => j.lugar?.id === lugar.id)]
      return dele.length === 0 ? [{ chave: lugar.id, nome, lugar, loja: null }] : dele.map((loja, k) => ({ chave: k === 0 ? lugar.id : `${lugar.id}+${loja.loja.id}`, nome, lugar, loja }))
    }),
  ]
  const nomeDe = useNomesDaCena()
  const nomeDaFicha = (id: string): string => map.tokens.find((t) => t.id === id)?.name.trim() || M.ALGUEM
  const quemAtende = (l: LojaComDono): string | null => (l.ficha !== null ? nomeDaFicha(l.ficha) : l.dono === null ? null : nomeDe(l.dono))
  // A pessoa com a casa dela, que tem o nome da outra ficha: dois moradores de mesmo nome não se confundem.
  const pessoaDaLista = (m: Morador): string => {
    const lugar = casas.find((c) => c.casa.id === m.casa)?.lugar ?? null
    return M.moradorDaCasa(nomeDe(m), lugar === null ? '' : M.nomeDaCasa(lugar, { casas, lugares }))
  }
  return (
    <FichaDaPagina id="pop-lojas" titulo={M.LOJAS_DESTA_CENA} icone="loja" padrao lazy resumo={M.resumoDasLojas(lojas.length)}>
      {linhas.length === 0 ? (
        <Nota>{M.SEM_LOJAS}</Nota>
      ) : (
        <ul className="pop-zonas" aria-label={M.LOJAS_DESTA_CENA}>
          {linhas.map(({ chave, nome, lugar, loja }) => (
            <LinhaDaLoja key={chave} nome={nome} lugar={lugar} loja={loja} estado={estadoDe(loja)} casas={casas} pessoaDaLista={pessoaDaLista} quem={loja === null ? null : quemAtende(loja)} lojas={lojas} aberta={aberta === chave} onAlternar={() => setAberta(aberta === chave ? null : chave)} />
          ))}
        </ul>
      )}
    </FichaDaPagina>
  )
}

interface LinhaDaLojaProps {
  nome: string
  lugar: LugarDaCena | null
  loja: LojaComDono | null
  /** A linha pequena embaixo do nome: as horas e quem atende, ou por que está fechada. */
  estado: string
  casas: readonly CasaComGente[]
  lojas: readonly LojaComDono[]
  pessoaDaLista: (morador: Morador) => string
  /** O nome de quem atende; `null` = ninguém. */
  quem: string | null
  aberta: boolean
  onAlternar: () => void
}

function LinhaDaLoja({ nome, lugar, loja, estado, casas, lojas, pessoaDaLista, quem, aberta, onAlternar }: LinhaDaLojaProps) {
  const corpoId = useId()
  return (
    <li className="pop-zona">
      <button type="button" className="pop-zona__cab" aria-expanded={aberta} aria-controls={aberta ? corpoId : undefined} onClick={onAlternar}>
        <span className="pop-moradia__ponto" data-estado={loja === null ? 'vazia' : loja.falta === null ? 'mora' : 'falta'} aria-hidden="true" />
        <span className="pop-zona__txt">
          <b>{nome}</b>
          <small className="pop-moradia__estado">{estado}</small>
        </span>
        <span />
        <span className="pop-zona__seta" aria-hidden="true">
          <ChevronDownIcon />
        </span>
      </button>
      {aberta && (
        <div id={corpoId} className="pop-zona__corpo">
          {loja === null ? lugar !== null && <LojaFechada lugar={lugar} /> : <CorpoDaLoja nome={nome} loja={loja} casas={casas} lojas={lojas} pessoaDaLista={pessoaDaLista} quem={quem} />}
        </div>
      )}
    </li>
  )
}

function LojaFechada({ lugar }: { lugar: LugarDaCena }) {
  return (
    <>
      {lugar.balcoes.length === 0 && <p className="pop-moradia__falta">{M.LOJA_SEM_BALCAO}</p>}
      <Acoes>
        <Botao variante="latao" tamanho="p" onClick={() => useMapStore.getState().abrirLoja(lugar.ref)}>
          {M.ABRIR_A_LOJA}
        </Botao>
        <Botao variante="fantasma" tamanho="p" onClick={() => enquadrarOLugar(lugar)}>
          {M.ENQUADRAR}
        </Botao>
      </Acoes>
    </>
  )
}

function CorpoDaLoja({ nome, loja, casas, lojas, pessoaDaLista, quem }: Pick<LinhaDaLojaProps, 'nome' | 'casas' | 'lojas' | 'pessoaDaLista' | 'quem'> & { loja: LojaComDono }) {
  const horasId = useId()
  const { id } = loja.loja
  const store = useMapStore.getState
  const falta = loja.falta === 'lugar' ? M.LOJA_SEM_LUGAR : loja.falta === 'balcao' ? M.LOJA_SEM_BALCAO : loja.falta === 'gente' ? M.LOJA_SEM_GENTE : loja.abre.length === 0 ? M.LOJA_SEM_HORA : null
  return (
    <>
      {falta !== null && <p className="pop-moradia__falta">{falta}</p>}
      {loja.falta === 'gente' && <PorAlguemPerto loja={loja} />}
      {loja.lugar !== null && (
        <>
          <div className="gr-campo" role="group" aria-labelledby={horasId}>
            <span className="gr-campo__rot" id={horasId}>
              {M.HORAS_ABERTA}
            </span>
            <Acoes>
              {HORAS.map((hora) => {
                const abre = loja.abre.includes(hora)
                return (
                  <Botao key={hora} tamanho="p" aria-pressed={abre} onClick={() => store().mudarLoja(id, { abre: HORAS.filter((h) => (h === hora ? !abre : loja.abre.includes(h))) })}>
                    {NOME_DA_HORA[hora]}
                  </Botao>
                )
              })}
            </Acoes>
          </div>
          {loja.falta !== 'balcao' && casas.length > 0 && <QuemAtende nome={nome} loja={loja} casas={casas} lojas={lojas} pessoaDaLista={pessoaDaLista} quem={quem} />}
          {LOJA_COMPLETA && <LojaPorDentro loja={loja} />}
        </>
      )}
      <Acoes>
        {loja.lugar !== null && (
          <Botao variante="fantasma" tamanho="p" onClick={() => loja.lugar !== null && enquadrarOLugar(loja.lugar)}>
            {M.ENQUADRAR}
          </Botao>
        )}
        <Botao variante="fantasma" tamanho="p" onClick={() => store().fecharLoja(id)}>
          {loja.lugar === null ? M.TIRAR_DA_LISTA : M.FECHAR_A_LOJA}
        </Botao>
      </Acoes>
    </>
  )
}

/** Sem dono: o botão liga a casa com cama mais à mão (a própria loja, se tem cama; senão a 1ª sem gente). */
function PorAlguemPerto({ loja }: { loja: LojaComDono }) {
  const { casas, lugares } = moradiaDaCena(useMapStore((s) => s.map))
  const vazias = lugares.filter((l) => l.leitos.length > 0 && !casas.some((c) => c.lugar?.id === l.id))
  const lugar = vazias.find((l) => l.id === loja.lugar?.id) ?? vazias[0]
  if (lugar === undefined) return null
  const rotulo = lugar.id === loja.lugar?.id ? `${M.porMoradores(lugar.leitos.length)} na loja` : `${M.porMoradores(lugar.leitos.length)} em ${lugar.nome.trim() || 'uma casa'}`
  return (
    <Acoes>
      <Botao tamanho="p" onClick={() => useMapStore.getState().porMoradores([{ lugar: lugar.ref, moradores: lugar.leitos.length }])}>
        {rotulo}
      </Botao>
    </Acoes>
  )
}

function QuemAtende({ nome, loja, casas, lojas, pessoaDaLista, quem }: Pick<LinhaDaLojaProps, 'nome' | 'casas' | 'lojas' | 'pessoaDaLista' | 'quem'> & { loja: LojaComDono }) {
  // Uma pessoa cuida de uma loja só: quem o mestre pôs em outra não entra na lista.
  const emOutra = new Set(lojas.flatMap((l) => (l.loja.id !== loja.loja.id && l.loja.dono !== undefined ? [chaveDoMorador(l.loja.dono)] : [])))
  const pessoas = new Map<string, Morador>()
  for (const c of casas) for (const n of c.quem) if (!emOutra.has(chaveDoMorador({ casa: c.casa.id, n }))) pessoas.set(chaveDoMorador({ casa: c.casa.id, n }), { casa: c.casa.id, n })
  const doMestre = loja.loja.dono !== undefined && pessoas.has(chaveDoMorador(loja.loja.dono))
  return (
    <CampoSel
      rotulo={`${M.QUEM_ATENDE} em ${nome}`}
      opcoes={[...(loja.ficha === null ? [] : [{ valor: loja.ficha, rotulo: M.aFichaAtende(quem ?? M.ALGUEM) }]), { valor: AUTOMATICO, rotulo: M.oAppEscolhe(doMestre || loja.dono === null ? null : pessoaDaLista(loja.dono)) }, ...[...pessoas].map(([valor, m]) => ({ valor, rotulo: pessoaDaLista(m) }))]}
      valor={loja.ficha !== null ? loja.ficha : doMestre && loja.loja.dono !== undefined ? chaveDoMorador(loja.loja.dono) : AUTOMATICO}
      onChange={(valor) => valor !== loja.ficha && useMapStore.getState().mudarLoja(loja.loja.id, { dono: pessoas.get(valor) ?? null })}
    />
  )
}

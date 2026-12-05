import { useId, useMemo, useState, type CSSProperties } from 'react'
import type { AcoesDaVez } from '../../lib/batalha/acoes'
import type { PedidoDeAcao } from '../../lib/batalha/combate'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import { ImagemOuIniciais } from '../FichaPecas'
import { partesDoNomeDoMembro } from './dadosDaFaixa'
import { economiaDoInvocado } from './dadosDaInvocacao'
import { formatarNumero, type AlvoNaMira, type GolpeNaTela } from './dadosDoMenu'
import { MarcasDaMira, MiraDoGolpe, pedidoDoGolpe, type ConsultaDaFicha } from './MiraDoGolpe'
import './batalha.css'
import './combate.css'

/**
 * S0 (sobras do fechamento 4): o nome comprido corta com reticências, mas o
 * número do fim ("1", "2") fica inteiro: cortado junto, os membros ficavam
 * iguais na lista. O espaço antes do número fica no texto (o nome lido é o mesmo).
 * As partes saem de `partesDoNomeDoMembro`, o mesmo corte da carta na faixa (uma coisa, um lugar).
 */
function NomeDoMembro({ nome }: { nome: string }) {
  const partes = partesDoNomeDoMembro(nome)
  if (partes === null) return <span className="bt-bando__nome">{nome}</span>
  return (
    <span className="bt-bando__nome">
      <span className="bt-bando__base">{partes.base}</span>
      <span className="bt-bando__numero">{partes.numero}</span>
    </span>
  )
}

/**
 * A VEZ DO BANDO (Invocação F3): o painel em que se escolhe quem age (cada invocado em campo), o golpe e o alvo. O mestre
 * o usa na mesa e na Arena; G1 (L2, "quem comanda: o dono"): a tela do jogador dono também, por isso mora aqui, longe
 * das stores do mestre (`InvocacoesDoMestre.tsx` reexporta).
 */
// ───────────────────────────────────────────────────────────────────────────
// A vez do bando
// ───────────────────────────────────────────────────────────────────────────

export interface MembroNaVez {
  tokenId: string
  nome: string
  imagem: string | null
  vida: { atual: number; maximo: number } | null
  acoes: AcoesDaVez
  /** As técnicas e o Atacar da ficha temporária (o "Golpe" com o dano dele). */
  golpes: readonly GolpeNaTela[]
  alvos: readonly AlvoNaMira[]
  /** L6g ("Ficou da L6f" (c)): o caído erguido por um reviver com o "Luta por quem pôs" (não é invocado; a ficha é a dele). */
  erguido?: true
  /** L4 (9b-SOS (b)): o "Só se" de cada alvo na prévia da mira dele (o x2 só no alvo que cumpre). Ausente = não sei. */
  soSeNoAlvo?: (soSe: SoSe, tokenId: string) => boolean
}

/** L6g: quantos estão no bando, invocados e erguidos contados à parte ("1 erguido", "2 invocados e 1 erguido"). */
export function quantosNoBando(membros: readonly Pick<MembroNaVez, 'erguido'>[]): string {
  const erguidos = membros.filter((membro) => membro.erguido === true).length
  const invocados = membros.length - erguidos
  const partes = [invocados === 0 ? null : invocados === 1 ? '1 invocado' : `${invocados} invocados`, erguidos === 0 ? null : erguidos === 1 ? '1 erguido' : `${erguidos} erguidos`]
  return partes.filter((parte) => parte !== null).join(' e ')
}

export interface PainelDoBandoProps {
  nome: string
  cor: string | null
  membros: readonly MembroNaVez[]
  onAgir: (tokenId: string, pedido: PedidoDeAcao) => boolean
  /** Ausente = sem o "Encerrar vez" (a mesa da batalha à vista tem o Passar a vez). */
  onEncerrar?: () => boolean
  /** Ausente = sem o "Dar dano" (a tela do jogador dono, G1: o dano à mão é do mestre). */
  onDarDano?: () => void
  consulta?: ConsultaDaFicha | null
  alvoDoMapa?: { tokenId: string; seq: number } | null
  mapa?: { ligado: boolean; onTrocar: (ligado: boolean) => void }
}

/** A vez da carta do bando: escolher quem age e, dele, o golpe; mover é no mapa. */
export function PainelDoBando({ nome, cor, membros, onAgir, onEncerrar, onDarDano, consulta, alvoDoMapa, mapa }: PainelDoBandoProps) {
  const idBase = useId()
  const primeiroQueAge = membros.find((membro) => membro.acoes.simples.usadas < membro.acoes.simples.total) ?? membros[0]
  const [quemId, setQuemId] = useState<string | null>(primeiroQueAge?.tokenId ?? null)
  const quem = membros.find((membro) => membro.tokenId === quemId) ?? primeiroQueAge ?? null
  const valido = quem?.golpes.find((golpe) => golpe.motivo === null) ?? null
  const [golpeChave, setGolpeChave] = useState<string | null>(valido?.chave ?? null)
  const golpe = quem?.golpes.find((candidato) => candidato.chave === golpeChave && candidato.motivo === null) ?? valido
  const [aviso, setAviso] = useState<string | null>(null)
  const estilo = cor === null ? undefined : ({ '--lado': cor } as CSSProperties) // cast: o CSSProperties do React não tipa custom property, e o React repassa '--lado' ao style; o pior caso é a cor do lado não pintar (na tela do jogador `cor` é sempre null)
  // Invocação (pedido de 01/11): o lobo apontado em "Quem age" (o mouse ou o foco) acende no mapa; sem apontar, o escolhido.
  const [apontado, setApontado] = useState<string | null>(null)
  const destaque = apontado ?? quem?.tokenId ?? null
  const destaques = useMemo(() => (destaque === null ? [] : [destaque]), [destaque])
  const marcadosDoDestaque = useMemo(() => new Set(destaques), [destaques])

  return (
    <div className="bt-npc bt-bando" style={estilo}>
      {consulta !== undefined && consulta !== null && destaques.length > 0 && <MarcasDaMira consulta={consulta} tokenIds={destaques} marcados={marcadosDoDestaque} foco={destaque} variante="quem" />}
      <div className="bt-npc__quem">
        <span className="bt-npc__retrato bt-bando__rostos" aria-hidden="true">
          {membros.slice(0, 3).map((membro) => (
            <span key={membro.tokenId} className="bt-bando__rosto">
              <ImagemOuIniciais imagem={membro.imagem} nome={membro.nome} />
            </span>
          ))}
        </span>
        <div>
          <b className="bt-npc__nome">Vez de {nome}</b>
          <span className="bt-npc__perfil">
            {membros.length === 0 ? 'Nenhum invocado em campo' : `${quantosNoBando(membros)} · cada um ataca uma vez e anda o dele`}
          </span>
        </div>
      </div>
      {/* Invocação (lote de 01/11): o último que caiu na vez do bando deixa a carta com a vez até o mestre passar. */}
      {membros.length === 0 ? (
        <p className="bt-texto">Ninguém para agir: encerre a vez.</p>
      ) : (
        <fieldset className="bt-npc__lista">
          <legend>Quem age</legend>
          {membros.map((membro) => {
            const atacou = membro.acoes.simples.usadas >= membro.acoes.simples.total
            return (
              <label
                key={membro.tokenId}
                className="bt-opcao bt-opcao--membro"
                data-atacou={atacou ? 'sim' : undefined}
                onPointerEnter={() => setApontado(membro.tokenId)}
                onPointerLeave={() => setApontado((antes) => (antes === membro.tokenId ? null : antes))}
                onFocus={() => setApontado(membro.tokenId)}
                onBlur={() => setApontado((antes) => (antes === membro.tokenId ? null : antes))}
              >
                <input
                  type="radio"
                  name={`${idBase}-quem`}
                  checked={quem?.tokenId === membro.tokenId}
                  onChange={() => {
                    setAviso(null)
                    setQuemId(membro.tokenId)
                    setGolpeChave(null)
                  }}
                />
                <span className="bt-invocacao__rosto" aria-hidden="true">
                  <ImagemOuIniciais imagem={membro.imagem} nome={membro.nome} />
                </span>
                <span className="bt-opcao__nome">
                  <NomeDoMembro nome={membro.nome} />
                  <small>
                    {[membro.vida === null ? null : `HP ${formatarNumero(membro.vida.atual)}/${formatarNumero(membro.vida.maximo)}`, economiaDoInvocado(membro.acoes), atacou ? 'já atacou' : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              </label>
            )
          })}
        </fieldset>
      )}
      {quem !== null && (
        <>
          <p className="bt-npc__perfil">
            Para andar, arraste {quem.nome} no mapa (até {formatarNumero(quem.acoes.blocos.limite ?? 0)} {quem.acoes.blocos.limite === 1 ? 'bloco' : 'blocos'}).
          </p>
          {quem.golpes.length > 1 && (
            <fieldset className="bt-npc__lista">
              <legend>Golpe de {quem.nome}</legend>
              {quem.golpes.map((item) => (
                <label key={item.chave} className="bt-opcao" data-apagada={item.motivo === null ? 'nao' : 'sim'} title={item.motivo ?? undefined}>
                  <input type="radio" name={`${idBase}-golpe`} checked={golpe?.chave === item.chave} disabled={item.motivo !== null} onChange={() => setGolpeChave(item.chave)} />
                  <span className="bt-opcao__nome">
                    {item.nome}
                    <small>{item.motivo ?? [item.acaoTexto, item.dano.valor === null ? 'dano à mão' : `dano ${formatarNumero(item.dano.valor)}`].join(' · ')}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {golpe === null ? (
            <p className="bt-texto">{quem.nome} já atacou nesta vez. Escolha outro invocado ou encerre a vez.</p>
          ) : (
            <MiraDoGolpe
              key={`${quem.tokenId}:${golpe.chave}`}
              golpe={golpe}
              carga={0}
              alvos={quem.alvos}
              {...(quem.soSeNoAlvo === undefined ? {} : { soSeNoAlvo: quem.soSeNoAlvo })}
              rotuloDoLancar="Atacar"
              semVoltar
              onVoltar={() => {}}
              consulta={consulta}
              alvoDoMapa={alvoDoMapa}
              mapa={mapa}
              onLancar={(escolha) => {
                const saiu = onAgir(quem.tokenId, pedidoDoGolpe(golpe, escolha))
                setAviso(saiu ? null : 'A regra recusou: confira se ele ainda tem a Simples e o alvo.')
                if (saiu) {
                  // O próximo que ainda não atacou já fica escolhido (a ordem é a do bando).
                  const proximo = membros.find((membro) => membro.tokenId !== quem.tokenId && membro.acoes.simples.usadas < membro.acoes.simples.total)
                  if (proximo !== undefined) setQuemId(proximo.tokenId)
                  setGolpeChave(null)
                }
                return saiu
              }}
            />
          )}
        </>
      )}
      {aviso !== null && (
        <p className="bt-npc__erro" role="alert">
          {aviso}
        </p>
      )}
      <div className="bt-pendente__acoes">
        {onDarDano !== undefined && (
          <button type="button" className="bt-botao" onClick={onDarDano}>
            Dar dano
          </button>
        )}
        {onEncerrar !== undefined && (
          <button type="button" className="bt-botao bt-botao--primario" onClick={() => setAviso(onEncerrar() ? null : 'A vez não passou: confira a ordem.')}>
            Encerrar vez
          </button>
        )}
      </div>
    </div>
  )
}

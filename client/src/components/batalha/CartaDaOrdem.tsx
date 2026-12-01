import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import { ImagemOuIniciais } from '../FichaPecas'
import { comSinal } from '../../lib/mochila/bonusDaRoupa'
import { partesDoNomeDoMembro, textoLongoDoSelo, type DadosDaCarta, type MembroNaCarta, type RecursoNaCarta } from './dadosDaFaixa'
import { movimentoReduzido } from './dadosDoMenu'
import './batalha.css'
import './combate.css'

/**
 * Uma carta da ordem dos turnos (o `.carta` do protótipo aprovado): retrato
 * com o anel da cor da equipe, nome, posição, HP/SP (com número só para quem
 * pode ver), "Vida oculta" para quem não pode, as fitas VEZ e A SEGUIR e as
 * marcas do mestre (d20 do desempate, empate) e da carta extra.
 *
 * F3: a forma ligada pelo menu dá o contorno roxo e o nome da forma
 * ("PUNHO NEGRO"), com um brilho de 600 ms quando liga; os selos ficam numa
 * fileira sob as barras ("ATORDOADO 2"; sem número quando é até tirar). No
 * mestre, o selo leva `data-selo`: a faixa abre editar e tirar no clique.
 *
 * Só desenha. Clicável (`onClique`) vira `<button>`; senão é texto. O arrasto
 * do mestre mora na faixa (`FaixaDaOrdem`), que ouve a lista inteira.
 */

/** O brilho da carta quando a forma liga: `brightness` 1,8 → 1 em 600 ms. */
const BRILHO_DA_FORMA_MS = 600

export interface CartaDaOrdemProps {
  carta: DadosDaCarta
  /** 1 em diante. */
  posicao: number
  vez: boolean
  proxima: boolean
  /** Só o mestre vê d20 e empate; a faixa não passa os dois ao jogador de qualquer jeito. */
  doMestre: boolean
  /** O que o clique faz, para o leitor de tela ("Abrir o menu", "Ver o perfil"). Ausente = a carta não é clicável. */
  rotuloDoClique?: string
  onClique?: (evento: MouseEvent<HTMLButtonElement>) => void
  onMenuDeContexto?: (evento: MouseEvent<HTMLButtonElement>) => void
  /** O menu desta carta está aberto. */
  menuAberto?: boolean
  /**
   * PAINEL DO JOGADOR (protótipo aprovado em 19/11/2026): `jogador` = sem o número
   * da posição nem a etiqueta da equipe (a equipe é o anel do retrato e a legenda
   * da faixa), o nome em até 3 linhas embaixo do retrato, os selos ao lado dele,
   * a vida oculta no trilho tracejado e a fita VOCÊ na carta dele. Ausente = a
   * carta de sempre (mestre, Arena, treino).
   */
  desenho?: 'mesa' | 'jogador'
  /** Só no desenho `jogador`: o dano que está chegando nesta ficha (pedido de reação), riscado na barra de vida. */
  perda?: number
  /** Só no desenho `jogador`: o nome da vida no trilho tracejado da vida oculta ("HP"). */
  rotuloDaVida?: string
}

const numero = new Intl.NumberFormat('pt-BR')

/** A linha com a barra: HP e SP da ficha, e o Escudo (tom próprio, C10). `perda` = o dano que chega, riscado no fim da barra. */
/** Decisão 8 dos itens: a CA da roupa vestida, uma linha sem barra (não é recurso que gasta). */
function LinhaDaCa({ ca }: { ca: number }) {
  return (
    <span className="bt-carta__linha" title="CA da roupa vestida">
      <b>CA</b>
      <span className="bt-carta__num">{comSinal(ca)}</span>
    </span>
  )
}

function Barra({ recurso, perda = 0 }: { recurso: Omit<RecursoNaCarta, 'tom'> & { tom: RecursoNaCarta['tom'] | 'escudo' }; perda?: number }) {
  const proporcao = recurso.maximo > 0 ? Math.max(0, Math.min(1, recurso.atual / recurso.maximo)) : 0
  const escala = { transform: `scaleX(${proporcao.toFixed(4)})` }
  const chega = Math.min(Math.max(0, perda), Math.max(0, recurso.atual))
  const depois = recurso.maximo > 0 ? Math.max(0, recurso.atual - chega) / recurso.maximo : 0
  return (
    <>
      <span className="bt-carta__linha">
        <b data-tom={recurso.tom}>{recurso.rotulo}</b>
        {perda > 0 ? (
          <span className="bt-carta__num" title={`${numero.format(recurso.atual)} agora; ${numero.format(recurso.atual - chega)} se receber o golpe inteiro`}>
            {numero.format(recurso.atual)} <span className="bt-carta__perda">−{numero.format(perda)}</span>
          </span>
        ) : (
          <span className="bt-carta__num">
            {numero.format(recurso.atual)}/{numero.format(recurso.maximo)}
          </span>
        )}
      </span>
      <span className="bt-barra" data-tom={recurso.tom} aria-hidden="true">
        <b style={escala} />
        <i style={escala} />
        {chega > 0 && <s className="bt-barra__chega" style={{ left: `${(depois * 100).toFixed(2)}%`, width: `${((proporcao - depois) * 100).toFixed(2)}%` }} />}
      </span>
    </>
  )
}

/** Invocação F3: quantos invocados a carta do bando lista; o resto vira "+N". */
const MEMBROS_NA_CARTA = 3
/** Invocação F3: quantos rostos se empilham no lugar do retrato. */
const ROSTOS_DO_BANDO = 3

/** Invocação F3: os rostos dos invocados empilhados no lugar do retrato (o primeiro na frente). */
function RostosDoBando({ membros, nome }: { membros: readonly MembroNaCarta[]; nome: string }) {
  const rostos = membros.slice(0, ROSTOS_DO_BANDO)
  if (rostos.length === 0)
    return (
      <span className="bt-carta__retrato">
        <ImagemOuIniciais imagem={null} nome={nome} />
      </span>
    )
  return (
    <span className="bt-carta__rostos" data-quantos={rostos.length} aria-hidden="true">
      {rostos.map((membro) => (
        <span key={membro.tokenId} className="bt-carta__rosto">
          <ImagemOuIniciais imagem={membro.imagem} nome={membro.nome} />
        </span>
      ))}
    </span>
  )
}

/**
 * S1 (sobras do S0): o nome comprido corta com reticências e o número do membro
 * ("1", "2") fica à vista; cortado junto, as linhas do bando ficavam iguais.
 */
function NomeDoMembroNaCarta({ nome }: { nome: string }) {
  const partes = partesDoNomeDoMembro(nome)
  if (partes === null) return <span className="bt-carta__membro-nome">{nome}</span>
  return (
    <span className="bt-carta__membro-nome" title={nome}>
      <span className="bt-carta__membro-base">{partes.base}</span>
      <span className="bt-carta__membro-numero">{partes.numero}</span>
    </span>
  )
}

/** Invocação F3: a lista curta do bando: nome e, se quem olha pode ver, a vida em número e barra. */
function MembrosDoBando({ membros }: { membros: readonly MembroNaCarta[] }) {
  const vistos = membros.slice(0, MEMBROS_NA_CARTA)
  const resto = membros.length - vistos.length
  return (
    <span className="bt-carta__membros">
      {vistos.map((membro) => {
        const proporcao = membro.vida === null || membro.vida.maximo <= 0 ? 0 : Math.max(0, Math.min(1, membro.vida.atual / membro.vida.maximo))
        return (
          <span key={membro.tokenId} className="bt-carta__membro">
            <span className="bt-carta__linha">
              <NomeDoMembroNaCarta nome={membro.nome} />
              {membro.vida === null ? <span className="bt-carta__oculta">oculta</span> : <span className="bt-carta__num">{numero.format(membro.vida.atual)}/{numero.format(membro.vida.maximo)}</span>}
            </span>
            {membro.vida !== null && (
              <span className="bt-barra bt-barra--fina" data-tom="vida" aria-hidden="true">
                <b style={{ transform: `scaleX(${proporcao.toFixed(4)})` }} />
                <i style={{ transform: `scaleX(${proporcao.toFixed(4)})` }} />
              </span>
            )}
          </span>
        )
      })}
      {resto > 0 && <span className="bt-carta__oculta">+{resto} no bando</span>}
      {membros.length === 0 && <span className="bt-carta__oculta">Ninguém à vista</span>}
    </span>
  )
}

/** O que o leitor de tela diz da carta: posição, nome, vez, vida e marcas, numa frase. */
export function descricaoDaCarta(carta: DadosDaCarta, posicao: number, vez: boolean, proxima: boolean, doMestre: boolean): string {
  const partes = [`${posicao}º ${carta.nome}`]
  if (carta.companionDe !== undefined) partes.push(`companion de ${carta.companionDe}`)
  if (carta.equipe !== null) partes.push(`equipe ${carta.equipe}`)
  if (vez) partes.push('é a vez')
  else if (proxima) partes.push('a seguir')
  if (carta.extra !== null) partes.push(carta.extra === 'rodada' ? 'carta extra só nesta rodada' : 'carta extra em todas as rodadas')
  if (carta.vida === 'numeros') for (const recurso of carta.recursos) partes.push(`${recurso.rotulo} ${recurso.atual} de ${recurso.maximo}`)
  if (carta.escudo !== undefined && carta.escudo > 0) partes.push(`Escudo ${carta.escudo} de ${Math.max(carta.escudo, carta.escudoMax ?? 0)}`)
  if (carta.ca !== undefined) partes.push(`CA ${comSinal(carta.ca)} da roupa`)
  if (carta.vida === 'oculta') partes.push('vida oculta')
  for (const membro of carta.bando?.membros ?? []) partes.push(membro.vida === null ? membro.nome : `${membro.nome} HP ${membro.vida.atual} de ${membro.vida.maximo}`)
  if ((carta.carga ?? 0) > 0) partes.push(`concentração ${carta.carga}`)
  if (carta.recupera === true) partes.push('recupera tudo a cada rodada')
  if (carta.forma) partes.push(`em ${carta.forma}`)
  for (const selo of carta.selos ?? []) partes.push(textoLongoDoSelo(selo))
  if (carta.caiu) partes.push('caiu')
  if (doMestre && carta.d20 !== null) partes.push(`desempate d20 ${carta.d20}`)
  if (doMestre && carta.empate !== null) partes.push('empatado na Agilidade')
  return partes.join(', ')
}

export function CartaDaOrdem({ carta, posicao, vez, proxima, doMestre, rotuloDoClique, onClique, onMenuDeContexto, menuAberto, desenho = 'mesa', perda = 0, rotuloDaVida = 'HP' }: CartaDaOrdemProps) {
  const estilo = carta.cor === null ? undefined : ({ '--lado': carta.cor } as CSSProperties)
  const doJogador = desenho === 'jogador'
  const forma = carta.forma ?? null
  const selos = carta.selos ?? []
  const comPerda = doJogador && perda > 0 && carta.vida === 'numeros'
  const descricao = [descricaoDaCarta(carta, posicao, vez, proxima, doMestre), doJogador && carta.minha ? 'você' : null, comPerda ? `golpe chegando: ${perda} de dano` : null].filter(Boolean).join(', ')

  // A forma ligou (não na montagem): a carta acende e apaga. Movimento reduzido: só o contorno.
  const corpo = useRef<HTMLElement | null>(null)
  const formaAntes = useRef(forma)
  useEffect(() => {
    const antes = formaAntes.current
    formaAntes.current = forma
    if (forma === null || forma === antes || movimentoReduzido()) return
    corpo.current?.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], { duration: BRILHO_DA_FORMA_MS, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [forma])
  const guardarCorpo = (elemento: HTMLElement | null) => {
    corpo.current = elemento
  }

  // Uma fita por carta, VEZ antes de VOCÊ antes de A SEGUIR: a carta da vez já diz de quem é pela fita e pelo "Sua vez" da faixa.
  const fita = vez ? 'vez' : carta.minha ? 'voce' : proxima ? 'seguir' : null
  const carga = carta.carga ?? 0
  const comSelos = forma !== null || carga > 0 || selos.length > 0 || carta.recupera === true
  const mioloDoJogador = (
    <>
      {fita !== null && (
        <span className={`bt-carta__fita bt-carta__fita--${fita}`} aria-hidden="true">
          {fita === 'vez' ? 'VEZ' : fita === 'voce' ? 'VOCÊ' : 'A SEGUIR'}
        </span>
      )}
      <span className="bt-carta__topo">
        {carta.bando !== undefined ? (
          <RostosDoBando membros={carta.bando.membros} nome={carta.nome} />
        ) : (
          <span className="bt-carta__retrato">
            <ImagemOuIniciais imagem={carta.imagem} nome={carta.nome} />
          </span>
        )}
        {comSelos && (
          <span className="bt-carta__selos" aria-hidden="true">
            {forma !== null && (
              <span className="bt-carta__forma" title={forma}>
                {forma}
              </span>
            )}
            {carga > 0 && (
              <span className="bt-marca bt-marca--carga" title="Concentração guardada para o próximo golpe">
                CONC {carga}
              </span>
            )}
            {carta.recupera === true && (
              <span className="bt-marca bt-marca--carga" title="Recupera tudo (HP, SP e Escudo) no começo de cada rodada">
                ↻ CHEIA
              </span>
            )}
            {selos.map((selo, i) => (
              <span key={selo.id ?? `${i}:${selo.texto}`} className="bt-selo" data-natureza={selo.natureza} data-tipo={selo.tipo} title={textoLongoDoSelo(selo)}>
                {selo.texto}
                {selo.mods !== '' && <span className="bt-selo__mods">{selo.mods}</span>}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="bt-carta__nome" title={carta.nome}>
        {carta.nome}
      </span>
      {carta.companionDe !== undefined && <SeloDoCompanion dono={carta.companionDe} minha={carta.minha} />}
      <span className="bt-carta__vida">
        {carta.vida === 'numeros' && carta.recursos.map((recurso) => <Barra key={recurso.id} recurso={recurso} perda={comPerda && recurso.tom === 'vida' ? perda : 0} />)}
        {carta.escudo !== undefined && carta.escudo > 0 && carta.bando === undefined && (
          <Barra recurso={{ id: 'escudo', rotulo: 'Escudo', tom: 'escudo', atual: carta.escudo, maximo: Math.max(carta.escudo, carta.escudoMax ?? 0) }} />
        )}
        {carta.ca !== undefined && carta.bando === undefined && <LinhaDaCa ca={carta.ca} />}
        {/* A vida que ele não pode ver: o trilho tracejado, sem frase (o leitor de tela ouve "vida oculta" no nome da carta). */}
        {carta.vida === 'oculta' && (
          <>
            <span className="bt-carta__linha bt-carta__linha--oculta">
              <b>{rotuloDaVida}</b>
            </span>
            <span className="bt-barra bt-barra--oculta" aria-hidden="true" />
          </>
        )}
        {carta.bando !== undefined && <MembrosDoBando membros={carta.bando.membros} />}
        {carta.vida === 'sem' && carta.bando === undefined && <span className="bt-carta__oculta">{carta.personagemId === null ? 'Sem ficha ligada' : 'Sem vida na ficha'}</span>}
      </span>
      {(carta.extra !== null || carta.caiu) && (
        <span className="bt-carta__marcas" aria-hidden="true">
          {carta.extra !== null && <span className="bt-marca bt-marca--extra">{carta.extra === 'rodada' ? 'EXTRA · só nesta rodada' : 'EXTRA'}</span>}
          {carta.caiu && <span className="bt-marca">caiu</span>}
        </span>
      )}
    </>
  )
  const miolo = doJogador ? (
    mioloDoJogador
  ) : (
    <>
      {vez ? (
        <span className="bt-carta__fita bt-carta__fita--vez" aria-hidden="true">
          VEZ
        </span>
      ) : (
        proxima && (
          <span className="bt-carta__fita bt-carta__fita--seguir" aria-hidden="true">
            A SEGUIR
          </span>
        )
      )}
      <span className="bt-carta__topo">
        {carta.bando !== undefined ? (
          <RostosDoBando membros={carta.bando.membros} nome={carta.nome} />
        ) : (
          <span className="bt-carta__retrato">
            <ImagemOuIniciais imagem={carta.imagem} nome={carta.nome} />
          </span>
        )}
        <span className="bt-carta__nome" title={carta.nome}>
          {carta.nome}
        </span>
        <span className="bt-carta__pos">{posicao}</span>
      </span>
      {carta.companionDe !== undefined && <SeloDoCompanion dono={carta.companionDe} minha={false} />}
      {forma !== null && (
        <span className="bt-carta__forma" title={forma}>
          {forma}
        </span>
      )}
      {carta.vida === 'numeros' && carta.recursos.map((recurso) => <Barra key={recurso.id} recurso={recurso} />)}
      {/* C10 (lote de 01/11): o Escudo com barra, junto do HP e do SP; cheio = o maior na batalha; zerado, a linha some. */}
      {carta.escudo !== undefined && carta.escudo > 0 && carta.bando === undefined && (
        <Barra recurso={{ id: 'escudo', rotulo: 'Escudo', tom: 'escudo', atual: carta.escudo, maximo: Math.max(carta.escudo, carta.escudoMax ?? 0) }} />
      )}
      {carta.ca !== undefined && carta.bando === undefined && <LinhaDaCa ca={carta.ca} />}
      {carta.vida === 'oculta' && <span className="bt-carta__oculta">Vida oculta</span>}
      {carta.bando !== undefined && <MembrosDoBando membros={carta.bando.membros} />}
      {carta.vida === 'sem' && carta.bando === undefined && <span className="bt-carta__oculta">{carta.personagemId === null ? 'Sem ficha ligada' : 'Sem vida na ficha'}</span>}
      {selos.length > 0 && (
        <span className="bt-carta__selos" aria-hidden="true">
          {selos.map((selo, i) => (
            <span
              key={selo.id ?? `${i}:${selo.texto}`}
              className="bt-selo"
              data-selo={doMestre && selo.id !== null ? selo.id : undefined}
              data-natureza={selo.natureza}
              data-tipo={selo.tipo}
              title={doMestre && selo.id !== null ? `${textoLongoDoSelo(selo)}. Clique para editar ou tirar` : textoLongoDoSelo(selo)}
            >
              {selo.texto}
              {selo.mods !== '' && <span className="bt-selo__mods">{selo.mods}</span>}
            </span>
          ))}
        </span>
      )}
      <span className="bt-carta__marcas" aria-hidden="true">
        {carta.equipe !== null && <span className="bt-marca bt-marca--equipe">{carta.equipe}</span>}
        {carta.extra !== null && <span className="bt-marca bt-marca--extra">{carta.extra === 'rodada' ? 'EXTRA · só nesta rodada' : 'EXTRA'}</span>}
        {doMestre && carta.d20 !== null && (
          <span className="bt-marca bt-marca--dado" title="Desempate de Agilidade">
            d20 {carta.d20}
          </span>
        )}
        {doMestre && carta.empate !== null && (
          <span className="bt-marca bt-marca--empate" title="Empatou na Agilidade: arraste para decidir">
            empate
          </span>
        )}
        {(carta.carga ?? 0) > 0 && (
          <span className="bt-marca bt-marca--carga" title="Concentração guardada para o próximo golpe">
            CONC {carta.carga}
          </span>
        )}
        {carta.caiu && <span className="bt-marca">caiu</span>}
      </span>
    </>
  )
  return (
    <li
      className="bt-carta"
      data-id={carta.id}
      data-vez={vez ? 'sim' : 'nao'}
      data-proxima={proxima ? 'sim' : 'nao'}
      data-caiu={carta.caiu ? 'sim' : 'nao'}
      data-forma={forma === null ? undefined : 'sim'}
      data-bando={carta.bando === undefined ? undefined : 'sim'}
      data-minha={doJogador && carta.minha ? 'sim' : undefined}
      style={estilo}
    >
      {onClique === undefined ? (
        <div ref={guardarCorpo} className="bt-carta__corpo" aria-label={descricao} role="group">
          {miolo}
        </div>
      ) : (
        <button
          ref={guardarCorpo}
          type="button"
          className="bt-carta__corpo"
          aria-label={`${descricao}. ${rotuloDoClique ?? ''}`.trim()}
          aria-haspopup={menuAberto === undefined ? undefined : 'menu'}
          aria-expanded={menuAberto}
          onClick={onClique}
          onContextMenu={onMenuDeContexto}
        >
          {miolo}
        </button>
      )}
    </li>
  )
}

/** COMPANION: o "A" de latão e "Companion de Aira" (com "você joga" na carta do jogador dono). */
function SeloDoCompanion({ dono, minha }: { dono: string; minha: boolean }) {
  return (
    <span className="bt-carta__companion" aria-hidden="true">
      <span className="bt-carta__companion-a">A</span>
      Companion de {dono}
      {minha && <b> · você joga</b>}
    </span>
  )
}

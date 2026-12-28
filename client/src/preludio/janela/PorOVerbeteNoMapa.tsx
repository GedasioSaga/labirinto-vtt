import { useId, useMemo, useState } from 'react'
import { useEscDesiste } from '../../components/useEscDesiste'
import { fichaMinima } from '../../lib/livros/combate'
import { PERSONAGEM_NOME_MAX } from '../../net/protocoloDoPersonagem'
import { campanhaComPastaDoVerbete, campanhaParaLigar, descricaoDoNpc, imagemDaForma } from '../../lib/preparo/doVerbeteParaOMapa'
import { fichaDeMesmoNome } from '../../lib/preparo/fichaDoVerbete'
import { oQueVaiATodos } from '../../lib/preparo/mostrarOVerbete'
import { campanhaDoVerbeteNaMesa, montarPreludioDaMesa, mudancasParaRevelar } from '../../lib/preparo/preludioDaMesa'
import { revelacoesPorAlvo } from '../../lib/preparo/revelado'
import { soONome, soVaiONome } from '../../regras/reveladoNoPino'
import type { TipoDePersonagem } from '../../lib/personagem'
import type { Forma, LigaFicha, Verbete } from '../../lib/preparo/tipos'
import { LigarCampanhaAPasta } from '../campanhas/LigarCampanhaAPasta'
import { usePreludio } from '../estado/preludio'
import { anotarFicha, useTiposDasFichasLigadas } from '../enciclopedia/tiposDasFichas'
import { lerPastaParaNpc, retratoDaMidia, VirarNpc } from '../enciclopedia/VirarNpc'
import { cancelarPorVerbete, gravarFichaNaPasta, porVerbeteNoMapa, useMesaNaJanela } from './mesaNaJanela'
import { SEM_RESPOSTA } from './NaMesaNoPreludio'
import { COMO_DO_TIPO, type ComoVaiAoMapa } from './protocolo'

/**
 * "PÔR NO MAPA" POR TIPO (E3 de 16/11/2026, tela 4 do protótipo aprovado):
 * cada tipo de verbete vai para o mapa de um jeito. Personagem vira TOKEN com
 * a ficha ligada (de NPC ou de jogador, a do próprio jogador); Item vira item do Acervo com pino de item que o jogador
 * pega; Lugar vira "!" com a imagem, que o jogador vê com a descrição sendo
 * datilografada. Personagem sem ficha pergunta antes: "Ficha mínima e pôr"
 * (o padrão, um clique), "Fazer a ficha antes" ou "Só o token, sem ficha".
 * O "Pôr no mapa" de cada seção (o "!" e o "?" de sempre) continua igual.
 */

/** Este tipo de verbete vai inteiro ao mapa (os outros, só pelas seções). */
export function oVerbeteVaiAoMapa(verbete: Verbete): boolean {
  return COMO_DO_TIPO[verbete.tipo] !== undefined
}

/** O que o verbete vira no mapa, dito como o protótipo. */
function oQueVai(como: ComoVaiAoMapa, ficha: TipoDePersonagem | null, temImagem: boolean): string {
  if (como === 'token') return ficha === null ? 'Ainda sem ficha. O token precisa de uma.' : ficha === 'jogador' ? 'Põe o token com a ficha do jogador.' : 'Põe o token com a ficha de NPC.'
  if (como === 'item') return 'Cria o item no Acervo (ou usa o de mesmo nome) e põe um pino de item que o jogador pega.'
  return temImagem ? 'Põe um ! com a imagem. O jogador vê a imagem e a descrição sendo datilografada.' : 'Põe um ! com a descrição. O verbete não tem imagem: o jogador lê só o texto.'
}

export function PorOVerbeteNoMapa({ verbete, forma }: { verbete: Verbete; forma: Forma }) {
  const ligada = useMesaNaJanela((estado) => estado.ligada)
  const viva = useMesaNaJanela((estado) => estado.viva)
  const pondo = useMesaNaJanela((estado) => estado.pondoVerbete)
  const aviso = useMesaNaJanela((estado) => estado.avisoDoVerbete)
  const posto = useMesaNaJanela((estado) => estado.postoVerbete)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const ativa = usePreludio((estado) => estado.campanhaId)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const mudarVerbete = usePreludio((estado) => estado.mudarVerbete)
  const revelados = usePreludio((estado) => estado.revelados)
  const revelar = usePreludio((estado) => estado.revelar)
  /** Pôr pede resposta antes: os jogadores não conhecem este verbete, e a ficha a levar já foi escolhida. */
  const [perguntando, setPerguntando] = useState<{ readonly ficha: LigaFicha | null } | null>(null)
  const [escolhendo, setEscolhendo] = useState(false)
  const [virando, setVirando] = useState(false)
  const [preparando, setPreparando] = useState(false)
  const [avisoLocal, setAvisoLocal] = useState<string | null>(null)
  const tituloId = useId()
  const escolhasId = useId()
  const oQueVaiId = useId()
  const como = COMO_DO_TIPO[verbete.tipo]
  const minha = pondo !== null && pondo.fonte.verbeteId === verbete.id
  const tipos = useTiposDasFichasLigadas(useMemo(() => [verbete], [verbete]))
  useEscDesiste(minha, cancelarPorVerbete)
  if (como === undefined) return null
  const semResposta = ligada && !viva

  const ficha: LigaFicha | null = verbete.liga?.fichas[0] ?? null
  // O token vai com a primeira ficha ligada: o texto fala dela (a que a loja ainda não leu conta como NPC, o texto de antes).
  const tipoDaFicha = ficha === null ? null : (tipos.get(ficha.pastaId)?.get(ficha.personagemId) ?? 'npc')
  const campanha = campanhaComPastaDoVerbete(verbete, campanhas, ativa)
  const paraLigar = campanha === null ? campanhaParaLigar(verbete, campanhas, ativa) : null
  const fonte = { verbeteId: verbete.id, formaId: forma.id }
  const naMesa = posto !== null && posto.verbeteId === verbete.id

  const campanhaDoNome = campanhaDoVerbeteNaMesa(verbete, ativa)
  const doNome = campanhaDoNome === null ? undefined : revelados.get(campanhaDoNome)
  // A ficha de jogador é de quem joga: o nome é dele, e não há o que perguntar. O "!" do lugar pergunta depois, no mapa.
  const nomeOculto =
    como !== 'lugar' && tipoDaFicha !== 'jogador' && montarPreludioDaMesa({ campanhaId: campanhaDoNome, verbetes, revelados, imagemDe: () => null }).quemLe(soONome(verbete.id)) !== 'todos'

  /** A linha do botão de revelar, só com a pergunta aberta; vazia = não há onde revelar. */
  const vaiComONome = perguntando === null || doNome === undefined ? '' : oQueVaiATodos([soONome(verbete.id)], () => revelacoesPorAlvo(doNome.revelado), verbetes)
  const soONomeVai = vaiComONome === '' || soVaiONome(vaiComONome)

  const por = (ligacao: LigaFicha | null) => {
    setPerguntando(null)
    void porVerbeteNoMapa(fonte, como, ligacao)
  }
  const pedir = (ligacao: LigaFicha | null) => {
    setEscolhendo(false)
    setAvisoLocal(null)
    if (nomeOculto) setPerguntando({ ficha: ligacao })
    else por(ligacao)
  }
  const revelarEPor = async (ligacao: LigaFicha | null) => {
    if (campanhaDoNome === null || doNome?.revelado == null || doNome.soLeitura !== null) return
    await revelar(campanhaDoNome, mudancasParaRevelar([soONome(verbete.id)], revelacoesPorAlvo(doNome.revelado), verbetes))
    por(ligacao)
  }

  /** "Ficha mínima e pôr": a ficha mínima do sistema da campanha (ou a de mesmo nome que já está na pasta, de NPC ou de jogador), ligada, e o token na mão. */
  const minimaEPor = async () => {
    if (campanha === null) return
    setPreparando(true)
    setAvisoLocal(null)
    const pasta = await lerPastaParaNpc(campanha.pastaId)
    if (pasta.t === 'falhou') {
      setPreparando(false)
      setAvisoLocal(pasta.motivo)
      return
    }
    const nome = verbete.titulo.trim().slice(0, PERSONAGEM_NOME_MAX) || 'NPC sem nome'
    const mesmoNome = fichaDeMesmoNome(pasta.personagens, nome)
    let ligacao: LigaFicha
    if (mesmoNome !== null) {
      ligacao = { pastaId: campanha.pastaId, personagemId: mesmoNome.id }
      anotarFicha(campanha.pastaId, mesmoNome)
    }
    else {
      const nova = { ...fichaMinima(pasta.sistema, nome), descricao: descricaoDoNpc(verbete, forma, verbetes), retrato: await retratoDaMidia(imagemDaForma(forma)) }
      const motivo = await gravarFichaNaPasta(campanha.pastaId, nova)
      if (motivo !== null) {
        setPreparando(false)
        setAvisoLocal(`A ficha mínima não foi gravada: ${motivo}`)
        return
      }
      ligacao = { pastaId: campanha.pastaId, personagemId: nova.id }
      anotarFicha(campanha.pastaId, nova)
    }
    const ja = ligacao
    mudarVerbete(verbete.id, (atual) => ({ ...atual, liga: { fichas: [...(atual.liga?.fichas ?? []), ja], cenas: [...(atual.liga?.cenas ?? [])] } }))
    setPreparando(false)
    pedir(ligacao)
  }

  const aoPor = () => {
    if (perguntando !== null) setPerguntando(null)
    else if (como === 'token' && ficha === null) setEscolhendo((antes) => !antes)
    else pedir(ficha)
  }

  const avisoMostrado = avisoLocal ?? (pondo === null && aviso !== null && aviso.verbeteId === verbete.id ? aviso.motivo : null)
  return (
    <section className="pr-trilho__bloco" aria-labelledby={tituloId}>
      <h3 id={tituloId} className="pr-trilho__titulo">
        Pôr no mapa
      </h3>
      <p className="pr-quieto">{oQueVai(como, tipoDaFicha, imagemDaForma(forma) !== null)}</p>
      <div className="pr-por" onPointerDown={(evento) => evento.stopPropagation()}>
        <button
          type="button"
          className={naMesa ? 'gr-bt gr-bt--fantasma gr-bt--p' : 'gr-bt gr-bt--latao gr-bt--p'}
          aria-expanded={como === 'token' && ficha === null ? escolhendo : undefined}
          aria-controls={como === 'token' && ficha === null ? escolhasId : undefined}
          aria-pressed={minha ? true : undefined}
          disabled={semResposta || preparando}
          title={semResposta ? SEM_RESPOSTA : undefined}
          onClick={aoPor}
        >
          {preparando ? 'Fazendo a ficha…' : naMesa ? 'Pôr de novo' : 'Pôr no mapa'}
        </button>
        {semResposta && <span className="pr-por__motivo">{SEM_RESPOSTA}</span>}
        {naMesa && (
          <span className="pr-chip pr-por__chip" role="status">
            <span aria-hidden="true">✓</span> Na mesa
          </span>
        )}
        {escolhendo && (
          <div id={escolhasId} className="pr-por__escolhas" role="group" aria-label={`Como pôr ${verbete.titulo || 'este personagem'}`}>
            <button type="button" className="gr-bt gr-bt--primario gr-bt--p" disabled={campanha === null} onClick={() => void minimaEPor()}>
              Ficha mínima e pôr
            </button>
            <button type="button" className="gr-bt gr-bt--p" disabled={campanha === null} onClick={() => setVirando(true)}>
              Fazer a ficha antes
            </button>
            <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" onClick={() => pedir(null)}>
              Só o token, sem ficha
            </button>
            {campanha === null &&
              (paraLigar === null ? (
                <span className="pr-por__motivo">Sem campanha com pasta de mapas, não há onde guardar a ficha.</span>
              ) : (
                <LigarCampanhaAPasta campanha={paraLigar} aoLigar={() => undefined} />
              ))}
          </div>
        )}
        {perguntando !== null && (
          <div className="pr-por__escolhas" role="group" aria-label={`Os jogadores não conhecem ${verbete.titulo || 'este verbete'}`}>
            <p className="pr-por__motivo">
              Os jogadores ainda não conhecem este nome. {como === 'item' ? 'Sem ele, leem “Item desconhecido”.' : 'Sem ele, o token fica sem nome para eles.'}
              {campanhaDoNome === null ? ' Para poder revelar, marque uma campanha no verbete.' : ' Quando você revelar o verbete, o nome aparece sozinho.'}
            </p>
            {vaiComONome !== '' && (
              <p id={oQueVaiId} className="pr-por__motivo">
                Se você revelar, vai: {vaiComONome}.{como === 'item' && soONomeVai ? ' A descrição, a imagem e o que ele faz continuam com você.' : ''}
              </p>
            )}
            <button type="button" className="gr-bt gr-bt--primario gr-bt--p" autoFocus onClick={() => por(perguntando.ficha)}>
              Pôr sem nome
            </button>
            <button type="button" className="gr-bt gr-bt--p" aria-describedby={vaiComONome === '' ? undefined : oQueVaiId} disabled={doNome?.revelado == null || doNome.soLeitura !== null} onClick={() => void revelarEPor(perguntando.ficha)}>
              {soONomeVai ? 'Revelar o nome e pôr' : 'Revelar e pôr'}
            </button>
            <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" onClick={() => setPerguntando(null)}>
              Cancelar
            </button>
          </div>
        )}
        {minha && (
          <div className="pr-por__espera" role="status">
            <span>{pondo.andamento === 'pedindo' ? 'Preparando na janela do mapa…' : 'Clique no mapa, na janela principal, onde ele fica. Esc cancela.'}</span>
            <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" onClick={cancelarPorVerbete}>
              Cancelar
            </button>
          </div>
        )}
        {avisoMostrado !== null && (
          <p className="pr-aviso pr-por__aviso" role="alert">
            {avisoMostrado}
          </p>
        )}
      </div>
      {virando && campanha !== null && (
        <VirarNpc
          verbete={verbete}
          forma={forma}
          pastaId={campanha.pastaId}
          aoFechar={() => setVirando(false)}
          aoFeito={(ligacao) => {
            setVirando(false)
            pedir(ligacao)
          }}
        />
      )}
    </section>
  )
}

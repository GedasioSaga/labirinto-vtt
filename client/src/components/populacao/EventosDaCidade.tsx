/**
 * OS EVENTOS DA CIDADE na aba População (Cidade viva, parte 2, B8, 27/12/2026): a Feira, a Festa e o Toque de recolher, cada um num botão. O
 * ligado mostra a força dele e diz o que está fazendo nesta cena agora, ou o que falta, com o botão que resolve. Só tela e só do mestre: a
 * conta é de `regras/populacao/eventos.ts` e `eventosNaCena.ts`, e a ação é `mudarEvento` da store (um passo do desfazer da população).
 */
import type { ReactNode } from 'react'
import { enfeitesDaTela, EVENTOS_DE_UM_BOTAO, type EventoDeUmBotao, eventoDaTela, eventoLigado, horaDoToque, type MudancaDoEvento, ondeDaFesta, USO_DA_FEIRA, zonasDeFesta } from '../../regras/populacao/eventos'
import { cidadeDosEventos } from '../../regras/populacao/eventosNaCena'
import { zonaDasCasas } from '../../regras/populacao/quemE'
import { useAdventureStore } from '../../stores/adventureStore'
import { usePausaDosNpcsStore } from '../../stores/pausaDosNpcsStore'
import { cenaAbertaDaVida, MAPA_SOLTO, useVidaStore } from '../../stores/vidaStore'
import { BANCAS_DA_FEIRA, type Cidade, EVENTOS_DA_CIDADE_PADRAO, type UsoDaZona, type Zona } from '../../types/populacao'
import { Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSel } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { useCenaDaqui, useCidadeQueAindaConta } from './cenaDaqui'
import { efeitoDaFeira, efeitoDaFesta, efeitoDoToque } from './efeitoDosEventos'
import './eventos.css'
import { ArrumarDeNovo, FestaNoCartao } from './FestaNoCartao'
import { pegarOPincelZona } from './pegarOPincel'
import * as E from './rotulosDosEventos'

export function EventosDaCidade({ cidade }: { cidade: Cidade }) {
  const ligados = EVENTOS_DE_UM_BOTAO.filter((nome) => eventoLigado(cidade, nome) !== null)
  return (
    <FichaDaPagina id="pop-eventos" titulo={E.EVENTOS} icone="carroca" padrao lazy resumo={E.resumoDosEventos(ligados)}>
      <div className="pop-eventos">
        {EVENTOS_DE_UM_BOTAO.map((nome) => (
          <Evento key={nome} cidade={cidade} nome={nome} />
        ))}
      </div>
      {ligados.length > 0 && <AvisosDaCena cidade={cidade} />}
      <Nota>{E.NOTA_DOS_EVENTOS}</Nota>
    </FichaDaPagina>
  )
}

function Evento({ cidade, nome }: { cidade: Cidade; nome: EventoDeUmBotao }) {
  const evento = eventoDaTela(cidade, nome)
  const { ligado, valor, bancas } = evento
  const { min, max } = EVENTOS_DA_CIDADE_PADRAO[nome]
  const lugares = nome === 'festa' ? zonasDeFesta(cidade).map((z) => ({ valor: z.id, rotulo: z.nome })) : []
  // O arrasto do deslizante vira um passo só do desfazer, pela chave.
  const mudar = (mudanca: MudancaDoEvento, campo?: string): void => {
    useAdventureStore.getState().mudarEvento(cidade.id, nome, mudanca, campo === undefined ? undefined : `evento:${cidade.id}:${nome}:${campo}`)
  }
  return (
    <div className="pop-evento" data-ligado={ligado}>
      <CampoLiga rotulo={E.NOME_DO_EVENTO[nome]} ajuda={E.AJUDA_DO_EVENTO[nome]} ligado={ligado} onChange={(liga) => mudar({ ligado: liga })} />
      {ligado && (
        <div className="pop-evento__corpo">
          {lugares.length > 0 && <CampoSel rotulo={E.ONDE} opcoes={lugares} valor={ondeDaFesta(cidade) ?? ''} onChange={(onde) => mudar({ onde })} />}
          <CampoFaixa rotulo={E.FORCA_DO_EVENTO[nome]} valor={valor} min={min} max={max} formatar={(n) => E.forcaEscrita(nome, n)} onChange={(n) => mudar({ valor: n }, 'valor')} />
          {nome === 'feira' && <CampoNum rotulo={E.BANCAS_POR_SALA} valor={bancas ?? BANCAS_DA_FEIRA.padrao} min={0} max={BANCAS_DA_FEIRA.max} onChange={(n) => mudar({ bancas: n }, 'bancas')} />}
          {nome === 'feira' && <Nota>{E.BANCAS_NA_RUA}</Nota>}
          {nome === 'feira' && <ArrumarDeNovo evento="feira" />}
          {nome === 'feira' && <AgoraDaFeira cidade={cidade} />}
          {nome === 'festa' && <FestaNoCartao festa={evento} mudar={(enfeites, campo) => mudar({ enfeites }, campo === undefined ? undefined : `enfeites:${campo}`)} />}
          {nome === 'festa' && <AgoraDaFesta cidade={cidade} />}
          {nome === 'recolher' && <AgoraDoToque cidade={cidade} />}
        </div>
      )}
    </div>
  )
}

function Agora({ texto }: { texto: string | null }) {
  return texto === null ? null : <p className="pop-evento__agora">{texto}</p>
}

/** O que falta para o evento aparecer, com o botão que resolve. */
function Falta({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <div className="pop-moradia__aviso">
      <p className="pop-moradia__falta">{texto}</p>
      {children}
    </div>
  )
}

function CriarZona({ cidade, nome, uso }: { cidade: Cidade; nome: string; uso: UsoDaZona }) {
  return (
    <Botao variante="latao" tamanho="p" onClick={() => useAdventureStore.getState().criarZona(cidade.id, { nome, uso, padrao: 'medio' })}>
      {E.criarAZona(nome)}
    </Botao>
  )
}

/** Falta uma sala desta cena na zona: põe o pincel na mão, já com ela escolhida. */
function PintarASala({ zona, texto }: { zona: Zona; texto: string }) {
  return (
    <Falta texto={texto}>
      <Botao variante="latao" tamanho="p" onClick={() => pegarOPincelZona(zona.id)}>
        {E.PINTAR_COM_O_PINCEL}
      </Botao>
    </Falta>
  )
}

function AgoraDaFeira({ cidade }: { cidade: Cidade }) {
  const efeito = efeitoDaFeira(useCenaDaqui(), cidade)
  const zona = cidade.zonas.find((z) => z.uso === USO_DA_FEIRA)
  return (
    <>
      <Agora texto={E.agoraNaFeira(efeito)} />
      {zona === undefined && (
        <Falta texto={E.SEM_COMERCIO}>
          <CriarZona cidade={cidade} nome={E.ZONA_DO_MERCADO} uso={USO_DA_FEIRA} />
        </Falta>
      )}
      {zona !== undefined && efeito.salas === 0 && <PintarASala zona={zona} texto={E.semSalaDaZona(zona.nome)} />}
      {zona !== undefined && efeito.soCasaOuLoja && <PintarASala zona={zona} texto={E.SO_CASA_OU_LOJA} />}
      {efeito.semVao.length > 0 && <Falta texto={E.semVaoParaBancas(efeito.semVao)} />}
      {efeito.faltaram.map((f) => (
        <Falta key={f.nome} texto={E.faltouVao(f)} />
      ))}
    </>
  )
}

function AgoraDaFesta({ cidade }: { cidade: Cidade }) {
  const cena = useCenaDaqui()
  const efeito = efeitoDaFesta(cena, cidade)
  const saiuDeCasa = useVidaStore((s) => (s.gente.get(cena.sceneId) ?? []).filter((f) => f.morador?.meta === 'festa').length)
  const zona = efeito.zonas[0]
  const { horas, roda } = enfeitesDaTela(eventoDaTela(cidade, 'festa'))
  return (
    <>
      {efeito.foraDaHora ? <Falta texto={E.foraDaHora(cena.periodo, horas)} /> : <Agora texto={E.agoraNaFesta(efeito, saiuDeCasa)} />}
      {efeito.faltas.map((f) => (
        <Falta key={f.nome} texto={E.naoCoube(f, roda)} />
      ))}
      {efeito.musicaSemPeca !== null && <Falta texto={E.MUSICA_SEM_PECA[efeito.musicaSemPeca]} />}
      {zona === undefined && (
        <Falta texto={E.SEM_LUGAR_DE_FESTA}>
          <CriarZona cidade={cidade} nome={E.ZONA_DA_PRACA} uso="parque" />
        </Falta>
      )}
      {zona !== undefined && efeito.salas === 0 && <PintarASala zona={zona} texto={E.semSalaDaZona(zona.nome)} />}
    </>
  )
}

function AgoraDoToque({ cidade }: { cidade: Cidade }) {
  const cena = useCenaDaqui()
  if (!horaDoToque(cena.periodo)) return <Agora texto={E.DE_DIA_NINGUEM_SE_RECOLHE} />
  const texto = E.agoraNoToque(efeitoDoToque(cena, cidade))
  return texto === null ? <Falta texto={E.NADA_PARA_RECOLHER} /> : <Agora texto={texto} />
}

/** Os moradores daqui já seguem estes eventos, mas ainda são contados noutra cidade: o botão os traz para esta. */
export function CenaContadaNoutra({ cidade }: { cidade: Cidade }) {
  const outra = useCidadeQueAindaConta(cidade)
  if (outra === null) return null
  return (
    <Falta texto={E.contadaNoutra(outra.nome, cidade.nome)}>
      <Botao variante="latao" tamanho="p" onClick={() => useAdventureStore.getState().trazerACena(cidade.id, cenaAbertaDaVida())}>
        {E.trazerParaCa(cidade.nome)}
      </Botao>
    </Falta>
  )
}

/** O que segura os três de uma vez: os NPCs parados, ou as casas e as lojas daqui serem de outra cidade. */
function AvisosDaCena({ cidade }: { cidade: Cidade }) {
  const { map, sceneId, populacao } = useCenaDaqui()
  const parados = usePausaDosNpcsStore((s) => s.pausadaDesde !== null)
  const dona = cidadeDosEventos(populacao, sceneId, map)
  // A cena sem casa nem loja não perde nada por ser de outra: a gente das salas segue a zona pintada.
  const temCasaOuLoja = (map.moradia?.casas ?? []).length + (map.moradia?.lojas ?? []).length > 0
  const deOutra = temCasaOuLoja && sceneId !== MAPA_SOLTO && dona?.id !== cidade.id
  const presaNaOutra = dona !== null && dona.zonas.some((z) => z.id === zonaDasCasas(map.id))
  return (
    <>
      {parados && (
        <Falta texto={E.NPCS_PAUSADOS}>
          <Botao variante="latao" tamanho="p" onClick={() => usePausaDosNpcsStore.getState().retomar()}>
            {E.RETOMAR_NPCS}
          </Botao>
        </Falta>
      )}
      <CenaContadaNoutra cidade={cidade} />
      {deOutra && presaNaOutra && <Falta texto={`${E.cenaDeOutra(dona.nome)} ${E.liguePorLa(dona.nome)}`} />}
      {deOutra && !presaNaOutra && (
        <Falta texto={E.cenaDeOutra(dona?.nome ?? null)}>
          <Botao variante="latao" tamanho="p" onClick={() => useAdventureStore.getState().trazerACena(cidade.id, sceneId)}>
            {E.trazerParaCa(cidade.nome)}
          </Botao>
        </Falta>
      )}
    </>
  )
}

/**
 * A LOJA POR DENTRO na aba População (fatia 2): as mercadorias, a equipe, a fila e o boato. As mercadorias são as do ponto "!" do balcão, com
 * os mesmos controles do cartão dele (`PinLojaControls`): uma loja só. Só tela: a conta é de `regras/populacao/loja/`.
 */
import { type ReactNode, useId } from 'react'
import { lerOAcervoSeFaltar } from '../../../stores/acervoDeItensStore'
import { periodoDaSessao, useAdventureStore } from '../../../stores/adventureStore'
import { goToMapObject } from '../../../stores/mapObjectNavigation'
import { useMapStore } from '../../../stores/mapStore'
import { cenaAbertaDaVida, useVidaStore } from '../../../stores/vidaStore'
import { horaDaCena } from '../../../lib/periodo'
import { buildPin } from '../../../lib/fabricaDoMapa/pinos'
import { novaMercadoria } from '../../../lib/loja'
import { mapObjectKey, mapObjectOf } from '../../../lib/mapObjects'
import { pinMasterLabel } from '../../../lib/pins'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Figurante } from '../../../lib/vida/tipos'
import { chaveDoMorador, moradiaDaCena, type LojaComDono } from '../../../regras/moradia/quemMoraOnde'
import { pontoNoLugar } from '../../../regras/moradia/lugares'
import { quantoPaga } from '../../../regras/populacao/loja/balcao'
import { LETRAS_DO_BOATO } from '../../../regras/populacao/loja/boato'
import { AJUDANTES_MAX, FILA_MAX, PAGA_MAX, PAGA_PADRAO } from '../../../regras/populacao/loja/limites'
import { lugaresDaFila, pessoasDasLojas, type PessoaDaLoja } from '../../../regras/populacao/loja/pessoas'
import { PinLojaControls, idAleatorio } from '../../PinLojaControls'
import { Acoes, Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoNum } from '../../grimorio/CampoNum'
import { CampoTexto } from '../../grimorio/CampoTexto'
import { GrupoAvancado } from '../../grimorio/Nota'
import { useEventosDaqui } from '../cenaDaqui'
import { useNomesDaCena } from '../nomesDaCena'
import { FILA_DA_FEIRA, FILA_DO_TOQUE } from '../rotulosDosEventos'
import './lojaPorDentro.css'
import * as L from './rotulosDaLoja'

const FILA_AO_LIGAR = 3
const PASSO_DO_QUANTO_PAGA = 5

export function LojaPorDentro({ loja }: { loja: LojaComDono }) {
  if (loja.lugar === null || loja.falta === 'balcao') return null
  return (
    <>
      <Mercadorias loja={loja} />
      <GenteDaLoja loja={loja} />
      <Boato loja={loja} />
    </>
  )
}

function Mercadorias({ loja }: { loja: LojaComDono }) {
  const { id, banca } = loja.loja
  const pins = useMapStore((s) => s.map.pins)
  const lojas = useMapStore((s) => s.map.moradia?.lojas)
  const pino = pins.find((p) => p.id === banca)
  const { mudarLojaPorDentro, porMercadorias, updatePin } = useMapStore.getState()
  if (pino === undefined) {
    // Um ponto com mercadorias que já está dentro da loja serve: ninguém monta a mesma banca duas vezes. O de outra loja não.
    const deOutra = new Set(lojas?.flatMap((l) => (l.id !== id && l.banca !== undefined ? [l.banca] : [])))
    const daqui = pins.filter((p) => p.loja !== undefined && !deOutra.has(p.id) && loja.lugar !== null && pontoNoLugar(loja.lugar, pisoDe(p), p.x, p.y))
    const criar = (): void => {
      const { posto } = loja
      const balcao = useMapStore.getState().map.props.find((p) => p.id === posto?.propId)
      if (posto === null || balcao === undefined) return
      lerOAcervoSeFaltar()
      // O jogador lê o nome do ponto: o da sala que ele não pode saber (nome escondido, sala secreta) não sai por aqui.
      const parte = loja.lugar?.partes[0]
      const segredo = parte?.tipo === 'sala' && (parte.raiz.secret === true || parte.raiz.room?.nameHiddenFromPlayers === true)
      const nomeDaSala = segredo ? '' : (loja.lugar?.nome.trim() ?? '')
      const pino = buildPin(`pin_${crypto.randomUUID()}`, { x: balcao.x, y: balcao.y }, 'exclamacao')
      porMercadorias(id, { ...pino, nome: nomeDaSala || 'Balcão da loja', loja: [novaMercadoria(idAleatorio())], ...(posto.piso === 0 ? {} : { piso: posto.piso }) })
    }
    return (
      <Parte titulo={L.MERCADORIAS}>
        <p className="gr-nota">{L.SEM_MERCADORIAS}</p>
        <Acoes>
          {daqui.map((p) => (
            <Botao key={p.id} tamanho="p" onClick={() => mudarLojaPorDentro(id, { banca: p.id })}>
              {L.USAR_O_PINO(pinMasterLabel(p))}
            </Botao>
          ))}
          <Botao variante="latao" tamanho="p" onClick={criar}>
            {L.POR_MERCADORIAS}
          </Botao>
        </Acoes>
      </Parte>
    )
  }
  const paga = quantoPaga(loja.loja)
  const mostrar = (): void => {
    const entrada = mapObjectOf(useMapStore.getState().map, mapObjectKey('pin', pino.id))
    if (entrada !== null) goToMapObject(entrada)
  }
  return (
    <Parte titulo={L.MERCADORIAS} resumo={L.resumoDasMercadorias((pino.loja ?? []).filter((m) => m.nome.trim() !== '').length)}>
      <CampoLiga rotulo={L.VENDE_SOZINHO} ajuda={L.AJUDA_DO_VENDE_SOZINHO} ligado={loja.loja.pergunta !== true} onChange={(sozinho) => mudarLojaPorDentro(id, { pergunta: !sozinho })} />
      <CampoLiga rotulo={L.COMPRA_DELES} ajuda={L.AJUDA_DO_COMPRA} ligado={paga > 0} onChange={(compra) => mudarLojaPorDentro(id, { paga: compra ? null : 0 })} />
      {paga > 0 && <CampoNum rotulo={L.QUANTO_PAGA} valor={paga} min={PASSO_DO_QUANTO_PAGA} max={PAGA_MAX} passo={PASSO_DO_QUANTO_PAGA} unidade="%" nome="quanto a loja paga" onChange={(n) => mudarLojaPorDentro(id, { paga: n === PAGA_PADRAO ? null : n })} />}
      <GrupoAvancado rotulo="Lista e preços" abertoInicial={(pino.loja ?? []).every((m) => m.nome.trim() === '')}>
        <PinLojaControls loja={pino.loja ?? []} embutido onChange={(itens) => updatePin(pino.id, { loja: itens ?? [] })} />
      </GrupoAvancado>
      <Acoes>
        <Botao variante="fantasma" tamanho="p" onClick={mostrar}>
          {L.MOSTRAR_O_PINO}
        </Botao>
        <Botao variante="fantasma" tamanho="p" onClick={() => mudarLojaPorDentro(id, { banca: null })}>
          {L.TIRAR_MERCADORIAS}
        </Botao>
      </Acoes>
    </Parte>
  )
}

/** Um pedaço da loja, com o título e o resumo à direita. */
function Parte({ titulo, resumo, children }: { titulo: string; resumo?: string; children: ReactNode }) {
  const tituloId = useId()
  return (
    <section className="pop-loja" aria-labelledby={tituloId}>
      <h4 className="pop-loja__titulo">
        <span id={tituloId}>{titulo}</span>
        {resumo !== undefined && <small>{resumo}</small>}
      </h4>
      {children}
    </section>
  )
}

const SEM_GENTE: readonly Figurante[] = []

/** Quem o passo da gente tem nesta loja agora, num texto só ("casa-1#0|fila|1|atende"): a tela só redesenha quando alguém chega, sai ou anda na fila. */
const naLojaAgora = (gente: readonly Figurante[], lojaId: string): string =>
  gente.flatMap(({ morador }) => (morador?.naLoja?.lojaId === lojaId ? [`${chaveDoMorador(morador)}|${morador.naLoja.papel}|${morador.naLoja.lugar}|${morador.fase}`] : [])).sort().join(' ')

/** Quem trabalha e quem espera agora, com nome. Os nomes são do censo da cena: a mesma pessoa que o "Falo com aquele ali" vai mostrar. */
function GenteDaLoja({ loja }: { loja: LojaComDono }) {
  const map = useMapStore((s) => s.map)
  const nome = useNomesDaCena()
  // A loja e quem trabalha nela seguem a hora da cena, também na interior (`horaDaCena`).
  const periodo = horaDaCena(map, useAdventureStore(periodoDaSessao))
  const sceneId = cenaAbertaDaVida()
  const daqui = useVidaStore((s) => naLojaAgora(s.gente.get(sceneId) ?? SEM_GENTE, loja.loja.id)).split(' ')
  const { id, fila, equipe } = loja.loja
  const { mudarLojaPorDentro } = useMapStore.getState()
  // Os eventos da cidade: a feira põe gente na fila de toda loja; o toque de recolher fecha a loja e manda a fila para casa.
  const eventos = useEventosDaqui()
  const toque = eventos?.todosEmCasa === true
  const daFeira = toque ? 0 : (eventos?.filaDaFeira ?? 0)
  // Quem está mesmo lá agora vem do passo da gente; a conta sem relógio só diz quem é a equipe.
  const doRelogio = new Map(daqui.map((linha) => linha.split('|')).map(([chave, papel, lugar, fase]) => [chave, { naFila: papel === 'fila', lugar: Number(lugar), chegou: fase === 'atende' }]))
  const equipeDele = pessoasDasLojas(map, periodo, 0, daFeira).filter((p) => p.lojaId === id && (p.papel === 'ajuda' || p.papel === 'vigia'))
  const moradores = moradiaDaCena(map).casas.flatMap((c) => c.quem.map((n) => ({ casa: c.casa.id, n })))
  const naFila = moradores
    .flatMap((quem) => {
      const dele = doRelogio.get(chaveDoMorador(quem))
      return dele?.naFila === true ? [{ quem, ...dele }] : []
    })
    .sort((a, b) => a.lugar - b.lugar)
  const chegou = (m: PessoaDaLoja['quem']): boolean => doRelogio.get(chaveDoMorador(m))?.chegou === true
  const falta = (equipe?.ajudantes ?? 0) + (equipe?.vigia === true ? 1 : 0) - equipeDele.length
  const daFicha = map.tokens.find((t) => t.id === loja.ficha)
  const balcao = map.props.find((p) => p.id === loja.posto?.propId)
  const temFila = fila !== undefined || daFeira > 0
  const semLugar = temFila && balcao !== undefined && lugaresDaFila(map, balcao, 1).length === 0
  const aberta = !toque && loja.falta === null && loja.abre.includes(periodo)
  return (
    <>
      <Parte titulo={L.EQUIPE}>
        <CampoNum rotulo={L.AJUDANTES} valor={equipe?.ajudantes ?? 0} min={0} max={AJUDANTES_MAX} onChange={(n) => mudarLojaPorDentro(id, { ajudantes: n })} />
        <CampoLiga rotulo={L.VIGIA} ligado={equipe?.vigia === true} onChange={(vigia) => mudarLojaPorDentro(id, { vigia })} />
        <ListaDaLoja
          rotulo={L.EQUIPE}
          pessoas={[
            ...(daFicha === undefined ? [] : [{ chave: daFicha.id, nome: daFicha.name, faz: L.oQueFaz('atende', true) }]),
            ...[...(loja.dono === null ? [] : [{ quem: loja.dono, papel: 'atende' as const }]), ...equipeDele].map((p) => ({ chave: chaveDoMorador(p.quem), nome: nome(p.quem), faz: L.oQueFaz(p.papel, !aberta || chegou(p.quem)) })),
          ]}
        />
        {falta > 0 && loja.falta === null && <p className="pop-moradia__falta">{L.faltaNaEquipe(falta)}</p>}
      </Parte>
      <Parte titulo={L.FILA} resumo={!temFila || naFila.length === 0 ? undefined : `${naFila.length}`}>
        <CampoLiga rotulo={L.FILA} ajuda={L.AJUDA_DA_FILA} ligado={fila !== undefined} onChange={(liga) => mudarLojaPorDentro(id, { fila: liga ? FILA_AO_LIGAR : null })} />
        {temFila && (
          <>
            {fila !== undefined && <CampoNum rotulo={L.FREGUESES} valor={fila} min={1} max={FILA_MAX} onChange={(n) => mudarLojaPorDentro(id, { fila: n })} />}
            {aberta && daFeira > (fila ?? 0) && <p className="gr-nota">{FILA_DA_FEIRA}</p>}
            {semLugar ? (
              <p className="pop-moradia__falta">{L.FILA_SEM_LUGAR}</p>
            ) : !aberta ? (
              <p className="gr-nota">{toque ? FILA_DO_TOQUE : L.FILA_SEM_HORA}</p>
            ) : naFila.length === 0 ? (
              <p className="gr-nota">{pessoasDasLojas(map, periodo, 0, daFeira).some((p) => p.lojaId === id && p.papel === 'fila') ? L.NINGUEM_NA_FILA : L.FILA_SEM_GENTE}</p>
            ) : (
              <ListaDaLoja rotulo={L.NA_FILA_AGORA} ordem pessoas={naFila.map((m) => ({ chave: chaveDoMorador(m.quem), nome: nome(m.quem), faz: L.oQueFaz('fila', m.chegou) }))} />
            )}
          </>
        )}
      </Parte>
    </>
  )
}

function ListaDaLoja({ rotulo, pessoas, ordem = false }: { rotulo: string; pessoas: readonly { chave: string; nome: string; faz: string }[]; ordem?: boolean }) {
  if (pessoas.length === 0) return null
  return (
    <ol className="pop-loja__gente" data-ordem={ordem} aria-label={rotulo}>
      {pessoas.map((p) => (
        <li key={p.chave}>
          <b>{p.nome}</b>
          <small>{p.faz}</small>
        </li>
      ))}
    </ol>
  )
}

function Boato({ loja }: { loja: LojaComDono }) {
  const { id, boato, banca } = loja.loja
  const temPino = useMapStore((s) => s.map.pins.some((p) => p.id === banca))
  const { mudarLojaPorDentro } = useMapStore.getState()
  const ouviram = boato?.ouviram ?? []
  return (
    <Parte titulo="Boato">
      <CampoTexto rotulo={L.BOATO} multilinha valor={boato?.texto ?? ''} maxLength={LETRAS_DO_BOATO} placeholder={L.EXEMPLO_DO_BOATO} onChange={(texto) => mudarLojaPorDentro(id, { boato: texto })} />
      {boato !== undefined && !temPino ? (
        <p className="pop-moradia__falta">{L.BOATO_SEM_BALCAO}</p>
      ) : (
        <p className="gr-nota">
          {L.AJUDA_DO_BOATO} {boato !== undefined && (ouviram.length === 0 ? L.NINGUEM_OUVIU : L.jaOuviram(ouviram))}
        </p>
      )}
      {ouviram.length > 0 && (
        <Acoes>
          <Botao variante="fantasma" tamanho="p" onClick={() => mudarLojaPorDentro(id, { ninguemOuviu: true })}>
            {L.CONTAR_DE_NOVO}
          </Botao>
        </Acoes>
      )}
    </Parte>
  )
}

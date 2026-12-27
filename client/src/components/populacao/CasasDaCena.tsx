/**
 * AS CASAS DESTA CENA na aba População (26/12/2026): todo lugar com cama aparece com "dorme N"; aberto, diz de quais camas
 * o número sai, quantos moram e quem ficou sem cama ou não chegou a ela, com o botão que resolve. Nada anda até o clique em
 * "Pôr moradores". Só tela: a conta é de `regras/moradia/` e as ações são do `mapStore` (um Ctrl+Z do mapa cada).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Figurante } from '../../lib/vida/tipos'
import type { LugarDaCena } from '../../regras/moradia/lugares'
import { porQueDorme } from '../../regras/moradia/porQueDorme'
import { type CasaComGente, moradiaDaCena, MORADORES_MAX, objetoDaVaga } from '../../regras/moradia/quemMoraOnde'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { framePlace, goToProp } from '../../stores/mapObjectNavigation'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, useVidaStore } from '../../stores/vidaStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoNum } from '../grimorio/CampoNum'
import { Nota } from '../grimorio/Nota'
import { ChevronDownIcon } from '../icons'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { MORADOR_COM_MEMORIA } from '../../regras/populacao/chaveDaMemoria'
import { BotaoDoFalo } from './ZonaNestaCena'
import { useNomesDaCena } from './nomesDaCena'
import './moradia.css'
import * as M from './rotulosDaMoradia'

/** Uma linha da lista: o lugar, com ou sem gente (uma por casa, se duas o dividem); ou a casa que abriu e guarda os moradores. */
interface Linha {
  readonly chave: string
  readonly nome: string
  readonly lugar: LugarDaCena | null
  readonly casa: CasaComGente | null
}

const SEM_GENTE: readonly Figurante[] = []

/** Quantos não chegam, por casa, num texto só ("casa-1 casa-1 casa-3"): a lista só redesenha quando muda. */
const casasDosPresos = (gente: readonly Figurante[]): string =>
  gente.flatMap((f) => (f.morador?.preso === undefined ? [] : [f.morador.casa])).sort().join(' ')

export function CasasDaCena() {
  const map = useMapStore((s) => s.map)
  const { casas, lugares } = moradiaDaCena(map)
  const linhas = useMemo<Linha[]>(() => {
    const comCama = M.lugaresComCama({ casas, lugares })
    const dosLugares = comCama.flatMap((lugar, i): Linha[] => {
      const nome = M.nomeDoLugar(lugar, i, 'Casa')
      const dele = casas.filter((c) => c.lugar?.id === lugar.id)
      return dele.length === 0 ? [{ chave: lugar.id, nome, lugar, casa: null }] : dele.map((casa, k) => ({ chave: k === 0 ? lugar.id : `${lugar.id}+${casa.casa.id}`, nome, lugar, casa }))
    })
    const sumidas = casas.filter((c) => c.lugar === null).map((casa, i) => ({ chave: casa.casa.id, nome: M.nomeDoLugar(null, comCama.length + i, 'Casa'), lugar: null, casa }))
    return [...sumidas, ...dosLugares]
  }, [casas, lugares])
  const [aberta, setAberta] = useState<string | null>(null)
  const pedido = useLivroDoMestreStore((s) => s.casaPedida)
  // "Abrir na População" do cartão da sala: a casa dela abre e o pedido se limpa.
  useEffect(() => {
    if (pedido === null) return
    setAberta(linhas.find((l) => l.lugar !== null && 'sala' in l.lugar.ref && l.lugar.partes.some((p) => p.tipo === 'sala' && p.salas.some((s) => s.id === pedido)))?.chave ?? null)
    useLivroDoMestreStore.getState().casaAtendida()
  }, [pedido, linhas])
  const vazias = linhas.flatMap((l) => (l.casa === null && l.lugar !== null && l.lugar.leitos.length > 0 ? [{ lugar: l.lugar.ref, moradores: l.lugar.leitos.length }] : []))
  const presos = useVidaStore((s) => casasDosPresos(s.gente.get(cenaAbertaDaVida()) ?? SEM_GENTE)).split(' ')
  const semCama = casas.reduce((soma, c) => soma + c.semCama, 0)
  return (
    <FichaDaPagina id="pop-casas" titulo={M.CASAS_DESTA_CENA} icone="casa" padrao lazy resumo={M.resumoDasCasas(casas.length, casas.reduce((soma, c) => soma + c.moradores, 0), semCama)}>
      {linhas.length === 0 ? (
        <Nota>{M.SEM_CASAS}</Nota>
      ) : (
        <>
          <Nota>{M.DICA_DAS_CASAS}</Nota>
          {vazias.length > 1 && (
            <Acoes>
              <Botao variante="latao" tamanho="p" onClick={() => useMapStore.getState().porMoradores(vazias)}>
                {M.porEmTodas(vazias.length, vazias.reduce((soma, v) => soma + v.moradores, 0))}
              </Botao>
            </Acoes>
          )}
          {MORADOR_COM_MEMORIA && (casas.length > 0 || map.tokens.some((t) => t.censo !== undefined)) && <BotaoDoFalo />}
          <ul className="pop-zonas" aria-label={M.CASAS_DESTA_CENA}>
            {linhas.map((linha) => (
              <LinhaDaCasa key={linha.chave} linha={linha} linhas={linhas} presos={linha.casa === null ? 0 : presos.filter((id) => id === linha.casa?.casa.id).length} aberta={aberta === linha.chave} onAlternar={() => setAberta(aberta === linha.chave ? null : linha.chave)} />
            ))}
          </ul>
        </>
      )}
    </FichaDaPagina>
  )
}

function LinhaDaCasa({ linha, linhas, presos, aberta, onAlternar }: { linha: Linha; linhas: readonly Linha[]; presos: number; aberta: boolean; onAlternar: () => void }) {
  const corpoId = useId()
  const item = useRef<HTMLLIElement>(null)
  const { casa, lugar, nome } = linha
  const problema = casa !== null && (casa.lugar === null || casa.semCama > 0 || presos > 0)
  useEffect(() => {
    if (aberta) item.current?.scrollIntoView({ block: 'nearest' })
  }, [aberta])
  return (
    <li ref={item} className="pop-zona">
      <button type="button" className="pop-zona__cab" aria-expanded={aberta} aria-controls={aberta ? corpoId : undefined} onClick={onAlternar}>
        <span className="pop-moradia__ponto" data-estado={problema ? 'falta' : casa === null ? 'vazia' : 'mora'} aria-hidden="true" />
        <span className="pop-zona__txt">
          <b>{nome}</b>
          <small className="pop-moradia__estado">{casa === null ? M.NINGUEM_MORA : casa.semLugar !== null ? M.linhaDoSemLugar(casa.moradores, casa.semLugar) : M.linhaDaCasa(casa.moradores, casa.semCama, presos)}</small>
        </span>
        {lugar !== null && <span className="pop-moradia__num">{M.dorme(lugar.leitos.length)}</span>}
        <span className="pop-zona__seta" aria-hidden="true">
          <ChevronDownIcon />
        </span>
      </button>
      {aberta && (
        <div id={corpoId} className="pop-zona__corpo">
          {lugar === null ? casa !== null && <CasaSemLugar casa={casa} /> : <CorpoDaCasa lugar={lugar} casa={casa} nome={nome} linhas={linhas} />}
        </div>
      )}
    </li>
  )
}

/** Nada fecha em volta das camas: os moradores esperam guardados, e o mestre vê onde falta a parede. */
function CasaSemLugar({ casa }: { casa: CasaComGente }) {
  const cama = casa.semLugar === 'sumiu' ? undefined : casa.casa.camas?.find((c) => c !== '')
  return (
    <>
      <p className="pop-moradia__falta">{casa.semLugar === 'sumiu' ? M.LUGAR_SUMIU : casa.semLugar === 'grande' ? M.casaGrande(casa.moradores) : M.casaAberta(casa.moradores)}</p>
      <Acoes>
        {cama !== undefined && (
          <Botao tamanho="p" onClick={() => goToProp(objetoDaVaga(cama))}>
            {M.MOSTRAR_AS_CAMAS}
          </Botao>
        )}
        <Botao variante="fantasma" tamanho="p" onClick={() => useMapStore.getState().tirarMoradores(casa.casa.id)}>
          {M.TIRAR_DA_LISTA}
        </Botao>
      </Acoes>
    </>
  )
}

/** Leva o mapa ao lugar: a Sala inteira, ou a 1ª cama quando ele é só de paredes. */
export function enquadrarOLugar(lugar: LugarDaCena): void {
  if ('sala' in lugar.ref) framePlace(lugar.ref.sala)
  else {
    const movel = lugar.camas[0] ?? lugar.balcoes[0]
    if (movel !== undefined) goToProp(movel.id)
  }
}

function CorpoDaCasa({ lugar, casa, nome, linhas }: { lugar: LugarDaCena; casa: CasaComGente | null; nome: string; linhas: readonly Linha[] }) {
  const map = useMapStore((s) => s.map)
  const { props, regions, walls, grid, width, height } = map
  const comodos = useMemo(() => porQueDorme({ props, regions, walls, grid, width, height }, lugar), [props, regions, walls, grid, width, height, lugar])
  const livres = casa?.livres.length ?? lugar.leitos.length
  const dasFichas = casa?.dasFichas ?? 0
  const store = useMapStore.getState
  return (
    <>
      {comodos.length > 0 && (
        <ul className="pop-moradia__camas">
          {comodos.map((c, i) => {
            const texto = M.linhaDoComodo(c, lugar.pisos.length > 1)
            return <li key={`${i}:${texto}`}>{texto}</li>
          })}
        </ul>
      )}
      {dasFichas > 0 && <Nota>{M.camasDasFichasOcupam(dasFichas)}</Nota>}
      <Nota>{M.DICA_DO_DORME}</Nota>
      {casa === null ? (
        <Acoes>
          <Botao variante="latao" tamanho="p" onClick={() => store().porMoradores([{ lugar: lugar.ref, moradores: livres }])}>
            {M.porMoradores(livres)}
          </Botao>
          <Botao variante="fantasma" tamanho="p" onClick={() => enquadrarOLugar(lugar)}>
            {M.ENQUADRAR}
          </Botao>
        </Acoes>
      ) : (
        <>
          <CampoNum rotulo="Moradores" valor={casa.moradores} onChange={(n) => store().mudarMoradores(casa.casa.id, n)} min={1} max={MORADORES_MAX} nome={`os moradores de ${nome}`} />
          {casa.semCama > 0 && <SemCama casa={casa} linhas={linhas} />}
          <PresosDaCasa casa={casa} />
          <Acoes>
            <Botao variante="fantasma" tamanho="p" onClick={() => enquadrarOLugar(lugar)}>
              {M.ENQUADRAR}
            </Botao>
            <Botao variante="fantasma" tamanho="p" onClick={() => store().tirarMoradores(casa.casa.id)}>
              {M.TIRAR_OS_MORADORES}
            </Botao>
          </Acoes>
        </>
      )}
    </>
  )
}

/** Quem não tem cama: muda para a casa com mais vagas livres, ou a casa fica com quantos cabem. */
function SemCama({ casa, linhas }: { casa: CasaComGente; linhas: readonly Linha[] }) {
  const comVaga = linhas
    .filter((l) => l.lugar !== null && l.casa?.casa.id !== casa.casa.id)
    .map((l) => ({ l, vagas: l.casa === null ? (l.lugar?.leitos.length ?? 0) : l.casa.livres.length - l.casa.moradores }))
    .filter((v) => v.vagas > 0)
    .sort((a, b) => b.vagas - a.vagas)[0]
  const store = useMapStore.getState
  const mudam = Math.min(casa.semCama, comVaga?.vagas ?? 0)
  return (
    <div className="pop-moradia__aviso">
      <p className="pop-moradia__falta">{M.semCama(casa.semCama)}</p>
      <Acoes coluna>
        {comVaga !== undefined && comVaga.l.lugar !== null && (
          <Botao
            tamanho="p"
            onClick={() => {
              const { casa: destino, lugar } = comVaga.l
              if (lugar !== null) store().mudarDeCasa(casa.casa.id, destino === null ? { lugar: lugar.ref } : { casa: destino.casa.id }, mudam)
            }}
          >
            {M.mudarPara(mudam, comVaga.l.nome, comVaga.vagas)}
          </Botao>
        )}
        {casa.livres.length > 0 && (
          <Botao variante="fantasma" tamanho="p" onClick={() => store().mudarMoradores(casa.casa.id, casa.livres.length)}>
            {M.ficamSo(casa.livres.length)}
          </Botao>
        )}
      </Acoes>
    </div>
  )
}

/** Quem tem cama (ou balcão) e não chega: a frase com o motivo e o botão. Lê a sessão só da casa aberta. */
function PresosDaCasa({ casa }: { casa: CasaComGente }) {
  const gente = useVidaStore((s) => s.gente.get(cenaAbertaDaVida()) ?? SEM_GENTE)
  const nome = useNomesDaCena()
  const presos = gente.flatMap((f) => (f.morador?.casa === casa.casa.id && f.morador.preso !== undefined ? [{ id: f.id, n: f.morador.n, cama: f.morador.cama, preso: f.morador.preso }] : []))
  if (presos.length === 0) return null
  return (
    <ul className="pop-moradia__presos">
      {presos.map(({ id, n, cama, preso }) => {
        const propId = cama?.slice(0, cama.lastIndexOf('#'))
        return (
          <li key={id} className="pop-moradia__aviso">
            <p className="pop-moradia__falta">{M.textoDoPreso(nome({ casa: casa.casa.id, n }), preso)}</p>
            {preso.portas.length > 0 ? (
              <Botao tamanho="p" onClick={() => preso.portas.forEach((porta) => useMapStore.getState().setDoorLocked(porta, false))}>
                {M.textoDoDestrancar(preso.portas.length)}
              </Botao>
            ) : (
              propId !== undefined && (
                <Botao tamanho="p" onClick={() => goToProp(propId)}>
                  {M.MOSTRAR_A_CAMA}
                </Botao>
              )
            )}
          </li>
        )
      })}
    </ul>
  )
}

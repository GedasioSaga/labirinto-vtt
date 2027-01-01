import { useEffect, useRef, useState } from 'react'
import { ESTILOS } from '../../mundo/pintor/estilos'
import { MODOS } from '../../regras/mundo/caminhos'
import { AO_TROCAR, ESCOLHAS, type EscolhaDoMundo, GAVETAS, LIGAS, LISTA_DE_ESTILOS, PRONTOS, escolhasDe, escolhasDoPronto, ligasDe } from '../../regras/mundo/escolhas'
import { FAIXA_MAXIMA, KM_POR_DIA_MAXIMO, SEMENTE_MAXIMA } from '../../regras/mundo/leitura'
import { temCoisaDele } from '../../regras/mundo/levarParaOutro'
import { abrir, guardar } from '../../regras/mundo/receita'
import { kmPorDia } from '../../regras/mundo/veiculoNaViagem'
import { FAIXA_DE_FABRICA, ORDEM_DOS_MODOS, emKm } from '../../regras/mundo/viagem'
import { useMapStore } from '../../stores/mapStore'
import { outroMundo, sortearSemente } from '../../stores/mundo/mundoNovo'
import { outroMundoGuardando } from '../../stores/mundo/outroGuardando'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { Regua } from '../cidade/Regua'
import { Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoSeg } from '../grimorio/CampoSeg'
import { CampoSel } from '../grimorio/CampoTexto'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { FOTO_DO_ESTILO, FOTO_DO_PRONTO } from './fotos'
import { Icone } from './Icone'
import { CampoQueConfirma, Gaveta, Quadro } from './pecas'

const FAIXA_MINIMA = 16
const mudar = (f: (c: MundoDaCena) => MundoDaCena, juntar?: string): void => useMapStore.getState().mudarMundo(f, juntar)
const recado = (texto: string, ruim?: boolean): void => useTelaDoMundo.getState().palco?.recado(texto, ruim)

function emPalavras(e: Pick<EscolhaDoMundo, 'id'> & { inteiro?: boolean }): (v: number) => string {
  if (e.id === 'mar') return (v) => `${Math.round(v * 100)}%`
  if (e.id === 'largura') return emKm
  return e.inteiro ? String : (v) => (v < 0.05 ? 'nada' : v < 0.3 ? 'pouco' : v < 0.6 ? 'médio' : v < 0.85 ? 'bastante' : 'muito')
}

function Escolha({ e, cena }: { e: EscolhaDoMundo; cena: MundoDaCena }) {
  const por = (v: unknown, juntar?: string): void => mudar((c) => ({ ...c, escolhas: escolhasDe({ ...c.escolhas, ...(e.id === 'tamanho' && (v === 'mundi' || v === 'continente') ? AO_TROCAR[v] : {}), [e.id]: v }) }), juntar)
  if (e.tipo === 'numero') return <Regua id={`lb-mundo-${e.id}`} rotulo={e.nome} valor={cena.escolhas[e.id]} limites={[e.min, e.max]} passo={e.passo} dizer={emPalavras(e)} aoMudar={por} />
  if (e.tipo === 'liga') return <CampoLiga rotulo={e.nome} ligado={cena.escolhas[e.id]} onChange={(v) => por(v)} />
  const opcoes = e.opcoes.map(([valor, rotulo]) => ({ valor, rotulo }))
  return e.aVista ? <CampoSeg rotulo={e.nome} opcoes={opcoes} valor={String(cena.escolhas[e.id])} onChange={(v) => por(v)} /> : <CampoSel rotulo={e.nome} opcoes={opcoes} valor={String(cena.escolhas[e.id])} onChange={(v) => por(v)} />
}

function Receita({ cena }: { cena: MundoDaCena }) {
  const [texto, setTexto] = useState<string | null>(null)
  useEffect(() => setTexto(null), [cena])
  const copiar = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(guardar(cena))
      recado('Receita copiada. Cole em qualquer mapa do mundo para refazer o mesmo.')
    } catch {
      recado('Não consegui copiar. Selecione a receita e aperte Ctrl+C.', true)
    }
  }
  const usar = (): void => {
    const r = abrir(texto ?? guardar(cena))
    if (r.erro !== undefined) { recado(r.erro, true); return }
    mudar((c) => ({ ...outroMundo({ ...c, ligas: undefined }, { semente: r.semente, escolhas: r.escolhas, ...(r.estilo && { estilo: r.estilo }) }), ...r.feito }))
    recado('Mundo refeito pela receita.')
  }
  return (
    <div className="gr-campo">
      <span className="gr-campo__rot">Guardar e levar</span>
      <textarea className="gr-entrada lb-mundo-receita" rows={3} spellCheck={false} aria-label="Receita do mundo" value={texto ?? guardar(cena)} onChange={(e) => setTexto(e.currentTarget.value)} />
      <div className="lb-mundo-dois">
        <Botao onClick={() => void copiar()}><Icone nome="copiar" />Copiar receita</Botao>
        <Botao onClick={usar}><Icone nome="colar" />Usar receita</Botao>
      </div>
    </div>
  )
}

function Viagem({ cena, km }: { cena: MundoDaCena; km: number }) {
  return (
    <Gaveta nome="Viagem">
      <Regua id="lb-mundo-faixa" rotulo="Quanto o grupo enxerga dos lados" valor={cena.faixa ?? FAIXA_DE_FABRICA} limites={[FAIXA_MINIMA, FAIXA_MAXIMA]} passo={4} dizer={(v) => emKm(v * km)} aoMudar={(v, junta) => mudar((c) => ({ ...c, faixa: v }), junta)} />
      {ORDEM_DOS_MODOS.map((m) => (
        <Regua key={m} id={`lb-mundo-ritmo-${m}`} rotulo={`${MODOS[m].nome}, por dia`} valor={kmPorDia(cena, m)} limites={[2, KM_POR_DIA_MAXIMO]} passo={2} dizer={emKm} aoMudar={(v, junta) => mudar((c) => ({ ...c, ritmo: { ...c.ritmo, [m]: v } }), junta)} />
      ))}
      <CampoLiga rotulo="Mostrar o veículo no lugar da bandeira" ajuda="Vale quando o grupo viaja com uma ficha-veículo da campanha. Os jogadores veem igual." ligado={!cena.semVeiculo} onChange={(v) => mudar(({ semVeiculo: _antes, ...c }) => (v ? c : { ...c, semVeiculo: true }))} />
    </Gaveta>
  )
}

interface Troca { cena: MundoDaCena; muda: Partial<MundoDaCena>; dizer: string }
/** Antes de trocar um mundo em que ele mexeu. Nada muda até ele responder. */
function PerguntaDaTroca({ troca: { muda, dizer }, aoFechar }: { troca: Troca; aoFechar: () => void }) {
  const deixar = useRef<HTMLButtonElement>(null), [fazendo, setFazendo] = useState(false)
  useEffect(() => deixar.current?.focus(), [])
  const levar = async (): Promise<void> => {
    setFazendo(true)
    try {
      if (await outroMundoGuardando(muda)) recado(`${dizer} O que você fez veio junto.`)
      else recado('O mapa mudou no meio da troca, e nada foi trocado. Tente de novo.', true)
    } catch {
      recado('Não consegui trocar o mundo. Nada mudou.', true)
    }
    aoFechar()
  }
  return (
    <div className="lb-mundo-pergunta" role="alertdialog" aria-labelledby="lb-mundo-pergunta-texto" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); aoFechar() } }}>
      <p id="lb-mundo-pergunta-texto">Trocar este mundo? Você mexeu nele. Guardando, vêm junto o que você desenhou, os lugares em que mexeu com nome, nota e mapa, as estradas entre eles e os reinos que você batizou. A viagem do grupo recomeça nas duas trocas.</p>
      <Botao largo disabled={fazendo} onClick={() => void levar()}>{fazendo ? 'Trocando...' : 'Trocar e guardar o que eu fiz'}</Botao>
      <Botao largo disabled={fazendo} onClick={() => { mudar((c) => outroMundo(c, muda)); recado(dizer); aoFechar() }}>Trocar tudo</Botao>
      <Botao ref={deixar} largo disabled={fazendo} onClick={aoFechar}>Deixar como está</Botao>
    </div>
  )
}

/** A página Cena de um mapa do mundo: sortear, estilo, três escolhas à vista e os prontos; o resto em gavetas. */
export function PainelDoMundo({ aoBaixarImagem, aoTrazerGrupo }: { aoBaixarImagem: () => void; aoTrazerGrupo?: () => void }) {
  const cena = useMapStore((s) => s.map.mundo), nome = useMapStore((s) => s.map.name), km = useTelaDoMundo((s) => s.mundo?.km), verComo = useTelaDoMundo((s) => s.verComo), palco = useTelaDoMundo((s) => s.palco)
  const [troca, setTroca] = useState<Troca | null>(null)
  if (!cena) return null
  const ligas = ligasDe(cena.ligas)
  const novo = (muda: Partial<MundoDaCena>, dizer: string): void => { if (temCoisaDele(cena)) { setTroca({ cena, muda, dizer }); return } mudar((c) => outroMundo(c, muda)); recado(dizer) }
  return (
    <div className="lb-mundo-painel">
      <TituloDaPagina titulo="O mundo" sub={nome} />
      <div className="lb-mundo-linha">
        <Botao variante="primario" onClick={() => novo({ semente: sortearSemente() }, 'Mundo novo com as mesmas escolhas. Ctrl+Z traz o anterior de volta.')}><Icone nome="dado" />Sortear mundo</Botao>
        <CampoQueConfirma nome="Semente" valor={String(cena.semente)} aoGravar={(v) => { const n = Number(v); if (Number.isInteger(n) && n >= 0 && n <= SEMENTE_MAXIMA) novo({ semente: n }, `Mundo da semente ${n}. Ctrl+Z traz o anterior de volta.`); else recado('A semente é um número inteiro, como 20265.', true) }} />
      </div>
      {troca && troca.cena === cena && <PerguntaDaTroca troca={troca} aoFechar={() => setTroca(null)} />}
      <div className="gr-campo">
        <span className="gr-campo__rot">Estilo do desenho</span>
        <div className="lb-mundo-quadros" role="group" aria-label="Estilo do desenho">
          {LISTA_DE_ESTILOS.map((id) => <Quadro key={id} foto={FOTO_DO_ESTILO[id]} nome={ESTILOS[id].nome} dica={ESTILOS[id].dica} ligado={cena.estilo === id} aoClicar={() => mudar((c) => (c.estilo === id ? c : { ...c, estilo: id }))} />)}
        </div>
      </div>
      {ESCOLHAS.filter((e) => e.aVista).map((e) => <Escolha key={e.id} e={e} cena={cena} />)}
      <div className="gr-campo">
        <span className="gr-campo__rot">Começar de um pronto</span>
        <div className="lb-mundo-quadros lb-mundo-quadros--quatro" role="group" aria-label="Mundos prontos">
          {PRONTOS.map((p) => <Quadro key={p.id} foto={FOTO_DO_PRONTO[p.id] ?? ''} nome={p.nome} dica={p.dica} ligado={cena.semente === p.semente} aoClicar={() => novo({ semente: p.semente, estilo: p.estilo ?? 'ilustrado', escolhas: escolhasDoPronto(p) }, `${p.nome}: ${p.dica.toLowerCase()}.`)} />)}
        </div>
      </div>
      <Gaveta nome="Mais escolhas">
        {GAVETAS.map(([id, titulo]) => <Gaveta key={id} nome={titulo}>{ESCOLHAS.filter((e) => e.grupo === id && !e.aVista).map((e) => <Escolha key={e.id} e={e} cena={cena} />)}</Gaveta>)}
        {km !== undefined && <Viagem cena={cena} km={km} />}
      </Gaveta>
      <Gaveta nome="O que aparece na folha">
        {LIGAS.map(([id, rotulo]) => <CampoLiga key={id} rotulo={rotulo} ligado={ligas[id]} onChange={(v) => mudar((c) => ({ ...c, ligas: { ...c.ligas, [id]: v } }))} />)}
      </Gaveta>
      <CampoLiga rotulo="Ver como a jogadora" ajuda="Só o que o grupo conhece; o resto fica em papel branco." ligado={verComo} disabled={palco === null} onChange={(v) => palco?.verComo(v)} />
      <CampoLiga rotulo="O grupo pode consultar este mapa" ajuda={cena.consulta && !cena.visitado ? 'O botão aparece para os jogadores depois que eles passarem por este mapa.' : 'Quem está em outra cena abre o que o grupo conhece dele, pelo painel do jogador.'} ligado={cena.consulta === true} onChange={(v) => mudar(({ consulta: _antes, ...c }) => (v ? { ...c, consulta: true } : c))} />
      {aoTrazerGrupo && <Botao largo title="Os jogadores passam a ver este mapa, só com o que o grupo conhece" onClick={aoTrazerGrupo}><Icone nome="bota" />Trazer o grupo para este mapa</Botao>}
      <Receita cena={cena} />
      <Botao largo onClick={aoBaixarImagem}><Icone nome="baixar" />Baixar imagem (4096 px)</Botao>
    </div>
  )
}

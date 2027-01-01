import { GROSSA, celula } from '../../regras/mundo/base'
import { ehSegredo } from '../../regras/mundo/conhecido'
import { MAX_NOTA, OS_TIPOS } from '../../regras/mundo/leitura'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { tipoAgora, trocarTipoDoLugar } from '../../regras/mundo/lugarNaMao'
import { comEstrada } from '../../regras/mundo/naMao'
import { TEM_PLANTA } from '../../regras/mundo/plantas'
import type { Lugar, Mundo } from '../../regras/mundo/tipos'
import { useMapStore } from '../../stores/mapStore'
import { type PalcoDoMundo, useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { TipoDeLugar } from '../../types/mapa/mundo'
import { Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoSel } from '../grimorio/CampoTexto'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CampoDeNome } from './CampoDeNome'
import { Icone } from './Icone'
import { BotaoDeIcone, CampoQueConfirma } from './pecas'

const TIPOS = OS_TIPOS.map((valor) => ({ valor, rotulo: TIPOS_DE_LUGAR[valor].nome }))

/** Quão perto de um lugar o clique vale como sendo nele, em `u`. */
const NO_LUGAR = 40
function abrirEstrada(palco: PalcoDoMundo, { lugares, ilha }: Mundo, l: Lugar): void {
  palco.perguntar(`Clique no lugar onde a estrada de ${l.nome} vai chegar.`, (p) => {
    const longe = (q: Lugar): number => Math.hypot(q.x - p.x, q.y - p.y), alvo = lugares.filter((q) => q.id !== l.id && longe(q) < NO_LUGAR).sort((a, b) => longe(a) - longe(b))[0]
    if (!alvo) { palco.recado('Ali não há lugar nenhum. Clique em cima de uma cidade, vila ou outro lugar.', true); return }
    if (ilha[celula(GROSSA, l.x, l.y)] !== ilha[celula(GROSSA, alvo.x, alvo.y)]) { palco.recado(`Por terra não há caminho de ${l.nome} até ${alvo.nome}.`, true); return }
    useMapStore.getState().mudarMundo((c) => ({ ...c, gestos: comEstrada(c.gestos ?? [], { tipo: 'estrada', a: l.id, b: alvo.id, pts: [] }) }))
    palco.recado(`Estrada aberta de ${l.nome} até ${alvo.nome}. Clique nela para mudar por onde passa.`)
  })
}

export function CartaoDoLugar({ mundo, lugar: l, aoAbrir, aoLevar }: { mundo: Mundo; lugar: Lugar; aoAbrir: () => void; aoLevar?: () => void }) {
  const cena = useMapStore((s) => s.map.mundo), palco = useTelaDoMundo((s) => s.palco), andando = useTelaDoMundo((s) => s.passeio !== null)
  const { mudarMundo } = useMapStore.getState()
  if (!cena || !palco) return null
  const reino = mundo.reinos.lista.find((r) => r.id === l.reino), tipo = tipoAgora(cena, l), cidade = TEM_PLANTA.includes(tipo)
  return (
    <div className="lb-mundo-painel">
      <div className="lb-mundo-topo">
        <div><TituloDaPagina titulo={l.nome} sub={`${TIPOS_DE_LUGAR[tipo].nome}${reino ? ` em ${reino.nome}` : ''}`} /></div>
        <BotaoDeIcone icone="fechar" nome="Voltar ao mundo" dica="Voltar ao mundo (Esc)" aoClicar={() => palco.escolher(null)} />
      </div>
      <Botao variante="primario" largo disabled={andando} onClick={aoAbrir}>{cidade ? 'Abrir o mapa desta cidade' : 'Abrir o mapa deste lugar'}</Botao>
      {/* Só com a cena já feita: a cidade que ainda se ergue poria casa em cima das fichas. */}
      {aoLevar && cena.pinos?.[l.id] !== undefined && <Botao largo disabled={andando} onClick={aoLevar}>Levar o grupo para dentro</Botao>}
      <CampoDeNome id={l.id} nome={l.nome} reino={l.reino} />
      <CampoSel<TipoDeLugar> rotulo="O que é" opcoes={TIPOS} valor={tipo} onChange={(qual) => { mudarMundo((c) => trocarTipoDoLugar(c, mundo, l, qual)); palco.recado(`${l.nome} agora é ${TIPOS_DE_LUGAR[qual].nome.toLowerCase()}. O nome, a nota e o mapa ligado a ele ficaram.`) }} />
      <div className="lb-mundo-dois">
        <Botao disabled={andando} onClick={() => void palco.planejar({ x: l.x, y: l.y, nome: l.nome })}><Icone nome="bota" />Levar o grupo</Botao>
        <Botao onClick={() => palco.medirDe({ x: l.x, y: l.y })}><Icone nome="regua" />Medir daqui</Botao>
      </div>
      <Botao largo disabled={andando} onClick={() => { palco.porGrupo({ x: l.x, y: l.y }); palco.recado(`O grupo está em ${l.nome}. Nenhum dia passou.`) }}>Pôr o grupo aqui</Botao>
      {cena.escolhas.estradas && <Botao largo onClick={() => abrirEstrada(palco, mundo, l)}><Icone nome="mais" />Abrir estrada até outro lugar</Botao>}
      <CampoLiga rotulo="Segredo do mestre" ajuda="Segredo não chega à tela da jogadora, nem como mancha no mapa." ligado={ehSegredo(l, cena.segredos ?? {})} onChange={(v) => { mudarMundo((c) => ({ ...c, segredos: { ...c.segredos, [l.id]: v } })); palco.recado(v ? `${l.nome} não aparece na tela das jogadoras.` : `${l.nome} aparece quando o grupo conhecer o lugar.`) }} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Nota do mestre</span>
        <CampoQueConfirma largo podeVazio maximo={MAX_NOTA} nome="Nota do mestre" dica="Só você lê" valor={cena.notas?.[l.id] ?? ''} aoGravar={(v) => mudarMundo((c) => ({ ...c, notas: { ...c.notas, [l.id]: v } }))} />
      </div>
      <Botao largo onClick={palco.apagarEscolhido}><Icone nome="lixo" />Tirar do mapa</Botao>
    </div>
  )
}

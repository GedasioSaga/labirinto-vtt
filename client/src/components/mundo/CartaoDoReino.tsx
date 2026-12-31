import { useEffect, useRef } from 'react'
import { desenharIcone } from '../../mundo/pintor/icones'
import { CORES_DE_REINO, TEMAS } from '../../regras/mundo/reinos'
import type { Mundo, Reino } from '../../regras/mundo/tipos'
import { useMapStore } from '../../stores/mapStore'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { TemaDoReino } from '../../types/mapa/mundo'
import { Botao } from '../grimorio/Botao'
import { CampoCor } from '../grimorio/CampoCor'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CampoDeNome } from './CampoDeNome'
import { encolherBrasao } from './encolherBrasao'
import { Icone } from './Icone'
import { BotaoDeIcone } from './pecas'

const CORES_A_VISTA = CORES_DE_REINO.slice(0, 14).map((valor) => ({ valor }))
const LADO = 48

function FiguraDoTema({ id, cor }: { id: TemaDoReino; cor: string }) {
  const tela = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = tela.current?.getContext('2d')
    if (!g) return
    g.clearRect(0, 0, LADO, LADO)
    desenharIcone(g, id, LADO / 2, LADO / 2, 40, cor)
  }, [id, cor])
  return <canvas ref={tela} width={LADO} height={LADO} aria-hidden="true" />
}

export function CartaoDoReino({ mundo, reino: r }: { mundo: Mundo; reino: Reino }) {
  const cena = useMapStore((s) => s.map.mundo), palco = useTelaDoMundo((s) => s.palco), arquivo = useRef<HTMLInputElement>(null)
  const { mudarMundo, gestoNoMundo } = useMapStore.getState()
  if (!cena || !palco) return null
  const mudar = (m: { cor?: string; tema?: TemaDoReino }, juntar?: string): void => mudarMundo((c) => ({ ...c, reinos: { ...c.reinos, [r.id]: { ...c.reinos?.[r.id], ...m } } }), juntar)
  const temBrasao = cena.brasoes?.[r.id] !== undefined
  const trocarBrasao = async (f: File): Promise<void> => {
    try {
      const imagem = await encolherBrasao(f)
      mudarMundo((c) => ({ ...c, brasoes: { ...c.brasoes, [r.id]: imagem } }))
      palco.recado('Brasão trocado pela sua imagem.')
    } catch {
      palco.recado('Não consegui abrir essa imagem. Tente um PNG ou JPG.', true)
    }
  }
  const semBrasao = (): void => mudarMundo((c) => ({ ...c, brasoes: Object.fromEntries(Object.entries(c.brasoes ?? {}).filter(([id]) => id !== String(r.id))) }))
  const unir = (): void => palco.perguntar(`Clique no reino que vai se juntar a ${r.nome}.`, (_, outro) => {
    if (outro < 0 || outro === r.id) { palco.recado('Clique em outro reino.', true); return }
    gestoNoMundo({ tipo: 'unir', a: r.id, b: outro }); palco.recado('Os dois reinos viraram um só.')
  })
  const separar = (): void => palco.perguntar(`Clique dentro de ${r.nome}, onde nasce o reino novo.`, (p, outro) => {
    if (outro !== r.id) { palco.recado(`O ponto precisa ficar dentro de ${r.nome}.`, true); return }
    gestoNoMundo({ tipo: 'separar', x: Math.round(p.x), y: Math.round(p.y) }); palco.recado('O reino se dividiu pela serra e pelo rio.')
  })
  return (
    <div className="lb-mundo-painel">
      <div className="lb-mundo-topo">
        <div><TituloDaPagina titulo={r.nome} sub={`${Math.round((r.area * (6 * mundo.km) ** 2) / 1000).toLocaleString('pt-BR')} mil km², ${mundo.lugares.filter((l) => l.reino === r.id).length} lugares`} /></div>
        <BotaoDeIcone icone="fechar" nome="Voltar ao mundo" dica="Voltar ao mundo (Esc)" aoClicar={() => palco.escolher(null)} />
      </div>
      <CampoDeNome id={`reino-${r.id}`} nome={r.nome} reino={r.id} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Tema</span>
        <div className="lb-mundo-temas" role="group" aria-label="Tema do reino">
          {TEMAS.map((t) => (
            <button key={t.id} type="button" className="lb-mundo-tema" aria-pressed={t.id === r.tema} title={t.nome} onClick={() => mudar({ tema: t.id })}>
              <FiguraDoTema id={t.id} cor={t.id === r.tema ? '#1c1608' : '#c8b089'} />
              <span>{t.nome}</span>
            </button>
          ))}
        </div>
        {cena.estilo !== 'tematico' && (
          <p className="gr-nota lb-mundo-nota">
            O tema muda chão, relevo e enfeites no estilo Reinos temáticos; nos outros ele muda o brasão.{' '}
            <button type="button" className="lb-mundo-elo" onClick={() => mudarMundo((c) => ({ ...c, estilo: 'tematico' }))}>Ver assim</button>
          </p>
        )}
      </div>
      <CampoCor rotulo="Cor no mapa político e no brasão" opcoes={CORES_A_VISTA} valor={r.cor} onChange={(cor) => mudar({ cor })}
        extra={<input type="color" className="lb-mundo-cor-livre" aria-label="Outra cor" title="Outra cor" value={r.cor} onChange={(e) => mudar({ cor: e.currentTarget.value }, `mundo-cor-${r.id}`)} />} />
      <div className="lb-mundo-dois">
        <Botao title="Usar uma imagem sua no lugar do brasão" onClick={() => arquivo.current?.click()}><Icone nome="imagem" />{temBrasao ? 'Trocar imagem' : 'Brasão seu'}</Botao>
        {temBrasao && <Botao onClick={semBrasao}>Brasão nosso</Botao>}
        <input ref={arquivo} type="file" accept="image/*" hidden aria-label="Imagem do brasão" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void trocarBrasao(f) }} />
      </div>
      <div className="lb-mundo-dois">
        <Botao onClick={unir}>Unir com…</Botao>
        <Botao onClick={separar}>Separar…</Botao>
      </div>
      <Botao largo title="Como se o grupo tivesse comprado o mapa deste reino" onClick={() => { mudarMundo((c) => ({ ...c, conhecido: [...(c.conhecido ?? []), { tipo: 'reino', id: r.id }] })); palco.recado(`Mapa comprado: as jogadoras já veem ${r.nome}, menos os segredos.`) }}><Icone nome="revelar" />Mostrar às jogadoras</Botao>
    </div>
  )
}

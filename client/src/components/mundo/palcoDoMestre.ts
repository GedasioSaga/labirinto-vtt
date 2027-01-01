/**
 * O PALCO DO MESTRE: liga a cena gravada (`map.mundo`), os trabalhadores, a vista, a mão e a viagem. A cena manda: tudo o que muda
 * nela, por aqui, pelo livro ou pelo Ctrl+Z, passa por `sincronizar` e chega ao mapa.
 */
import { erguer, mesmoChao, receitaDaCena } from '../../mundo/erguidos'
import { fotosDosBrasoes } from '../../mundo/fotosDosBrasoes'
import { FERRAMENTAS, type IdDaFerramenta } from '../../mundo/ferramentas'
import { criarFormaNoMapa } from '../../mundo/formaEscolhida'
import { criarMao, novoId } from '../../mundo/mao'
import { abrirPintores, operarioDaConta } from '../../mundo/operarios'
import { ESTILOS } from '../../mundo/pintor/estilos'
import type { FotosDosReinos } from '../../mundo/pintor/pintor'
import type { FolhaAberta, ParteDaImagem } from '../../mundo/trabalho'
import { criarGrupoNoMapa, duracaoDoPasseio } from '../../mundo/viagemNaTela'
import { type Beirada, criarVista } from '../../mundo/vista'
import { ALT, GROSSA, LARG, celula, comprimento } from '../../regras/mundo/base'
import { MODOS } from '../../regras/mundo/caminhos'
import { beiraDoConhecido, chaoDoGrupo, comecoDoGrupo, grupoParaEla } from '../../regras/mundo/conhecido'
import { ligasDe } from '../../regras/mundo/escolhas'
import { copiarLugar, tirarLugar } from '../../regras/mundo/lugarNaMao'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { type Forma, type Mudanca, apagar, copiar, formaDe, formaDoLugar, mexer, pegarEm, posicaoDoPego } from '../../regras/mundo/naMao'
import { nivelPara } from '../../regras/mundo/rotulos'
import type { Lugar, Mundo } from '../../regras/mundo/tipos'
import { comTransporte, comoPassageiro, escondidoDosJogadores, kmPorDia, rumoDe, veiculoNoMapa } from '../../regras/mundo/veiculoNaViagem'
import { FAIXA_DE_FABRICA, ORDEM_DOS_MODOS, type PlanoDeViagem, andarNoMundo, emDias, emKm, planoDe, recorteDoCaminho } from '../../regras/mundo/viagem'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { pedidoDaFolha } from '../../stores/mundo/pedidoDaFolha'
import { type PalcoDoMundo, fecharTelaDoMundo, useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import { veiculoParaEles, veiculosDeAgora, viajantesDe } from '../../stores/mundo/veiculosDaCampanha'
import type { ConhecidoDoMundo, ModoDeViagem, MundoDaCena, PontoDoMundo, TransporteDoGrupo, VeiculoNaTela } from '../../types/mapa/mundo'
import { arteDoVeiculo } from './arteDoVeiculo'

const TETO_DE_AZULEJOS = 96
const LARGURA_DA_IMAGEM = 4096, LADO_DA_PARTE = 512
/** O recado de erro sai sozinho e a dica da ferramenta volta. */
const RECADO_MS = 5200
/** O papel em branco meio transparente, para o mestre ver o que falta revelar. */
const NEVOA_DO_MESTRE = 0.55
const DO_TITULO_AO_SUBTITULO = 88
const SETAS: Readonly<Record<string, [number, number] | undefined>> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }
const PERTO: Readonly<Record<string, number | undefined>> = { '+': 1.3, '=': 1.3, '-': 1 / 1.3 }

export function criarPalcoDoMestre(canvas: HTMLCanvasElement, beirada: () => Beirada): { palco: PalcoDoMundo; tecla: (e: KeyboardEvent, solta: boolean) => boolean; fechar: () => void } {
  const tela = useTelaDoMundo, pintores = abrirPintores()
  const cenaAgora = (): MundoDaCena | undefined => useMapStore.getState().map.mundo
  const mudar = (f: (c: MundoDaCena) => MundoDaCena, juntar?: string): void => useMapStore.getState().mudarMundo(f, juntar)
  let fechado = false, correndo = false, denovo = false, relogio = 0
  /** O que já foi mandado aos pintores. */
  let enviado: { mundo: Mundo; cena: MundoDaCena; papel: boolean } | null = null, fotos: { de: MundoDaCena['brasoes']; prontas: FotosDosReinos } = { de: undefined, prontas: {} }
  let dela: { fio: string; aberta: FolhaAberta } | null = null
  /** O lugar que ele acabou de pôr: o cartão dele abre quando o mundo novo ficar pronto. */
  let abrirDepois: string | null = null
  /** O que o grupo conhecia antes do passo que está na tela, e quanto dele já se abriu. */
  let abrindo: { antes: readonly ConhecidoDoMundo[]; pts: number[]; raio: number; feito: number } | null = null
  /** O jeito e o veículo da última viagem seguem escolhidos na próxima. */
  let modo: ModoDeViagem = cenaAgora()?.transporte?.modo ?? 'cavalo', veiculo: string | null = cenaAgora()?.transporte?.ficha ?? null

  const recado = (texto: string, ruim = false): void => {
    clearTimeout(relogio)
    tela.setState({ recado: { texto, ruim } })
    if (ruim) relogio = window.setTimeout(() => tela.setState({ recado: null }), RECADO_MS)
  }
  const falhou = (e: unknown): void => recado(`O mapa parou: ${e instanceof Error ? e.message.split('\n')[0] : 'erro do desenho'}. Ctrl+Z volta ao anterior.`, true)

  const v = criarVista({
    canvas, pintores, teto: TETO_DE_AZULEJOS, beirada, aoFalhar: falhou,
    aoVirar: () => { mao.soltarRastro(); tela.setState({ fazendo: false }) },
    aoMexer: () => { if (tela.getState().editando) tela.setState({ editando: null }) },
  })
  const grupo = criarGrupoNoMapa(v.pedirQuadro), forma = criarFormaNoMapa({ vista: v, agora: formaEscolhida, temMarca: () => tela.getState().escolhido?.lugar !== undefined, gravar: mexerNoEscolhido })
  const mao = criarMao({
    canvas, vista: v, forma, recado, mundo: () => tela.getState().mundo, opcoes: () => tela.getState().opcoes, ligas: () => ligasDe(cenaAgora()?.ligas), soOlhar: () => tela.getState().verComo,
    aoGesto: (g) => { if (g.tipo === 'lugar') abrirDepois = g.id; useMapStore.getState().gestoNoMundo(g) },
    aoRevelar: (c) => mudar((m) => ({ ...m, conhecido: [...(m.conhecido ?? []), c] })),
    aoPorPeca: (id, x, y) => mudar((m) => ({ ...m, pecas: { ...m.pecas, [id]: { x, y } } })),
    aoEscolher: (q) => palco.escolher(q), aoPegar: pegar, aoEditar: (id) => void editar(id), aoMedir: (x, y) => void medir({ x, y }),
  })
  v.camadas.unshift((g, { um }) => {
    const { escolhido, mundo, verComo } = tela.getState(), l = escolhido?.lugar === undefined || verComo ? undefined : mundo?.lugares.find((q) => q.id === escolhido.lugar), cena = cenaAgora()
    if (!l || !cena) return false
    const r = ESTILOS[cena.estilo].marcos === 'desenho' ? TIPOS_DE_LUGAR[l.tipo].raio : 11 * um
    g.strokeStyle = 'rgba(20,14,8,0.7)'; g.lineWidth = 5 * um; g.beginPath(); g.ellipse(l.x, l.y, r * 0.95, r * 0.42, 0, 0, 6.29); g.stroke(); g.strokeStyle = '#f3ba66'; g.lineWidth = 2.4 * um; g.stroke()
    return false
  })
  v.camadas.push(grupo.camada)

  /* ---- o que está na mão ---- */
  let lida: { de: unknown; mundo: Mundo; gestos: unknown; forma: Forma | null } | null = null
  const lugarEscolhido = (): Lugar | undefined => { const { escolhido, mundo } = tela.getState(); return escolhido?.lugar === undefined ? undefined : mundo?.lugares.find((l) => l.id === escolhido.lugar) }
  /** A forma do que está escolhido. Muda de objeto só quando a escolha, o mundo ou o desenho mudam: o mapa a lê a cada quadro. */
  function formaEscolhida(): Forma | null {
    const { escolhido, mundo, verComo } = tela.getState(), gestos = cenaAgora()?.gestos
    if (!escolhido || !mundo || verComo) return null
    if (lida?.de !== escolhido || lida.mundo !== mundo || lida.gestos !== gestos) { const l = lugarEscolhido(); lida = { de: escolhido, mundo, gestos, forma: escolhido.feito ? formaDe(escolhido.feito, mundo, gestos ?? []) : l ? formaDoLugar(l) : null } }
    return lida.forma
  }
  /** O Atlas não desenha navio nem monstro: lá eles também não se pegam. */
  const ligasNaFolha = (cena: MundoDaCena): ReturnType<typeof ligasDe> => ({ ...ligasDe(cena.ligas), ...(cena.estilo === 'atlas' && { navios: false, monstros: false }) })
  /** O clique de novo no mesmo lugar passa para o que está embaixo. */
  function pegar(x: number, y: number): void {
    const { mundo, escolhido } = tela.getState(), cena = cenaAgora()
    if (!mundo || !cena) return
    const lista = pegarEm(mundo, cena.gestos ?? [], ligasNaFolha(cena), x, y, 1 / v.ver().z), i = escolhido?.feito ? posicaoDoPego(lista, escolhido.feito) : -1, feito = lista[(i + 1) % Math.max(1, lista.length)]
    palco.escolher(feito ? { feito } : null)
  }
  function mexerNoEscolhido(m: Mudanca, juntar?: string): void {
    const { mundo, escolhido } = tela.getState(), cena = cenaAgora(), l = lugarEscolhido(), era = formaEscolhida()
    if (l && m.tipo === 'andou') { mao.largarLugar(l, l.x + m.dx, l.y + m.dy); return }
    const r = mundo && cena && escolhido?.feito ? mexer(cena, mundo, escolhido.feito, m, novoId) : null
    if (!r || !era) return
    if (r.erro !== undefined) { recado(r.erro, true); return }
    // A escolha vai antes: o que era do sorteio virou traço dele, e a cena nova já não tem o de antes.
    tela.setState({ escolhido: r.pego && { feito: r.pego } })
    mudar(() => r.cena, juntar)
    // O traço já mudou na cena. A estrada, a fronteira, o navio e o monstro só mudam com o mundo refeito.
    if (r.pego && ['estrada', 'divisa', 'solto'].includes(r.pego.qual)) forma.prometer(era, m)
  }
  /** O que foi desfeito, apagado ou ficou noutro mundo sai da mão. */
  function conferirAMao(): void { const { escolhido } = tela.getState(); if (escolhido?.feito && !formaEscolhida()) palco.escolher(null) }

  /* ---- a cena e o mapa ---- */
  async function sincronizar(): Promise<void> {
    if (correndo) { denovo = true; return }
    correndo = true
    try { do { denovo = false; await umaVez() } while (denovo && !fechado) } catch (e) { if (!fechado) { falhou(e); tela.setState({ fazendo: false }) } }
    correndo = false
  }
  async function umaVez(): Promise<void> {
    const cena = cenaAgora()
    if (!cena) return
    if (enviado?.cena.semente !== cena.semente || !mesmoChao(enviado.cena, cena)) tela.setState({ fazendo: true })
    await pintores.carregando
    const mundo = await erguer(cena)
    if (fechado) return
    if (tela.getState().mundo !== mundo) { tela.setState({ mundo }); forma.cumprir(); conferirAMao() }
    vestirGrupo()
    if (tela.getState().verComo) await pintarADela(cena)
    else await pintarADele(cena, mundo)
    if (fechado) return
    vestirNevoa()
    const novo = abrirDepois, ehLugar = mundo.lugares.some((l) => l.id === novo)
    // O mundo de antes da cópia ainda pode chegar primeiro: a escolha espera pelo que a tem.
    if (!novo || !(ehLugar || mundo.soltos.some((q) => q.id === novo))) return
    abrirDepois = null
    palco.escolher(ehLugar ? { lugar: novo } : { feito: { qual: 'solto', solto: novo } })
  }
  async function pintarADele(cena: MundoDaCena, mundo: Mundo): Promise<void> {
    const antes = enviado, novo = antes?.mundo !== mundo || antes.papel
    if (!novo && antes.cena.estilo === cena.estilo && antes.cena.ligas === cena.ligas && antes.cena.brasoes === cena.brasoes) { enviado = { mundo, cena, papel: false }; if (!v.esperando()) tela.setState({ fazendo: false }); return }
    if (fotos.de !== cena.brasoes) fotos = { de: cena.brasoes, prontas: await fotosDosBrasoes(cena.brasoes) }
    if (fechado) return
    v.trocarCena({ mundo: novo ? mundo : undefined, estilo: cena.estilo, ligas: ligasDe(cena.ligas), fotos: fotos.prontas, soNomes: novo && antes !== null && !antes.papel && mesmoChao(antes.cena, cena), papel: false })
    enviado = { mundo, cena, papel: false }
  }
  /** Pelo mesmo caminho da tela dela: a folha é cortada, fechada e aberta de novo, e é o que veio nela que se pinta. */
  async function pintarADela(cena: MundoDaCena): Promise<void> {
    const fio = await operarioDaConta().pedir('folha', pedidoDaFolha(cena))
    if (fechado || (dela?.fio === fio && enviado?.papel)) return
    const aberta = await operarioDaConta().pedir('desdobrar', { fio }), prontas = await fotosDosBrasoes(aberta.brasoes)
    if (fechado) return
    dela = { fio, aberta }
    v.trocarCena({ mundo: aberta.mundo, estilo: aberta.estilo, ligas: aberta.ligas, fotos: prontas, soNomes: false, papel: true })
    enviado = { mundo: aberta.mundo, cena, papel: true }
  }
  const beiraDele = (mundo: Mundo, cena: MundoDaCena, conhecido: readonly ConhecidoDoMundo[] | undefined) => beiraDoConhecido(chaoDoGrupo(mundo, { conhecido: conhecido && [...conhecido] }), cena.pele)
  function vestirNevoa(): void {
    const { mundo, verComo, ferramenta } = tela.getState(), cena = cenaAgora()
    if (!mundo || !cena || !(verComo || ferramenta === 'revelar')) { v.trocarNevoa(null); return }
    const conhecido = abrindo ? [...abrindo.antes, { tipo: 'andou' as const, pts: recorteDoCaminho(abrindo.pts, 0, abrindo.feito), raio: abrindo.raio }] : cena.conhecido // as const: o tipo do gesto é literal
    v.trocarNevoa(beiraDele(mundo, cena, conhecido), verComo ? 1 : NEVOA_DO_MESTRE)
  }
  const grupoAgora = (): PontoDoMundo | null => { const { mundo, verComo } = tela.getState(), cena = cenaAgora(); if (verComo) return mundo && cena ? grupoParaEla(mundo, cena) : null; const c = cena?.grupo ?? (mundo ? comecoDoGrupo(mundo) : undefined); return c ? { x: c.x, y: c.y } : null }
  function veiculoAgora(): VeiculoNaTela | null {
    const cena = cenaAgora(), v = cena && veiculoNoMapa(cena)
    if (!cena || !v) return null
    if (tela.getState().verComo) return veiculoParaEles(cena).veiculo ?? null
    const dele = veiculosDeAgora().find((q) => q.ficha === cena.transporte?.ficha)
    return { ...v, aBordo: dele && viajantesDe(dele, useMapStore.getState().map).map(comoPassageiro) }
  }
  const vestirGrupo = (): void => { const { plano } = tela.getState(); grupo.porVeiculo(veiculoAgora()); grupo.porGrupo(grupoAgora()); grupo.porCaminho(plano?.caminhos[plano.modo]?.pts ?? null) }

  /* ---- a viagem e a régua ---- */
  function largarViagem(): void { pedidoDeCaminho += 1; grupo.parar(); abrindo = null; grupo.porRegua(null); tela.setState({ plano: null, passeio: null }); vestirGrupo() }
  /** O caminho sai do trabalhador depois: se ele pediu outro, ou o grupo já andou, a resposta é de antes e não vale. */
  let pedidoDeCaminho = 0
  async function planejar(alvo: PlanoDeViagem['alvo']): Promise<void> {
    const cena = cenaAgora(), a = grupoAgora(), { mundo } = tela.getState()
    if (!cena || !a || !mundo) return
    pedidoDeCaminho += 1
    const meu = pedidoDeCaminho
    try {
      const { achados, porQue } = await operarioDaConta().pedir('caminhos', { receita: receitaDaCena(cena), a, b: alvo, modos: ORDEM_DOS_MODOS }), achado = planoDe(mundo.km, alvo, achados, modo, porQue), plano = achado && comVeiculo(achado)
      if (fechado || meu !== pedidoDeCaminho) return
      if (!plano) { recado('O grupo não tem caminho até lá.', true); return }
      grupo.porRegua(null); tela.setState({ plano }); vestirGrupo()
    } catch (e) { falhou(e) }
  }
  /** O veículo escolhido só vale no jeito dele, e de pé. */
  function comVeiculo({ veiculo: _antes, ...plano }: PlanoDeViagem): PlanoDeViagem {
    const v = veiculosDeAgora().find((q) => q.ficha === veiculo && q.modo === plano.modo && !q.caido)
    return v ? { ...plano, veiculo: { ficha: v.ficha, nome: v.nome, ...(v.peca && { peca: v.peca }) } } : plano
  }
  async function transporteDe({ modo, veiculo: escolhido }: PlanoDeViagem): Promise<Omit<TransporteDoGrupo, 'rumo'> | undefined> {
    const v = escolhido && veiculosDeAgora().find((q) => q.ficha === escolhido.ficha), arte = v && await arteDoVeiculo(v.token)
    return v && arte ? { ...arte, ficha: v.ficha, modo, ...(modo === 'dirigivel' && { voa: true }), ...(escondidoDosJogadores({}, v.token) && { escondido: true }) } : undefined
  }
  /** O passo espera o desenho do veículo: outro clique no meio não conta. */
  let saindo = false
  /** A viagem fica gravada já no começo do passo: quem fecha o programa no meio não perde o dia, e o Ctrl+Z desfaz tudo junto. */
  async function andar(dias?: number): Promise<void> {
    const cena = cenaAgora(), { mundo, plano } = tela.getState()
    if (!cena || !mundo || !plano || saindo || grupo.andando()) return
    saindo = true
    const t = await transporteDe(plano)
    saindo = false
    // No meio do desenho ele pode ter trocado o plano ou a cena: o passo era de antes.
    if (fechado || cenaAgora() !== cena || tela.getState().plano !== plano) return
    const a = andarNoMundo(cena, mundo.km, plano, dias)
    if (!a) return
    const n = a.pts.length, transporte = t && { ...t, rumo: rumoDe(a.pts[n - 2] - a.pts[n - 4], a.pts[n - 1] - a.pts[n - 3]) }
    pedidoDeCaminho += 1
    const passeio = { pts: a.pts, modo: plano.modo, dura: duracaoDoPasseio(a.dias) }, { nome } = plano.alvo
    abrindo = { antes: cena.conhecido ?? [], pts: a.pts, raio: cena.faixa ?? FAIXA_DE_FABRICA, feito: 0 }
    tela.setState({ passeio })
    mudar(() => comTransporte(a.cena, transporte))
    grupo.porVeiculo(veiculoAgora())
    grupo.andar(passeio, (feito) => { if (abrindo) abrindo.feito = feito; vestirNevoa() }, () => {
      abrindo = null
      tela.setState({ passeio: null, plano: a.chegou ? null : a.plano })
      vestirGrupo(); vestirNevoa()
      recado(a.chegou ? `O grupo chegou${nome ? ` a ${nome}` : ''}. ${emDias(a.dias)} de viagem ${plano.veiculo ? `com ${plano.veiculo.nome}` : MODOS[plano.modo].nome.toLowerCase()}.` : `${emDias(a.dias)} de caminho. Faltam ${emDias(a.faltam)}.`)
    })
  }
  let regua: { a: PontoDoMundo; b: PontoDoMundo | null } | null = null
  async function medir(p: PontoDoMundo): Promise<void> {
    const cena = cenaAgora(), { mundo } = tela.getState()
    if (!cena || !mundo) return
    if (!regua || regua.b) { regua = { a: p, b: null }; grupo.porRegua({ ...regua, caminho: null }); recado('Agora clique no outro ponto.'); return }
    const { a } = regua
    regua = { a, b: p }; grupo.porRegua({ a, b: p, caminho: null })
    try {
      const { achados: r } = await operarioDaConta().pedir('caminhos', { receita: receitaDaCena(cena), a, b: p, modos: ORDEM_DOS_MODOS })
      if (fechado) return
      const partes = [`${emKm(Math.hypot(a.x - p.x, a.y - p.y) * mundo.km)} em linha reta`]
      for (const m of ORDEM_DOS_MODOS) { const pts = r[m]; if (pts) partes.push(`${MODOS[m].nome.toLowerCase()} ${emDias(comprimento(pts) * mundo.km / kmPorDia(cena, m))}`) }
      grupo.porRegua({ a, b: p, caminho: r.pe ?? r.navio ?? null })
      recado(`${partes.join(', ')}.${r.pe ? '' : ' Por terra não há caminho.'}`)
    } catch (e) { falhou(e) }
  }

  /* ---- o nome em cima do mapa ---- */
  async function editar(id: string): Promise<void> {
    const { mundo } = tela.getState()
    if (!mundo) return
    const r = (await v.rotulos()).find((q) => q.id === id), p = mundo.pecas.titulo, l = mundo.lugares.find((q) => q.id === id), { mares, serras, regioes, rios } = mundo.geografia
    const nome = id === 'titulo' ? mundo.titulo : id === 'subtitulo' ? mundo.subtitulo : l?.nome ?? mundo.reinos.lista.find((q) => `reino-${q.id}` === id)?.nome ?? [...mares, ...serras, ...regioes, ...rios].find((q) => q.id === id)?.nome
    if (!nome || fechado) return
    const doTitulo = id === 'titulo' ? 20 : DO_TITULO_AO_SUBTITULO
    const c = r ? r.caixas.reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [1e9, 1e9, -1e9, -1e9]) : l ? [l.x - 40, l.y, l.x + 40, l.y + 16] : [p.x, p.y + doTitulo, p.x + p.w, p.y + doTitulo + 30]
    const [x, y] = v.paraTela((c[0] + c[2]) / 2, (c[1] + c[3]) / 2), { L } = v.ver(), b = beirada()
    tela.setState({ editando: { id, nome, x: Math.max(b.esq + 140, Math.min(L - b.dir - 140, x)), y: Math.max(26, y) } })
  }

  const palco: PalcoDoMundo = {
    trocarFerramenta: (id) => {
      const antes = tela.getState().ferramenta
      mao.trocar(id); clearTimeout(relogio)
      tela.setState({ ferramenta: id, recado: null })
      if (id !== 'regua' && antes === 'regua') { regua = null; grupo.porRegua(null) }
      if ((id === 'revelar') !== (antes === 'revelar')) vestirNevoa()
    },
    mudarOpcoes: (o) => { tela.setState((s) => ({ opcoes: { ...s.opcoes, ...o } })); v.pedirQuadro() },
    escolher: (q) => {
      if (!q && !tela.getState().escolhido) return
      tela.setState({ escolhido: q }); useLivroDoMestreStore.getState().abrirPagina(q ? 'ficha' : 'cena'); v.pedirQuadro()
    },
    mexerNoEscolhido, ensaiar: forma.ensaiar, seguir: forma.seguir, onde: (e) => v.paraMundo(e.clientX, e.clientY),
    copiarEscolhido: () => {
      const { mundo, escolhido } = tela.getState(), cena = cenaAgora(), l = lugarEscolhido()
      if (!mundo || !cena) return
      if (l) {
        const id = novoId('lugar'), nova = copiarLugar(cena, mundo, l, id)
        if (!nova) { recado(`Não há terra livre ao lado de ${l.nome}.`, true); return }
        abrirDepois = id; mudar(() => nova)
        return
      }
      const r = escolhido?.feito ? copiar(cena, mundo, escolhido.feito, novoId) : null
      if (!r) return
      if (r.erro !== undefined) { recado(r.erro, true); return }
      // O navio e o monstro copiados só existem no mundo refeito: a escolha espera por ele.
      if (r.pego?.qual === 'solto') abrirDepois = r.pego.solto
      else tela.setState({ escolhido: r.pego && { feito: r.pego } })
      mudar(() => r.cena)
    },
    apagarEscolhido: () => {
      const { mundo, escolhido } = tela.getState(), cena = cenaAgora(), l = lugarEscolhido()
      if (!mundo || !cena) return
      const nova = l ? tirarLugar(cena, mundo, l) : escolhido?.feito ? apagar(cena, mundo, escolhido.feito) : null, nome = l?.nome ?? formaEscolhida()?.nome ?? ''
      if (!nova) return
      palco.escolher(null); mudar(() => nova); recado(`${nome}: saiu do mapa. Ctrl+Z traz de volta.`)
    },
    perguntar: (texto, responder) => { recado(texto); mao.perguntar((x, y) => { const { mundo } = tela.getState(); tela.setState({ recado: null }); responder({ x, y }, mundo?.reinos.de[celula(GROSSA, x, y)] ?? -1) }) },
    planejar, andar: (dias) => void andar(dias).catch(falhou), desistirDaViagem: largarViagem,
    escolherVeiculo: (ficha) => { const { plano } = tela.getState(); veiculo = ficha; if (plano) tela.setState({ plano: comVeiculo(plano) }) },
    trocarModo: (m) => {
      const { plano } = tela.getState()
      modo = m
      if (!plano) return
      // No meio do caminho, o jeito novo sai de onde o grupo está: os outros caminhos foram achados desde a saída, e ele voltaria a ela.
      if (plano.feito > 0) { void planejar(plano.alvo); return }
      tela.setState({ plano: comVeiculo({ ...plano, modo: m }) }); vestirGrupo()
    },
    porGrupo: (p) => { largarViagem(); mudar((c) => ({ ...c, grupo: { x: Math.round(p.x), y: Math.round(p.y) }, conhecido: [...(c.conhecido ?? []), { tipo: 'abriu', pts: [Math.round(p.x), Math.round(p.y)], raio: c.faixa ?? FAIXA_DE_FABRICA }] })) },
    medirDe: (p) => { palco.trocarFerramenta('regua'); regua = null; void medir(p) },
    guardarNome: (nome) => {
      const { editando } = tela.getState(), novo = nome?.trim()
      tela.setState({ editando: null }); canvas.focus({ preventScroll: true })
      if (editando && novo && novo !== editando.nome) mudar((m) => ({ ...m, nomes: { ...m.nomes, [editando.id]: novo } }))
    },
    verComo: (jogadora) => {
      if (jogadora) { palco.trocarFerramenta('mao'); palco.escolher(null) }
      tela.setState({ verComo: jogadora, editando: null, fazendo: true })
      void sincronizar()
    },
    aproximar: (f) => v.aproximar(f), folhaInteira: v.folhaInteira, recado,
    exportar: async () => {
      const cena = v.numeroDaCena(), daCena = cenaAgora(), { mundo, verComo } = tela.getState()
      if (cena === null || v.esperando() || !daCena || !mundo) throw new Error('Espere o mapa terminar de ser pintado e tente de novo.')
      const e = LARGURA_DA_IMAGEM / LARG, altura = Math.round(ALT * e), faltam: [number, number][] = [], partes: ParteDaImagem[] = []
      for (let y = 0; y < altura; y += LADO_DA_PARTE) for (let x = 0; x < LARGURA_DA_IMAGEM; x += LADO_DA_PARTE) faltam.push([x, y])
      const total = faltam.length
      await Promise.all(pintores.lista.map(async (p) => {
        for (let q = faltam.shift(); q; q = faltam.shift()) {
          const [x, y] = q, r = await p.pedir('azulejo', { cena, x: x / e, y: y / e, lado: LADO_DA_PARTE, nivel: nivelPara(1.6), escala: e })
          if (!r) throw new Error('O mapa mudou no meio. Tente de novo.')
          partes.push({ x, y, imagem: r.imagem }); recado(`Pintando a imagem grande: ${Math.round(partes.length / total * 100)}%`)
        }
      }))
      // A imagem de "Ver como a jogadora" sai como a tela dela: sem o papel em branco, sairia com a terra que só tapa o que ela não conhece.
      const pecas = verComo ? await pintores.lista[0].pedir('pecas', { cena, escala: e, noPapel: true }) : undefined
      if (pecas === null) throw new Error('O mapa mudou no meio. Tente de novo.')
      const dela = pecas && { beira: beiraDele(mundo, daCena, daCena.conhecido), pecas: pecas.imagem }
      const png = await operarioDaConta().pedir('juntar', { largura: LARGURA_DA_IMAGEM, altura, partes, dela }, [...partes.map((p) => p.imagem), ...(dela ? [dela.pecas] : [])])
      tela.setState({ recado: null })
      return new Uint8Array(await png.arrayBuffer())
    },
  }

  const parar = useMapStore.subscribe((agora, antes) => {
    const cena = agora.map.mundo, velha = antes.map.mundo
    // A ficha que entrou no mapa ou saiu dele muda quem aparece ao lado do veículo.
    if (cena && agora.map.tokens !== antes.map.tokens) grupo.porVeiculo(veiculoAgora())
    if (cena === velha || !cena) return
    forma.cumprir(); conferirAMao()
    if (velha && velha.semente !== cena.semente) { largarViagem(); palco.escolher(null); v.folhaInteira() }
    // Desfazer no meio do passo: vale o que está gravado, e o grupo volta na hora.
    const { passeio, plano } = tela.getState(), ultimo = cena.conhecido?.at(-1), daViagem = passeio !== null && ultimo?.tipo === 'andou' && ultimo.pts === passeio.pts
    // E o plano parado também larga: o grupo voltou, e o próximo dia sairia de onde ele não está mais.
    if (!daViagem && (passeio || (plano && velha?.grupo !== cena.grupo))) largarViagem()
    void sincronizar()
  })
  const teclas = new Map<string, IdDaFerramenta>(FERRAMENTAS.map((f): [string, IdDaFerramenta] => [f.tecla.toLowerCase(), f.id]))
  tela.setState({ palco, fazendo: true })
  void sincronizar()

  return {
    palco,
    /** `true`: a tecla era daqui, e o editor de mapas não a ouve. */
    tecla: (e, solta) => {
      if (e.key === ' ') { if (e.target !== canvas && e.target !== document.body) return false; mao.comEspaco(!solta); return true }
      if (solta) return false
      const { escolhido, verComo } = tela.getState(), naMao = !verComo && escolhido !== null && escolhido.reino === undefined
      if (e.ctrlKey || e.metaKey) { if (naMao) palco.copiarEscolhido(); return true }
      if (naMao && (e.key === 'Delete' || e.key === 'Backspace')) { palco.apagarEscolhido(); return true }
      const seta = SETAS[e.key], perto = PERTO[e.key]
      if (seta) { if (e.target !== canvas) return false; v.mover(...seta); return true }
      if (perto) { v.aproximar(perto); return true }
      if (e.key === '0') { v.folhaInteira(); return true }
      if (verComo) { if (e.key === 'Escape') palco.verComo(false); return e.key === 'Escape' }
      if (e.key === 'Escape') {
        if (mao.desistir()) { tela.setState({ recado: null }); return true }
        const { plano, passeio, ferramenta } = tela.getState()
        if (plano && !passeio) largarViagem()
        else if (escolhido) palco.escolher(null)
        else if (ferramenta !== 'mao') palco.trocarFerramenta('mao')
        else return false
        return true
      }
      const f = teclas.get(e.key.toLowerCase())
      // Letra sozinha sem dono aqui também para: ela armaria uma ferramenta do editor que não está na tela.
      if (!f) return !e.shiftKey && /^[a-z]$/i.test(e.key)
      if (e.shiftKey) return false
      palco.trocarFerramenta(f)
      return true
    },
    fechar: () => { fechado = true; clearTimeout(relogio); parar(); mao.fechar(); v.fechar(); pintores.fechar(); for (const f of Object.values(fotos.prontas)) f.close(); fecharTelaDoMundo() },
  }
}

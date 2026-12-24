# Contrato de dados do goal de 22/12/2026 (frente 0)

Junta os 11 contratos das frentes (A1, A2, B, D, E1, E2, F1, F2, G, H1, H2) num só. **Se este documento e o contrato de uma frente discordarem, este vence.** O contrato da frente continua valendo para o que não está aqui: o corpo das funções, a tela e o "como construir".

- Base: commit `6d7b45cfc`. Todo número de linha é desse commit; se a linha andou, procure pela vizinha citada. Caminhos a partir de `client/src/`, salvo quando dito.
- Critério de cada item: `docs/planos/goal-2026-12-22.md`.
- **Regras que valem para tudo:**
  1. Campo ausente = como hoje. O mapa antigo abre igual e, sem campo novo, grava igual byte a byte. **Mudou na aparência em 23/12/2026** (pedido do dono: "deixa o ligar visual novo como padrão sempre ativado"): o mapa antigo ganha o visual novo ao entrar na memória (seção 2). A regra de jogo segue igual, e o arquivo só muda quando ele salva.
  2. Um botão só liga o visual novo num mapa antigo (seção 2). Ele não muda regra de jogo. Desde 23/12/2026 ele só aparece com "Visual novo em todos os mapas" desligado.
  3. Mapa com campo novo grava `versaoDoFormato: 8`. Mapa sem campo novo fica no número que já tinha.
  4. Nada secreto no recorte do jogador. Campo de fio nunca vai ao arquivo, campo de arquivo nunca vai ao fio sem estar na seção 4.
  5. A frente 0 deixa módulos vazios que compilam e não mudam nada na tela. Depois, cada frente só enche os módulos dela.
  6. Nenhum arquivo de lógica passa de 1.000 linhas (`node scripts/guarda-do-codigo.cjs`).

Índice: 1 campos novos (a) · 2 o botão e o mapa novo · 3 mensagens (b) · 4 recorte (c) · 5 encaixes na ordem de escrever (d) · 6 ações de store (e) · 7 módulos vazios · 8 arquivo e frente dona (f) · 9 teste da campanha (g) · 10 decisões do Claude (h) · 11 plano de escrita em 4 passos (i) · 12 riscos.

## 1. Campos novos (a)

### 1.1 Tabela geral

Todos opcionais. "Padrão" = o que o mapa novo ganha; "nada" = nasce sem o campo. Tipos exatos nas seções 1.2 a 1.12.

**Mapa: `MapData` (`types/map.ts`)**

| Campo e tipo | Frente | Depois de | Limites | Padrão do mapa novo |
|---|---|---|---|---|
| `sombras?: SombrasDoMapa` | A1 | `manchasDoChao?` (:565) | 1.2 | ligado; pé 0,35 / 0,4; sol `'hora'`, 58 graus, 0,45 / 0,12 / 0,3; fichas ligado 0,35; luzes ligado 0,6 |
| `luzViva?: LuzViva` | A2 | `visaoPorPeriodo?` (:547) | 1.3 | realce 60, brilho 50, janelas 60, anoitecer 6 s, todos ligados |
| `bordas?: BordasDoMapa` | B | `sombras?` | força 0 a 100 | beira 60, parede 50, encontro 60, margem 60, todos ligados |
| `coberturas?: CoberturasDoMapa` | E1 | `rastros?` (:379) | 1.6 | telhado ligado 100; copa ligada 100, clareira 3 |
| `visualDasFichas?: FichasNaCena` | F2 | `conveyors?` (:594) | 1.10 | ligado, latão, grossura 100, sai 40, segunda barra ligada |
| `golpes?: GolpesDaCena` | G | `coberturas?` | tamanho 1, 2 ou 3 | `{ quais: 'todos' }` |
| `movement.terreno?: CustoDoTerreno` | F1 | `MovementRules` (`types/mapa/gradeEMedida.ts:54`) | 1 a 5, passo 0,5; ausente = 2 | `{}` (vazio = ligado) |
| `efeitosNasFichas?: EfeitosNasFichas` | F1 | `movement?` (:235) | só `true` | `{ visao: true, tamanho: true, luz: true }` |
| `fundoDoJogador?: FundoDoJogador` | E2 | `background` (:132) | só `{ ligado: true }` | nada; nasce só no mapa importado (item 27) |
| `bordasVistas?: BlocoDeBordas[]` | B | `bordas?` | **só no recorte** | nunca no arquivo |
| `areasVistas?: readonly AreaVista[]` | G | `golpes?` | **só no recorte** | nunca no arquivo |

**Peças do mapa**

| Campo e tipo | Frente | Arquivo e lugar | Limites |
|---|---|---|---|
| `Token.movimento?: MovimentoDaFicha` | F1 | `types/mapa/fichas.ts`, depois de `fotoDaForma?` (:480) | altura 0,5 a 20, passo 0,5 |
| `Token.moldura?: MolduraDaFicha` | F2 | idem | 8 ids ou `'nenhuma'` |
| `Token.areas?: readonly AreaPresa[]` | G | idem, depois de `aura?` (:456) | 3 por ficha, 1 a 10 casas |
| `Token.molduraNaTela?: MolduraNaTela`, `Token.segundaBarra?: SegundaBarraNaTela` | F2 | idem | **só no recorte** |
| `CondicaoPropria.naFicha?: EfeitoNaFicha` | F1 | `types/mapa/fichas.ts:129` | visão 0,5 a 20, tamanho 0,25 a 4 |
| `Prop.alturaDaSombra?: number` | A1 | `types/mapa/objetos.ts`, depois de `som?` (:412) | 0 a 8 casas, passo 0,05; 0 = sem sombra |
| `Prop.video?: VideoDoObjeto` | E2 | idem, na linha seguinte | opacidade 0,1 a 1; pausa 0 a 86400 s |
| `Prop.emCima?: true`, `Prop.desgaste?: DesgasteDoObjeto` | D | idem, depois de `mobiliaTresQuartos` (:358) | |
| `Wall.alturaDaSombra?: number` | A1 | `types/mapa/paredes.ts`, depois de `planta?` (:237) | como a do objeto |
| `Wall.janelaDePerto?: number` | A2 | idem, depois de `janela?` (:181) | 0,5 a 30 casas, passo 0,5; só em janela sem porta |
| `Carimbo.alturaDaSombra?: number`, `Carimbo.copa?: boolean` | A1, E1 | `types/mapa/texturasECarimbos.ts`, depois de `giroLivre?` (:95) | |
| `Light.forma?: FormaDaLuz` | A2 | `types/mapa/luzes.ts`, depois de `ritmo?` (:82) | 1.3 |
| `Region.custoDeAndar?: number` | F1 | `types/mapa/regioesEAreas.ts`, depois de `agua?` | 1,5 a 5, passo 0,5 |
| `Region.estadoDoInterior?: EstadoDoInterior` | D | idem, depois de `planta` (:195) | 1.5 |
| `RoomMeta.tetoAberto?: true` | E1 | `types/mapa/salas.ts` | **só no recorte** |

**Aventura e app**

| Campo e tipo | Frente | Arquivo e lugar | Padrão |
|---|---|---|---|
| `Adventure.nevoaDoGrupo?: NevoaDoGrupo` | E1 | `lib/adventure.ts:139`, leitura :355 e :384 | nada, até em aventura nova |
| `Adventure.baralhos?: Baralho[]` | H2 | :75, leitura ~:392 | nada |
| `Adventure.barra?: CasaDaBarra[]` | H2 | :173, leitura ~:392 | nada |
| `Adventure.mesa.cartas?: MesaDeCartas[]` | H2 | `lib/mesaNoArquivo.ts:28-51` | nada |
| `Adventure.mesa.explorado.grupo?: SavedGroupFog` | E1 | `lib/savedTable.ts:157` | nada |
| `Adventure.agenda.calendario?: CalendarioDaCampanha` | H2 | `lib/agendaDaCampanha.ts` | nada; o botão da seção 2 põe o de fábrica |
| `Adventure.agenda.agora.minuto?: number` | H2 | idem | 0 a 1439 |
| `Adventure.arranjos[].acabamento` | D | `regras/interior/meusArranjos.ts` | `ACABAMENTO_PADRAO` |
| `Documento.pdf?: PdfDoDocumento` | H2 | `documentos/tipos.ts` | nada; índice só vai à versão 4 quando há PDF |
| `ChatEntry.npc?: string` | H1 | `net/protocolo/mensagensDoMestre.ts:613` | nada |
| Conjuntos salvos | D | `conjuntos/conjuntos.json` do app (arquivo novo) | lista vazia |
| Mecânica da habilidade, versão 17 | G | `lib/batalha/mecanica/doModelo/tipos.ts` | nada |

`ADVENTURE_VERSION` (1) e a versão do `rpg.json` (1) não mudam: aditivo, como os campos de antes. A `agenda` tem dois pontos que hoje perdem campo novo, `levarAgendaA` (:174) e `lerAgenda` (:212): os dois levam `calendario` e `minuto` já no passo 1.

**Preferência do aparelho (`localStorage`)**: `lb-puxar-tela` (H1), `lb-vida-na-ficha` (F2, ausente = ligado), `lb-barra-do-mestre` `{ ligada, travada, pagina }` (H2, ausente = desligada). Torto = o padrão.

### 1.2 `types/mapa/sombras.ts` (novo, A1)

```ts
export const MODOS_DO_SOL = ['hora', 'fixo', 'nenhum'] as const
export type ModoDoSol = (typeof MODOS_DO_SOL)[number]

/** As sombras novas da cena. Ausente = as de antes, iguais. */
export interface SombrasDoMapa {
  /** false guarda os números e volta ao desenho de antes. */
  ligado: boolean
  /** A faixa escura no pé da parede e do móvel. Largura em casas, 0 a 1,2; força 0 a 1. */
  pe: { largura: number; forca: number }
  sol: {
    modo: ModoDoSol
    /** Para onde a sombra cai, em graus inteiros (0 = direita, 90 = baixo). No modo 'hora', é a das 9h. */
    direcao: number
    /** Casas de sombra por casa de altura, 0 a 2. */
    comprimento: number
    /** Borda macia, em casas, 0 a 1. */
    desfoque: number
    forca: number
  }
  fichas: { ligado: boolean; forca: number }
  /** A sombra que a tocha projeta (item 5). */
  luzes: { ligado: boolean; forca: number }
}
export type MudancaDasSombras = Partial<Pick<SombrasDoMapa, 'ligado'>> & {
  readonly [G in 'pe' | 'sol' | 'fichas' | 'luzes']?: Partial<SombrasDoMapa[G]>
}
```

Leitura em `regras/sombra/leitura.ts` (corpo de verdade já no passo 1): `SOMBRAS_PADRAO`, `FAIXAS_DA_SOMBRA`, `lerSombras(valor: unknown): SombrasDoMapa | null`, `sombrasDoArquivo(valor: unknown): Pick<MapData, 'sombras'>`, `lerAlturaDaSombra<T extends { alturaDaSombra?: number }>(peca: T): T`, `alturaLida(valor: unknown): { alturaDaSombra?: number }`, `comMudancaNasSombras(antes: SombrasDoMapa | undefined, mudanca: MudancaDasSombras): SombrasDoMapa`, `comSombrasNovas(map: MapData): MapData`.
**Corrigido no passo 1:** as frações das sombras andam de 0,01 em 0,01 (com 0,05 o desfoque padrão 0,12 voltaria do arquivo como 0,10); só a `alturaDaSombra` das peças anda de 0,05 em 0,05.

- `ligado` que não é booleano = `false`. Número torto = o padrão; fora da faixa = o limite. `direcao` por resto, 0 a 359. Altura 0 é valor válido: comparar com `undefined`.
- **Não usar `limitarNaFaixa` nas frações**: ela arredonda para inteiro (`regras/faixa.ts`), e 0,35 viraria 0. Usar `limitarComPasso` (1.13).

### 1.3 `types/mapa/luzViva.ts` (novo, A2)

```ts
import type { EfeitoComValor } from './pocas'

/** Parte ausente = desligada, como antes do campo. */
export interface LuzViva {
  /** Perto da chama a madeira e a pedra ganham cor. %, 0 a 100. */
  realce?: EfeitoComValor
  /** O brilho macio em volta de cada chama. %, 0 a 100. */
  brilho?: EfeitoComValor
  /** O claro da janela no chão, conforme o sol. %, 0 a 100. */
  janelas?: EfeitoComValor
  /** Trocar Dia/Tarde/Noite passa aos poucos. Segundos, 1 a 20. */
  anoitecer?: EfeitoComValor
}
/** Campo ausente = a luz redonda de sempre. Objeto vazio não é gravado. */
export interface FormaDaLuz {
  /** Raio claro, em % de `Light.radius` (5 a 100); dali até o raio a luz é fraca. */
  claro?: number
  /** Abertura do cone em graus (10 a 350). Ausente = círculo. */
  cone?: number
  /** Para onde o meio do cone aponta, 0 = leste, sentido horário da tela (0 a 359). Só com `cone`. */
  giro?: number
}
```

Leitura em `lib/luzViva.ts` (corpo de verdade já no passo 1): `LIMITES_DA_LUZ_VIVA`, `LUZ_VIVA_PADRAO`, `lerLuzViva(valor: unknown): LuzViva | undefined`, `luzVivaDoArquivo(valor: unknown): Pick<MapData, 'luzViva'>`, `forcaDaLuzViva(luzViva: LuzViva | undefined, parte: 'realce' | 'brilho' | 'janelas'): number` (0 a 1), `duracaoDoAnoitecerMs(luzViva: LuzViva | undefined): number`, `comLuzViva(map: MapData, parte: Partial<LuzViva>): MapData`, `comLuzVivaPadrao(map: MapData): MapData`, `lerFormaDaLuz(valor: unknown): FormaDaLuz | undefined`, `comFormaOuNada(valor: unknown): { forma?: FormaDaLuz }`, `chaveDaForma(forma: FormaDaLuz | undefined): string`, `JANELA_DE_PERTO = { minimo: 0.5, maximo: 30, passo: 0.5, padrao: 3 }`, `lerJanelaDePerto(valor: unknown): number | undefined`, `janelaDePertoDoArquivo(wall: Wall): Wall` (fora de janela sem porta o campo sai).

`lib/ritmoDaLuz.ts` ganha já no passo 1 `ehAnimacaoNova(ritmo: RitmoDaLuz | undefined): boolean` = tipo fora de `'crepita' | 'pulsa' | 'sirene' | 'falha'`. A união `TipoDeRitmoDaLuz` **não** muda na frente 0: quem acrescenta os 13 tipos (`vela`, `tocha`, `brasa`, `respira`, `coracao`, `relampago`, `neon`, `giratoria`, `ondas`, `redemoinho`, `arcoiris`, `fantasma`, `musica`) é a A2, junto do desenho deles.

### 1.4 `types/mapa/bordas.ts` (novo, B)

```ts
import type { EfeitoComValor } from './pocas'

export type EscolhaDaBorda = 'quebrada' | 'reta'
/** Item 6. `valor` = força, 0 a 100. Nos interruptores só `false` é gravado; ausente = nasce. */
export interface BeiraViva extends EfeitoComValor { capim?: false; pedras?: false; folhas?: false }
/** Item 7. `fora` = mato; `dentro` = sujeira e entulho; `teias` = os cantos de dentro. */
export interface PeDaParede extends EfeitoComValor { fora?: false; dentro?: false; teias?: false }
/** Item 8. `faixa` = a terra no meio. `texturas`: só as que o mestre mudou, até 200. */
export interface EncontroDeChaos extends EfeitoComValor { faixa?: false; texturas?: Record<string, EscolhaDaBorda> }
/** Item 9. */
export interface MargemDaAgua extends EfeitoComValor { pedras?: false }
export interface BordasDoMapa {
  /** O sorteio das peças, inteiro de 0 a 2147483647. Ausente = sai do id do mapa. Só do mestre. */
  semente?: number
  beira?: BeiraViva
  parede?: PeDaParede
  encontro?: EncontroDeChaos
  margem?: MargemDaAgua
}
/** SÓ NO RECORTE: as peças de um bloco de 8 x 8 casas. `id` = '<coluna>,<linha>'; `p` = 5 bytes por peça, base64. */
export interface BlocoDeBordas { id: string; p: string }
```

`regras/bordas/limites.ts` (já completo no passo 1): `FORCA_DAS_BORDAS: Faixa` 0..100 (60), `SEMENTE_MAXIMA`, `TETO_DE_TEXTURAS_COM_BORDA` 200, `bordasNovas(): BordasDoMapa` (60/50/60/60), `forcaDaParte(parte): number`, `comBordasNovas(map: MapData): MapData`. Leitor `lib/doMapFile/bordasDoArquivo.ts`: `lerBordas(valor: unknown): BordasDoMapa | undefined`, `bordasDoArquivo(valor: unknown): Pick<MapData, 'bordas'>`. Textura se consulta por `Object.hasOwn(texturas, id)`. **Corrigido no passo 1:** `lib/nevoa/bordasParaJogador.ts` e a linha dele em `lib/nevoa/faseDoPacote.ts` já entraram com o campo, porque sem eles a semente iria no recorte até o passo 2.

### 1.5 Interior (D): `types/mapa/objetos.ts` e `types/mapa/regioesEAreas.ts`

```ts
// objetos.ts, antes de `Prop`
export type DesgasteDoObjeto = 'velho' | 'queimado'
// regioesEAreas.ts
export type NomeDoEstado = 'abandonada' | 'saqueada' | 'queimada'
export interface EstadoDoInterior {
  estado: NomeDoEstado
  /** %, 10 a 100; torto = 60. */
  forca: number
  /** A semente da vez, inteiro de 1 para cima. */
  vez: number
  sujeira?: false
  sumir?: false
  /** As peças mudadas, como eram antes. Até 200. */
  mexidas: Prop[]
  /** As peças tiradas do mapa, inteiras. Até 200. */
  tiradas: Prop[]
  /** O que o estado pôs, para tirar na volta. Até 300. */
  postas: { kind: 'prop' | 'carimbo'; id: string }[]
}
```

Leitor `lib/doMapFile/estadoDoInterior.ts`: `salaComEstadoDoArquivo(sala: Region, lerObjeto: (bruto: Prop) => Prop): Region`. `mexidas` e `tiradas` passam pela mesma cadeia dos objetos do mapa, por isso a função vem por parâmetro.

`regras/interior/meusArranjos.ts` (vai na aventura, em `Adventure.arranjos`):

```ts
export interface AjustesDoAcabamento {
  readonly emCima: boolean
  /** 1 a 6. */
  readonly emCimaQuantos: number
  readonly encher: boolean
  /** %, 50 a 150. */
  readonly encherPorCento: number
}
export const ACABAMENTO_PADRAO: AjustesDoAcabamento = { emCima: true, emCimaQuantos: 3, encher: true, encherPorCento: 100 }
// AjustesDoArranjo ganha `readonly acabamento: AjustesDoAcabamento`; ausente num arranjo antigo = o padrão
```

`conjuntos/conjuntosSalvos.ts` (arquivo do app, `conjuntos/conjuntos.json`):

```ts
export type PecaDoConjunto =
  | { tipo: 'objeto'; dx: number; dy: number; largura: number; altura: number; visual: VisualDoObjeto }
  | { tipo: 'carimbo'; dx: number; dy: number; tamanho: number; visual: VisualDoCarimbo }
/** Lista branca: só como a peça é. Item, conteúdo, automação, segredo, link e imagem do disco nunca entram. */
export type VisualDoObjeto = Pick<Prop, 'mobilia' | 'mobiliaPreenchido' | 'mobiliaCor' | 'mobiliaCorDaLinha' | 'mobiliaVista' | 'mobiliaCurva' | 'mobiliaForma' | 'mobiliaVersao' | 'mobiliaCorDoTravesseiro' | 'mobiliaCorDoCobertor' | 'mobiliaDesenho' | 'mobiliaTresQuartos' | 'emCima' | 'desgaste' | 'rotation' | 'alturaDaSombra'>
export type VisualDoCarimbo = Pick<Carimbo, 'tipo' | 'giro' | 'barra' | 'tapaVisao' | 'alturaDaSombra' | 'copa'>
export interface ConjuntoSalvo { id: string; nome: string; criadoEm: string; largura: number; altura: number; pecas: PecaDoConjunto[] }
export const TETO_DE_CONJUNTOS = 200
export const TETO_DE_PECAS_DO_CONJUNTO = 150
```

### 1.6 `types/mapa/coberturas.ts` (novo, E1)

```ts
export interface CoberturasDoMapa {
  /** O telhado abre só no que a ficha enxerga. Ausente ou desligado = abre a casa inteira, como antes. `forca` em %, 20 a 100. */
  telhado?: { ligado: boolean; forca: number }
  /** A copa cobre o que está embaixo e abre em volta da ficha. Ausente ou desligada = árvore no chão. `forca` em %, 30 a 100; `clareira` em casas, 1 a 8. */
  copa?: { ligada: boolean; forca: number; clareira: number }
}
```

`regras/coberturas.ts` (já completo no passo 1): `FORCA_DO_TELHADO`, `FORCA_DA_COPA`, `CLAREIRA_DA_COPA`, `COBERTURAS_DO_MAPA_NOVO`, `lerCoberturas(valor: unknown): CoberturasDoMapa | undefined`, `comCoberturasNovas(map: MapData): MapData`, `MudancaDasCoberturas`, `comMudancaNasCoberturas(antes, mudanca): CoberturasDoMapa`, `sobraDoTeto(points, visao): number`, `SOBRA_MINIMA_DO_TETO = 0.04`. Leitor: `lib/doMapFile/coberturasDoArquivo.ts` → `coberturasDoArquivo(valor: unknown): Pick<MapData, 'coberturas'>`.

Só no recorte, em `types/mapa/salas.ts` (`RoomMeta`): `tetoAberto?: true` = a Sala tem telhado e ele está aberto para esta pessoa.

### 1.7 Névoa do grupo (E1): `regras/nevoaDoGrupo.ts` e `lib/savedTable.ts`

```ts
// regras/nevoaDoGrupo.ts
export interface NevoaDoGrupo { quemFaltouRecebe: true }
export function lerNevoaDoGrupo(valor: unknown): NevoaDoGrupo | undefined
export type AlvoDaNevoa = 'todos' | { readonly playerId: string }
export type EscopoDaNevoa = 'cena' | 'tudo'
export interface ResultadoDoReinicio { readonly jogadores: number; readonly plantaConhecida: boolean }
export const AUSENCIA_QUE_CONTA_MS = 10 * 60_000
export function faltouNaCena(saiuEm: number | null, mexidaEm: number, agora: number): boolean
// lib/savedTable.ts: SavedExploration ganha `grupo?: SavedGroupFog` (SAVED_EXPLORATION_VERSION não muda)
export interface SavedGroupScene {
  mapId: string
  piso: number
  width: number; height: number; grid: number
  explored: ExploredWire
  /** Quando o grupo abriu algo novo aqui pela última vez (ms). */
  mexidaEm: number
  secretas?: SavedSecretRoom[]
}
export interface SavedGroupFog { cenas: SavedGroupScene[]; saidas: { name: string; em: number }[] }
export const MAX_CENAS_DO_GRUPO = 32
export function parseGroupFog(raw: unknown): SavedGroupFog | undefined
```

O `explored` dos assentos **nunca** serve de semente do grupo: ele contém "Revelar planta" e entregaria o que ninguém viu.

### 1.8 Vídeo e fundo (E2): `types/mapa/video.ts` e `types/mapa/fundo.ts` (novos)

```ts
/** Sempre mudo e em repetição: isso não é gravado, é regra. */
export interface VideoDoObjeto {
  /** `midia:<sha256>.<mp4|webm>`. */
  midia: string
  /** Parado neste segundo do vídeo (0 a 86400). Ausente = tocando. */
  pausadoEm?: number
  /** 0,1 a 1. Ausente = 1. */
  opacidade?: number
}
/** Ausente = só o mestre vê a imagem de fundo, como antes. */
export interface FundoDoJogador { ligado: true }
```

### 1.9 `types/mapa/movimento.ts` (novo, F1)

```ts
import type { LuzDoItem } from './itens'

/** 'andar' é o ausente: nunca se grava. */
export type JeitoDeAndar = 'andar' | 'nadar' | 'voar' | 'escalar'
export type JeitoEspecial = Exclude<JeitoDeAndar, 'andar'>
export interface MovimentoDaFicha {
  jeito?: JeitoEspecial
  /** Casas acima do chão, 0,5 a 20, passo 0,5. Ausente = no chão. Voar sem altura gravada = 1. */
  altura?: number
  /** Os jeitos que a dona pode ligar pela tela dela. Nunca vai aos colegas. */
  doDono?: readonly JeitoEspecial[]
}
/** O objeto presente = ligado, até vazio (`{}`). Cada número: casas de custo por casa andada, 1 a 5, passo 0,5; ausente = 2. */
export interface CustoDoTerreno { agua?: number; foraDaAgua?: number; escalar?: number }
/** O que as condições podem mudar nesta cena. Chave ausente = não muda. */
export interface EfeitosNasFichas { visao?: true; tamanho?: true; luz?: true }
/** O que UMA condição faz na ficha enquanto dura. */
export interface EfeitoNaFicha {
  /** Vê no máximo até aqui, em casas, 0,5 a 20, passo 0,5. */
  visao?: number
  /** Multiplica o tamanho, 0,25 a 4. */
  tamanho?: number
  luz?: LuzDoItem
}
```

Leitura em `regras/movimento/leitura.ts` (corpo de verdade já no passo 1): `noPassoDeMeia(valor: unknown, faixa: Faixa): number | null`, `FAIXA_DO_CUSTO` (1 a 5), `FAIXA_DO_CUSTO_DA_AREA` (1,5 a 5), `FAIXA_DA_ALTURA` (0,5 a 20), `CUSTO_PADRAO` (2, 2, 2), `lerMovimentoDaFicha(valor: unknown): MovimentoDaFicha | undefined`, `lerCustoDoTerreno(valor: unknown): CustoDoTerreno | undefined`, `lerEfeitosNasFichas(valor: unknown): EfeitosNasFichas | undefined`, `fichaComMovimentoDoArquivo(ficha: Token): Token`, `areaComCustoDoArquivo(area: Region): Region`, `efeitosNasFichasDoArquivo(valor: unknown): Pick<MapData, 'efeitosNasFichas'>`, `usaMovimentoNovo(map): boolean`. A da condição mora em `lib/condicoes/efeitosNaFicha.ts`: `lerEfeitoNaFicha(valor: unknown): EfeitoNaFicha | undefined`.

- `lib/movementRules.ts:52-60` devolve `undefined` quando nenhuma regra está ligada: `terreno` presente (mesmo vazio) conta como ligada.
- `leitura.ts` não importa `lib/movementRules.ts` (é ele que a chama).

### 1.10 `types/mapa/visualDasFichas.ts` (novo, F2)

```ts
import type { TomDoRecurso } from '../../lib/sistemaDeRpg'
import type { TokenHealth } from './fichas'

/** Id não muda depois de publicado. */
export type IdDaMoldura = 'latao' | 'ferro' | 'ouro' | 'madeira' | 'osso' | 'corda' | 'pedra' | 'rubi'
export interface SegundaBarraDaCena {
  ligada: boolean
  /** Id do recurso do sistema, 1 a 40 letras. Ausente ou desconhecido = a energia com máximo. */
  recurso?: string
  /** Só o mestre vê; nada vai ao jogador. */
  soMestre?: true
}
export interface FichasNaCena {
  /** Desligado = o desenho de antes, com os ajustes guardados. */
  ligado: boolean
  /** Ausente = o aro liso de antes. */
  moldura?: IdDaMoldura
  /** %, 60 a 160. Ausente = 100. */
  grossura?: number
  /** Quanto o personagem sai do anel, %, 0 a 100. Ausente = 0. Só em arte de fundo transparente. */
  sai?: number
  segundaBarra?: SegundaBarraDaCena
}
/** A escolha DESTA ficha, do mestre. Nunca vai pela rede. */
export interface MolduraDaFicha { id: IdDaMoldura | 'nenhuma'; sai?: false }
/** Campo de FIO: a moldura já resolvida pelo mestre. */
export interface MolduraNaTela { id: IdDaMoldura; grossura: number; sai: number }
/** Campo de FIO: só a proporção em centésimos e o tom. */
export interface SegundaBarraNaTela { proporcao: TokenHealth; tom: TomDoRecurso }
```

Leitura em `lib/molduras.ts` (`GROSSURA_DA_MOLDURA`, `SAIDA_DO_ANEL`, `MOLDURAS`, `ehMoldura`, `lerMoldura`, `lerMolduraNaTela`, `fichaComMolduraDoArquivo`, `mapaComMoldura`, `molduraDaFicha(cena, token)`, `molduraDaCena(cena)`, `mesmaMoldura`), `lib/doMapFile/visualDasFichasDoArquivo.ts` (`lerVisualDasFichas(bruto: unknown): FichasNaCena | undefined`, `visualDasFichasDoArquivo(bruto: unknown): Pick<MapData, 'visualDasFichas'>`) e `lib/visualDasFichas.ts` (`visualNovoDasFichas(): FichasNaCena`, `comVisualNovoDasFichas(map: MapData): MapData`). `sai: 0` e `grossura: 100` ficam como vieram, sem normalizar.

### 1.11 Golpes e áreas (G): `regras/areaADedo.ts`, `regras/visualDoGolpe.ts`, `types/mapa/areaPresa.ts` (novos)

```ts
// regras/areaADedo.ts
/** Contada da borda da ficha como se ela olhasse para o norte. `frente` > 0 à frente; `lado` > 0 à direita. */
export interface CasaADedo { frente: number; lado: number }
/** Resultado = (forma menos `furos`) mais `mais`; o furo vence. */
export interface AreaADedo { mais?: readonly CasaADedo[]; furos?: readonly CasaADedo[]; /** Só as casas de `mais` valem. */ so?: true }
export const CASAS_A_DEDO_MAX = 64     // por lista
export const DISTANCIA_A_DEDO_MAX = 20 // |frente| e |lado|
export function lerAreaADedo(valor: unknown): AreaADedo | undefined
// `FormaDaArea`, `FormaDoAlcance` e `FormaDoAlvo` ganham `& { aDedo?: AreaADedo }`

// regras/visualDoGolpe.ts
export type TipoDoVisual = 'nenhum' | 'flecha' | 'bala' | 'bolaDeFogo' | 'raio' | 'corte'
export type VelocidadeDoVisual = 'lenta' | 'normal' | 'rapida'
/** Na mecânica da habilidade. Só aparência. */
export interface VisualDoGolpe { tipo: TipoDoVisual; cor?: string; tamanho?: 1 | 2 | 3; velocidade?: VelocidadeDoVisual }
/** No mapa. */
export interface GolpesDaCena { quais: 'todos' | 'nenhum'; /** Ausente = 2. */ tamanho?: 1 | 2 | 3 }
/** No fio, sem padrão a resolver. */
export interface VisualNaTela { tipo: Exclude<TipoDoVisual, 'nenhum'>; cor: string; tamanho: 1 | 2 | 3; velocidade: VelocidadeDoVisual; emCadeia?: true }
export function lerGolpesDaCena(valor: unknown): GolpesDaCena | undefined
export function comGolpesNovos(map: MapData): MapData // ausente = { quais: 'todos' }
export function lerVisualNaTela(valor: unknown): VisualNaTela | undefined

// types/mapa/areaPresa.ts
export interface AreaPresa extends PlayerSecret {
  id: string
  /** Só o mestre lê, até 40 letras. */
  nome: string
  /** '#rrggbb'. */
  cor: string
  /** 0,1 a 1, passo 0,05. */
  forca: number
  /** Raio, frente, linha (sem diagonal), cruz ou leque, 1 a 10 casas, com `aDedo`. */
  forma: FormaDaArea
  gira?: true
  paredes?: true
  desligada?: true
  /** A pergunta ao mestre quando uma ficha de jogador entra. */
  aoEntrar?: RespostaProntaDoGas
}
/** SÓ NO RECORTE: casas e cor, mais nada. `id` = 'area-0', 'area-1'...; `faixas` = [linha, coluna inicial, coluna final]. */
export interface AreaVista { id: string; cor: string; forca: number; faixas: readonly (readonly [number, number, number])[] }
```

Na mecânica (`rpg.json`, `VERSAO_DA_MECANICA` 16 → 17, leitura estrita): `forma.aDedo`, `alvo.poupa?: number` (1 a 20), `zona.gira?: true` (só com `presa: 'quemUsa'`), `zona.paredes?: true`, `visual?: VisualDoGolpe`. Leitor do mapa: `lib/doMapFile/areasDoArquivo.ts` → `fichaComAreasDoArquivo(token: Token): Token` e `golpesDoArquivo(valor: unknown): Pick<MapData, 'golpes'>`. `AREAS_PRESAS_MAX = 3`, `CASAS_DA_AREA_PRESA_MAX = 10`, `NOME_DA_AREA_MAX = 40`.

### 1.12 Mesa e conversa (H1) e campanha (H2)

```ts
// lib/dice.ts (H1)
export interface TermoDeDados { count: number; sides: DiceSides; menos?: true }
// DiceRequest ganha `mais?: TermoDeDados[]` (até 5; a soma de todos os dados respeita DICE_COUNT_MAX = 20); DICE_FORMULA_MAX = 60
// DiceRollEntry ganha `soMestre?: true`
// ChatEntry (net/protocolo/mensagensDoMestre.ts) ganha `npc?: string`: só vale com `fromMaster: true`, limite de `isRoomName`
export interface PreferenciaDaPuxada { aproximar: boolean; casas: number } // localStorage `lb-puxar-tela`; ausente = { false, 16 }; casas 6 a 60

// documentos/tipos.ts (H2)
export interface PdfDoDocumento {
  /** `<sha256>.pdf`, dentro de `documentos/pdf/` do app. */
  arquivo: string
  /** Só para o mestre, até 120 letras. */
  nome: string
  /** 1 a 2000. */
  paginas: number
  /** Nome dado a uma página, até 200 entradas de 80 letras. */
  marcadores?: Readonly<Record<string, string>>
}

// lib/cartas/tipos.ts (H2)
export type NaipeDeCarta = 'copas' | 'ouros' | 'espadas' | 'paus'
export type FiguraDaCarta = { tipo: 'naipe'; naipe: NaipeDeCarta; valor: string } | { tipo: 'curinga' } | { tipo: 'imagem'; imagem: string } | { tipo: 'texto'; texto: string }
export interface CartaDoBaralho { id: string; nome: string; figura: FiguraDaCarta; /** 1 a 20. */ copias?: number }
export interface Baralho { id: string; nome: string; /** `#rrggbb` ou `midia:<id>`. */ verso: string; cartas: CartaDoBaralho[] }
export interface RegrasDasCartas { jogadorCompra: boolean; jogadorJoga: boolean; jogadorDescarta: boolean; jogadorPassa: boolean; mostraQuantas: boolean; reembaralhaSozinho: boolean; /** 0 = sem teto; senão 1 a 60. */ maximoNaMao: number }
/** `n` = número de sorteio NOVO sempre que a carta volta a ficar escondida. */
export interface CartaEmJogo { n: string; carta: string }
export interface CartaNaMesa extends CartaEmJogo { aberta: boolean; de: string | null }
export interface MaoDeCartas { dono: string; nome: string; cartas: CartaEmJogo[] }
export interface MesaDeCartas { id: string; baralhoId: string; nome: string; aberta: boolean; monte: CartaEmJogo[]; maos: MaoDeCartas[]; maoDoMestre: CartaEmJogo[]; mesa: CartaNaMesa[]; descarte: CartaEmJogo[]; regras: RegrasDasCartas }

// regras/calendario/tipos.ts (H2)
export interface MesDoCalendario { nome: string; dias: number }
export interface LuaDoCalendario { id: string; nome: string; ciclo: number; deslocamento: number; cor: string }
export interface EstacaoDoCalendario { nome: string; mes: number; dia: number; cor: string; /** Minutos do dia. */ nascer: number; por: number }
export interface CalendarioDaCampanha {
  meses: MesDoCalendario[]
  semana: string[]
  luas: LuaDoCalendario[]
  estacoes: EstacaoDoCalendario[]
  inicio: { ano: number; mes: number; dia: number; semana: number }
  /** Até 24 letras. */
  sufixoDoAno?: string
  /** A hora manda na luz e no sol. Ausente = não manda. */
  mudaALuz?: true
  /** 0 a 1. Ausente = 0,5. */
  forcaDaLua?: number
  /** Ausente = só o mestre lê a data. */
  dataParaTodos?: true
  horaParaTodos?: true
}
/** O céu de uma cena. `hora` = hora SOLAR: 6 = nascer, 12 = meio do dia, 18 = pôr. */
export interface CeuDaHora { hora: number; pesos: { dia: number; tarde: number; noite: number }; lua: number }

// lib/barraDoMestre/tipos.ts (H2)
export type AcaoDaBarra =
  | { tipo: 'som'; somId: string } | { tipo: 'cena'; cenaId: string } | { tipo: 'personagem'; personagemId: string }
  | { tipo: 'peca'; cenaId: string; peca: 'ficha' | 'objeto' | 'pino'; id: string }
  | { tipo: 'automacao'; cenaId: string; onde: 'objeto' | 'pino'; id: string }
  | { tipo: 'rolagem'; formula: string; escondida?: true }
/** `pagina` 0 a 4, `casa` 0 a 9. Só as ocupadas são gravadas. */
export interface CasaDaBarra { pagina: number; casa: number; nome: string; acao: AcaoDaBarra }
```

Leitores tolerantes (entrada torta sai sozinha, nunca derruba a aventura): `lerPdfDoDocumento(valor: unknown): PdfDoDocumento | null` (`documentos/leitor.ts`), `lerBaralhos(valor: unknown): Baralho[] | undefined` e `lerMesasDeCartas(valor: unknown): MesaDeCartas[] | null` (`lib/cartas/leitor.ts`), `lerCalendario(valor: unknown): CalendarioDaCampanha | undefined` (`regras/calendario/leitor.ts`), `lerBarra(valor: unknown): CasaDaBarra[] | undefined` (`lib/barraDoMestre/leitor.ts`).
Tetos: 24 baralhos, 200 cartas diferentes e 400 no total por baralho, 4 mesas, 16 mãos; 1 a 24 meses de 1 a 60 dias, até 14 dias de semana, 4 luas (ciclo 2 a 400), 8 estações, ano 0 a 99999, nascer 120 a 720, pôr 780 a 1380; nomes 40 (baralho e carta 60, texto da carta 240).

### 1.13 Regras de leitura

`regras/faixa.ts` ganha, da frente 0:

```ts
/** Como `limitarNaFaixa`, em passos: 0,05 para fração, 0,5 para meia casa. Torto = o padrão da faixa. Sem sobra de ponto flutuante (0,35 sai 0,35). */
export function limitarComPasso(valor: number, faixa: Faixa, passo: number): number
```

Conferido no código: `limitarNaFaixa` **arredonda para inteiro**. A1 (0 a 1), G (força da área), F1 (meia casa), A2 (`janelaDePerto`) e E2 (opacidade) usam `limitarComPasso`; B e F2 (porcentagem inteira) ficam com `limitarNaFaixa`.

- Valor torto sai sozinho e o resto do mapa abre. Número fora da faixa vai ao limite.
- Lista ou objeto que fica vazio sai do mapa, com duas exceções que são valor: `movement.terreno: {}` e `alturaDaSombra: 0`. Compare com `undefined`, nunca com "é falso".
- A página do jogador passa o que recebeu pelos mesmos leitores. Torto na tela = o desenho de antes, sem recusar a tela.
- **Ordem gravada:** lista de opções fixas (`movimento.doDono`) volta sempre na ordem da lista de opções, não na do arquivo.
- `lerRespostaDoGas` (`lib/doMapFile/gasDoArquivo.ts`) é o leitor de `aoEntrar` da área presa, e `lerObjetoDoArquivo` é função do módulo `lib/mapFile.ts`, usada pelos objetos e pelo estado do interior.
- O leitor de `lib/mapFile.ts` monta o mapa chave a chave: `bordasVistas` e `areasVistas` de um arquivo mexido à mão já não entram. `molduraNaTela`, `segundaBarra` (ficha) e `tetoAberto` (sala) entram por cópia, então `fichaDoFormato8` e `salaDoFormato8` os tiram.

### 1.14 Formato 8

`lib/doMapFile/formato8.ts` (novo). A cadeia de `lib/versaoDoFormato.ts:71` ganha uma linha só no topo, `if (usaCampoDoFormato8(map)) return 8`, e o `Pick` dela passa a somar `MapaDoFormato8`. `lib/formatoDosArquivos.ts:33` vai a `mapa: 8`, com o comentário das duas listas atualizado.

```ts
export type MapaDoFormato8 = Pick<MapData, 'sombras' | 'luzViva' | 'bordas' | 'coberturas' | 'visualDasFichas' | 'golpes' | 'fundoDoJogador' | 'efeitosNasFichas' | 'movement' | 'tokens' | 'props' | 'walls' | 'lights' | 'regions' | 'carimbos'>
export function usaCampoDoFormato8(map: MapaDoFormato8): boolean
```

Verdadeiro quando existir qualquer um: no mapa, `sombras`, `luzViva`, `bordas`, `coberturas`, `visualDasFichas`, `golpes`, `fundoDoJogador`, `efeitosNasFichas`, `movement.terreno`; na ficha, `movimento`, `moldura`, `areas`; no objeto, `alturaDaSombra`, `video`, `emCima`, `desgaste`, ou `brilho.ritmo` de animação nova; na parede, `alturaDaSombra`, `janelaDePerto`; na luz, `forma` ou ritmo de animação nova; na sala, `custoDeAndar`, `estadoDoInterior`; no carimbo, `alturaDaSombra`, `copa`.

O número continua sendo o **menor** que guarda tudo. Um teste muda no passo 1: `lib/versaoDoFormato.automacao.test.ts:32` espera que o conhecido seja 7 e passa a esperar 8. Os testes que esperam 1 a 7 num arquivo gravado (`lib/campanhaInteira.idaEVolta.test.ts:1078` e `:1089` entre eles) **não mudam**: as cenas deles não têm campo novo, e é isso que prova que o mapa antigo segue igual.

### 1.15 Um conceito, um campo (os conflitos resolvidos)

| Conceito | O único | Quem lê, e como |
|---|---|---|
| Altura de objeto, carimbo e parede | `alturaDaSombra` (A1), tabela por tipo em `regras/sombra/alturas.ts` | F1 lê por `regras/movimento/altura.ts`, para saber o que a ficha no ar passa por cima. **`alturaDaSombra: 0` = sem sombra, não rasteiro**: para andar vale a altura do tipo. Enquanto a tabela não existe: construção 3, o resto 1. A frente C roda o gerador da tabela ao fim de cada lote. D leva o campo no conjunto salvo |
| Altura da ficha | `Token.movimento.altura` (F1) | A1 só por `elevacaoDaFicha(token)`, que chama `alturaDaFicha` |
| Coisa em cima da mesa | `Prop.emCima` (D) mais os tipos que já moram em cima, por `ficaEmCima(prop)` | A1: em cima não faz sombra no chão. Recorte: sai junto com a mesa escondida |
| Sol | `SolDaCena` e `solDaCena` em `regras/sombra/sol.ts` (A1) | A2 apaga o tipo dela e usa `solParaAJanela` |
| Hora para desenhar | hora **solar**, 0 a 24 com 1 casa: 6 = nascer, 12 = meio do dia, 18 = pôr | nome `hora` nas contas, `luz.horaSolar` no fio, `ceu.hora` no mestre |
| Hora do calendário | `agenda.agora.minuto`, 0 a 1439 (H2) | só a agenda. Nunca chega a uma conta de desenho, e do mestre só sai como texto pronto (`campanha.data`), se ele ligar a data e a hora para todos |
| Peças que o jogador vê prontas | `bordasVistas` (B) e `areasVistas` (G) | só o recorte escreve |
| Luz de uma ficha | `Light` de sempre | A luz do efeito de condição (F1) é uma `Light` comum, com `forma` se a A2 quiser |

```ts
// regras/sombra/sol.ts (A1)
export interface SolDaCena {
  /** Vetor unitário para onde a sombra cai. */
  readonly x: number; readonly y: number
  /** Casas de sombra por casa de altura. */
  readonly comprimento: number
  readonly desfoque: number
  readonly forca: number
}
/** Sem `hora`: dia = 9, tarde = 17, noite = 0. */
export interface QuandoDoSol { readonly periodo: Periodo; readonly hora?: number }
/** `null` = sem sol (modo 'nenhum' ou sombras desligadas). Sol 'fixo' ou 'nenhum' vence o calendário. */
export function solDaCena(sombras: SombrasDoMapa, quando: QuandoDoSol): SolDaCena | null
/** Para o claro da janela: mapa sem `sombras` usa a direção de hoje (`DIRECAO_DA_SOMBRA`) e o comprimento padrão, 0,45. */
export function solParaAJanela(sombras: SombrasDoMapa | undefined, quando: QuandoDoSol): SolDaCena | null
```

A2 mede o claro da janela com `comprimento / 0.45` (1 = o de hoje). Cena interior não recebe hora: usa só o período.

## 2. O botão "Ligar o visual novo" e o mapa novo

Um arquivo, `lib/mapaNovo.ts` (frente 0). O nome `lib/visualNovo.ts` não existe.

```ts
/** Só aparência: sombras, luzViva, bordas, coberturas, visualDasFichas, golpes. É o que o botão liga. */
export function comVisualNovo(map: MapData): MapData {
  return comGolpesNovos(comVisualNovoDasFichas(comCoberturasNovas(comBordasNovas(comLuzVivaPadrao(comSombrasNovas(map))))))
}
/** O mapa que nasce agora: o visual novo mais o terreno e os efeitos de condição. */
export function comMapaNovo(map: MapData): MapData { return comOMovimentoNovo(comVisualNovo(map)) }
/** O botão aparece? */
export function faltaVisualNovo(map: MapData): boolean { return comVisualNovo(map) !== map }
```

- **Todo mapa abre com o visual novo (23/12/2026).** A porta única é `stores/visualNovoSempreStore.ts`: `adventureStore.open` (o mapa aberto e as cenas de fundo que chegam) e `restoreRecoveryCopy` passam o mapa por `comVisualNovo` antes de o editor, a sala e a jogadora o verem. Não acende "não salvo" nem cria passo no Ctrl+Z. A chave "Visual novo em todos os mapas" (Configurações do mapa, `lb-visual-novo-sempre`, ligada de fábrica) é do computador do mestre. Não liga o calendário, o custo do terreno nem os efeitos das condições. **Consequência para todo campo do visual:** "desligado" tem de ficar gravado no arquivo; campo que some volta ligado na próxima abertura.
- **Regra de cada `com...`:** só acrescenta o campo **ausente** e devolve a mesma referência quando não há nada a fazer. Nunca religa o que o mestre desligou (muda o contrato da A2, que religava as quatro partes).
- Quem chama `comMapaNovo`: `screens/NewDungeonMap.tsx:84` e `stores/aventura/cenaQueNasce.ts:78`, em volta de `comForaDoChaoDeCenaNova(...)`, e o importador de mapa (E2). **Nunca** `createEmptyMap` (`lib/mapFactory.ts:76`) nem `initialMap` (`stores/mapStore.ts:96`): os dois alimentam testes e o mapa vazio de hoje.
- **Na frente 0 cada `com...` devolve o mapa igual.** Assim o mapa novo ainda grava como hoje e o botão não aparece. Cada frente liga a sua, no arquivo dela, no último commit dela, depois da foto aprovada.
- **O botão:** componente `components/livro/LigarVisualNovo.tsx`, no topo de `components/livro/PaginaCena.tsx`, escondido quando `faltaVisualNovo` é falso. Um lugar só: não repetir em `LuzDaCenaRapida.tsx`. Ação `ligarVisualNovo()` de `stores/visualNovo.ts` (é a que a tela chama): a ação de mesmo nome da store do mapa, um passo do Ctrl+Z. Com aventura aberta, chama também `setAgenda` com `ligarCalendarioNoVisual(adventure)` (H2), que põe o calendário de fábrica se não houver um; nada muda de cara até a hora passar, e o Ctrl+Z do mapa não o desfaz (a agenda nunca esteve no Ctrl+Z).
- **Fora do botão, de propósito:** custo do terreno e efeitos das condições mudam regra no meio de uma campanha; a imagem de fundo para os jogadores pode ser rascunho do mestre. Cada um tem a própria chave em "Esta cena".

## 3. Mensagens novas (b)

`PROTOCOL_VERSION` continua 1: tudo aditivo, uma nota só em `net/protocolo/versaoDoProtocolo.ts` (~:374). Página antiga ignora tipo desconhecido; mestre antigo recusa o pedido. A1, A2, B, D, E1 e F2 não têm mensagem: vão na vista.

**Mestre para jogador**

| Tipo | Forma | Leitor | Frente |
|---|---|---|---|
| `fundo.pedacos` | `{ lugar: string; lado: number; colunas: number; casas: readonly [c, l, m][]; folha: string }`. `lado` 32 a 128; até 64 casas; `m` 1 a 65535 (um bit por quarto de lado); `folha` começa em `data:image/webp;base64,`, até 1.500.000 letras. Lista vazia com `folha: ''` = apagar | `parseFundoPedacos`, `net/protocoloDoFundo.ts`, tudo ou nada | E2 |
| `tela.puxar` | `{ id: string; x: number; y: number; casas?: number }`. `casas` 6 a 60, fora disso cai e a puxada vale | `parseTelaPuxar`, `net/protocoloDaPuxada.ts` | H1 |
| `sussurro.msg`, `sussurro.historia`, `sussurro.resultado` | `{ msg: SussurroNoFio }`, `{ messages: SussurroNoFio[] }`, `{ reqId: string; ok: boolean; reason?: RecusaDoSussurro }` | `parseSussurroHostMessage`, `net/protocoloDoSussurro.ts` | H1 |
| `campanha.pagina`, `campanha.pagina.recolhida` | `{ id: string; titulo: string; imagem: string }`, `{ id: string }` | `parseCampanhaHostMessage`, `net/campanha/protocoloDaCampanha.ts` | H2 |
| `campanha.cartas`, `campanha.cartas.recusa` | `{ mesas: MesaDeCartasNoFio[] }` (até 4 mesas e 400 cartas), `{ pedido: number; motivo: MotivoDaRecusaDeCartas }` | idem | H2 |
| `campanha.data` | `{ data: DataNoFio }`, ou `data: null` = o mestre não mostra a data | idem | H2 |

**Jogador para mestre**

| Tipo | Forma | Leitor | Frente |
|---|---|---|---|
| `token.jeito` | `{ tokenId: string; jeito: JeitoDeAndar; altura?: number }`. Só a dona, só o que está em `doDono`. A `altura` só vale com `voar` (nos outros é ignorada, em `mapaComJeito`), e o host aceita uma troca a cada 300 ms (`TOKEN_JEITO_MIN_INTERVAL_MS`); a que vem antes devolve a tela que vale | `parseTokenJeito`, `net/protocoloDoJeito.ts` | F1 |
| `dice.rolar` | `DiceRequest & { soMestre?: true }` | `parseDiceRolar`, `net/protocoloDosDados.ts` | H1 |
| `sussurro.enviar` | `{ reqId: string; para: string; text: string }`; `para: null` = o mestre | `parseSussurroEnviar` | H1 |
| `campanha.cartas.pedir` | `{ pedido: number; mesaId: string; acao: AcaoDaJogadora }` | `parseCampanhaPlayerMessage`; prefixo `campanha.` pego na ponte antes do `parsePlayerMessage`, só de quem `entrouNaSala`. O freio de 8 por segundo por conexão mora em `net/ponte/campanhaNaPonte.ts`, com quem processa | H2 |

**Tipos do fio, exatos**

```ts
// net/protocoloDoFundo.ts (E2)
export type CasaNoFio = readonly [c: number, l: number, m: number]
export interface FundoHostMessage { readonly type: 'fundo.pedacos'; /** O `place` da tela dela, nunca o id nem o nome da cena. */ readonly lugar: string; readonly lado: number; readonly colunas: number; readonly casas: readonly CasaNoFio[]; readonly folha: string }
// net/protocoloDaPuxada.ts (H1)
export interface TelaPuxarMessage { type: 'tela.puxar'; id: string; x: number; y: number; casas?: number }
// net/protocoloDoSussurro.ts (H1)
export interface SussurroEnviarMessage { type: 'sussurro.enviar'; reqId: string; /** Nome na sala; `null` = o mestre. */ para: string | null; text: string }
export interface SussurroNoFio { id: string; at: number; de: string; para: string; text: string; meu?: true; deMestre?: true; paraMestre?: true }
export type RecusaDoSussurro = 'too_soon' | 'sem_destino' | 'not_seated'
// net/protocoloDosDados.ts (H1)
export interface DiceRolarMessage extends DiceRequest { type: 'dice.rolar'; soMestre?: true }
// net/protocoloDoJeito.ts (F1)
export interface TokenJeitoMessage { type: 'token.jeito'; tokenId: string; jeito: JeitoDeAndar; altura?: number }
// net/campanha/protocoloDaCampanha.ts (H2)
export type AcaoDaJogadora =
  | { tipo: 'comprar'; /** 1 a 10. */ quantas: number } | { tipo: 'jogar'; n: string; aberta: boolean } | { tipo: 'descartar'; n: string }
  | { tipo: 'passar'; n: string; para: string } | { tipo: 'recolher'; n: string } | { tipo: 'virar'; n: string }
export type MotivoDaRecusaDeCartas = 'mesa-fechada' | 'nao-pode' | 'monte-vazio' | 'mao-cheia' | 'carta-sumiu'
export interface CartaNoFio { n: string; nome: string; figura: FiguraDaCarta }
export interface MesaDeCartasNoFio {
  id: string; nome: string; verso: string; noMonte: number
  minhaMao: CartaNoFio[]
  /** `ref` = o endereço para passar uma carta, nunca o `playerId`. `quantas` só com a regra `mostraQuantas`. */
  outros: { ref: string; nome: string; quantas?: number }[]
  mesa: { n: string; de: string | null; minha: boolean; carta: CartaNoFio | null }[]
  descarte: { quantas: number; topo: CartaNoFio | null }
  pode: Pick<RegrasDasCartas, 'jogadorCompra' | 'jogadorJoga' | 'jogadorDescarta' | 'jogadorPassa'>
}
export interface DataNoFio { texto: string; estacao: string | null; hora: string | null; luas: { nome: string; fase: string; cor: string }[] }
```

**Campos em mensagens que já existem**

- `ping` ganha `n?` (0 a 1e9) e `ms?` (0 a 60000); `pong` ganha `n?` (H1). Torto cai sozinho e o ping vale.
- `dice.rolled`: `DiceRollEntry` com `mais?` e `soMestre?` (H1).
- `batalha.efeitos`, efeito `'golpe'`: `visual?: VisualNaTela`, torto sai sozinho. `batalha.mira` (da jogadora ao mestre) e a mira dos outros: `poupadas?: Casa[]`, até 20; quem copia de uma para a outra é `stores/batalha/miraNaMesa.ts` (G). Pedido de habilidade e de item: `poupadas?: readonly Casa[]`, 1 a 20, torto recusa o pedido (G, só em `net/batalha/`).
- `snapshot.luz` (`LuzDoJogador`, `lib/periodo.ts:192`): `passagem?: PassagemDaLuz` (A2) e `horaSolar?: number` (H2).

```ts
// lib/periodo.ts: tipos e assinaturas prontos na frente 0; dona do miolo: A2. `map` e `cena` = os `Pick` de hoje; os imports de regras/luz e regras/calendario são só de tipo
export interface PassagemDaLuz {
  /** O tom de onde a luz vem. Dia = `{ cor: '#ffffff', forca: 0, fatorDaLuz: 0 }`. Nunca o nome do período. */
  de: { cor: string; forca: number; fatorDaLuz: number }
  andadoMs: number
  /** 1 a 20000. */
  duraMs: number
  /** Só na página: quando chegou. Nunca vem da rede. */
  chegouEm?: number
}
/** Os dois pedidos que disputavam o 4º parâmetro (A2 e H2) viraram um objeto. */
export interface ExtrasDaLuz { passagem?: PassagemDoPeriodo | null; ceu?: CeuDaHora | null }
export function luzParaJogador(map, sessao: PeriodoLido | null, piso?: number, extras?: ExtrasDaLuz): LuzDoJogador | null
export function luzDoPisoDeBaixo(map, sessao: PeriodoLido | null, piso: number, ceu?: CeuDaHora | null): LuzDoJogador | undefined
export function lerLuzDoJogador(valor: unknown, agora?: number): LuzDoJogador | null
// pixi/mapaDeLuz.ts
export function tintaDaCena(cena, sessao, alfa: number, tema?: EscolhaDoTema | null, extras?: ExtrasDaLuz): Tinta | null
export function tintaDoJogador(luz: LuzDoJogador | null | undefined, agora?: number): Tinta | null
// `MapaDeLuz` ganha `readonly nos: readonly Container[]` (hoje `[sprite]`; `sprite` continua); `QuadroDoMapaDeLuz` ganha `luzViva?: LuzViva`
```

- Com `ceu`, a passagem é ignorada: o calendário já anda aos poucos.
- De dia, com calendário mandando, sai `{ periodo: 'dia', cor: '#ffffff', forca: 0, horaSolar }`. Força 0 não vira tinta na página (conferido: `tintaDoAmbiente` devolve `null`), nem na antiga.
- `mesmaLuz` (:250) compara `horaSolar`. `luzParaComparar` (`regras/luz/passagem.ts`) tira a `passagem` e só devolve `undefined` com `periodo: 'dia'`, sem tinta, sem `fatorDaLuz` e sem `horaSolar`: sem o período, a página trocaria de tema ao fim da passagem.
- `horaSolar` torta sai sozinha; `passagem` torta também; o resto da regra de hoje (fora da forma = `null`) continua.

**Parecidas, mas separadas**

| Par | Por que são duas |
|---|---|
| `dice.roll` e `dice.rolar` | O mestre antigo rolaria `dice.roll` com campo a mais em público, ou só a metade. Um tipo que ele não conhece ele recusa. A página usa `dice.roll` quando não há `mais` nem `soMestre` |
| `tela.puxar` e `campanha.pagina` | Uma move a câmera, a outra mostra uma folha por cima |
| `sussurro.*` e o bilhete de hoje | O bilhete é uma peça que fica na mochila; o sussurro é conversa e não vai ao disco |
| `token.jeito` e `token.aura` | O jeito muda regra de passo e passa por `doDono` |

Rota com paradas (item 30): **sem mensagem nova**. Vira vários `token.move`, um por parada, cada um validado inteiro.

## 4. Recorte, campo a campo (c)

`CHAVES_DO_RECORTE` (`lib/nevoa/pacoteDoRecorte.ts:170`) é um registro por chave de `MapData`: sem a linha, o `tsc` reprova. Por isso ele entra no passo 1.

| Campo | Vai? | Onde, e por que não vaza |
|---|---|---|
| `sombras` | vai | Só aparência. A sombra é feita na página, só com o que chegou, sob a máscara do conhecido |
| `luzViva` | vai | Quatro ligados e quatro números |
| `bordas` | vai **podado** | `bordasParaJogador`: só `encontro` e `margem`. Nunca `semente`, `beira`, `parede`: com eles o jogador preveria onde falta peça, e a falta aponta o segredo. De `encontro.texturas` vão só os ids das pinceladas do recorte dele (chamado em `lib/fogFilter.ts`, depois das texturas): a lista inteira diria que chão o mestre pôs numa sala secreta |
| `bordasVistas` | vai | Peças prontas, contadas no mapa da **mesa** (`limparParaAMesa`), só as conhecidas. Prova: com e sem um rio secreto, `bordasVistas` é idêntico |
| `coberturas` | vai | Só aparência |
| `areasVistas` | vai | Casas e cor. Id trocado (`area-0`), sem nome, dona, forma nem `aoEntrar` |
| `visualDasFichas`, `golpes`, `efeitosNasFichas`, `fundoDoJogador` | **fica** | O jogador recebe só o resultado |
| `movement.terreno` | vai | `movement` já vai |
| `Token.movimento` | vai cortado | `movimentoParaOJogador(movimento, cut.isOwner)`: a dona recebe tudo; os outros, só `{ altura }`; o vulto, nada |
| `Token.moldura`, `Token.areas` | **fica** | `tokenForPlayer` é lista do que sai |
| `Token.molduraNaTela` | vai | Já resolvida. Ficha disfarçada usa a moldura **da cena**: sem moldura ela se denunciaria, e com a dela seria reconhecida. Vulto sem |
| `Token.segundaBarra` | vai onde a vida já vai | Só proporção e tom; `soMestre` nunca |
| `CondicaoPropria.naFicha` | **fica** | `condicaoParaOJogador` é lista: não acrescentar |
| `Prop.alturaDaSombra`, `Prop.video` | vai, linha nova | `propForPlayer` (`lib/nevoa/pecasParaJogador.ts:241`) é lista. O vídeo só com o objeto à vista |
| `Prop.emCima`, `Prop.desgaste` | vai | `mobiliaParaJogador` (`lib/doMobilia/mudancasDoMovel.ts:535`). A peça em cima de móvel escondido ou secreto **sai junto** (`emCimaDeEscondido`), senão flutua e denuncia a mesa |
| `Wall.alturaDaSombra` | vai sozinha | Trava nova: `plainWallFor` (`lib/nevoa/paredesDaPortaSecreta.ts:40`), a parede que disfarça a borda da sala secreta, copia o campo **da vizinha**; sem isso a sombra mudaria de tamanho bem no trecho secreto. A ação da altura muda todos os pedaços de uma parede partida por porta |
| `Wall.janelaDePerto` | vai com a janela | Sai onde `janela` sai: `secretDoorAsWall` (`paredesDaPortaSecreta.ts:66`) e `passagemComoParede` (`zonaComoChao.ts:110`). O que está atrás, longe demais, não entra no pacote |
| `Carimbo.alturaDaSombra`, `Carimbo.copa` | vai sozinho | O carimbo vai inteiro |
| `Light.forma` | vai, linha nova | `lightForPlayer` (:99) relê por `lerFormaDaLuz` |
| `Region.custoDeAndar` | vai | Só nas áreas que ela já recebe, e nunca com o teto fechado: a silhueta do telhado não diz o que há no chão (`faseDoPacote.ts`) |
| `Region.estadoDoInterior` | **nunca** | A região sai por cópia: tirar em `regionForPlayer` (:174). Sem essa linha vazam as peças tiradas |
| `RoomMeta.tetoAberto` | vai a quem abriu | Só com o contorno já conhecido (`tetosAbertosDoRecorte`). O valor que vier do mapa do mestre é jogado fora |
| `luz.horaSolar` | vai | Só em cena `externa` sem `periodoFixo`. Nunca o minuto, a estação, o nascer, o pôr nem a lua |
| `luz.passagem` | vai | Só o tom, nunca o nome do período |

**Fora do mapa**

- **Fundo (27):** só o térreo, por quarto de casa conhecido, nunca `background.src`. Em sala secreta fechada ou zona oculta vai um remendo copiado do chão vizinho; a mensagem não diz que é remendo.
- **Custo do terreno:** o mestre conta na **última tela** daquela jogadora, e ponto desconhecido custa 1. Prévia e mestre dão o mesmo número, e a água na névoa não se denuncia.
- **Áreas:** casa a casa por `isVisible(p) && !escondidoSemASalaSecreta(p)`, com as paredes **do recorte**, nunca as do mestre. Zona oculta e sala secreta fechada contam como chão comum: um buraco na nuvem desenharia o segredo.
- **Cartas:** `cartasParaJogadora` (`regras/cartas/recorte.ts`) monta campo a campo. Carta fechada = `n` novo e `carta: null`. O monte e as mãos dos outros não levam `n`. Imagem de carta nunca é pré-carregada.
- **PDF:** a página só vira mídia na hora de mostrar. Nunca o nome do arquivo, o número da página nem o total.
- **Dados e conversa:** `diceRollForPlayer(roll, para = 'mesa')` devolve `null` para rolagem reservada: o padrão é o fechado. Sussurro só às duas pontas. A lista de nomes para "falar como" usa o nome público da ficha.
- **Névoa do grupo:** só o que a **visão** marcou, nunca o "Revelar planta"; passa pelo veto de "Dar o que o grupo viu".

## 5. Encaixes, na ordem de escrever (d)

Cada linha é uma edição pequena num arquivo disputado, com o módulo ainda vazio. A ordem é a dos 4 passos (seção 11). Dentro de um arquivo, edite **de baixo para cima**, para as linhas não andarem.

### Passo 1: tipos, leitura, gravação e lojas

| Arquivo | Onde | O que entra |
|---|---|---|
| `types/mapa/{movimento,visualDasFichas,sombras,luzViva,bordas,coberturas,video,fundo,areaPresa}.ts` | novos | os tipos das seções 1.2 a 1.11, completos |
| `regras/{areaADedo, visualDoGolpe, nevoaDoGrupo, coberturas}.ts`, `regras/calendario/tipos.ts`, `lib/cartas/tipos.ts`, `lib/barraDoMestre/tipos.ts` | novos | os tipos de 1.6, 1.7, 1.11 e 1.12 |
| `types/mapa/{fichas,objetos,paredes,texturasECarimbos,luzes,regioesEAreas,salas,gradeEMedida}.ts` | lugares da seção 1.1 | os campos das peças, todos de uma vez |
| `types/map.ts` | imports :1-32, reexportações :29-66, campos em :132, :235, :379, :547, :565, :594 | as 10 chaves e as reexportações dos tipos novos |
| `regras/faixa.ts` | no fim | `limitarComPasso` |
| Leitores das seções 1.2 a 1.12 | novos | corpo **de verdade** já aqui: sem eles o campo se perde ao salvar |
| `lib/doMapFile/camposDoFormato8.ts` | novo | as cinco funções abaixo |
| `lib/mapFile.ts` (949 linhas) | :540 | parede: por dentro de `gradeDoArquivo(`, `paredeDoFormato8({ ...w, door: ... })` |
| idem | :472-481 | `lightFromFile`: sair cedo só se também não houver `forma`; `...comFormaOuNada(forma)` |
| idem | :548-550 | `salaDoFormato8(<cadeia de hoje>, lerObjetoDoArquivo)` |
| idem | :580 | `fichaDoFormato8(fichaComCensoDoArquivo(...))` |
| idem | :602-622 | a cadeia dos objetos vira a função local `lerObjetoDoArquivo`, com `objetoDoFormato8(` por fora; usada aqui e na sala |
| idem | depois da linha das manchas (:795) | `...camposNovosDoMapa(parsed),` |
| `lib/movementRules.ts` | :52-60 | `readMovementRules` lê `terreno`, e o objeto vazio conta como regra ligada |
| `lib/carimbos.ts` | :157-177, :267, :402, :426 | `alturaDaSombra` e `copa` em `lerCarimbo`, `mesmosCarimbos`, `MudancaDoCarimbo` e `comMudancaDoCarimbo` |
| `lib/doMobilia/mudancasDoMovel.ts` | :404, :440, :489, :572 | `emCima` e `desgaste` nos quatro pontos |
| `lib/entityClone.ts`, `stores/mapa/copias.ts`, `lib/idsDaCopia.ts` | :152, :206, :480 | a sala copiada ou duplicada sai sem `estadoDoInterior`. **Recortar e colar leva** (`comOEstadoDasSalas`): é a mesma sala, com o que ela lembra deslocado e os ids trocados por `comIdsNovos` |
| `lib/doMapFile/formato8.ts` | novo | `usaCampoDoFormato8` (1.14) |
| `lib/versaoDoFormato.ts`, `lib/formatoDosArquivos.ts` | :71-72; :33 | a linha do 8 no topo e o `Pick`; `mapa: 8` e os comentários |
| `lib/nevoa/pacoteDoRecorte.ts` | :225, :255, :267, :274, :276, :278 | as 10 chaves da seção 4 (o `tsc` obriga) |
| `lib/nevoa/pecasParaJogador.ts` | :174 | `estadoDoInterior: _estado,` na lista tirada. **Junto com o campo**, nunca depois |
| `lib/adventure.ts`, `lib/mesaNoArquivo.ts`, `lib/savedTable.ts`, `lib/agendaDaCampanha.ts` | seção 1.1 | campos e leitura da aventura |
| `documentos/{tipos,leitor,biblioteca}.ts`, `lib/chat.ts`, `lib/chatStore.ts` (`chatLine`), `lib/dice.ts` | seção 1.12 | campos e leitura; `chatLine` monta campo a campo e hoje perderia `npc` |
| `lib/batalha/area.ts:35`, `alcance/forma.ts:32`, `mecanica/doModelo/tipos.ts` (:53, :141, :155, :497, :576), `doModelo/versoes.ts`, os leitores da mecânica | | máscara, `poupa`, `gira`, `paredes`, `visual`, versão 17 |
| `lib/condicoesProprias.ts:601,661` | | `naFicha` na leitura e na gravação |
| `regras/interior/{meusArranjos, arranjo:119, receita}.ts`, `conjuntos/conjuntosSalvos.ts` | 1.5; `OpcoesDoArranjo` leva `acabamento?`, que só `aplicar.ts` vai ler | `acabamento`; leitura e gravação dos conjuntos |
| `lib/mapaNovo.ts` | novo | seção 2, com cada `com...` neutro |
| `screens/NewDungeonMap.tsx:84`, `stores/aventura/cenaQueNasce.ts:78` | em volta de `comForaDoChaoDeCenaNova(` | `comMapaNovo(...)` |
| `stores/mapa/{fatiaDaCena:68, fatiaDasParedesESalas:75, fatiaDasPortasEEscadas:23, fatiaDoInterior:36}`, `acoesDaCena.ts:417`, `acoesDosObjetos.ts` | | as ações da A2 e da D em fatias que já existem |
| `stores/mapa/estado.ts` | :5-15 e `extends` :22 | as 11 interfaces `Acoes...` da seção 6 |
| `stores/mapStore.ts` | :45-53 e depois de :430 | as 11 fatias novas |
| `stores/aventura/estado.ts` (~:286-292), `fatiaDasCenas.ts:305`, montagem da `adventureStore` | | `setNevoaDoGrupo`, `criarFatiaDosBaralhos`, `criarFatiaDaBarra` |

```ts
// lib/doMapFile/camposDoFormato8.ts: um lugar só para o que entrou no 8. Ausente continua ausente; torto sai.
export function camposNovosDoMapa(parsed: Partial<Record<keyof MapData, unknown>>): Pick<MapData, 'sombras' | 'luzViva' | 'bordas' | 'coberturas' | 'fundoDoJogador' | 'efeitosNasFichas' | 'visualDasFichas' | 'golpes'>
/** `alturaDaSombra` e `janelaDePerto`. */
export function paredeDoFormato8(parede: Wall): Wall
/** `alturaDaSombra` e `video`. */
export function objetoDoFormato8(objeto: Prop): Prop
/** `movimento`, `moldura`, `areas`; tira as marcas de fio `molduraNaTela` e `segundaBarra`. */
export function fichaDoFormato8(ficha: Token): Token
/** `custoDeAndar`, `estadoDoInterior`; tira `room.tetoAberto`. */
export function salaDoFormato8(sala: Region, lerObjeto: (bruto: Prop) => Prop): Region
```

### Passo 2: protocolo, sessão e recorte

**Protocolo**

| Arquivo | Onde | O que entra |
|---|---|---|
| `net/protocoloDoFundo.ts`, `protocoloDaPuxada.ts`, `protocoloDoSussurro.ts`, `protocoloDosDados.ts`, `protocoloDoPing.ts`, `protocoloDoJeito.ts`, `net/campanha/protocoloDaCampanha.ts` | novos | tipos da seção 3 e leitores com corpo de verdade |
| `net/protocolo/mensagensDoJogador.ts` | :132, :764, :788 | `n?` e `ms?` no `PingMessage`; `TokenJeitoMessage`; `DiceRolarMessage` e `SussurroEnviarMessage` |
| `net/protocolo/leitorDoJogador.ts` | :326, :355, :526 | `parsePing(value)`; `case 'token.jeito'`; `case 'dice.rolar'` e `case 'sussurro.enviar'` |
| `net/protocolo/todasAsMensagensDoMestre.ts` | :39, :261-263, :275 | `FundoHostMessage`, `TelaPuxarMessage`, `SussurroHostMessage`, `CampanhaHostMessage`; `n?` no `pong` |
| `net/protocolo/{leitoresDasAcoesEDoMapa:165, leitoresDoChatEDasPistas:217}` | | `mais` e `soMestre`; `npc`. Os tipos vieram no passo 1; até este passo a rolagem com `mais` que chega pela rede é recusada, e nenhuma tela a manda |
| `net/protocolo/cutsceneEBatalha.ts` | :159-163 | `ehIdDeVideo` passa a usar a forma de `lib/midia.ts` (`ehRefDeVideo` já existe lá desde o passo 1, com o prefixo `midia:`) |
| `net/protocolo/versaoDoProtocolo.ts` | ~:374 | uma nota só, com todos os tipos |
| `net/batalha/{efeitosEMiraDaBatalha:56,:254, pedidosDaBatalha:283,:352, estadoDaBatalhaNoFio:448,:458}` e `lib/batalha/alcanceDoCartao.ts:138` | | `visual`, `poupadas`, e copiar `aDedo` ao remontar a forma |

**Recorte**

| Arquivo | Onde | O que entra |
|---|---|---|
| `lib/nevoa/pecasParaJogador.ts` | :99-108, :284, :297 | `light.forma`; `alturaDaSombra`; `video` por `videoParaJogador(prop)` |
| `lib/nevoa/paredesDaPortaSecreta.ts` | :40, :66 | `plainWallFor` copia `look.alturaDaSombra`; `secretDoorAsWall` tira `janelaDePerto` |
| `lib/nevoa/zonaComoChao.ts` | :110 | `passagemComoParede` tira `janelaDePerto` |
| `lib/nevoa/faseDosObjetosEPinos.ts` | :182 | `!emCimaDeEscondido(p, map.props) &&` |
| `lib/nevoa/fichasParaJogador.ts` | :78, :85-110, :191, :223, :225 | vulto sem `movimento` e `molduraNaTela`; `TokenCut` com `moldura?` e `segundaBarra?`; as três cópias |
| `lib/nevoa/faseDasFichasELuzes.ts` | :357 | `segundaBarra` e `moldura` do corte |
| `lib/nevoa/faseDoPacote.ts` | :105, :113, depois de :249, :279-364 | `playerRegions` e `roofBoxes` no contexto; `bordas` e `bordasVistas` **sempre presentes** (nunca pelo `...map`); `tetoAberto` |
| `lib/fogFilter.ts` (819) | :280 | `playerRegions, roofBoxes,` no objeto da chamada (os dois já existem em :274-275) |
| idem | depois de :303 | `areasVistas` por `areasParaJogador(...)`; a linha seguinte passa a usar o mapa com elas |
| `lib/nevoa/{raio:81, faseDasCamadasEDosOlhos:45, faseDasSalasSecretas:88}` | | limite da visão por ficha (F1), vazio = sem limite |
| `lib/visibility.ts` (:71, :88, :227), `lib/linhaDeVisao.ts` (:10, :41), `lib/npcWatch.ts` (:135, :223) | | `Segment.soDePerto`, `trechoSegura`, parâmetro `quem` com padrão `'olho'` |
| `pixi/mapaDeLuz.ts` (:219, :272, :325), `pixi/drawLights.ts:168`, `lib/nevoa/faseDasFichasELuzes.ts:298`, `lib/luzNaFicha.ts:65`, `lib/darkness.ts:323` | | quem é **luz** passa `'luz'`. Quem ficar de fora erra para o lado seguro (a luz para na janela) |

**Sessão e ponte do mestre**

| Arquivo | Onde | O que entra | Frente |
|---|---|---|---|
| `net/contratoDaSessao.ts` (900) | :230-250, :411, :803, :889 | `puxarTela`, `masterSussurro`, `masterChatSend(text, opcoes?)`; `fundoAMandar`, `esquecerFundoDe`; `reiniciarNevoa`; `savedGroupFog`, `entregarNevoaDoGrupo` | H1, E2, E1 |
| `net/hostSession.ts` (804) | :43, :120, antes de :379, :392, :656, :799 | a mesa ao vivo (`criarMesaAoVivoNaSessao`) | H1 |
| idem | depois de :207, :235, :614, :787 | `criarNevoaDoGrupoNaSessao` | E1 |
| idem | :46, depois de :734, :799 | `criarFundoNaSessao` | E2 |
| idem | :464, :647 | `handleTokenJeito,` | F1 |
| `net/sessao/estadoNaSessao.ts` | :376 | as quatro memórias do sussurro | H1 |
| `net/sessao/rotaNaSessao.ts` | :43, :111, :164; :133, :242 | jeito; `pong` com `n`, `dice.rolar`, `sussurro.enviar` | F1, H1 |
| `net/sessao/opcoesDaSessao.ts` | :107, :112, :142 | `getPassagem?`, `getHoraDoSol?`; `getNevoaDoGrupo?`, `restoreNevoaDoGrupo?` | A2, H2, E1 |
| `net/sessao/fichasRaiosETrancasNaSessao.ts` | :268; :294 | `horaDoSol`; o raio cortado pela condição | H2; F1 |
| `net/sessao/recorteNaSessao.ts` | :478 | `sessionKeyFor` ganha `ceuDaCena(map, horaDoSol())`. **Sem isso a tela dela não é refeita quando só a hora muda** | H2 |
| idem | :414, :420 | `luzParaJogador(map, sessao, pisoDele, { passagem: options.getPassagem?.(map) ?? null, ceu })` e `luzDoPisoDeBaixo(..., ceu)` | A2, H2 |
| idem | :234 | `mapaComOsEfeitos(...)` por dentro de `mapaComAsAurasDasFormas(` | F1 |
| idem | entre :209 e :210 | `nevoaDoGrupo.entregarNoRecorte(playerId, map, memory)` | E1 |
| idem | :125-128 | `comSegundaBarra(barrasParaJogador(...), ...)` | F2 |
| `net/sessao/entradaNaSessao.ts` | antes de :583 | `nevoaDoGrupo.entrou(...)` | E1 |
| `net/sessao/esperasEMesaNaSessao.ts` | :399 | o mesmo `mapaComOsEfeitos` para a tela da mesa | F1 |
| `net/telaEnviadaNoHost.ts` | :205 | `luzParaComparar` | A2 |
| `lib/moveValidation.ts` (598) | :70-127, :388, :392, :404, :421, :468, :496, :509, :517 | terreno, paredes e altura da ficha (nove trocas de uma linha) | F1 |
| `net/ponte/tiposDaPonte.ts` (859) | :127, :325, :327, :384, :849 | `pedirCartas?`; `getPassagem?`, `getHoraDoSol?`; `getNevoaDoGrupo?` e métodos; `onConexaoDoJogador?`, `puxarTela`, `masterSussurro` | H2, A2, E1, H1 |
| `net/ponte/aberturaDaSalaNaPonte.ts` | :131, :171, :172, :178 | os quatro `get...` repassados e a névoa guardada | A2, H2, E1 |
| `net/ponte/mensagensNaPonte.ts` | :229; depois do bloco `cutscene.carregando` | `avisarConexao`; o prefixo `campanha.` antes do `parsePlayerMessage` | H1; H2 |
| `net/ponte/{gravacoesNaPonte:33, metodosDasRevelacoesNaPonte:135, vigiaDasConexoesNaPonte:122}` | | névoa do grupo; névoa do grupo; conexão que caiu | E1, E1, H1 |
| `net/hostBridge.ts` (900) | :22-24, depois de :313, :576, :724 | `criarFundoNaPonte` e `criarCampanhaNaPonte`, com os `esquecer...` no `stop()` | E2, H2 |
| `net/visaoDeTeste/visaoDeTeste.ts` | :146, :527 | `getPassagem` e `getHoraDoSol` | A2, H2 |
| `doApp/ponteDaSalaDoApp.ts` | :225, :227, :267 | `getPassagem`, `getHoraDoSol`, `pedirCartas`, `getNevoaDoGrupo`, `onConexaoDoJogador` | A2, H2, E1, H1 |
| `doApp/useVisaoDeTesteNoEditor.ts:41`, `doApp/salaDoEditor.tsx:132` | | os dois `get...`; limpar a conexão | A2, H2; H1 |
| `doApp/useAvisosAsPontes.ts` | :21 | **primeiro** efeito do hook: `vigiarPassagemDaLuz()`, antes de quem manda a tela | A2 |
| idem | :87 | `mudouOCeu(...)` chama o mesmo `notifyPeriodoChanged()` | H2 |
| `net/playerChanges.ts:66`, `net/sessao/{fichaNaSessao, tiposDosPedidos:270,:809}` | | aplicar o jeito; tipos do sussurro | F1, H1 |

**Conexão do jogador**

| Arquivo | Onde | O que entra |
|---|---|---|
| `player/conexao/estado.ts` | :490-494 | `fundo?`, `telaPuxada?`, `sussurros?`, `sussurroEnvio?`, `sussurrosNaoLidos?`, `campanha?` |
| `player/conexao/contrato.ts` (837) | :96, :537 | `requestRota`; `rollDice(request, soMestre?)`, `sendSussurro`, `markSussurrosLidos`; `extends PedidosDaCampanha` |
| `player/conexao/{envios:161, pedidosDoMapa:104, ajudantesDoEstado:9}` | | `CampanhaPlayerMessage` na união; a rota; `Walk.arrasto?` |
| `player/conexao/movimento.ts` | :92, :130, :170 | a rota é arrasto: vale com "clicar para andar" desligado, não leva a marca `caminhada` e para se a mesa pôs a ficha fora da parada |
| `player/conexao/{contrato:189, pedidosDaFichaNoMapa:193}` | | `setOwnTokenJeito(tokenId, jeito, altura?)`, com a regra do host (`regras/movimento/jeito.ts`) |
| `player/conexao/despachoDaEntrada.ts` | :106 | o `welcome` zera `sussurros`, `sussurroEnvio`, `sussurrosNaoLidos` e `campanha`: podem ser de quem se sentou antes na mesma aba |
| `player/playerConnection.ts` (802) | :471 | `criarDespachoDaMesaAoVivo`, `criarDespachoDoFundo`, `criarDespachoDaCampanha` |
| idem | ~:479, antes do `switch` | prefixo `campanha.` |
| idem | depois de :512 | os casos de `tela.puxar`, `sussurro.*` e `fundo.pedacos` |
| idem | ~:757 | `...criarPedidosDaCampanha(ctx),` |

### Passo 3: desenho e telas

**Feito em 22/12/2026**, em quatro commits: `d81ede406` (desenho dos dois lados), `230cd5ce4` (gestos, ferramenta `'conjunto'` escondida e acabamento da sala), `3c753173b` (telas do mestre) e `a9a1d86c1` (página do jogador). Os números de linha das tabelas abaixo são os de ANTES do passo: procure pelo nome. O que ficou diferente do que estava escrito aqui já foi corrigido na linha, e as escolhas estão na seção 10, a partir da 36.

**Antes de encaixar, abrir espaço.** `player/vista/montarCena.ts` tem 985 linhas e seis frentes pedem lugar nele:

1. Tirar os carimbos (:231-255) para `player/vista/carimbosNaCena.ts`, sem mudar comportamento.
2. Criar `player/vista/visualNovoNaCena.ts`, dono único das faixas novas:

```ts
export interface PartesDoVisualNovo {
  readonly sombras: SombrasNaCena
  readonly clarosDasJanelas: ClarosDasJanelasNoMapa
  readonly bordas: BordasNaCena
  readonly areasPresas: AreasNaCena
  readonly tetosDeDentro: TetosDeDentro
  readonly videos: VideosNaCena
}
export type FaixaDoVisualNovo = 'claroDasJanelasMask' | 'claroDasJanelas' | 'sombrasDoChaoMask' | 'sombrasDoChao' | 'bordasMask' | 'bordasContainer' | 'areasPresasDoMapa' | 'tetosDeDentro' | 'sombrasDasFichas'
export function montarVisualNovoNaCena(
  el: HTMLElement,
  mascaras: { readonly conhecido: Graphics; readonly visao: Graphics },
  ctx: { readonly app: Application; readonly desenho: DesenhoDaCena; readonly leve: boolean; readonly buscar: (tokenId: string) => { readonly wrapper: Container; readonly pino: unknown } | null },
): { readonly faixas: Readonly<Record<FaixaDoVisualNovo, Container>>; readonly partes: PartesDoVisualNovo }
```

`DesenhoDaCena` = o tipo do `desenho` que já existe ali. A chamada vem depois de `peekMask` (:357); `Scene extends PartesDoVisualNovo`; `montarCena.ts` ganha o import, a chamada, `...visualNovo.faixas` e `...visualNovo.partes`, e a faixa do fundo (`criarFaixaDoFundo(mapBackground)`, :104 e :413). Tem de terminar abaixo de 985.

**Faixas: `lib/camadas/ordem.ts`.** Lista, `lib/camadas/ordem.test.ts` e os dois mapas de contêineres vão no **mesmo commit**: faixa sem contêiner lança erro ao abrir (`pixi/canvas/camadasDoMapa.ts:548`, `player/vista/montarCena.ts:540`). A foto golden das camadas não muda com os módulos vazios.

| Tela | De baixo para cima (em itálico, a vizinha que já existe) |
|---|---|
| Editor | *relevoContainer* · `claroDasJanelas` (Chão) · *...* · *secretPathsGraphics* · `sombrasDoChao` (fixa) · `bordasDoMapa` (Terreno) · *carimbos* · *...* · *rastrosDoMapa* · `areasPresasDoMapa` (fixa) · *genteDaVida* · `copasDoMapa` (Terreno) · *gradeDaBatalha* · *...* · *nomesDosLugaresContainer* · `sombrasDasFichas` (fixa) · *tokensContainer* |
| Jogador | *barrancoContainer* · `claroDasJanelasMask`, `claroDasJanelas` (Chão, sob) · *paths* · `sombrasDoChaoMask`, `sombrasDoChao` (fixas, sob) · `bordasMask`, `bordasContainer` (Terreno, sob) · *carimbosMask* · *rastrosDoMapa* · `areasPresasDoMapa` (fixa, sob) · *genteDaVida* · `copasDoMapa` (Terreno, sob) · *hazardsMask* · *peekMask* · `tetosDeDentro` (Telhados, sobre) · *portasNoTelhado* · *lastSeen* · `sombrasDasFichas` (fixa, sobre) · *tokens* |

**Editor**

| Arquivo | Onde | O que entra | Frentes |
|---|---|---|---|
| `pixi/canvas/camadasDoMapa.ts` | :130, :220, :295, :387-394, :465, :496, :499, :516-519, :554, :632-642 | os seis contêineres, `createCarimbosComCopas`, `pisosNaVista.push(bordasNoEditor)` | A2, E1, G, B, A1 |
| `pixi/canvas/montagemDoEditor.ts` | :109-113, :472, :477, :508, :513, :533, :548, :637-642 | repassar `sombrasNoEditor`, `bordasNoEditor`, `claroDasJanelasContainer`; `ligarFichas`; `criarAreasNoMapa` | A1, B, A2, G |
| `pixi/canvas/desenho/renderersDoMapa.ts` | :77-121, :179, :229-235, :265, :293-297, :309, :326 | `const ceu = ...`; `tintaDaCena(..., { passagem, ceu })`; `sombrasNoEditor.quadro({ ..., hora: ceu?.hora })`; `claros.atualizar(doPiso, { periodo, hora: ceu?.hora })`; `setMargem`; `porNoMundo`; `luzViva`; vídeos | todas |
| `pixi/canvas/imagemDaCena.ts` | :58, :130, :169, :177, :211, :227, :249, :272 | sombra, bordas e claro da janela da **imagem exportada**, feitos do mapa dela, já sem segredo | A1, B, A2 |
| `pixi/canvas/limpezaDoEditor.ts` | :19, :45, :155, :161 | os `destruir()` | A1, E2, G |
| `pixi/canvas/reacoesDoMapa.ts` | :299-305, :419, :442 | efeitos das condições repintam; copas no olho do Terreno; `definirSombrasDaCena` | F1, E1, A1 |
| `pixi/canvas/desenho/montagemDasFormas.ts` | :74, :143, :209, :312 | copas; `versaoDaSombraPintada()` na chave | E1, A1 |
| `pixi/canvas/desenho/fichasNoMapa.ts` | :136, :155 | `tokensComOsEfeitos`; `aparenciaDasFichas(map)`; `carimbos.abrir(...)` | F1, F2, E1 |
| `pixi/tokensRenderer.ts` (886) | :544, :653, :658 | parâmetro `aparencia`, `textoComAltura(...)`, campos do `TokenPaint`. `sincronizarMoldura` ainda não é chamada: quem a liga é a F2, dona do arquivo | F2, F1 |
| `pixi/PixiCanvas.tsx` | :435, :573 | `definirSombrasDaCena(...)`; `<VidaNaFicha />` | A1, F2 |
| `pixi/shapesRedraw.ts`, `stores/shapesSubscription.ts` | :179, :223, :239; :70, :74 | `bordas`, `sombras`, `coberturas` | B, A1, E1 |
| `stores/tokensSubscription.ts` | :12 | `state.map.visualDasFichas` **e** `state.map.efeitosNasFichas`. Conferido: hoje assina só fichas e seleção; sem as duas, mudar só a cena não repinta | F2, F1 |
| `pixi/drawCarimbos.ts` | :621, :647, :690 | `fantasmas?` | E1 |
| `pixi/drawProps.ts` | :179, ~:375, :407, ~:497 | 3º parâmetro e ramo do vídeo; `ficaEmCima(prop)` | E2, D |
| `pixi/{drawPropLooks:130, drawPropSilhouettes:127,:549, pecasQueMexem:44,:377, propInteraction:65}`, `pixi/moveis/chaveDesenhada.ts:143` | | vídeo; `emCima`, `desgaste`, `tintaDoDesgaste(prop)` | E2, D |
| `lib/doMobilia/catalogo.ts` (:284, :499), `lib/mobilia/vistaTresQuartos.ts` (:102, :121) | | `ficaEmCima` e a ordem de desenho | D |
| `pixi/pilhaDeCamadas.ts` | :438 | 3º argumento das copas | E1 |
| `lib/obstaculosDeObjeto.ts` | | nada: `MapaComObjetos` já era exportado | F1 |
| `lib/midia.ts` | `resolverComBase` | aceita também a referência de vídeo (`idDaRefDeVideo`). Sem isso a jogadora nunca teria o endereço de um vídeo no mapa | E2 |

**Gestos e a ferramenta `'conjunto'`.** Os mesmos arquivos servem D, A2, F1 e E2: tudo de uma vez.

- `types/tools.ts:103`, `components/labels.ts` (:54, :142, :212, :258), `lib/keymap.ts:255`, `lib/toolProperties.ts` (:84, :98, :397), `lib/toolVariants.ts:615`: a ferramenta `'conjunto'`, cópia do que a `'zona'` tem. **Escondida na frente 0:** fica fora de `labels.ts:258` e de `toolVariants.ts:615`, as duas linhas que a mostram; a D pede as duas por bilhete quando o pincel funcionar.
- `pixi/modoDoGesto.ts:79`: os modos `'painting-conjunto'` (D) e `'rotating-light'` (A2). `pixi/cursorPolicy.ts` (:54, :113, :261, :386, :419).
- `pixi/canvas/estadoDoGesto.ts` (:30, :147, :326, :371): `pinceladaDoConjunto` (D) e `tokenDragParadas: Point[]` (F1, sempre vazio até a F1 encher).
- `pixi/canvas/teclado.ts` (`teclaNoMeioDoGesto`, primeira linha): `paradaPeloTeclado(ctx, event)` de `pixi/canvas/ponteiro/paradasDoArrasto.ts` (F1, vazio), antes do Espaço da câmera e do Esc que cancela o arrasto. Se a F1 precisar de mais do contexto, amplia o `Pick` no módulo dela.
- `lib/luzDoItem.ts`: `definirFonteDasLuzesDosEfeitos(fonte)` (F1, item 31), já somada no halo, na revisão do mapa de luz e na prévia "como jogador" (`renderersDoMapa.ts`). A F1 só a chama de `pixi/canvas/desenho/efeitosNoMapa.ts`; a fonte devolve a MESMA lista enquanto nada muda e dá às luzes id que passe em `ehLuzDeItem`.
- `pixi/canvas/ponteiro/{apertar:26,:386, mover:22,:549, soltar:23,:222, soltarFora:5,:130}`: `pincelDoConjunto.ts` (D). `{alcasDaSelecao:313, mover:348, soltar:356, soltarFora:36}`: `ponteiro/giroDoCone.ts` (A2, módulo vazio novo: `pegouAlcaDoCone` e `girarCone`, que usam os campos e a gravação da alça do raio). `apertar.ts:517`: objeto com vídeo (E2), pelo `trazerPecaDoArquivo` de `lib/videoDaPeca.ts`, que hoje só traz imagem.
- `pixi/canvas/ponteiro/apertarNaSelecao.ts:400` (com `guiasDoArrasto.ts`, o arrasto de um objeto só) e `stores/mapa/fatiaDaSelecao.ts:68`: `comOsDeCima(map, ids)` (D). Prova: `pixi/PixiCanvas.emCima.test.tsx`.

**Jogador**

| Arquivo | Onde | O que entra |
|---|---|---|
| `player/vista/cena.ts` | :123, :130 | `Scene extends PartesDoVisualNovo`; `carimbos: CarimbosComCopas`; `faixaDoFundo`; `paradas?: Point[]` no arrasto da ficha (F1, item 30; ausente = arrasto direto) |
| `player/vista/redesenho.ts` (599) | :108, :111 | `definirSombrasDaCena(...)`; vídeos ligados |
| idem | :158, :228, :240, :247 | `setMargem`; camada das bordas; áreas presas; `copa` na entrada dos carimbos |
| idem | :388, :479, :508, :551 | `redrawRoofs` com o 6º parâmetro; `textoComAltura`; `abrirAsCopas`; contador |
| `player/vista/relogiosDaCena.ts` | :347, :361-365, :385 | `sombras.quadro({ ..., hora: luz?.horaSolar })`; `clarosDasJanelas.atualizar(m, { periodo, hora })`; `porNoMundo`; `luzViva` |
| `player/vista/{cameraDaCena:33, telhadosNaCena:26, constantes:54, props:33,:88, contexto:57}` | | bordas na vista; 6º parâmetro; vídeo; pedido de foco e `fundo?` |
| `player/vista/fichas.ts` | :549 | `molduraNaTela` e `segundaBarra` na chave da ficha |
| `player/PlayerView.tsx` (851) | :114, :136, :219, :237, :425, :519, :550, :627, :728-731 | `fundo`, `onRota`, os `destruir()`, `irAoPonto(...)` |
| `player/main.tsx`, `player/pagina/{faixasECantos:116, usarMenusNotasECaminho:52,:88,:106}` | :165, :195, ~:303 | `fundo`, `onRota`, `<CampanhaDoJogador />`, `<AvisoDaPuxada />`, foco com opções, `mapaParaAndarDaFicha` |
| `player/pagina/ordemDosEstilos.ts` | no fim, nesta ordem | `../AvisoDaPuxada`, `../PlayerSussurro`, `./CampanhaDoJogador`. É este arquivo que fixa a ordem do CSS |

**Telas do mestre**

| Arquivo | O que entra, na ordem da página |
|---|---|
| `components/livro/PaginaCena.tsx` | topo `<LigarVisualNovo />`; depois de `<RastrosDaCena />` (:84) `<FichasDaCena />`, `<EfeitosNasFichasDaCena />`, `<GolpesDaCena />`; depois de `<VistaDoJogadorDaCena />` (:86) `<FundoParaJogadores />`; depois de `<EscolhaDoEstilo />` (:88) `<SombrasDaCena />`, `<BordasDoMapaControls />`, `<CoberturasDaCena />` |
| `components/livro/FichaDoToken.tsx` | depois de :287 `cartoes.push(...cartaoDaArea(token))` (G) e ~:297 `cartoes.push(...cartaoDoMovimento(token))` (F1): listas que o módulo devolve, vazias (`[]`) na frente 0. Cartão com título e corpo vazio seria mudança de tela |
| `components/livro/FichaDoObjeto.tsx` | :194-201 `<AlturaDaSombra />` (A1); :239 `<VideoDoObjetoFicha />` (E2) |
| `components/livro/FichaDoCarimbo.tsx`, `FichaDaParede.tsx` | :171-177 altura (A1) e `<CopaDoCarimbo />` ("É copa", E1); :59 altura, pela prop nova `parede` (o `PropertiesPanel` passa a parede escolhida) |
| `components/{LuzDaCenaRapida:185, LightControls:185, WallStyleControls:227}` | `<LuzVivaDaCena />`; `<FormaDaLuzControls />`; `<JanelaDePertoControls />` (A2). As props `forma`/`onFormaChange` e `perto` já vêm ligadas às ações por `doApp/{propsDaLuz, propsDaParede}.ts` |
| `components/painelDePropriedades/regiao.tsx` | `<CustoDaAreaControls />` (F1): faltava nesta tabela |
| `components/TexturasControls.tsx` | :520 `<BordaDaTextura />` (B) |
| `components/PropertiesPanel.tsx` (897) | :285 `<EdicaoEmMassa />` (E2); :286 `<SalvarConjunto />` e :527 a seção `conjunto` (D) |
| `components/NadaSelecionado.tsx`, `components/interior/InteriorDaSala.tsx` | ~:115 `<GerarMasmorra />`; :62 `<EstadoDaSala />` (D) |
| `components/GrupoCompacto.tsx` (976), `RoomPanel.tsx` | :386 `<SeloDaConexao />` (H1); :556 e :959 névoa (E1), só quando a prop `nevoa?` chega. Só a linha da montagem |
| `components/livro/PaginaMesa.tsx`, `PaginaJogos.tsx` | :59 puxar e janela (H1), por props `puxarTela?` e `janelaDoMapa?` que a frente 0 cria e **não passa** (a H1 pede por bilhete); depois de "Ruído", `<PreferenciaDaBarra />` (H2), que traz a própria moldura; :162 `<CartasNoLivro />` |
| `components/livro/LivroDoMestre.tsx` | :320 importar mapa (E2), escondido por `UVTT_PRONTO = false` até existir; :322 `<ItensDoMenuDaCampanha />` (H2) |
| `App.tsx`, `doApp/{arquivoDoEditor, livroDoMestreNoEditor}.tsx` | `handleImportUvtt` (E2), já inteiro, com os cuidados do importar pasta. Falta encher `lib/importarMapa/importarUvtt.ts` (hoje `null`) e virar `UVTT_PRONTO` em `lib/importarMapa/pronto.ts` |
| `doApp/telaDoEditor.tsx` | :265, :489 (H1; o :366 com as props de `PaginaMesa` fica para o bilhete); :322 `<BarraDoMestre />` (H2); :480 `<VigiaDasAreas />` (G) |
| `doApp/propsDaSala.tsx` | nada na frente 0: a prop `nevoa` entra em :206 por bilhete da E1. Passada com o componente vazio, ela tiraria o "Esconder de novo" de hoje |
| `client/vite.config.ts` | :140 a página `janela-da-mesa.html` (H1), junto do arquivo e de `janelasDaMesa/{entrada.tsx, protocolo.ts}` |

`main.css` e `player.css` não mudam: cada frente tem o CSS do assunto dela.

### Passo 4

`lib/campanhaInteira.idaEVolta.test.ts` (três casos, no fim do arquivo) e o que está na seção 9, com os dados em `lib/__fixtures__/campanhaDoVisualNovo.ts`. Em `desktop/src-tauri/src/pontos/escopo.rs`, `conjuntos/conjuntos.json` entrou em `ENTRAM` e o `.anterior` dele em `FICAM_DE_FORA`. Campo novo do mapa entra na cena do assunto dele e, no torto, em `cenaTorta` e `cenaTortaAberta`; o da aventura, em `aventuraDoVisualNovo` e `aventuraTorta`.

## 6. Ações de store (e)

Todas as ações do mapa passam pelo histórico: um passo do Ctrl+Z; `juntar` une o arrasto de um deslizante num passo só; sem mudança, nenhum passo. Cada fatia nova exporta `AcoesX` e `criarFatiaX(ctx: ContextoDaStore): AcoesX`, e entra nos dois lugares do passo 1 (`stores/mapStore.ts` e o `extends` de `stores/mapa/estado.ts`). Fatia nova não acrescenta nada em `stores/mapa/acoesDosObjetos.ts`; só as ações da A2, que moram em fatias que já existem, entram nas interfaces `acoesDaCena.ts` e `acoesDosObjetos.ts`, no passo 1.

| Fatia em `stores/mapa/` | Ações | Frente |
|---|---|---|
| `fatiaDoVisualNovo.ts` | `ligarVisualNovo(): void`, só o mapa. O botão chama `stores/visualNovo.ts`, que soma o calendário: a store do mapa não importa a da aventura, que já a importa | 0 |
| `fatiaDasSombras.ts` | `mudarSombras(mudanca: MudancaDasSombras, juntar?: string): void` · `definirAlturaDaSombra(alvo: AlvoDaAltura, altura: number ou null, juntar?: string): void` (`AlvoDaAltura = { tipo: 'objeto', 'carimbo' ou 'parede'; id: string }`; `null` = a do tipo; numa parede partida por porta muda todos os pedaços) | A1 |
| `fatiaDaCena.ts` (:68, já existe) | `setLuzViva(parte: Partial<LuzViva>, typingKey?: string): void` · `setLuzVivaLive(parte: Partial<LuzViva>): void` | A2 |
| `fatiaDasParedesESalas.ts` (:75, já existe) | `updateLightFormaLive(id: string, forma?: FormaDaLuz): void` | A2 |
| `fatiaDasPortasEEscadas.ts` (:23, já existe) | `setJanelaDePerto(id: string, casas?: number, typingKey?: string): void` | A2 |
| `fatiaDasBordas.ts` | `definirBordas(mudanca: Partial<BordasDoMapa>, juntar?: string): void` · `definirBordaDaTextura(textura: string, escolha: EscolhaDaBorda ou null): void` · `sortearBordas(): void` | B |
| `fatiaDoInterior.ts` (:36, já existe) | `mudarEstadoDaSala(pedido: PedidoDoEstado, chave: string): 'ok', 'nada' ou 'recusado'` · `arrumarDeNovo(salaId: string): boolean` | D |
| `fatiaDosConjuntos.ts` | `porConjunto(conjunto: ConjuntoSalvo, pontos: readonly RegionPoint[], opcoes: OpcoesDoPor): number`. `OpcoesDoPor { giro; variar }` e a regra `porNoMapa` moram em `regras/conjuntos/porNoMapa.ts` (nenhum contrato dizia onde) | D |
| `fatiaDaMasmorra.ts` | `porMasmorra(planta: MasmorraGerada, onde: RegionPoint): { salas: number; pecas: number } ou null` | D |
| `fatiaDasCoberturas.ts` | `mudarCoberturas(mudanca: MudancaDasCoberturas, juntar?: string): void`; `Carimbo.copa` usa `mudarCarimbo`, que já existe | E1 |
| `fatiaDaEdicaoEmMassa.ts` | `mudarCorDosVarios(cor: string ou null): void` · `mudarTamanhoDosVarios(fator: number): void` · `travarOsVarios(travado: boolean): void` · `destravarTodosDoPiso(tipo: SelectionKind): void` | E2 |
| `fatiaDoVideo.ts` | `mudarVideoDoObjeto(id: string, mudanca): void` · `definirFundoDoJogador(ligado: boolean): void` | E2 |
| `fatiaDoMovimento.ts` | `mudarMovimentoDaFicha(tokenId: string, mudanca: Partial<MovimentoDaFicha>, juntar?: string): void` · `mudarCustoDaArea(regiaoId: string, custo: number ou null, juntar?: string): void` (o primeiro custo liga `movement.terreno` no mesmo passo) · `mudarEfeitosNasFichas(mudanca: Partial<Record<keyof EfeitosNasFichas, boolean>>): void` | F1 |
| `fatiaDoVisualDasFichas.ts` | `mudarVisualDasFichas(mudanca: Partial<FichasNaCena>, juntar?: string): void` · `setTokenMoldura(id: string, moldura: MolduraDaFicha ou null): void` | F2 |
| `fatiaDasAreasPresas.ts` | `porAreaNaFicha(tokenId, area?): string ou null` (`null` no teto de 3) · `mudarAreaDaFicha(tokenId, areaId, troca, juntar?): void` · `ligarAreaDaFicha(tokenId, areaId, sim: boolean): void` · `tirarAreaDaFicha(tokenId, areaId): void` · `mudarGolpesDaCena(golpes: GolpesDaCena ou null): void` | G |

**Fora do Ctrl+Z do mapa**

| Loja | Ações | Frente |
|---|---|---|
| `stores/aventura/fatiaDasCenas.ts` | `setNevoaDoGrupo(nevoa?: NevoaDoGrupo): void` (E1); `setAgenda` e `setPeriodo` passam a andar juntos quando `mudaALuz` está ligado (H2) | E1 no passo 1, depois H2 |
| `stores/aventura/{fatiaDosBaralhos, fatiaDaBarra}.ts` | `setBaralhos(baralhos: readonly Baralho[]): boolean` · `porNaBarra(casa: CasaDaBarra): boolean` · `tirarDaBarra(pagina: number, casa: number): CasaDaBarra ou null` · `trocarNaBarra(de: LugarNaBarra, para: LugarNaBarra): void` | H2 |
| `stores/cartasStore.ts` | `abrirMesa`, `fecharMesa`, `apagarMesa`, `agir(mesaId, acao, autor)`, `mudarRegras`, `voltarUma` (20 passos só na memória) | H2 |
| `stores/passagemDaLuz.ts` | `vigiarPassagemDaLuz(): () => void` · `passagemDaCena(map: MapData): PassagemDoPeriodo ou null` | A2 |
| `stores/{conjuntosStore, ferramentaDoConjunto}.ts` | `recarregar`, `salvar`, `renomear`, `apagar`; o conjunto escolhido, giro e espaçamento | D |
| `stores/telhadosNoEditor.ts` | `copasTransparentes` e `setCopasTransparentes` | E1 |
| `stores/vidaPeloMenu.ts`, `stores/vidaNaFichaStore.ts` | `mudarRecursoDosTokens(tokenIds, recursoId, sentido, quanto): boolean`; a preferência ligada | F2 |
| `stores/{conexaoDosJogadoresStore, puxarTelaStore}.ts`, `janelasDaMesa/controle.ts` | ms por jogador; "aproximar" e casas; janelas abertas | H1 |
| `stores/paginaMostradaStore.ts` | `mostrar(pagina, para: readonly string[]): void` · `recolher(): void` | H2 |

## 7. Módulos vazios

Regra: a assinatura é a do contrato da frente, exceto onde este documento a muda (marcado com **muda**). O vazio devolve o que está na coluna do meio, e com ele a tela não muda.

| Módulo | Vazio | Frente |
|---|---|---|
| `lib/sombra.ts` (no fim): `definirSombrasDaCena`, `sombrasNovasLigadas`, `versaoDaSombraPintada`, `definirSolDaCena`, `solDaCenaAgora` | `false`, `false`, `''`, nada, `null` | A1 |
| `regras/sombra/{sol, alturas}.ts` | `solDaCena` = `null`; `solParaAJanela` = a direção de hoje; `alturaDoObjeto`, `alturaDoCarimbo` = o campo, senão 1; `alturaDaParede` = o campo, senão 1,8 | A1 |
| `pixi/sombra/noEditor.ts`, `player/vista/sombrasNaCena.ts` | contêineres vazios, sem evento, `visible = false` sob máscara | A1 |
| `regras/luz/{formaDaLuz, passagem, claroDaJanela}.ts` | o mesmo polígono; `true`; `null`; a mesma luz; lista vazia. **Muda:** `clarosDasJanelas(map, periodo: Periodo, sol: SolDaCena ou null)` com o `SolDaCena` da A1 | A2 |
| `pixi/luz/clarosDasJanelas.ts`, `player/vista/clarosDasJanelasNaCena.ts` | **Muda:** `atualizar(map: MapData, quando: QuandoDoSol): void`, sem corpo | A2 |
| `pixi/luz/noMundo.ts`: `porNoMundo(mundo, nos, acima)` | corpo de verdade: a ordem de hoje, com um teste de paridade; `MapaDeLuz.nos` = `[sprite]` | A2 |
| `stores/passagemDaLuz.ts`, `lib/sons/nivelDaMusica.ts`, `pixi/canvas/ponteiro/giroDoCone.ts` | `null`; `null`; nada | A2 |
| `lib/linhaDeVisao.ts`: `trechoSegura`, `distanciaAoTrecho` | corpo de verdade. Nada muda, porque nenhum trecho tem `soDePerto` até a A2 ligar `visionSegments` | A2 |
| `regras/bordas/pecas.ts`, `lib/nevoa/bordasParaJogador.ts` | lista vazia; `undefined`. `bordasParaJogador` com corpo de verdade | B |
| `pixi/bordas/bordasNoEditor.ts`, `player/vista/bordasNaCena.ts`, `AguaDoMapa.setMargem` | camada vazia; nada | B |
| `regras/interior/acabamento/indice.ts`, `arrumacoesNovas.ts`, `estado/indice.ts`, `oQueEstaEmCima.ts` | as mesmas peças, numa lista nova; `null`; o mesmo mapa; os mesmos ids e `false`. `estado/indice.ts` já existe desde o passo 1 | D |
| `regras/conjuntos/porNoMapa.ts`, `regras/masmorra/indice.ts` (`montarMasmorra`; `gerarMasmorra` nasce com a D), `lib/edicaoEmMassa/mudarVarios.ts` (`mudarVarios`, `destravarNoPiso`) | o mesmo mapa. Desde o passo 1, porque as ações da seção 6 os chamam | D, D, E2 |
| `pixi/moveis/tintaDoDesgaste.ts`, `pixi/canvas/ponteiro/pincelDoConjunto.ts`, `ficaEmCima` em `lib/doMobilia/catalogo.ts` | `0xffffff`; nada; corpo de verdade | D |
| `pixi/copas/carimbosComCopas.ts`, `player/vista/{tetosDeDentro, copasNaCena}.ts`, `lib/nevoa/tetosAbertos.ts` | o renderer de hoje mais um contêiner vazio; vazio; nada; conjunto vazio | E1 |
| `net/sessao/nevoaDoGrupoNaSessao.ts` | nada; `savedGroupFog()` = o que foi restaurado, para não perder o dado | E1 |
| `lib/videoDoObjeto.ts`, `pixi/videosDosObjetos.ts`, `player/vista/{videosNaCena, fundoNaCena}.ts` | a leitura veio no passo 1; `videoParaJogador` de verdade no passo 2; o resto vazio | E2 |
| `lib/fundo/cortadorDoFundo.ts`, `net/sessao/fundoNaSessao.ts`, `net/ponte/fundoNaPonte.ts`, `player/conexao/despachoDoFundo.ts` | `pronta` = `false`; nada a mandar; nada; nada | E2 |
| `regras/movimento/{jeito, altura, paredes, terreno, custo, rota, rotulo, caminhoComCusto}.ts` | `'andar'`; 0; as paredes de hoje; `TERRENO_NEUTRO`; `cellsBetween`; a rota de hoje; o mesmo texto. **`movimentoParaOJogador` com corpo de verdade** | F1 |
| `lib/condicoes/efeitosNaFicha.ts`, `pixi/canvas/desenho/efeitosNoMapa.ts` | `undefined` e a mesma referência em tudo | F1 |
| `lib/molduras.ts`, `lib/segundaBarra.ts`, `pixi/fichas/aparenciaDasFichas.ts`, `pixi/canvas/desenho/aparenciaNoMapa.ts`, `pixi/fichas/moldura/{medidas, vistaDaMoldura}.ts` | leitura de verdade; `null`; `barras` como veio; `SEM_APARENCIA`; o raio de hoje; `null` | F2 |
| `lib/nevoa/areasParaJogador.ts`, `pixi/canvas/desenho/areasNoMapa.ts`, `player/vista/areasNaCena.ts`, `doApp/vigiaDasAreas.tsx` | `undefined`; `destruir` vazio; nada; `null` | G |
| `net/sessao/mesaAoVivoNaSessao.ts`, `net/ponte/conexaoNaPonte.ts`, `player/conexao/despachoDaMesaAoVivo.ts`, `player/vista/irAoPonto.ts` | nada a mandar; nada; nada; as 4 linhas de hoje | H1 |
| `regras/calendario/{horaSolar, horaDaSessao}.ts` | `ceuDaCena` e `horaDoSolDaAventura` = `null`; `mudouOCeu` = `false`; `ligarCalendarioNoVisual` = a mesma aventura (esta, em `horaDaSessao.ts`, desde o passo 1) | H2 |
| `net/ponte/campanhaNaPonte.ts`, `player/conexao/{despachoDaCampanha, pedidosDaCampanha}.ts`, `stores/cartas/pedidoDaJogadora.ts` | nada; nada; nada; `'nao-pode'` | H2 |
| Componentes: `LigarVisualNovo` (0); `SombrasDaCena`, `AlturaDaSombra` (A1); `LuzVivaDaCena`, `FormaDaLuzControls`, `JanelaDePertoControls` (A2); `BordasDoMapaControls`, `BordaDaTextura` (B); `EstadoDaSala`, `SalvarConjunto`, `ConjuntoControls`, `GerarMasmorra` (D); `CoberturasDaCena`, `CopaDoCarimbo`, `ReiniciarNevoa`, `NevoaDaMesa` (E1); `EdicaoEmMassa`, `FundoParaJogadores`, `VideoDoObjetoFicha` (E2); `MovimentoDaFichaControls`, `CustoDaAreaControls`, `EfeitosNasFichasDaCena` (F1); `FichasDaCena`, `VidaNaFicha` (F2); `GolpesDaCena`, `AreaDaFichaControls` (G); `PuxarTela`, `AvisoDaPuxadaNoMapa`, `AvisoDaPuxada`, `SeloDaConexao`, `BotaoDaJanela`, `JanelasDaMesaNoEditor`, `PlayerSussurro` (H1); `BarraDoMestre`, `PreferenciaDaBarra`, `CartasNoLivro`, `ItensDoMenuDaCampanha`, `CampanhaDoJogador` (H2) | `null`. Quem monta não põe moldura nem título em volta: ficha vazia no Livro seria mudança de tela. `cartaoDaArea` (G) e `cartaoDoMovimento` (F1) = `[]` | cada uma |

`LigarVisualNovo` é o único com corpo de verdade (seção 2): nasce escondido, porque `faltaVisualNovo` é falso enquanto os `com...` são neutros.

**Vazios sem quem chame no fim do passo 3**, de propósito: quem os chama é um arquivo da própria dona, e a frente liga os dois juntos.

| Módulo | Quem vai chamar | Frente |
|---|---|---|
| `regras/luz/formaDaLuz.ts`, `lib/sons/nivelDaMusica.ts` | `pixi/mapaDeLuz.ts`, `pixi/drawLights.ts`, `lib/luzNaFicha.ts` e o ritmo da luz | A2 |
| `regras/luz/claroDaJanela.ts` | `pixi/luz/clarosDasJanelas.ts` e `player/vista/clarosDasJanelasNaCena.ts`, que já são chamados | A2 |
| `regras/bordas/pecas.ts` | `pixi/bordas/bordasNoEditor.ts` e `player/vista/bordasNaCena.ts`, que já são chamados | B |
| `regras/movimento/rota.ts` | a régua do arrasto (`pixi/canvas/ponteiro/passoDaFicha.ts` e `player/vista/medidaERotulos.ts`) | F1 |
| `pixi/fichas/moldura/vistaDaMoldura.ts` | `pixi/tokensRenderer.ts` | F2 |
| `stores/vidaNaFichaStore.ts` | `components/ficha/VidaNaFicha.tsx`, `pixi/tokensRenderer.ts` | F2 |
| `lib/fundo/cortadorDoFundo.ts` | `net/ponte/fundoNaPonte.ts` | E2 |
| `regras/sombra/sol.ts` | `pixi/sombra/noEditor.ts` e `player/vista/sombrasNaCena.ts`, que já são chamados (item 2) | A1 |
| `stores/{conjuntosStore, ferramentaDoConjunto}.ts` | `components/interior/ConjuntoControls.tsx` e `pixi/canvas/ponteiro/pincelDoConjunto.ts` | D |
| `player/PlayerSussurro.tsx` | `player/PlayerChat.tsx` | H1 |
| `components/puxar/PuxarTela.tsx`, `components/janelas/BotaoDaJanela.tsx` | `doApp/telaDoEditor.tsx`, pelas props `puxarTela?` e `janelaDoMapa?` de `PaginaMesa` | H1 |

`stores/{puxarTelaStore, cartasStore, paginaMostradaStore}.ts` e `janelasDaMesa/controle.ts` nascem com a frente dona (H1, H2): ninguém os lê ainda.

Muros da guarda: `regras/` não importa `net`, `pixi`, `stores` nem React; `components/` e `screens/` não importam `net/` (tipo de rede sai por `tipos/rede.ts`, valor por `servicos/`).

## 8. Arquivo e frente dona (f)

**Regra:** depois da frente 0, cada arquivo tem **um** dono por vez. Arquivo marcado "costureiro" não tem dono: quem precisar manda o bilhete de encaixe. Ondas, do goal: 2 = A1, A2, C (levantamento), D (15, 16, 18, 19), E, F (33, 34, 22), H, I; 3 = B, C (arte), D (17), F (30, 31), G, H (resto), I; 4 = item 5, item 28, costura final.

**Dentro de uma frente com dois contratos, um agente só, em sequência:** E1 e E2 podem correr juntos (não dividem arquivo depois da frente 0). F1 e F2 são o mesmo agente: 22 (F1), 33 e 34 (F2), 30 e 31 (F1). H1 e H2 correm juntos, com as duas trocas da tabela.

### 8.1 Só o costureiro (todas as linhas entram na frente 0)

`types/map.ts` · `types/tools.ts` · `lib/mapFile.ts` · `lib/doMapFile/{camposDoFormato8, formato8}.ts` · `lib/versaoDoFormato.ts` · `lib/formatoDosArquivos.ts` · `lib/mapaNovo.ts` · `lib/adventure.ts` · `lib/fogFilter.ts` · `lib/nevoa/{pacoteDoRecorte, pecasParaJogador, paredesDaPortaSecreta, zonaComoChao, faseDosObjetosEPinos}.ts` · `lib/camadas/ordem.ts` · `lib/carimbos.ts` · `lib/entityClone.ts` · `net/hostSession.ts` · `net/hostBridge.ts` · `net/contratoDaSessao.ts` · `net/protocolo/*` · `net/sessao/{estadoNaSessao, rotaNaSessao, opcoesDaSessao, recorteNaSessao, entradaNaSessao}.ts` · `net/ponte/{tiposDaPonte, aberturaDaSalaNaPonte, mensagensNaPonte}.ts` · `net/visaoDeTeste/visaoDeTeste.ts` · `player/{playerConnection.ts, PlayerView.tsx, main.tsx}` · `player/conexao/{estado, contrato, envios, despachoDaEntrada}.ts` · `player/pagina/ordemDosEstilos.ts` · `player/vista/{montarCena, cena, redesenho, relogiosDaCena, cameraDaCena, visualNovoNaCena, carimbosNaCena}.ts` · `pixi/PixiCanvas.tsx` · `pixi/canvas/{camadasDoMapa, montagemDoEditor, limpezaDoEditor, reacoesDoMapa, imagemDaCena, estadoDoGesto, teclado}.ts` · `pixi/canvas/desenho/{renderersDoMapa, montagemDasFormas, fichasNoMapa}.ts` · `pixi/canvas/ponteiro/{apertar, apertarNaSelecao, mover, soltar, soltarFora, alcasDaSelecao}.ts` · `pixi/{modoDoGesto, cursorPolicy, shapesRedraw, pilhaDeCamadas}.ts` · `stores/{mapStore, shapesSubscription, tokensSubscription}.ts` · `stores/mapa/{estado, acoesDaCena, acoesDosObjetos, copias}.ts` · `stores/aventura/estado.ts` · `tipos/rede.ts` · `App.tsx` · `doApp/{telaDoEditor, propsDaSala, ponteDaSalaDoApp, useAvisosAsPontes, useVisaoDeTesteNoEditor}` · `components/{PropertiesPanel, GrupoCompacto, RoomPanel}.tsx` · `components/labels.ts` · `components/livro/{PaginaCena, LivroDoMestre, PaginaJogos}.tsx` · `lib/{keymap, toolProperties, toolVariants}.ts` · `main.css` · `player.css` · `client/package.json` e o lock · `lib/campanhaInteira.idaEVolta.test.ts` · os `CLAUDE.md` das pastas.

### 8.2 Uma dona só, do começo ao fim

| Frente | Arquivos (além dos que ela cria) |
|---|---|
| A1 | `regras/sombra/*`, `pixi/sombra/*`, `player/vista/sombrasNaCena.ts`, `lib/sombra.ts`, `pixi/{paredeEmPecas, paredesComMaterial, paredesDesenhadas, rasterDosMoveis}.ts`, `pixi/moveis/{chaveDoMovel, chaveDesenhada}.ts`, `carimbos/arte.ts`, `components/livro/{FichaDoObjeto, FichaDoCarimbo, FichaDaParede}.tsx` |
| A2 | `regras/luz/*`, `pixi/luz/*`, `lib/{luzViva, ritmoDaLuz, periodo, visibility, linhaDeVisao, npcWatch, darkness, luzNaFicha}.ts`, `types/mapa/luzes.ts`, `pixi/{drawLights, drawEditHandles}.ts`, `lib/{handleHitArea, hoverHitTest}.ts`, `stores/mapa/{fatiaDaCena, fatiaDasParedesESalas, fatiaDasPortasEEscadas}.ts`, `lib/doTokenLibrary/extrasDaPeca.ts`, `lib/fabricaDoMapa/paredes.ts`, `doApp/{propsDaLuz, propsDaParede}.ts`, `components/{LuzDaCenaRapida, LightControls, RitmoDaLuzControls, WallStyleControls}.tsx` |
| B | `regras/bordas/*`, `pixi/bordas/*`, `lib/{terrenoDoChao, planoDasTexturas}.ts`, `pixi/agua/*`, `pixi/{aguaDoMapa, drawTexturas}.ts`, `components/TexturasControls.tsx` |
| C | as pastas de arte, um arquivo por peça; **um** integrador para os catálogos (`lib/doMobilia/catalogo.ts`, `lib/mobilia/*`, `carimbos/novos/*`, texturas) |
| D | `regras/interior/*`, `regras/masmorra/*`, `conjuntos/*`, `components/{interior, masmorra}/*`, `components/NadaSelecionado.tsx`, `stores/mapa/fatiaDoInterior.ts`, `lib/doMobilia/mudancasDoMovel.ts`, `pixi/{drawPropSilhouettes, pecasQueMexem, propInteraction}.ts`. Não tocar em `regras/interior/plantaAntes/` nem em `arrumacaoTaverna.test.ts` |
| E1 | `pixi/copas/*`, `pixi/telhadosRenderer.ts` (904), `lib/nevoa/{faseDoPacote, tetosAbertos}.ts`, `player/vista/{telhadosNaCena, tetosDeDentro, copasNaCena, camadasDoMapa}.ts`, `lib/savedTable.ts`, `net/sessao/{nevoaDoGrupoNaSessao, memoriaNaSessao}.ts`, `net/ponte/{metodosDasRevelacoesNaPonte, gravacoesNaPonte}.ts`, `stores/telhadosNoEditor.ts`, `components/GridControls.tsx`, `components/nevoa/*` |
| E2 | `lib/{edicaoEmMassa, importarMapa, fundo}/*`, `lib/{midia, midiaDaPasta, imageImport}.ts`, `net/protocoloDoFundo.ts` e os módulos do fundo, `pixi/{videosDosObjetos, drawPropLooks, escolhaDoEditor}.ts`, `player/vista/{constantes, chaoNaCena}.ts`, `stores/mapa/{fatiaDoTerreno, fatiaDaSelecao}.ts`, `stores/cutscenesStore.ts`, `components/CarimbosControls.tsx`, `components/livro/CabecaDaSelecao.tsx`, `doApp/{arquivoDoEditor, livroDoMestreNoEditor}.tsx` |
| F (F1 e F2) | `regras/movimento/*`, `lib/{movementRules, moveValidation, cliqueParaAndar, condicoesProprias}.ts`, `lib/agua/empurraoDaComporta.ts`, `stores/mapa/moverFicha.ts`, `pixi/canvas/ponteiro/passoDaFicha.ts`, `pixi/drawMeasurementIndicator.ts`, `player/conexao/{movimento, pedidosDoMapa, pedidosDaFichaNoMapa, ajudantesDoEstado}.ts`, `lib/condicoes/*`, `net/sessao/{movimentoNaSessao, fichaNaSessao, esperasEMesaNaSessao}.ts`, `net/playerChanges.ts`, `player/vista/{gestos, gestosNoPalco, medidaERotulos, fichas}.ts`, `player/drawPlayerMeasure.ts`, `pixi/tokensRenderer.ts` (886), `pixi/drawTokenHealth.ts`, `pixi/fichas/*`, `lib/{vidaDaFicha, vidaPeloMenu}.ts`, `stores/vidaPeloMenu.ts`, `components/{ItensDaAparenciaDaFicha, MenuDaSelecao, TokenContextMenu, MovementControls}.tsx`, `components/livro/FichaDoToken.tsx`, `components/painelDePropriedades/regiao.tsx`, `components/condicoes/editor/*`, `doApp/vigiaDosRastros.tsx`, `pixi/canvas/ponteiro/paradasDoArrasto.ts`, `pixi/canvas/desenho/{efeitosNoMapa, aparenciaNoMapa}.ts`, `player/{MenuDaFichaDoJogador.tsx, playerTokenDrag.ts, campoNoJogador.ts}`, `player/pagina/{avisosERecusas, usarMedidaEConversa}.tsx` |
| G | `lib/batalha/{area, zona, aura, golpe, combate, mesa, alcanceDoCartao}.ts`, `lib/batalha/{alcance, doCombate, doGolpe, daVista, mecanica}/*`, `net/batalha/*`, `stores/batalha/{nucleo, miraNaMesa}.ts`, `stores/batalha/doGolpe/*`, `stores/{mesaDaAventura, arenaStore}.ts`, `pixi/drawZonas.ts`, `components/batalha/*`, `animacoes/golpe/*`, `lib/treino/*` |
| H1 | `lib/{dice, chat, chatStore}.ts`, `components/{DiceControls, DiceDock, MasterChatPanel, FichaDePersonagemDialog, RpgDialogs}.tsx`, `net/sessao/{sinaisNaSessao, correioEChatNaSessao, respostasDoMestreNaSessao, mesaAoVivoNaSessao}.ts`, `net/ponte/{metodosDaMesaNaPonte, vigiaDasConexoesNaPonte}.ts`, `player/{PlayerChat, PlayerPanel}.tsx`, `player/conexao/{socketEVoltaDeQueda, pedidosDeConversa, despachoDasNotas}.ts`, `player/pagina/{painelDoJogador, faixasECantos, usarMenusNotasECaminho}`, `lib/dados3d/rolagemLivre.ts`, `components/dados3d/CamadaDeRolagens.tsx`, `lib/nevoa/avisosParaJogador.ts`, `doApp/salaDoEditor.tsx`, `janelasDaMesa/*`, `client/vite.config.ts`, `player/painel/props.ts` |
| H2 | `documentos/*`, `lib/cartas/*`, `regras/{cartas, calendario}/*`, `lib/{agendaDaCampanha, mesaNoArquivo}.ts`, `components/AgendaSection.tsx`, `stores/aventura/{fatiaDosBaralhos, fatiaDaBarra}.ts`, `lib/{barraDoMestre, campanhaNumArquivo}/*`, `net/campanha/*`, `net/ponte/campanhaNaPonte.ts`, `components/{ScenesSection.tsx, livro/PaginaDocumentos.tsx, livro/PaginaSons.tsx, livro/paginaDosSons/LinhaDoSom.tsx, livro/AlavancasDoMapa.tsx, documentos/FichaDoDocumento.tsx}` |
| I | `lib/collision.ts`, `lib/nevoa/fichasParaJogador.ts` (a fala da ficha que nenhuma tela desenha) depois do passo 2 |

### 8.3 Duas frentes precisam: quem vai primeiro

| Arquivo | Ordem |
|---|---|
| `pixi/mapaDeLuz.ts` (962) | A2 na onda 2, começando por tirar a parte pura (:62-440) para `pixi/luz/partePura.ts`. O item 5 (sombra da tocha) só na onda 4, com um dono só, depois de A1 e A2 fechadas |
| `pixi/drawProps.ts` | frente 0 põe as linhas de D e E2; depois só A1. O vídeo mora em `pixi/videosDosObjetos.ts` |
| `pixi/drawCarimbos.ts` | frente 0 põe `fantasmas`; depois só A1. A copa mora em `pixi/copas/` |
| `pixi/telhadosRenderer.ts` | só E1. A sombra do telhado pelo sol da A1 entra por bilhete: ler `solDaCenaAgora()`, com a constante de hoje de reserva |
| `lib/nevoa/faseDoPacote.ts` | frente 0 põe as linhas de B; depois só E1 |
| `lib/nevoa/faseDasFichasELuzes.ts`, `faseDasParedesTetosEVisao.ts` (881) | A2 na onda 2, F1 (item 31) depois. **A F emenda os itens 30 e 31 sem parar entre as ondas:** antes de abrir um destes dois, a F1 confere no kit do goal que o item 24 da A2 já está costurado (`estado/item-24.json`). Se não está, faz o resto do 31 e deixa estas linhas no bilhete |
| `lib/luzDoItem.ts` | a frente 0 pôs a fonte da luz das condições; depois só A2. A F1 não edita: chama `definirFonteDasLuzesDosEfeitos` |
| `stores/batalha/miraNaMesa.ts` (`pegadaDoToken`), `stores/mesaDaAventura.ts` (`posicaoDoToken`) | são da G (a frase do contrato da G que dá `mesaDaAventura.ts` à F não vale). Uma exceção: o tamanho da condição (item 31) entra pela F1, num commit só, antes de a G começar. As duas leem `token.size` do mapa do MESTRE e passam a ler `tokensComOsEfeitos`; na página da jogadora a ficha já chega com o tamanho certo, e trocar lá também dobraria a conta |
| `net/sessao/fichasRaiosETrancasNaSessao.ts`, `lib/nevoa/{raio, faseDasCamadasEDosOlhos, faseDasSalasSecretas}.ts` | frente 0 encaixa; F1 na onda 3 |
| `stores/mapa/fatiaDaSelecao.ts` | frente 0 põe `comOsDeCima` (D); depois só E2 |
| `stores/mapa/fatiaDoTerreno.ts:298` ("Apagar todos" apaga o travado) | E2 conserta; a frente I pula este bug |
| `lib/periodo.ts` | só A2. A mistura da tinta com os `pesos` da hora é escrita por ela, com a fórmula da H2 |
| `lib/batalha/{movimentoEmBatalha, previaDoPasso, alcanceNoCampo}.ts`, `stores/batalha/arrastoDoMestre.ts` | são da F1, não da G |
| `player/pagina/usarMenusNotasECaminho.ts` | frente 0 põe as duas linhas da F1 (:88, :106, `mapaParaAndarDaFicha`) e a do foco; depois só H1 |
| `lib/dice.ts`, `components/DiceControls.tsx` | H1 primeiro. A barra (H2) guarda a fórmula como texto e usa o leitor da H1 |
| `components/livro/PaginaMesa.tsx` | montagens na frente 0; depois só H1 |
| `stores/aventura/fatiaDasCenas.ts` | `setNevoaDoGrupo` na frente 0; depois só H2 |
| `lib/doMobilia/catalogo.ts` | `ficaEmCima` na frente 0; depois só o integrador da C |
| `regras/sombra/alturasDosMoveis.ts` (gerado) | A1 cria o gerador; o integrador da C o roda ao fim de cada lote |
| `pixi/drawTexturas.ts`, `pixi/aguaDoMapa.ts` | se a I mexer em desempenho, na onda 2; na onda 3 são de B |
| Edição em massa de altura (E2) | usa `definirAlturaDaSombra`, da A1: a linha da altura entra quando a A1 fechar |
| `desktop/src-tauri/*` | um escritor por vez, na fila `rust`: conjuntos na lista `ENTRAM` do teste de `escopo.rs` (passo 4 da frente 0; a linha do `escopo.json` entrou no passo 1), janela da mesa (H1, item 37), `documentos/pdf/**` no `fora` (H2) |

## 9. O mapa que usa tudo, no teste da campanha (g)

Em `lib/campanhaInteira.idaEVolta.test.ts` (1.210 linhas), com os dados em `lib/__fixtures__/campanhaDoVisualNovo.ts` (novo), para o teste não inchar. Pasta própria `adv_visual`, com quatro cenas. **As cenas que já existem não ganham campo**: elas provam que o mapa antigo continua no formato de antes. Todo valor foge do padrão: leitor que troca pelo padrão cai no vermelho.

| Cena | Campos e valores |
|---|---|
| **Torre** (coberta) | `sombras { ligado: true, pe: { largura: 0.8, forca: 0.55 }, sol: { modo: 'fixo', direcao: 210, comprimento: 1.2, desfoque: 0.4, forca: 0.35 }, fichas: { ligado: false, forca: 0.45 }, luzes: { ligado: true, forca: 0 } }` · objeto com `alturaDaSombra: 3.5`, carimbo com `0`, parede partida por porta com `1.25` nos pedaços · `coberturas { telhado: { ligado: true, forca: 85 }, copa: { ligada: true, forca: 90, clareira: 4 } }`, sala com `roof`, modelo e cor · carimbos `pedras` com `copa: true` e `arvore` com `copa: false` · `movement { maxStepCells: 7, tokensOccupy: true, terreno: { agua: 2.5, escalar: 3 } }` · `efeitosNasFichas { visao: true, luz: true }` · `visualDasFichas { ligado: true, moldura: 'ferro', grossura: 130, sai: 40, segundaBarra: { ligada: true, recurso: 'sp', soMestre: true } }` · guarda com `moldura { id: 'osso', sai: false }`, `movimento { jeito: 'voar', altura: 2.5, doDono: ['nadar', 'voar'] }` e duas `areas`: "Nuvem de veneno" (raio 2, dois furos, uma casa a mais, `gira`, `paredes`, `aoEntrar` com dano 10) e "Olho do capitão" (leque 3, `secret`) · heroína com `movimento { altura: 3 }` · `golpes { quais: 'todos', tamanho: 3 }` |
| **Vila** (ao ar livre) | `bordas { semente: 4242, beira: { ligado: true, valor: 70, folhas: false }, parede: { ligado: true, valor: 55, teias: false }, encontro: { ligado: true, valor: 65, texturas: { grama: 'quebrada', conves: 'reta' } }, margem: { ligado: false, valor: 40, pedras: false } }` · um rio `secret` · `movement { terreno: {} }` (tem de voltar vazio, não sumir) · porão com `custoDeAndar: 1.5` · sala com mesa e, em cima, um crânio `emCima`; cadeira `desgaste: 'queimado'`; mesa `secret` com um vaso `emCima`; `estadoDoInterior { estado: 'queimada', forca: 70, vez: 2, sujeira: false, mexidas: [a cadeira], tiradas: [um banco], postas: [{ kind: 'prop', id: 'entulho-1' }, { kind: 'carimbo', id: 'fuligem-1' }] }`, com os dois no mapa · `background` de imagem e `fundoDoJogador { ligado: true }` · objeto com vídeo `.webm`, `pausadoEm: 2.5`, `opacidade: 0.8`; outro `.mp4` sem os opcionais |
| **Farol** (luz) | `luzViva { realce: { ligado: true, valor: 45 }, brilho: { ligado: false, valor: 35 }, janelas: { ligado: true, valor: 80 }, anoitecer: { ligado: true, valor: 8 } }` · luz com `forma { claro: 40, cone: 90, giro: 45 }` e ritmo `'crepita'` · janela sem porta com `janelaDePerto: 3` e uma porta secreta ao lado (o leitor já tira o campo de quem tem porta; a trava do recorte se prova com o mapa em memória, sem passar pelo arquivo). Quando a A2 criar os ritmos novos, somar uma luz `'tocha'` e uma `'musica'` |
| **Antiga** | nenhum campo novo: volta sem as chaves, sem `versaoDoFormato`, e o arquivo sai byte a byte igual ao de antes do goal |

**Na aventura (também na `adv_visual`, decisão 42; `adv_reino` continua sem campo novo):** `nevoaDoGrupo`; `mesa.explorado.grupo` com duas cenas, uma com `secretas`, e uma saída; arranjo com `acabamento { emCima: false, emCimaQuantos: 5, encher: false, encherPorCento: 120 }`; um conjunto de 3 peças; condição criada com `naFicha { visao: 2.5, tamanho: 0.5, luz }` posta numa ficha por 2 turnos; habilidade na mecânica 17 com `aDedo`, `poupa: 3`, zona que gira e para na parede, `visual`; linha de conversa com `npc` e outra torta, sem `fromMaster`; documento com `pdf` (12 páginas, um marcador); um baralho de 3 cartas e uma mesa com carta no monte, na mão, fechada na mesa, no descarte e na mão do mestre; `agenda` com `minuto: 1110` e calendário de 3 meses, semana de 5, 2 luas e 2 estações, `mudaALuz`, `forcaDaLua: 0.3`, `dataParaTodos`; `periodo: 'tarde'`; `barra` com 6 casas, uma por tipo de ação.

**O que confere, nesta ordem:**

1. Gravar, abrir, mudar uma coisa pela loja, gravar e abrir de novo devolve tudo igual (`compararCampoACampo`). `versaoDoFormato` é 8 nas três cenas novas.
2. Valor torto (um por campo) some ou vai ao limite, e o resto do mapa abre. Campo de fio posto à mão (`bordasVistas`, `areasVistas`, `tetoAberto`, `molduraNaTela`, `segundaBarra`) é descartado.
3. **Recorte.** No pacote da jogadora, como texto, não aparece: `estadoDoInterior`, `semente`, `"beira"`, `efeitosNasFichas`, `naFicha`, `doDono`, `visualDasFichas`, `"moldura"`, `"golpes"`, `"areas"`, `aoEntrar`, os nomes das duas áreas, `fundoDoJogador`, o vaso da mesa escondida, `janelaDePerto` na porta secreta, `minuto`, `calendario`. Aparece: `sombras`, `luzViva`, `coberturas`, `forma`, `emCima`, `desgaste`, `custoDeAndar`, `molduraNaTela`.
4. **O que não vai ao disco.** O texto de um sussurro e o de uma rolagem reservada não estão em nenhum arquivo nem no `localStorage`. O `size` gravado da ficha com a condição continua 1.
5. A tabela `QUEM_GRAVA_NA_PASTA_DO_APP` (:606) ganha uma linha por módulo novo que abre a pasta do app; o teste de :884 compara a lista exata. Conjuntos = `'entra'` (a linha da tabela, a do `escopo.json` e o `gravarConjuntos([])` da prova entraram no passo 1, porque o módulo novo já deixaria o teste vermelho; o teste de `escopo.rs` entrou no passo 4); PDF = `'fora'`; o importador da campanha = `'entra'`.

Com os módulos vazios, os itens 1, 2, 4 e 5 já ficam verdes na frente 0. Do item 3, o que depende de peça calculada por função ainda neutra (`bordasVistas`, da B; `areasVistas`, da G; `tetoAberto`, da E1) entra como **ausente**, na lista `aindaNeutro`, e cada frente troca a linha dela por bilhete; `molduraNaTela` já sai desde o passo 2 e é conferida como presente. **A janela de perto ainda mostra de longe:** a linha `FALTA A FRENTE A2` guarda o orc que a Nara vê a 3,5 casas de uma janela de 2; fica vermelha quando a A2 encher o item 24, e aí ela troca por `not.toContain`. O vaso da mesa escondida já não vai no pacote: a D encheu `emCimaDeEscondido`, e a linha do teste virou `not.toContain`. A metade do sussurro no item 4 só prova de verdade quando a H1 encher `masterSussurro` (hoje ele não sai da página); a da rolagem reservada já é a de verdade. O `it` da campanha num arquivo (item 46) nasce com a H2.

## 10. Decisões do Claude (h)

| # | Decisão | Por quê |
|---|---|---|
| 1 | O botão liga só aparência; terreno e efeitos de condição só nascem em mapa novo | Um botão de beleza não muda regra no meio da campanha. No mapa antigo, cada um tem a chave em "Esta cena" |
| 2 | Cada `com...` só põe o que falta | O que o mestre desligou fica desligado, e o botão some quando não há mais o que ligar |
| 3 | Na frente 0 o mapa novo ainda nasce como hoje | Gravar no formato 8 sem nada na tela seria custo sem ganho; cada frente liga a sua no fim |
| 4 | Um campo de altura só, `alturaDaSombra`; 0 = sem sombra, não "rasteiro" | O mestre que apaga a sombra de um muro não quer que a ficha passe por cima dele |
| 5 | A hora de desenhar é solar, 0 a 24; o minuto do relógio não sai da agenda | A mesma conta serve ao mestre e ao jogador, e a hora de verdade não vaza |
| 6 | Sol fixo ou sem sol na cena vence o calendário | A escolha da cena é mais específica |
| 7 | Cena interior não recebe a hora | Quem está no porão não percebe que anoiteceu |
| 8 | Os dois parâmetros de `luzParaJogador` viraram um objeto | A2 e H2 pediam o mesmo lugar |
| 9 | `limitarComPasso` novo; `limitarNaFaixa` fica como está | A de hoje arredonda para inteiro e outras partes dependem disso |
| 10 | Os leitores do mapa ficam em `camposDoFormato8.ts` | `mapFile.ts` tem 949 linhas e onze frentes pediam linha |
| 11 | As faixas novas do jogador ficam em `visualNovoNaCena.ts` | `montarCena.ts` tem 985 linhas |
| 12 | Os ritmos novos de luz não entram na união na frente 0 | Um tipo sem desenho seria uma opção que não faz nada |
| 13 | `ADVENTURE_VERSION` não sobe | Subir trancaria a aventura inteira para leitura no app antigo. O risco está na seção 12 |
| 14 | A parede de disfarce da sala secreta copia a altura da vizinha | Nenhum contrato tinha visto: a sombra mudaria de tamanho no trecho secreto |
| 15 | Mensagens parecidas ficam separadas | Tabela da seção 3 |
| 16 | A dona de `drawTexturas.ts` e `aguaDoMapa.ts` é a B | Sem os dois, os itens 8 e 9 não existem |
| 17 | O bug de "Apagar todos" fica com a E2 | É o mesmo arquivo da edição em massa |
| 18 | As cenas novas do teste ficam em pasta própria | As antigas continuam sendo a prova de que nada mudou |
| 19 | `lerMesasDeCartas` lê a mesa sem olhar os baralhos; a carta que o baralho não tem mais sai na loja (H2) | A mesa e o baralho moram em lugares diferentes do arquivo, e a leitura de um não deve depender do outro |
| 20 | Na dúvida a carta da mesa volta fechada, e a mesma carta em dois lugares fica no primeiro | Abrir por engano mostra segredo; repetir inventa carta |
| 21 | Regras de cartas de fábrica: tudo permitido e mão sem limite; baralho sem carta é guardado | O mestre monta o baralho aos poucos |
| 22 | `lerBarra` devolve as casas na ordem da barra, e a última escrita vence a repetida | É o que a tela mostra depois de pôr por cima |
| 23 | `apitoDoMinuto` e `levarAgendaA` com calendário já vieram no passo 1; comparar momentos pelo minuto fica com a H2 | Sem isso, passar a hora apagaria o calendário do arquivo |
| 24 | A ação de store passa pelos limites da leitura do arquivo; o torto não entra e não gasta passo | A tela não consegue guardar o que o arquivo recusaria ao abrir |
| 25 | Só o PRIMEIRO custo de área do mapa liga "Terreno custa mais" (`movement.terreno = {}`) | Quem desligou a regra depois não a vê voltar a cada área nova |
| 26 | A área presa nova nasce com 2 casas em volta, força 0,5, `#d9a441` e à vista (`AREA_NOVA`, `regras/areaPresa.ts`) | O contrato da G não dava o começo |
| 27 | Na mecânica 17, casa a dedo torta ou repetida é mecânica inválida; no mapa, ela só sai | A habilidade é tudo ou nada, como as outras peças; o mapa nunca deixa de abrir |
| 28 | A fala do mestre com opção (NPC, só na cena) não sai (`sent: false`) enquanto a H1 não encher | Sair sem a opção mandaria ao Global o que era só da cena |
| 29 | `savedGroupFog()` vazio devolve o que veio do arquivo | Salvar a mesa antes da E1 não pode apagar a névoa do grupo |
| 30 | A ordem que troca o jeito é `AppliedTokenEdit.movimento: { jeito, altura? }`; o que o mestre deixou (`doDono`) nunca vem na ordem | Um campo só, e a página não consegue se dar outro jeito |
| 31 | `setOwnTokenJeito` nasce já com corpo; `sendSussurro` nasce `false` | A regra do jeito já existe nos dois lados; a do sussurro é da H1, e mandar para uma mesa que o joga fora enganaria a jogadora |
| 32 | O olhar do guarda (`lib/npcWatch.ts`) pergunta como `'olho'` | O guarda longe da janela por distância não vê, como a jogadora |
| 33 | O limite da visão por condição viaja junto do raio (`comLimiteDaVisao`, em `lib/nevoa/raio.ts`) e corta depois da Sala com raio próprio | Nenhuma Sala devolve a visão de quem está cego |
| 34 | `areasVistas` sai sempre no pacote, e quem o preenche é o fim de `fogFilter.ts` | Só ali estão as paredes DO RECORTE; o que vier no mapa do mestre é jogado fora |
| 35 | Máscara `aDedo` torta no fio ou no `alcance` do cartão sai sozinha; na mecânica 17 continua inválida (27) | O cartão é só o que se mostra; a mecânica é o que se aplica |
| 36 | Tapete (`ehMovelDoChao`) fica no chão mesmo com `emCima` | Ele nunca tapa a mesa em que alguém o largou |
| 37 | Arrastar o móvel leva o que está em cima, mas a seleção mostrada segue sendo só ele; apagar também leva | A Ficha do livro não troca no meio do gesto, e nenhuma vela fica no ar |
| 38 | `tintaDaCena` recebe a passagem do período e o céu num objeto só, ainda sem uso | A2 e H2 enchem sem mudar a assinatura de novo |
| 39 | A chave das formas do editor leva `versaoDaSombraPintada()` | Mudar a sombra da cena refaz só o que tem sombra pintada |
| 40 | `BordasDoMapaControls` traz a própria moldura, como os outros da página Cena | Moldura de quem monta, com o componente vazio, seria mudança de tela |
| 41 | A ferramenta `'conjunto'` existe em tudo (nome, dica, cursor, atalho vazio) menos na barra | A D mostra com duas linhas; `components/labels.test.ts` avisa quem a mostrar sem querer |
| 42 | Os campos novos da aventura ficam na `adv_visual`, não na `adv_reino` | A `adv_reino` segue provando que a aventura de antes grava como antes; a prova de um campo novo não mexe nas dezenas de comparações dela |
| 43 | No mapa que usa tudo, `encontro.valor` é 65, `realce.valor` é 45, e `emCima` e `encher` do acabamento são `false` | 60, 60, `true` e `true` são os padrões: o leitor que perdesse o campo passaria verde |
| 44 | A mesa escondida do teste é `secret` ("Oculto para jogadores"), não `hidden` | `hidden` só esconde no editor do mestre |
| 45 | Recortar e colar uma sala leva o estado dela (saqueada, queimada) e as peças que ele tirou; copiar e duplicar, não | A sala recortada é a mesma em outro lugar: sem isto a volta ao arrumado e as peças tiradas se perdiam. A cópia nasce com o que está à vista |
| 46 | Altura pedida com jeito que não é voar é ignorada, não recusada | O jeito foi deixado pelo mestre; só a altura não vale. Um pedido estranho não prende a ficha |
| 47 | A troca de jeito cedo demais devolve a tela que vale, em vez de morrer calada | A página já trocou o jeito antes da resposta; calado, ela ficaria mostrando o que o mestre não tem |
| 48 | `paradas` no arrasto da jogadora é opcional | O arrasto de hoje não muda, e quem o enche (F1) é o dono de `gestos.ts` |
| 49 | A luz das condições entra no editor por uma fonte registrada em `lib/luzDoItem.ts` | Os três lugares que pintam luz já leem a lista de lá, e a F1 não disputa arquivo com a A2 |

## 11. Plano de escrita em 4 passos (i)

Um agente por vez, em sequência. Cada passo termina com um commit só dos próprios caminhos, e só depois o próximo começa. Nada é publicado entre um passo e outro.

| Passo | Escreve | Pronto quando |
|---|---|---|
| **1. Tipos e gravação** | seção 1 inteira, seção 2, as lojas da seção 6 com ação vazia ou de verdade, e a tabela "Passo 1" da seção 5. Inclui `CHAVES_DO_RECORTE` e a trava de `regionForPlayer`, porque o campo não pode existir sem elas | `tsc` limpo; guarda limpa; testes de `mapFile`, `versaoDoFormato`, `carimbos`, `movementRules`, `entityClone`, `adventure`, `documentos` verdes; um mapa antigo grava byte a byte igual |
| **2. Protocolo, sessão e recorte** | seção 3, seção 4, módulos vazios de `net/`, `lib/nevoa/`, `player/conexao/`, `regras/movimento/`, `regras/calendario/`, e a tabela "Passo 2" | `tsc` e guarda; testes de `net/hostSession.*`, `fogFilter`, `viewPatch`, `moveValidation`, `visibility` e `npcWatch` verdes; o recorte congelado (`lib/__fixtures__/recorte-*`) igual |
| **3. Desenho e tela** | módulos vazios de `pixi/`, `player/vista/`, `components/`, e a tabela "Passo 3". Primeiro os dois arquivos que abrem espaço em `montarCena.ts`, num commit só deles | `tsc` e guarda; `ordem.test.ts` verde; a foto golden das camadas **sem um pixel de diferença**; o app e a página do jogador abrem sem erro no console |
| **4. Teste da campanha** | seção 9 e `escopo.rs` | o teste da campanha inteiro verde; `cargo test` do escopo verde |

- `tsc`, testes, navegador, `cargo` e commit passam pela fila da máquina.
- Quem achar que uma linha deste documento não bate com o código **conserta a linha aqui** no mesmo commit e diz no retorno. O documento é a verdade das frentes; não pode ficar velho.
- Depois do passo 4, um agente novo confere: cada campo da 1.1 existe, é lido, é gravado e está na seção 4; cada módulo da seção 7 é chamado em algum lugar.

## 12. Riscos

1. **`montarCena.ts` (985) e `mapFile.ts` (949)** estão no teto. Se a extração do passo 3 não vier antes, a guarda trava. Também perto: `mapaDeLuz.ts` 962, `GrupoCompacto.tsx` 962, `telhadosRenderer.ts` 904, `contratoDaSessao.ts` 900, `hostBridge.ts` 900, `PropertiesPanel.tsx` 897.
2. **App de antes abre a aventura e apaga os campos novos ao gravar** (calendário, baralhos, barra, névoa do grupo). O mapa está protegido pelo formato 8; a aventura não. Só acontece com duas versões do app na mesma pasta.
3. **Vazamento por esquecimento.** Os três lugares que saem por cópia inteira são os perigosos: a sala (`estadoDoInterior`), a parede (`janelaDePerto` na porta secreta) e o mapa em `faseDoPacote.ts` (`bordas`). Os três têm trava e linha no teste.
4. **Vazamento pela falta.** Uma faixa sem mato, uma nuvem com buraco ou uma sombra de outro tamanho desenham o segredo. Por isso a conta da mesa, as paredes do recorte e a altura da vizinha.
5. **Janela por distância** depende de todo chamador que é luz passar `'luz'`. Quem esquecer apaga a luz na janela: visível, mas não vaza.
6. **Hora do calendário reenvia a tela inteira** a quem está ao ar livre, a cada passo da hora. É clique do mestre, não relógio, mas precisa ser medido com 5 jogadores.
7. **Remendo do fundo importado** pode aparecer como repetição numa arte muito variada. Limite assumido.
8. **O arrasto da mesa com as coisas em cima** usa o arrasto de vários com ids fora da seleção. O contrato da D não confirmou que ele aceita: conferir na construção.
9. **`pdfjs-dist`** (item 42) é dependência nova, por volta de 1 MB a mais, com um arquivo trabalhador próprio no pacote. Conferir licença, data e falhas conhecidas antes de instalar.
10. **Site do Lobby:** `components/batalha/` e `lib/batalha/` também entram nele. A mecânica 17 pede app e site publicados juntos.
11. **Os números de linha** valem para `6d7b45cfc`. Depois do passo 1 eles andam: procure pela vizinha.
12. **Mapa antigo com a casa num andar e os cômodos em outro.** Resolvido em 22/12/2026: o vínculo gravado (`parentId`) fica no arquivo, e o mapa abre e grava igual (125 de 125, os 109 de verdade inclusive). Quem não segue esse vínculo é o gesto: mover, girar, copiar, levar ao piso e apagar a casa usam `subtreeDoPiso` (`lib/roomNesting.ts`) e não mexem nos cômodos de outro andar. Esconder do jogador continua seguindo o vínculo (`subtreeIds`, `ancestorsOf`).

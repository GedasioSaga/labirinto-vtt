# Plano de construção: sistema de itens refeito

- Data: 26/11/2026. Base aprovada: `docs/design/itens-rework/prototipo.html` (bca88f9f) e as 18 decisões da aba "Como era x como fica" ("Confirmo, pode começar a trabalhar", PEDIDOS.md, 26/11 00:20).
- Porquê: `docs/levantamento-mecanicas-duplicadas.md` (achados 0, 1, 3, 4, 5, 8, 9, 10, 11, 23, 24) e as entradas de 25-26/11 no fim do PEDIDOS.md.
- Este arquivo é só plano. Nenhum código foi mudado para escrevê-lo. Os `arquivo:linha` foram lidos em 26/11 no `main` (58cf5641); conferir de novo antes de cada etapa, porque outros agentes estão mexendo na árvore.
- Regras do dono que valem para todas as etapas: nada de teste durante a construção (só na E7); trabalho direto na `main`, sem worktree; escritores só em caminhos disjuntos, e cada um commita só os próprios caminhos; não publicar sem ordem do dono; 1 jornada só por gestos antes de lançar.
- Premissa: o conserto das cópias de NPC (variação com vida própria: `lib/livros/combate.ts:495` `novaVariacao`, `lib/ligarFicha.ts`) chega pronto antes da E1. Daqui em diante, "cópia" = o `Personagem` de variação (`combate.modeloId`, `lib/livros/combate.ts:66`), um por token.
- Caminhos sem prefixo são relativos a `client/src/`.

## 1. Modelo de dados

### 1.1 Princípio

Três donos, cada um de uma coisa só:

| O quê | Dono único | Onde mora |
|---|---|---|
| O que o item **é** (regra, foto, preço de referência, efeitos) | Item do Acervo | `lib/acervoDeItens.ts`, índice do Acervo (do app, fora da aventura) |
| Quem **tem** o item, quantos, se está equipado, o pente | Vaga da mochila | `Personagem.mochila` (jogador: a ficha; NPC: a cópia). `Token.mochila` só para token sem ficha |
| As condições de alguém | Condição na ficha | `Personagem.condicoes` (jogador: a ficha; NPC: a cópia). `Token.conditions` só para token sem ficha |

O que é estado só da batalha (espera do arremesso, boomerang fora da mão, recarga adiada para a próxima vez, Escudo atual) mora no estado da batalha (`BatalhaDaCena`, `stores/batalhaFabrica.ts:54`), nunca na vaga.

### 1.2 O item único do Acervo (substitui `ItemDoCatalogo`, `lib/acervoDeItens.ts:88`)

Forma recomendada: um tipo só, com o campo `tipo` e blocos opcionais. Trocar o tipo no editor **esconde** os blocos que não servem, mas não os apaga (voltando ao tipo antigo, estão lá). Assim a conversão nunca perde campo.

Campos comuns (todo tipo):

| Campo | Tipo | Nota |
|---|---|---|
| `id` | `item_<uuid>` | igual ao de hoje |
| `nome`, `descricao`, `imagem`, `pasta` | como hoje | imagem: PNG, JPG, WEBP ou GIF até 2 MB (decisão 15) |
| `tipo` | um de: corpo, fogo, hibrida, municao, arremesso, consumivel, equipamento, outros | **novo**, obrigatório depois da conversão |
| `preco` | número ou `null` | referência; a banca pode ter preço próprio |
| `empilhavel` | boolean | padrão pelo tipo: Munição, Arremesso e Consumível empilham sozinhos |
| `luz?` | `LuzDoItem` (`types/map.ts:865`) | qualquer tipo; "Outros" é o caso comum (Tocha) |
| `requisitos?`, `marcas?` | como hoje | |
| `confira?` | lista de `{ texto, antes?, depois?, origem? }` | **novo**: os avisos "Confira" da conversão, com os números lado a lado. O mestre apaga ao conferir |
| `categoriaAntiga?` | texto | **novo**: a categoria de antes ("Fruta", "Tesouro"), guardada para não perder |

Blocos por tipo:

| Bloco | Tipos | Campos |
|---|---|---|
| `ataque` | corpo, fogo, hibrida (o tiro), arremesso | `dano` (número), `soma` (id de atributo ou vazio), `acao`, `alvos`, `alcance` = `FormaDoAlcance` (`lib/batalha/alcance/forma.ts:31`). "Alvo até X" = `alvo`; "Anel de X a Y" = `alvo` com `de`; linha, cruz, volta iguais; "Ponto que explode" = `ponto` com explosão |
| `golpe` | hibrida | `dano`, `soma`, `acao`, `alcance` (a parte que bate) |
| `pente` | fogo, hibrida | `capacidade` (número), `aceita` (ids de Munição; substitui `municoes`, `lib/acervoDeItens.ts:106`), `recarga: { acao, rodadas 0/1/2 }` |
| `arremesso` | arremesso | `recarga: { acao, rodadas }` (= tempo até o próximo estar na mão, decisão 7), `volta` (boomerang) |
| `bala` | municao | `{ modo: soma / troca / atributo, valor, atributo?, divisor? }` (substitui `tiro` e `TiroDaMunicao`, `lib/acervoDeItens.ts:111,142`) |
| `uso` | consumivel | `acao`, `alcance`, `onde: { batalha, fora }` |
| `equipamento` | equipamento | `parte` (Corpo, Cabeça, Mãos, Pés, Acessório), `bonus: { campo: CA / Escudo / Vantagem / Desvantagem / atributo, n, em? }[]` (sem "Defesa" inventada) |
| `aoAcertar?` | corpo, fogo, hibrida, municao, arremesso | `MecanicaGuardada` (`lib/personagem.ts`): as mesmas peças das técnicas, lidas por `lerMecanica` (`lib/batalha/mecanica/modelo.ts`): Condição com duração, Dano extra, Empurrar |
| `aoUsar?` | consumivel | `EfeitoDoItem` (`types/map.ts:850`), restrito a Curar, Tirar condição e Condição |

Peças: Condição usa a peça `selo` que já existe (com o id da condição do catálogo); Curar usa `cura` (`modelo.ts:284`); Tirar condição usa `tirarSelos` com `nomes` (`modelo.ts:286`); Dano extra usa a soma de dano da mecânica. **Empurrar não roda hoje** (`modelo.ts:541`, `EFEITOS_QUE_AINDA_NAO_RODAM.mover`): a peça existe no editor desde a E2 e o movimento entra na E6c.

Dano extra igual ao de cima (decisão 14): o leitor marca a peça como "dobra" e o aplicador a ignora; o editor a pinta de vermelho.

### 1.3 A vaga da mochila (muda `CarriedItem`, `types/map.ts:882`, e `DadosDoItem`, `types/map.ts:789`)

A vaga continua **plana** (sem objeto aninhado), para não mudar os caminhos de operação do Lobby (`['mochila', vagaId, campo]`, `lib/nuvem/caminho.ts:267-271`).

| Campo | Novo? | Quem escreve | Nota |
|---|---|---|---|
| `id` (da vaga), `itemId`, `quantidade` | não | como hoje | `itemId` passa a existir sempre depois da conversão (vaga sem item no Acervo vira item novo com "Confira") |
| `equipado?: true` | **sim** | dono e mestre | só arma, arremesso e equipamento; limite = "Armas por batalha" da ficha (uma pilha de granadas conta 1, decisão 5) |
| `pente?: { balaId, n }` | **sim** | dono e mestre, só pelo Recarregar | só De fogo e Híbrida; um tipo de bala por vez (decisão 2). As balas do pente **não** contam na vaga da munição |
| `acesa?: true` | não | como hoje | |
| Cópia de exibição: `nome`, `imagem`, `descricao`, `tipo`, `preco`, `empilhavel`, `luz`, `efeitoResumo` | só `tipo` é novo; `categoria` sai | **só derivada do Acervo** | cache para quem não vê o Acervo (jogador na LAN, site do Lobby). Atualiza sozinha ao salvar no Acervo (mecanismo de hoje: `lib/mochila/efeitoNasCopias.ts`, `stores/itensNaFonte.ts`) |
| `regra?` | **sim** | **só o app do mestre** | instantâneo das regras do item (blocos da 1.2, sem a imagem) para o Worker do Lobby, que roda a batalha do treino sem o Acervo (`lobby/nuvem/src/luta.ts` e `duelo.ts` importam `stores/batalhaFabrica`). Ver A1 |
| `notaDaVaga?` | **sim** | mestre | guarda o nome ou a descrição que o mestre editou só naquela vaga (decisão Nº 11 de 25/11). Ver A4 |

Saem da vaga: `categoria` (vira `tipo`), `municoes` (vira `regra.pente.aceita`), `efeito` (as peças ficam só no Acervo; o host lê pelo `itemId`) e `requisitos` (idem). O leitor continua aceitando os campos antigos: é por ele que a conversão os enxerga.

Leitores que mudam juntos (são o "juiz" do disco, do fio e do Worker): `readCarriedItem` (`lib/items.ts:62`), `dadosDoItemLidos` (`lib/leituraDoItem.ts:93`), `CAMPO_DO_ITEM` e `CAMPOS_DO_ITEM_DO_MESTRE` (`lib/nuvem/caminho.ts:121,149`), `lerItemNovo` (`caminho.ts:893`). O Worker recusa item que o leitor não devolve igual (`jsonIgual`): campo novo sem leitor novo = recusa no Lobby.

### 1.4 Posse única

- `Personagem.mochila` e `moedas` (`lib/personagem.ts:265,267`) são a mochila. O espelho no boneco (`lib/mochila/espelho.ts`; `Token.mochila` e `moedas`, `types/map.ts:1822,1826`) fica só para token **sem** ficha.
- Quem lê o boneco hoje passa a ler a ficha: a venda (`net/hostSession.ts`, perto da linha 10134), o Acender (`App.tsx`, perto da 1241), o Dar a, o pagar e o uso no host.
- Ficha de NPC posta várias vezes: cada token tem a sua cópia (variação), com mochila própria; a cópia nova nasce com a mochila do modelo; dar à ficha modelo só muda as cópias novas (decisão 1).

### 1.5 Condições na ficha

Campo novo em `Personagem` (`lib/personagem.ts:215`):

```
condicoes?: { id, condId, turnos: número ou null, n?, origem?, contadoNaCarta? }[]
```

- `condId` aponta para o catálogo de condições: as de fábrica (hoje `TokenCondition`, `types/map.ts:1566`, mais Sangrando, Queimando e Cura reduzida) e as criadas (`CondicaoPropria`, `types/map.ts:1589`, guardadas por `stores/condicoesPropriasStore.ts`).
- Cada condição do catálogo ganha `regra` (vida, cura ou narra) e `n` (decisão 10). `turnos: null` = até alguém tirar.
- Saem do token com ficha: `Token.conditions` (`types/map.ts:1753`), `Token.condicoesProprias` (`:1761`) e `Token.prazosDasCondicoes` (`:1769`). Ficam só para token sem ficha (A3).
- Na batalha, o `SeloDaBatalha` (`lib/batalha/combate.ts:871`, preso ao `tokenId`) deixa de guardar condição: o selo de natureza "condição" passa a ser a condição da ficha do token; o selo de técnica (bônus como "FOR +20") continua selo da batalha.

### 1.6 O que sai (na E7, depois que tudo já lê o formato novo)

| Sai | Onde está hoje |
|---|---|
| Regra da arma separada no livro: entradas `arma` e `item` com `acervoId` | `lib/livros/catalogo.ts:42-45` (`DADOS_DO_TIPO`), `:52` (`ItemDoCatalogo`), `:70` (`balas`), `:79` (`acervoId`), `:110` (`BalaDoCatalogo`); `lib/livros/regraDaArma.ts:40` (`RegraDaArma`) e o arquivo todo; `lib/livros/coisaERegra.ts`; `stores/armasNaFonte.ts` |
| "Tipos de bala" no cartão da arma | subcartões da aba Armas (`lib/sistemaOnePiece.ts`); `BalaDaArma` e `balaDoCartao` (`lib/batalha/leituraDaFicha.ts:255,307-322`); `CartaoDaFicha.municaoPeloNome` (`lib/personagem.ts:160`); `lib/mochila/balasNaMochila.ts`; a ligação pelo nome em `lib/mochila/municao.ts` |
| Cartões das abas Armas e Itens | `Personagem.abas` armas/itens (`lib/personagem.ts:250`); `ArmaDaFicha` e `armasDe` (`leituraDaFicha.ts:275,456`); "Passar para a mochila" (`components/FichaAbas.tsx`, perto de 99-170); `components/batalha/EscolhaDeArmas.tsx` |
| Condições no token com ficha | `types/map.ts:1753,1761,1769`; `lib/ponteDasCondicoes.ts` (a ponte de mão única deixa de existir: há uma fonte só) |
| Palpite pelo nome no "Usar" | `components/RpgDialogs.tsx` (perto de 341-351); `lib/curaPeloItem.ts` (perto de 48-56) |
| Categoria livre do item | `ItemDoCatalogo.categoria`; `CATEGORIAS_PADRAO` (`lib/acervoDeItens.ts:66`); `ehCategoriaDeMunicao` |

O leitor antigo de cada campo fica até a E7 (é ele que alimenta a conversão). Na E7 ele passa a existir **só dentro do conversor**; o resto do app para de importá-lo.

Fora do escopo, de propósito: o inventário próprio do Dragon Ball (`FichaDBT.inventario`, `lib/dbt/modelo.ts:697`; achado Nº 5). Ver A2.

## 2. Conversão dos dados salvos

### 2.1 Regras

1. **Na leitura**: cada leitor de disco (Acervo, catálogo, ficha, mapa, loja) devolve o formato novo. O arquivo só muda quando o app grava de novo, como hoje.
2. **Idempotente pelo estado, não por bandeira**: converter o que já foi convertido não muda nada. Exemplos: vaga com o mesmo `itemId` já na mochila = não cria outra; munição que já tem vaga na mochila = não soma a quantidade do cartão. Isso protege também do app antigo, que apaga os campos que não conhece ao regravar (o leitor de hoje só guarda os campos da lista, `lib/items.ts:62`).
3. **Ids determinísticos** para o que nasce na conversão: `item_conv_<hash da origem>` (origem = `cartao:<personagemId>/<cartaoId>`, `catalogo:<entradaId>` ou `bala:<nome normalizado>`). Converter de novo dá o mesmo id, nunca um segundo item.
4. **Nada se perde**: o que não vira campo vai para a Descrição, com um "Confira" que aponta a origem. Os campos antigos continuam no arquivo até a E7.
5. **Cópia de segurança, uma vez**: antes da primeira gravação convertida, copiar o índice do Acervo para `index.antes-itens-v2.json`, o catálogo de cada sistema para `<catalogo>.antes-itens-v2.json` e a pasta da aventura para `<aventura>.antes-itens-v2` (se o app já faz cópia ao gravar, reusar).
6. **Ordem na abertura**: Acervo e catálogos primeiro (dão os itens); depois fichas e mapas da aventura (dão as vagas e as condições); por último as lojas. O Acervo é do app e a ficha é da aventura: a parte da ficha que cria item no Acervo devolve uma lista de "itens a criar", e a store do Acervo grava. A função de conversão é pura; o efeito fica na store.

### 2.2 Tabela antigo -> novo

| Hoje | Depois | Confira? |
|---|---|---|
| Item do Acervo e entrada `arma` ou `item` do catálogo com o mesmo `acervoId` | Um item só. Foto, preço, pilha e pasta vêm do Acervo; dano, ação, alvos, alcance, mecânica, requisitos e marcas vêm da entrada. A entrada sai do catálogo | Só se os números divergirem (linha abaixo) |
| Campos de cima e "O que ela faz" com números diferentes | Fica o de cima; o outro vai lado a lado no `confira` | Sim |
| "O que ela faz" com o mesmo dano de cima | Fica fora (o dano não dobra) | Não |
| Entrada `arma` ou `item` do catálogo **sem** `acervoId` | Item novo no Acervo, id `item_conv_<hash(catalogo:id)>` | Sim |
| Categoria "Arma" | Tipo pela categoria da regra (`CategoriaDaArma`, `leituraDaFicha.ts:240`): branca e natural -> Corpo a corpo; deFogo -> De fogo; hibrida -> Híbrida; arremesso -> Arremesso. Sem categoria: com balas -> De fogo; sem balas -> Corpo a corpo | Sim, quando sem categoria |
| Granada e bombas (categoria Arma, alcance de explosão) | Arremesso, recarga Ação Livre na hora. Quantidade da mochila igual | Não |
| Categoria "Munição", "Bala" ou "Balas" | Munição. `tiro` vira `bala`: dano "+15" -> soma 15; "40" -> troca por 40; "+Percepção / 2" -> pelo atributo | Sim, quando o dano não casa com nenhum dos três |
| "Consumível" | Consumível; `efeito` vira `aoUsar`; `onde` sempre / soNaBatalha / soFora vira batalha e fora | Não |
| "Armadura" | Equipamento, parte Corpo; "Defesa N" escrito vira bônus sugerido CA +N | Sim |
| Outras categorias ("Fruta", "Chave", "Tesouro", peça de puzzle) | Outros, com `categoriaAntiga` guardada; a peça de puzzle mantém o seu marcador | Não |
| "Tipos de bala" no cartão da arma (ex.: Prata 12) | Item de Munição (o do `itemId` do subcartão, ou o de mesmo nome, ou novo `item_conv_<hash(bala:nome)>`). As 12 vão para a mochila **só se não houver vaga dessa munição ligada** (`lib/mochila/municao.ts` liga por `itemId` ou nome; a vaga ligada já é a verdade, porque o cartão nunca descontou). O pente começa vazio | Sim, quando a quantidade não é número |
| Bala com a quantidade no texto ("12 balas de prata") | O número vai para a mochila; o texto fica na Descrição | Sim |
| "Ferido por prata" ou cura pela metade escrita no texto | Peça Condição: Cura reduzida 50% até o fim da batalha | Não |
| Cartões da aba Armas | Com `itemId`, ou nome que casa no Acervo: vaga na mochila (se ainda não houver). Sem item: item novo `item_conv_<hash>`. Cartões iguais em fichas diferentes (mesmo nome e mesma regra) viram **um** item; regra diferente = item à parte "Nome (de Fulano)" | Sim, no item novo |
| Arma "em uso" | Equipadas as primeiras N pela ordem dos cartões, N = "Armas por batalha" (`ESCOLHA_DAS_ARMAS`, `leituraDaFicha.ts:26`); o resto fica guardado | Sim, se passou do limite |
| Cartões da aba Itens | Mesma regra dos de Armas (ex.: Luneta Velha da Nay) | Sim, no item novo |
| Vaga sem `itemId` (pino "!" só com nome, mochila antiga) | Casa pelo nome com o Acervo; sem casar, item novo do tipo Outros | Sim, no item novo |
| Vaga com nome ou descrição diferentes do Acervo (editada à mão) | `notaDaVaga` com o texto da vaga; nome e foto passam a ser os do Acervo | Sim |
| `Token.conditions`, `condicoesProprias` e `prazosDasCondicoes` em token com ficha | `Personagem.condicoes` da ficha (jogador) ou da cópia (NPC). O prazo vira `turnos`; a vida por turno vira `n`; a criada entra no catálogo de condições | Não. Vários tokens da mesma ficha de jogador com condições diferentes: une as listas e marca Confira |
| Condição "por N turnos" | Passa a contar no fim da vez de quem está com ela | Não |
| `Token.mochila` e `moedas` com ficha que ainda não tem mochila (aventura não migrada) | Vão para a ficha (a migração de hoje, `App.tsx` perto de 3313 e `lib/mochila/espelho.ts`, vira um passo da conversão) | Não |
| `LojaItem.acervo` (cópia, `types/map.ts:1330`) | `itemId` mais o `preco` próprio da banca (o campo de texto de hoje: só dígitos; vazio = segue o Acervo) | Preço que não vira número: como já decidido em 25/11 (Nº 2) |
| Item em pino "!", objeto e baú (`PinItem`, `Prop.item`) | Mesmo leitor da vaga: ganha `itemId` e `tipo` pela mesma regra | Sim, no item novo |
| Peça da estante (`lib/tokenLibrary.ts:115`) com mochila | Mesmo leitor da vaga; continua modelo (achado 32, de propósito) | Não |
| Item do Grimório (`lib/preparo/tipos.ts:487`) | O importador (`lib/preparo/importar/inventario.ts`) passa a criar o item com `tipo`; os já importados passam pela regra das categorias | Não |
| Texto livre que não vira peça | Fica na Descrição | Sim |

### 2.3 Lobby e compatibilidade

- **O Worker usa o código do app** (`lobby/nuvem/src/*.ts` importa `client/src/lib/...`): "o Worker aceitar o formato novo" = publicar o Worker com os leitores novos. `scripts/publicar-versao.cjs` já publica na ordem certa: Worker -> Pages (site) -> release do app, com o Worker aceitando o formato anterior (N-1).
- **O que o Worker precisa aceitar** (E1 e E5):
  - Nos campos da vaga: `equipado`, `pente`, `tipo`, `notaDaVaga`. `regra` só pelo caminho do mestre (como `efeitoResumo` e `requisitos` hoje, `caminho.ts:149`); recusar `regra` e as peças vindas do jogador.
  - Operação nova e atômica `recarregar { armaVagaId, balaVagaId, n }`: tira da vaga da bala e põe no pente de uma vez, conferindo que o pente mais n não passa da capacidade, que é a mesma bala ou o pente está vazio, e que n não passa da quantidade. Duas operações soltas deixariam bala sumir ou duplicar se a segunda falhasse.
  - `equipar` e `guardar`, com o limite "Armas por batalha" conferido no servidor.
  - `Personagem.condicoes` só pelo mestre (o jogador lê e não escreve; decisão 18).
  - Ficha publicada no formato antigo (app do mestre ainda não atualizado): continua aceita, e a conversão a lê.
- **Teto do item** (`TETOS_DO_CAMINHO.itemBytes` = 4 KiB, `caminho.ts:37`): medir na E1 uma vaga com a `regra` de uma Híbrida cheia. Se passar, a `regra` vai pelo caminho de publicação do mestre (sem o teto da operação do jogador), não pela operação de vaga.
- **App antigo abrindo dado novo**: lê sem quebrar (campos opcionais), mas ao regravar apaga `equipado`, `pente`, `tipo` e `condicoes`. A conversão idempotente refaz o tipo e a posse; equipado e pente se perdem. Mitigação: (a) publicar a E1 só depois de o dono atualizar todos os PCs dele; (b) a E1 sobe `VERSAO_DO_INDICE` do Acervo (`lib/acervoDeItens.ts:54`) para 6 e passa a abrir **só para leitura** o índice de versão maior que a conhecida, para isso não se repetir nas próximas mudanças.
- **Jogador na LAN**: o navegador é servido pelo app do mestre, na mesma versão; não há N-1 aqui.

## 3. Etapas

Cada etapa termina com o app funcionando e publicável (publicar só com ordem do dono). Verificação comum, chamada abaixo de **PORTÃO-TSC** (a partir de `C:/dev/labirinto`):

```
cd client && rtk proxy npx tsc --noEmit
rtk proxy npx tsc --noEmit -p lobby/site/tsconfig.json
rtk proxy npx tsc --noEmit -p lobby/nuvem/tsconfig.json
```

Etapa que toca `lib/nuvem` ou a batalha (o Worker roda a batalha do treino) soma `npx wrangler deploy --dry-run` em `lobby/nuvem` (só confere o pacote, não envia nada). Antes de cada build: disco C: com pelo menos 8 GB livres (hoje 12 GB).

Os gestos usam uma **cópia** da aventura real do dono (Vincent G. com Rosa Fúnebre e Bala de Prata 12, Granada, Boomerang, Kit Médico, zumbis), nunca a original, até a E7.

### E1. Modelo e conversão na leitura (sem tela nova)

- **Entra**: os tipos novos (1.2, 1.3, 1.5); os leitores novos; o conversor puro em `lib/itens/conversao/` (Acervo, catálogo, ficha, mapa, loja), com a lista de "Confira" e de "itens a criar"; a ligação nos leitores do disco e nas stores; a cópia de segurança `.antes-itens-v2`; a guarda de versão do Acervo; o Worker aceitando os campos novos (sem operação nova ainda). As telas de hoje continuam lendo os campos antigos, que ficam no arquivo. Os cartões das abas Armas e Itens ficam **só para ler**, com a frase "Agora mora na mochila" (evita duas fontes divergindo até a E4).
- **Arquivos principais**: `types/map.ts`, `lib/acervoDeItens.ts`, `lib/leituraDoItem.ts`, `lib/items.ts`, `lib/personagem.ts`, `lib/livros/catalogo.ts`, `lib/loja.ts`, `stores/acervoDeItensStore.ts`, `stores/catalogoStore.ts`, `stores/adventureStore.ts` (a abertura), `lib/mochila/espelho.ts`, `lib/nuvem/caminho.ts`, novo `lib/itens/`.
- **Dono**: `programador`, sozinho (tudo acoplado: tipos e leitores que o app e o Worker dividem).
- **Paralelo**: nenhum.
- **Pronto**: E1 até o PORTÃO-TSC e o dry-run do Worker passarem **e** este gesto: abrir a cópia da aventura; o Acervo mostra o mesmo número de itens de antes mais os "Confira" novos; a Granada aparece com tipo Arremesso no `index.json` regravado; a mochila do Vincent tem Bala de Prata 12 (não 24); fechar e abrir de novo não muda o arquivo (copiar a pasta depois da 1ª e da 2ª gravação; `git diff --no-index` entre as duas sai vazio); uma batalha com o Vincent atira como antes.
- **Recomendado (ferramenta, não teste; precisa do ok do dono, A9)**: `node scripts/relatorio-conversao-itens.cjs <pasta-da-aventura>`, só leitura, que imprime por ficha a soma das quantidades por `itemId` antes e depois, os itens criados e os Confira. Prova "nada se perdeu" sem abrir ficha por ficha.

### E2. Acervo e editor do item

- **Entra**: a tela Acervo do protótipo (lista por tipo, "Nas mochilas" com o total, painel "Confira"); o editor do item com os campos pelo tipo, "Ao acertar" e "Ao usar" com as peças das técnicas e a frase "O que acontece", o Dano extra igual em vermelho, imagem até 2 MB; a Biblioteca deixa de listar coisa e regra separadas (a Granada duplicada some). O "Testar" fica desligado com a dica "chega com a batalha" (entra na E6c).
- **Arquivos principais**: `components/livros/PaginaItens.tsx`, `components/livros/biblioteca/*`, `components/ItemDoCatalogoDialog.tsx`, `components/EfeitoDaArmaCampos.tsx`, `lib/livros/gruposDaBiblioteca.ts`, `stores/acervoDeItensStore.ts` (salvar).
- **Dono**: `programador-frontend` (com as skills do Emil).
- **Paralelo**: pode rodar junto com a **E4a** (condições, só `lib/`): caminhos disjuntos.
- **Pronto**: E2 até o PORTÃO-TSC passar **e** o gesto: criar "Lâmina-Revólver" do tipo Híbrida e ver golpe e tiro separados, pente e recarga; trocar para Corpo a corpo e voltar para Híbrida, e os campos do tiro voltam iguais; abrir a Bala de Prata e ver "Ao acertar: Cura reduzida 50% até o fim da batalha" e nenhum bloco "O que ele faz"; a Granada aparece uma vez só na Biblioteca; salvar uma foto nova no Acervo e ela aparecer na vaga da mochila do Vincent sem reabrir a aventura.

### E3. Dar a, loja e mochila (lado do mestre)

- **Entra**: "Dar a..." com quantidade e várias fichas de uma vez, mostrando quanto cada um tem e com quanto fica (do Acervo para fichas e cópias; de uma mochila para um aliado); posse só na ficha (quem lia o boneco passa a ler a ficha; espelho só para token sem ficha); Equipar e Guardar com o limite "Armas por batalha"; Recarregar fora da batalha (na hora, sem gastar nada; tira da vaga da bala e põe no pente); trocar de bala devolve as do pente; dar, vender ou largar arma esvazia o pente na mochila de quem tinha (A8); loja: comprar com Desfazer (o preço que aparece é o cobrado), vender à banca pela metade do preço dela, arma equipada precisa ser guardada antes (decisão 16).
- **Arquivos principais**: `lib/mochila/*` (`darNaFicha.ts`, `editarVaga.ts`, `espelho.ts`, `usarItemFora.ts`), `lib/loja.ts`, `lib/vendaDaLoja.ts`, `components/PinLojaControls.tsx`, `components/MochilaDoMestre.tsx`, `components/RpgDialogs.tsx`, `components/livros/biblioteca/LadoDaEscolhida.tsx` (o Dar a da Biblioteca chama a função nova), `net/hostSession.ts`, `net/protocol.ts`.
- **Dono**: `programador`, sozinho (host, protocolo e mochila são o mesmo estado).
- **Paralelo**: nenhum escritor junto. `RpgDialogs.tsx` e `net/protocol.ts` estão sujos hoje por outros agentes: esperar a árvore limpa nesses dois.
- **Pronto**: E3 até o PORTÃO-TSC passar **e** o gesto: dar 40 Bala de Prata ao Vincent e ao Hector de uma vez (dois cliques, não 80), e o Desfazer volta os dois; equipar uma terceira arma no Vincent com "Armas por batalha" 2 é recusado com a frase do limite; Recarregar a Rosa Fúnebre fora da batalha: pente 0 -> 6 e mochila 52 -> 46; comprar 2 Kit Médico tira os berries que a banca mostra; vender a Rosa equipada pede para guardar antes.

### E4. Ficha do mestre e Condições

Duas partes, que podem rodar em momentos diferentes.

- **E4a (lib)**: catálogo de condições com `regra` (vida, cura, narra) e `n`; condições em `Personagem.condicoes`; funções puras de pôr, tirar, contar no fim da vez e aplicar ou pular no começo da vez; o mapa e o recorte do jogador (`lib/fogFilter.ts`) leem as pastilhas da ficha; fora da batalha, o prazo conta pela ficha. Arquivos: `lib/tokenConditions.ts`, `lib/prazoDaCondicao.ts`, `stores/condicoesPropriasStore.ts`, `stores/condicoesNasCenas.ts`, novo `lib/condicoes/`. Dono: `programador`.
- **E4b (tela)**: a Ficha do mestre com um cabeçalho e a aba "Mochila e equipamento" no lugar de Armas e Itens ("Armas por batalha" ali); as habilidades mostram os itens que gastam, com a contagem; a tela Condições (catálogo, "Quem está com", "Pôr condição em alguém"); o menu do token mostra e muda as condições da ficha. Arquivos: `components/FichaAbas.tsx`, `components/InventarioDaFicha.tsx`, `components/TokenContextMenu.tsx` e os painéis de condição do token, `pixi/PixiCanvas.tsx` só onde desenha a pastilha (arquivo sujo hoje: esperar). Dono: `programador-frontend`.
- **Paralelo**: a E4a começa junto com a E2. A E4b só depois da E3 (lê a mochila nova) e da E4a.
- **Pronto**: E4 até o PORTÃO-TSC passar **e** o gesto: pôr "Envenenado 2 turnos, 3 de vida" no Zumbi 1 pelo menu do token: aparece no Zumbi 1 e **não** no Zumbi 2; abrir a ficha do Vincent e ver Rosa Fúnebre e Granada equipadas, sem aba Armas nem Itens; criar a condição "Encharcado" e ela aparecer na lista de pôr condição; a mesma condição aparece igual no mapa do mestre e na tela do jogador da LAN.

### E5. Inventário do jogador e Lobby

- **E5a (telas)**: o Inventário do jogador na LAN, com a mesma mochila e as ações pelo tipo (Equipar, Recarregar, Jogar, Usar, Acender, Dar com quantidade, Largar; "diga ao mestre" só em item sem regra), o cartão inteiro do item só para ler, grade de 16 vagas (empilhável ocupa 1), e o retrato, o medidor e os atalhos mantidos; o site do Lobby (`lobby-site/telas/PainelMochila.tsx`) com as ações que o Lobby permite (A6). Arquivos: `player/main.tsx` e o inventário do jogador, `lobby-site/telas/*`. Dono: `programador-frontend`.
- **E5b (servidor)**: as mensagens novas da LAN e a validação no host (equipar, recarregar, dar com quantidade, usar); as operações novas do Worker (`recarregar` atômica, `equipar` e `guardar` com limite); a recusa de `regra` e de `condicoes` vindas do jogador. Arquivos: `net/protocol.ts`, `net/hostSession.ts`, `net/edicaoDoPersonagem.ts`, `net/protocoloDoPersonagem.ts`, `lib/nuvem/caminho.ts` e, se precisar, `lobby/nuvem/src/*`. Dono: `programador`.
- **Paralelo**: E5a e E5b juntas (caminhos disjuntos). Antes, escrever o formato das mensagens no topo de `net/protocol.ts` (é o contrato entre as duas).
- **Publicação**: esta etapa **exige** a ordem Worker -> Pages -> app (o script já faz). O site novo não pode ir antes do Worker novo.
- **Pronto**: E5 até o PORTÃO-TSC e o dry-run do Worker passarem **e** o gesto: no navegador do jogador (LAN), o Vincent recarrega a Rosa e o mestre vê a mochila mudar na hora; o Vincent dá 5 balas à Kaya e as duas mochilas batem; o jogador não acha botão para tirar item da mochila de outro nem para mexer em condição; no site do Lobby (dev local), equipar e recarregar funcionam e a mesma ficha aberta no app mostra o mesmo.

### E6. Batalha

A maior e a mais acoplada. Um escritor só (`programador`), em três partes em sequência, cada uma publicável.

- **E6a. Armas, pente e recarga**: o Atacar lê só as armas equipadas da mochila de agora (`armasDe` deixa de ler cartões); o tiro gasta do pente; pente zerado recarrega sozinho da mochila até onde der; se a ação da recarga já foi gasta, recarrega no começo da próxima vez e gasta a ação daquela vez (decisão 3); Tipo e Tempo de recarga; trocar de bala conta como recarga; equipar e guardar sem gastar ação (decisão 6); o Escudo da roupa enche no começo da batalha e o bônus de CA aparece na ficha e na batalha (decisão 8); no fim da batalha, as balas no pente ficam (decisão 11). Arquivos: `lib/batalha/leituraDaFicha.ts`, `lib/batalha/municoesDoAcervo.ts`, `stores/batalha/golpe.ts`, `stores/batalha/vez.ts`, `stores/batalha/nucleo.ts`, `stores/batalhaFabrica.ts`, `components/batalha/*` (sai `EscolhaDeArmas.tsx`), `components/livros/ControleDaBatalha.tsx`, `batalhaJanela/espelhoOP.ts`.
- **E6b. Arremesso, consumível e dar na batalha**: o arremesso tira 1 da mochila com Desfazer, sem nenhum na mochila não joga, e tem tempo até o próximo estar na mão; o boomerang não gasta e volta no começo da próxima vez de quem jogou (decisão 7); o consumível vai pelo "Usar" com o efeito do item, e sem efeito não gasta e mostra "o mestre narra" (decisão 12); a técnica sem regra gasta o item que pede e o mestre narra (decisão 13); o Kit Médico da Medicina passa a descontar da mochila (achado 1); dar item a aliado não gasta ação, e munição recebida recarrega a arma de quem recebeu quando o pente estava vazio. Arquivos: `lib/batalha/itemNaBatalha.ts`, `stores/batalha/gastosDosRequisitos.ts`, `lib/batalha/mecanicasAMao.ts`, `stores/batalha/golpe.ts`.
- **E6c. Efeitos e condições na batalha**: "Ao acertar" pelo aplicador das técnicas (Condição na ficha ou na cópia do alvo, Dano extra sem dobrar, Empurrar movendo o token de verdade, A5); as três regras de condição (vida no começo da vez com Aplicar ou Pular; cura cortada em %; narra), com a duração contando no fim da vez de quem está com ela; o fim da batalha tira as que têm duração e deixa as "até alguém tirar" (decisão 11); o selo de condição passa a ler e gravar a ficha (1.5); o "Testar" do editor atira num boneco pela mesma função. Arquivos: `lib/batalha/condicoes.ts`, `lib/batalha/mecanica/*`, `stores/batalha/golpe.ts`, `stores/batalha/vez.ts`, `components/batalha/blocos/PecasDoSelo.tsx`, o editor do item (só ligar o Testar).
- **Paralelo**: nenhum escritor junto (tudo passa por `stores/batalha/golpe.ts`). A batalha do Dragon Ball (`components/dbt/batalha/*`) não muda (A2).
- **Pronto E6a**: até o PORTÃO-TSC e o dry-run do Worker passarem **e** o gesto: batalha do Vincent contra 3 zumbis; o Atacar mostra só Rosa Fúnebre e Granada; 6 tiros esvaziam o pente e o 7º recarrega sozinho (mochila 46 -> 40); o Desfazer do último tiro devolve 1 ao pente; a Clava dada e desfeita não fica no Atacar.
- **Pronto E6b**: até o PORTÃO-TSC passar **e** o gesto: jogar a Granada (mochila 2 -> 1; o Desfazer volta 2); o Boomerang some da mão e volta no começo da próxima vez do Vincent; a Kaya dá 10 Bala de Prata ao Vincent com o pente vazio e o pente enche; a Ração de Viagem sem efeito mostra "o mestre narra" e não desconta; a Medicina do Hector tira 1 Kit Médico da mochila.
- **Pronto E6c**: até o PORTÃO-TSC e o dry-run do Worker passarem **e** o gesto: um tiro de Bala de Prata no Zumbi 2 põe "Cura reduzida 50%" só nele, e uma Poção nele cura a metade; a Bala de Borracha empurra o Zumbi 1 uma casa (e não atravessa parede); Sangrando pede Aplicar ou Pular no começo da vez do alvo; no fim da batalha a Cura reduzida sai e uma condição "até alguém tirar" fica na ficha; o "Testar" no editor da Bala de Prata mostra o mesmo resultado; uma luta de treino no Lobby (dev local) com o Vincent atira com a Rosa.

### E7. Limpeza, testes e auditoria

- **E7a. Limpeza** (`programador`): tirar o que a seção 1.6 lista; o leitor antigo fica só dentro de `lib/itens/conversao/`; apagar o espelho do boneco para token com ficha; tirar o "só para ler" das abas antigas (as abas saem do molde do One Piece, `lib/sistemaOnePiece.ts`, mas a leitura do arquivo antigo fica no conversor). Pronto: até o PORTÃO-TSC passar e `rg -n "regraDaArma|balasNaMochila|EscolhaDeArmas|municaoPeloNome|ponteDasCondicoes" client/src --type ts` só achar o conversor.
- **E7b. Testes** (`testador`, só agora): ajustar os testes velhos que a mudança quebra (a lista já conhecida no PEDIDOS: loja, venda, ponteDasCondicoes, curaPeloItem, mecanicasFatiaF, municao, mochila, regraDaArma, coisaERegra, gruposDaBiblioteca, armaDaMochila, InventarioDaFicha) e escrever os novos: conversão idempotente (converter duas vezes = converter uma), conservação (por ficha, a soma por `itemId` antes = vagas + pentes depois), o Worker recusando `regra` do jogador, a `recarregar` atômica e as três regras de condição. No máximo 2 testes por situação. Pronto: até `cd client && npx vitest run --project rapido` e depois `npx vitest run --project lento` passarem (uma suíte pesada por vez na máquina).
- **E7c. Auditoria** (`verificador-realidade`, só leitura, junto com a E7b): item por item contra o **texto literal** das entradas de 25-26/11 do PEDIDOS.md e as 18 decisões, não contra este plano; mais 1 jornada só por gestos (sem `setState`), vista falhando antes de consertar. Pronto: tabela "pedido -> onde está -> evidência" sem nenhum item em aberto.

### Resumo da ordem e do paralelismo

| Ordem | Etapa | Dono | Junto com |
|---|---|---|---|
| 1 | E1 | programador | nada |
| 2 | E2 | programador-frontend | E4a |
| 2 | E4a | programador | E2 |
| 3 | E3 | programador | nada |
| 4 | E4b | programador-frontend | nada |
| 5 | E5a + E5b | programador-frontend + programador | as duas |
| 6 | E6a -> E6b -> E6c | programador | nada |
| 7 | E7a -> (E7b + E7c) | programador -> testador + verificador-realidade | E7b e E7c juntas |

No máximo 2 escritores ao mesmo tempo, nunca dois no mesmo arquivo.

## 4. Riscos e decisões abertas

### 4.1 Riscos

| Risco | Como aparece | Como pegar cedo |
|---|---|---|
| R1. Bala contada duas vezes na conversão | Vincent com Prata 24 em vez de 12 (cartão "Tipos de bala" + vaga ligada) | Regra da 2.2: a vaga ligada vence e o cartão não soma. O gesto da E1 confere 12 |
| R2. App antigo apaga campo novo | Outro PC do mestre, sem atualizar, regrava e some o "equipado" e o pente | Atualizar todos os PCs antes de publicar a E1; guarda de versão do Acervo (2.3) |
| R3. Worker fora de ordem | Site novo manda `equipado` e o Worker velho recusa "fora do formato" | Publicar sempre pelo `publicar-versao.cjs` (Worker primeiro); dry-run do Worker em toda etapa que toca `lib/nuvem` ou a batalha |
| R4. A batalha do treino do Lobby muda junto | O Worker importa `stores/batalhaFabrica`: tirar o `armasDe` dos cartões tira as armas do treino se a `regra` não estiver na vaga | A1 resolvido na E1; gesto de treino no Pronto da E6a e da E6c |
| R5. Condição saindo do selo para a ficha | `stores/batalha/golpe.ts` (1446 linhas) e `vez.ts` tratam selo por `tokenId` em dezenas de pontos; erro = condição que não conta ou conta duas vezes | E6c sozinha e por último; as funções puras da E4a já em uso fora da batalha antes |
| R6. Ficha modelo de NPC ainda ligada a vários tokens (aventura antiga) | Condição posta num zumbi aparece em todos | Depende do conserto das variações (premissa); a conversão das condições do token só roda depois da migração das cópias |
| R7. Árvore suja por outros agentes | `net/protocol.ts`, `RpgDialogs.tsx`, `PixiCanvas.tsx`, `mapStore.ts`, `ligarFicha.ts`, `App.tsx` modificados agora | Cada etapa começa com `git status` desses caminhos limpo; commit só dos próprios caminhos |
| R8. Teto de 4 KiB da vaga no Worker | Vaga de arma com `regra` recusada no Lobby | Medir na E1 (2.3) |
| R9. Empurrar no mapa | Token empurrado atravessa parede, sai do piso ou cai em cima de outro | E6c usa as mesmas regras de passo (`lib/movementRules.ts`) e Desfazer; gesto com parede |
| R10. Disco | Build falha com o C: quase cheio (12 GB hoje) | Conferir 8 GB livres antes de cada build |
| R11. Acervo do app x regra por sistema | O mesmo item com dano diferente em dois livros | A2; Confira com os dois números |

### 4.2 Decisões que o protótipo não respondeu (com a recomendação)

- **A1. Como a regra do item chega ao Worker do Lobby, que não tem o Acervo.** Recomendado: instantâneo `regra` na vaga, escrito só pelo app do mestre ao salvar no Acervo e ao publicar; o Worker recusa `regra` vinda do jogador. Rejeitado: um Acervo recortado por campanha no Worker (tabela nova e junção na luta, mais trabalho para o mesmo resultado).
- **A2. Dragon Ball e outros sistemas.** Recomendado: fora deste rework. O inventário próprio do Dragon Ball (`FichaDBT.inventario`) fica como está e o achado Nº 5 segue pendente. O item do Acervo tem uma regra só; se catálogos de sistemas diferentes derem números diferentes para o mesmo item, vale o do One Piece e o outro vai para o Confira.
- **A3. Token sem ficha.** Recomendado: continua com mochila e condições no próprio token (é o único lugar que existe). O "Ligar ficha" leva as duas coisas para a ficha.
- **A4. Vaga editada à mão pelo mestre** (nome ou descrição diferentes do Acervo, decisão Nº 11 de 25/11). O protótipo não tem editor de vaga ("mudou aqui, muda em todo lugar"). Recomendado: o editor de vaga sai; o texto diferente vira `notaDaVaga`, mostrada embaixo do item, com Confira. Nada se perde.
- **A5. Empurrar.** O protótipo empurra sozinho; o app hoje não move (só lembra). Recomendado: mover de verdade na E6c, pela regra de passo, com Desfazer; sem casa livre, o registro diz "não tinha para onde ser empurrado".
- **A6. O que o jogador faz no site do Lobby.** Recomendado: o que já fazia (pôr item, mudar quantidade e moedas; plano lobby-jogadores §4.7) mais Equipar, Guardar e Recarregar fora da batalha. Usar consumível e Dar a outra ficha só na mesa (precisam do host).
- **A7. Sem arma equipada.** Recomendado: o ataque Desarmado de hoje (`ALCANCE_DESARMADO`, `lib/batalha/alcanceDoCartao.ts:37`) continua no Atacar.
- **A8. Pente da arma que sai da mochila (dar, vender, largar).** Recomendado: as balas do pente voltam antes para a mochila de quem tinha; a arma vai vazia.
- **A9. Relatório de conversão da E1.** É ferramenta só de leitura, não teste. Recomendado: fazer (é a única prova de "nada se perdeu" sem abrir ficha por ficha). Precisa do ok do dono por causa da regra "nenhum teste sem pedido".
- **A10. Condições na luta de treino do Lobby.** Recomendado: o treino começa sem as condições da ficha e não grava nenhuma de volta (treino não deixa marca).
- **A11. A mesma ficha de jogador em dois tokens com condições diferentes** (dado antigo). Recomendado: une as duas listas e marca Confira.

## 5. Troca com NPC e fim do Caderno (02/12)

Pedido do dono de 02/12/2026 12:00 (PEDIDOS.md): o jogador entregar item a um NPC, o "Dar item" para NPC que "nunca dá certo" (no inventário do jogador e no "Dar a…" da ficha do mestre) e tirar o Caderno. Resposta dele: **"Mestre aprova antes"**.

**Seção 5 FEITA na trilha Itens (03/12: N1, N2, N3; a Q1 do Caderno, trilha Tela, em 02/12).** O que segue aberto aqui é da trilha **Tela** (`programador-frontend`), com o recorte escrito em cada linha: a pilha de avisos sobre a ficha (fim da N2), e em "Caderno" o `hudSemColisao`, a frase da Dança e o comentário das texturas. **Os quatro FEITOS:** a pilha na T1 (03/12, `e3a83843a`); os outros três na Q2 (`53848e067`, `0cf76308d`). Segue aberta só a observação da I1 (o cartão do token que não abre de novo pela lista, abaixo).

### N1. Dar ao NPC e o "Dar a…" do mestre — FEITA (trilha Itens, 02/12)

**Decisão do dono de 02/12 (revoga a "decisão 2" de 12/11, "NPC nunca recebe item"):** o NPC recebe item e moedas do jogador, com o mestre aprovando antes. **Decisões do Claude (já tomadas no pedido):** NPC sem ficha também recebe (`Token.mochila`); o "Pagar a…" ao NPC vai com a mesma aprovação. **Decisões do Claude nesta etapa:** (a) entre colegas nada muda (sem aprovação); (b) um jogador tem no máximo 3 pedidos ao NPC esperando o mestre (`PEDIDOS_AO_NPC_MAX`); (c) o "Aceitar" confere de novo encostado, visível, o item na mochila e a regra da batalha; (d) a recusa sem frase usa "O mestre preferiu que não fosse agora."; (e) a linha da Caixa não tem "Deixar todos" (decisão de um em um).

- **Parte B (o defeito), causa real = a provável:** `stores/batalha/darNaBatalha.ts` recusava QUALQUER ficha do outro lado assim que quem dá tinha carta numa batalha ligada; sem equipes, todo NPC é "do outro lado" de um jogador, e o NPC fora da luta nunca recebia. Regra nova: recusa só quem está NAQUELA batalha, do outro lado. Teste visto vermelho: `stores/batalha/darNaBatalha.test.ts` — `AssertionError: expected 'Na batalha, item só vai para aliado: …' to be null` (`Received: "Na batalha, item só vai para aliado: Hector 3 está do outro lado"`); o 2º caso (o NPC do outro lado na mesma batalha recusa) já era verde e fica de guarda. A outra causa possível (a lista escolhia o modelo "Hector" e não a cópia "Hector 2") também foi tratada: o "Dar a…" do mestre separa **Jogadores** e **NPCs** (optgroup), mostra o NPC deste mapa pelo nome do token, e marca "(modelo)" na ficha de NPC que não é cópia e não está neste mapa, com a frase "Fora deste mapa: dar ao modelo só vale para as cópias postas depois." (`lib/mochila/alvosDoDar.ts`, `components/MochilaDoMestre.tsx`, `components/RpgDialogs.tsx`).
- **Parte A (dar e pagar ao NPC com aprovação):** protocolo novo `net/protocoloDaTroca.ts` (`troca.dar`, `troca.pagar`, `troca.resultado` com `aguarda | aceito | recusado | invalido`), sem tocar `protocol.ts`. O host (`handleTroca`, `conferirTrocaComNpc`, `aprovarPedidoAoNpc`, `recusarPedidoAoNpc` em `net/hostSession.ts`; o dar das duas fichas saiu para `passarDaMochila`, que o `mochila.dar` entre colegas também usa) guarda o pedido e responde `aguarda`; a ponte (`net/hostBridge.ts`, `askPedidoAoNpc`) põe a linha na caixa "Pedidos" ("Bia (Lara) quer dar Barra de Ouro a Hector 2", com o desenho do item quando a vaga tem imagem: `ToastMessage.imagem` em `components/Toast.tsx`), com "Aceitar", "Recusar" e o campo "Motivo, se recusar (opcional; Bia lê)". Aceitar grava pelo caminho dos itens (`applyItemsInScene`: NPC com ficha = a mochila da cópia; sem ficha = `Token.mochila`). No jogador, a conexão (`player/playerConnection.ts`) manda `troca.*` quando o alvo é NPC (`item.give`/`coins.give`/`mochila.dar` seguem para colegas); o aviso diz "Pedido enviado ao mestre: …", depois "O mestre aceitou: …" ou "O mestre recusou: <motivo>" (`player/itemNotice.ts`). O botão aparece no Comigo, no inventário e no cartão do NPC (`lib/items.ts` `giveTargets`, `player/inventario.ts`, `player/tokenCard.ts`, `player/PlayerTokenCard.tsx`); o texto "Para dar, encoste…" fala de colega ou NPC; a espera de 10 s do inventário acaba no `aguarda`, nunca em falha.
- **Testes vistos vermelhos:** `net/hostSession.trocaComNpc.test.ts` (2: o pedido não move o item até o "Aceitar", e aceitar move; recusar devolve o motivo) — vermelho com o leitor do `troca.*` desligado: `AssertionError: expected undefined to deeply equal { type: 'troca.resultado', …(4) }`. Guardas da "decisão 2" atualizadas para a regra nova (com o porquê na linha): `lib/items.test.ts`, `player/inventario.test.ts`, `player/tokenCard.test.ts`, `player/PlayerInventory.test.tsx`, `player/playerConnection.troca.test.ts` (o recorte de teste passou a mandar os colegas, como o host sempre manda).
- **Jornada só de cliques:** `e2e/npc-dar-item-com-aprovacao.spec.ts` (mestre + Bia + Caio pela LAN de mentira): a Bia dá a Barra ao Hector 2 pelo Comigo, lê "Pedido enviado ao mestre", a Barra fica com ela; o mestre aceita na caixa "Pedidos"; a Barra sai da Bia e aparece na mochila do Hector 2 (vista pelo Comigo do Caio, a quem o mestre atribui o Hector 2); a Chave para a Zulmira (NPC sem ficha) o mestre recusa com motivo e a Bia lê "O mestre recusou: A Zulmira não confia em você.". Vista vermelha com os NPCs fora do `giveTargets`: `TimeoutError: locator.click … getByRole('list', { name: 'Dar Barra de Ouro a' }).getByRole('button', { name: 'Hector 2' })`; verde: `1 passed (41.9s)`. Prints: `docs/qualidade-de-vida/depois/npc-item-02-pedido-na-caixa.png`, `npc-item-03-jogador-esperando.png`, `npc-item-04-recusa.png`.
- **Balanceador:** a linha `motivoDoDarNaLuta` de `lib/treino/coberturaDoRobo.ts` fica `MOTOR`, com o porquê escrito (o robô nunca dá item na luta de teste; `roboDosItens.ts` só usa o item na própria vez) — commit ffe6e2d13.
- **Commits:** o do código, dos testes e da jornada é o "feat(items): N1 …" logo depois deste no log, ffe6e2d13 (linha do balanceador), 8263bc7e3 (nota no diagrama visao-de-jogador e no INDEX).

**Ficou, com dono:**
- [x] **Print 01 (a lista do mestre separada):** feito na N2 (`npc-item-01-ficha-do-npc-dar-a.png`, abaixo).
- [x] **O mestre ver a mochila do NPC SEM ficha:** feito na N2 (o cartão Mochila do token, abaixo).
- [x] **"O NPC entrega" (o mestre dá do NPC ao jogador):** feito na N2, abaixo.

### N2. O NPC entrega — FEITA (trilha Itens, 03/12)

Pedido do dono de 02/12 12:00, item (2): "a mecânica de npc entregar item". Resposta dele: **"Mestre manda pelo NPC"**. Retomada de 03/12: a N2 de 02/12 tinha escrito quase tudo e caiu antes de commitar (máquina sem RAM); o código foi lido, conferido contra o pedido, consertado e testado antes do commit.

- **Mestre:** o cartão do token ganhou o cartão **Mochila** em todo token que não é de jogador (NPC com ficha: a mochila da cópia, espelhada no boneco; NPC sem ficha: `Token.mochila`), com a lista e o **"Entregar item"** (`components/livro/FichaDoToken.tsx`, `components/EntregarItemDoNpc.tsx`, ícone `mochila` em `components/livro/icones.tsx`). A ficha do NPC tem o mesmo botão embaixo da grade (`inventarioDoMestre` em `components/RpgDialogs.tsx`). O "Entregar item" escolhe **para quem** (só as fichas de jogador ENCOSTADAS no NPC; nenhuma = "Encoste a ficha de um jogador em Hector 2 para entregar."), **de onde** (a mochila do NPC, o **Acervo** pelo mesmo seletor do "+ Adicionar", `AdicionarAMochila` exportado de `components/MochilaDoMestre.tsx`, ou as moedas dele), o item e **quantos**.
- **Host:** `entregarDoNpc` e `alvosDaEntregaDoNpc` em `net/hostSession.ts` conferem de novo (o token ainda é NPC, a ficha encostada, a regra da batalha `motivoDoDarNaLuta`, a mochila que cabe) e gravam pelo caminho dos itens: da mochila, pelo `passarDaMochila` da N1 (sai do NPC); do Acervo, nasce novo (`mochilaComItemDoAcervo`, o NPC não perde nada); moedas, pela régua do "Pagar a…" (`payCoinsChange`). A ponte (`net/hostBridge.ts`, ligada ao App por `stores/entregaDoNpc.ts`) grava, manda o recorte novo e só depois o aviso.
- **Jogador:** mensagem nova `troca.entregue` em `net/protocoloDaTroca.ts` (o `item.given` de `protocol.ts` não foi tocado), só para o dono da ficha que recebeu: "Hector 2 te entregou Barra de Ouro", "Hector 2 te pagou 3 moedas" (`player/playerConnection.ts`, `player/itemNotice.ts`). O aviso fica no mesmo lugar e jeito do aviso do item pego (`player/AvisoDoItem.tsx`, que saiu de `player/main.tsx`), com o **desenho do item como o Comigo o mostra** (`ImagemOuGlifo` de `player/DesenhoDoItem.tsx`: a imagem, senão o glifo do nome) na moldura da miniatura; moedas são só texto. Com o inventário aberto, a linha dele mostra o mesmo texto (`player/PlayerInventory.tsx`).
- **O "Dar a…" da ficha do mestre** a uma ficha de jogador manda o mesmo aviso ao dono dela (`avisarEntregaDaFicha`).
- **Moedas do NPC ao jogador:** couberam no mesmo caminho (opção "Moedas de Hector 2").
- **Decisões do Claude (o dono não responde perguntas):** (a) o cartão Mochila aparece em todo token que não é ficha de jogador (marca "Ficha de jogador" ou ficha do tipo Jogador ficam de fora); (b) o aviso do "Dar a…" vale para qualquer ficha que dá a uma ficha de jogador (também de jogador para jogador pelo mestre), não só NPC: o jogador sempre sabe o que entrou na mochila; (c) o aviso usa o nome que a mesa mostra ("Nome para os jogadores"; sem nome, "Alguém"); (d) o desenho no aviso sai do nome do item (o glifo do Comigo), sem mandar o tipo pela rede; (e) **balanceador:** nada novo, a entrega é ação do mestre e não existe na luta de teste; na batalha ela passa pela mesma regra `motivoDoDarNaLuta`, já na linha `MOTOR` de `lib/treino/coberturaDoRobo.ts` (ffe6e2d13).
- **Conserto junto:** `giveChoiceFor` (`player/tokenCard.ts`) ficou com o parâmetro `partyTokens` sem leitor desde a N1 (a30b76c19) e o `tsc` do client falhava em HEAD com `TS6133`; o parâmetro saiu (e os testes de `player/tokenCard.test.ts`).
- **Testes vistos vermelhos:** `net/hostSession.entregaDoNpc.test.ts` (3: da mochila move e só o Diego lê o aviso com o desenho; do Acervo nasce e as moedas saem da bolsa; o "Dar a…" avisa o dono) — vermelho com `entregarDoNpc` e `avisarEntregaDaFicha` desligados à mão: `FAIL (3)`, `AssertionError: expected undefined to deeply equal [ { clientId: 'c1', msg: { …(4) } } ]`; verde junto da N1 (`hostSession.trocaComNpc`, `playerConnection.troca`): `PASS (20)`; focados do jogador e da mochila (`tokenCard`, `PlayerInventory`, `playerConnection.itemPegavel`, `InventarioDaFicha`, `RoomPanel.cartaoGrupo`): 7 arquivos, 95 testes verdes.
- **Jornada só de cliques:** `e2e/npc-entrega-item.spec.ts` (mestre + Bia pela LAN de mentira, aventura já com a mochila na ficha): o mestre abre o cartão do Hector 2, Mochila, "Entregar item", a Barra da mochila dele; a Bia lê "Hector 2 te entregou Barra de Ouro" com o desenho e a Barra aparece no Comigo; de novo do Acervo, a Poção nasce no Comigo dela; por fim a ficha do Hector 2 no mestre: o "Dar a…" da Barra tem os grupos Jogadores e NPCs e o "Entregar item" está ali. Vermelha com o leitor do `troca.entregue` desligado à mão: `Error: a Bia deveria ler "Hector 2 te entregou Barra de Ouro"` (`waiting for locator('.pp-notice--item').filter({ hasText: 'Hector 2 te entregou Barra de Ouro' })`); verde: `1 passed (14.4s)` (msedge, workers 1, Vite sem HMR na 1480: a 1481 estava ocupada por outro programa do dono).
- **Prints (1280x800):** `docs/qualidade-de-vida/depois/npc-entrega-01-cartao-do-npc.png`, `npc-entrega-02-aviso-do-jogador.png`, `npc-entrega-03-comigo.png`, e o que a N1 deixou, `npc-item-01-ficha-do-npc-dar-a.png` (a lista nativa aberta não sai no print; os grupos são conferidos na jornada).
- **Commits:** 39aaa0aff (código), 627449ab0 (testes), a71d34b8d (jornada e prints), 818da0224 (nota no diagrama visao-de-jogador e no INDEX).

**Ficou, com dono:**
- [x] **FEITO na T1 (03/12, trilha Tela, `e3a83843a`).** `components/Toast.tsx` (`useForaDasAbasDaJanela`): com uma janela aberta que cruza a coluna da pilha, a pilha desce para logo abaixo do `.lb-dialog__head` e da lista de abas da janela de cima (só a lista da metade de cima conta); sem janela, ou com a janela longe, fica o canto do CSS. Mede de novo quando a árvore muda e no `resize`, no máximo uma vez por quadro; o z-index 101 sobre o véu fica. Decisão do Claude: abaixo das abas, e não ao lado (a 1280 a ficha deixa 80 px de cada lado, não cabe a pilha de 320). Vermelho antes, na própria jornada (`e2e/npc-entrega-item.spec.ts`, que agora confere a caixa da pilha contra a das abas): "a pilha de avisos {x:618,y:74,width:320,height:143.3} cobre as abas da ficha {x:437,y:133.7,width:746,height:34}"; depois "1 passed (26.6s)". Print a 1280 com a ficha do Hector 2 e 3 avisos: `docs/qualidade-de-vida/depois/npc-item-01-ficha-do-npc-dar-a.png` (os avisos cobrem o começo do conteúdo da aba e saem em 4 s). Focados do vitest `src/components/Toast*`: 59 passaram. **Tela (observação, não é da N2):** na ficha aberta do mestre, a pilha de avisos (toasts) do canto cobre as abas da ficha ("Vantagens…", "Mochila e equipamento") até fechar; visto no `npc-item-01`. Entra na fila de polimento da trilha Tela. **Conferido na N3 (03/12), sem mexer (o arquivo é `components/Toast.css`, de nenhuma trilha desta leva, e vale para o app inteiro):** os avisos `info` saem sozinhos em 4 s (`DEFAULT_DURATION_MS`, `stores/toastStore.ts:198`; o ponteiro em cima pausa), então "até fechar" só vale com o ponteiro em cima ou em aviso `instrucao`; a pilha fica ACIMA da janela de propósito (`Toast.css:38-42`, z-index 101, para o "Desfazer" do "Usar" da ficha se ver e clicar). Recorte para o dono (`programador-frontend`, trilha Tela): com `.lb-dialog-backdrop` aberto, ancorar a pilha abaixo do cabeçalho e das abas da janela (ou na coluna livre ao lado dela, a 1280), sem cobrir botão de rodapé; 1 print a 1280 com a ficha do NPC aberta e 3 avisos.

### N3. Vermelhos de itens e sobras — FEITA (trilha Itens, 03/12)

O que a N1, a N2 e a Q1 deixaram com dono ITENS, e os vermelhos antigos de itens (grupo (d) da "FEITA na F2", `docs/design/laboratorio-de-mecanicas/PLANO.md` §6, L11).

- **Caderno (a sobra da Q1):** `knownScenes` e `keptNotebook` saíram do estado da conexão (`player/playerConnection.ts`: os dois campos, o `lembrarCena` no snapshot e o guardado no "Reconectar"); `player/meuCaderno.ts` e `player/playerConnection.meuCaderno.test.ts` apagados. Antes, `rg` em `client/src`, `client/e2e` e `lobby/`: nenhum outro leitor (só o comentário de `texturas/meioTermo/moveis/index.ts:1042`, que é da Tela, abaixo). Memória da conexão, nada gravado do jogador. Commit `821374010`.
- **Vermelhos antigos, todos de teste velho (o código está certo pelo plano; nenhum defeito real):** `lib/party.itens.test.ts` (4: "expected undefined to match object { x: 200, y: 120, …(2) }" e "expected undefined to be 'pino-chave'": desde `b4e57a07c`, 17/11, o item devolvido ao chão é o OBJETO estrela, `addProp`, não o pino de item); `player/inventario.acervo.test.ts` (1: "expected [ [ 'vaga:a', 2, [ 'a' ] ], …(3) ] to deeply equal [ …(3) ]": desde a E5a `92dddb9e3` cada vaga do Acervo é uma vaga da grade, a soma do empilhável acontece ao entrar, `darDoAcervoChange`); `lib/imagemDoItem.test.ts` (1: "expected [Function] to throw error including 'essa imagem passa de 25 MB' but got 'essa imagem passa de 2 MB…'": a régua do item é 2 MB, decisão 15, §1.2, `043052451`). Depois: "Tests 16 passed". Commit `ff4568f57`. Os 3 do inventário (`inventario.test.ts` 1, `PlayerInventory.test.tsx` 2, "expected 16 to be 8") já estavam verdes (consertados na F2, `231a28261`): rodados de novo, verdes.
- **O que a N2 não viu por cliques — o NPC SEM ficha entrega:** jornada nova `e2e/npc-entrega-sem-ficha.spec.ts` (o Guarda, `characterId: null`, a Chave do Porão no `Token.mochila`; o mestre abre o cartão Mochila do token, "Entregar item", e a Bia lê "Guarda te entregou Chave do Porão" e acha a Chave no Comigo; no mestre, "Nada com Guarda."). Vista vermelha com o leitor do `troca.entregue` desligado à mão: `Error: a Bia deveria ler "Guarda te entregou Chave do Porão"` (`waiting for locator('.pp-notice--item').filter({ hasText: 'Guarda te entregou Chave do Porão' })`); verde com as duas `npc-*`: `3 passed (30.9s)` (msedge, workers 1, Vite sem HMR na 1480). Sem print (o layout é o do `npc-entrega-01`). Commit `702a2e1b7`.
- **De novo, os da N1 e da N2:** `hostSession.trocaComNpc`, `hostSession.entregaDoNpc`, `playerConnection.troca`, `darNaBatalha`, `items`, `tokenCard`, `PlayerInventory`, `inventario`, `playerConnection.itemPegavel`, e os da volta (`playerConnection.reconexao`, `main.reconexao`, `ReconnectingOverlay`, por causa do "Reconectar" mexido): 12 arquivos, "Tests 165 passed". `tsc --noEmit` do client e do `tsconfig.e2e.json`: exit 0, saída vazia.
- **Balanceador:** nada novo (nenhuma mecânica nova; só limpeza e testes).
- **Não verificado:** o caminho real do app Tauri (LAN de verdade pelo `server.rs`); as jornadas usam a LAN de mentira (`helpers/lanDeMentira.ts`).

### Ficou da F3 (fechamento do bloco 12, 03/12) — dono `programador-frontend`, trilha Itens

- [x] **FEITO na I1 (03/12, `17af73b1d`; abaixo).** **O 2º "Dar a…" em menos de 250 ms some calado.** `e2e/comigo-grade-dar.spec.ts:157` caiu em 4 de 7 voltas ("a Chave deveria sair da grade da Bia … Expected: 0 Received: 1"); na F2 passou porque a máquina estava carregada. Medido num spec de descarte (já apagado): a Bia manda o `item.give` da Chave certo, 283 ms depois do da Barra quando passa e menos de 250 ms quando cai; o host o descarta pelo `withinDoorLimit(lastItemGiveAt)` (`net/hostSession.ts:6767`; `DOOR_TOGGLE_MIN_INTERVAL_MS = 250`, `:1924`, de `d456fb99a`) com `{ outbound: [] }`: nem aviso, nem `item.give.rejected`. Não é do bloco 12. Decisão do Claude (recomendado): o host responde `item.give.rejected` com o motivo novo "devagar" e a conexão (`player/playerConnection.ts`) manda o mesmo pedido de novo uma vez, passado o intervalo, sem aviso; só se o 2º também voltar "devagar" aparece "Espere um instante e tente de novo". 1 teste de host e 1 da conexão, vistos vermelhos antes; a jornada passa sem tocar no spec. O mesmo vale para o `coins.give` (`lastCoinsGiveAt`, `handleCoinsGive`). Detalhe em `docs/design/laboratorio-de-mecanicas/PLANO.md` §6 L11, "FEITA na F3" (a).

### I1. O "Dar item" sem descarte e as jornadas até o NPC — FEITA (trilha Itens, 03/12)

Pedido do dono de 02/12 12:00: o "Dar item" ao NPC que "nunca dá certo" (no Inventário do jogador e no "Dar a…" da ficha do Vincent no mestre); itens 1 a 3 do que segura a 0.6.23 (`tmp/rel-bloco-13/auditor-e-pendencias-do-bloco-12.md`).

- **(A) o 2º "Dar a…"/"Pagar a…" em menos de 250 ms (`17af73b1d`).** Decisão do Claude (a recomendada da "Ficou da F3", adaptada): o limite fica (cada pedido monta o recorte da névoa do jogador), mas o host não descarta mais calado. `handleItemGive`/`handleCoinsGive` (`net/hostSession.ts`, `esperaDaJanela`) respondem **`dar.devagar`** só a quem pediu, com o pedido como chegou e quanto falta; a mensagem mora em `net/protocoloDoDevagar.ts` (o motivo novo no `item.give.rejected` pediria a união `ItemGiveRejection` do `protocol.ts`, que é de outra sessão; jogador antigo ignora o tipo, como antes). A ponte manda junto do resto (`net/hostBridge.ts`, `darDevagar`). A conexão (`player/playerConnection.ts`, `receberDarDevagar`) manda o MESMO pedido de novo uma vez, passado o que falta mais 20 ms, sem aviso; só um 2º `dar.devagar` do mesmo pedido (até 5 s depois do reenvio) mostra "Espere um instante e tente de novo" (`player/itemNotice.ts`; motivo só da tela, `RecusaDoDar`). Entre colegas a regra de hoje continua; o `troca.*` ao NPC segue sem o limite. Vermelhos antes: `net/hostSession.itemPegavel.test.ts` — `AssertionError: expected undefined to deeply equal { clientId: 'c1', msg: { …(3) } }`; `player/playerConnection.itemPegavel.test.ts` — `AssertionError: expected [] to deeply equal [ { type: 'item.give', …(2) } ]`. Critério: `e2e/comigo-grade-dar.spec.ts --repeat-each=5`, spec intocado: "5 passed (1.8m)".
- **(C) o Inventário parava em "Enviando o pedido ao mestre…" (`9e073a04c`), causa achada pela jornada nova:** o `vivo` de `player/PlayerInventory.tsx` só virava `false` na limpeza do efeito; o StrictMode do desenvolvimento desmonta e monta, e todo pedido por promessa do Inventário (o "Dar item" ao NPC inclusive) nunca terminava. **Só no modo de desenvolvimento:** o app instalado (build de produção) não monta duas vezes, então isto NÃO explica o "nunca dá certo" do dono, que vinha da regra da batalha e do "Dar item" apagado, consertados na N1. Jornada `e2e/npc-dar-pelo-inventario.spec.ts` (Bia abre o Inventário pela barra, a Barra, "Dar item", o Hector 2 encostado; lê "Pedido enviado ao mestre"; o mestre aceita na caixa Pedidos; a Barra sai dela e aparece no cartão Mochila do Hector 2). Vermelha antes do conserto: `Error: a Bia deveria ler que o pedido foi ao mestre` (`waiting for getByRole('dialog', { name: 'Inventário' }).getByText(/Pedido enviado ao mestre/)`; a linha ficou em "Enviando o pedido ao mestre…" com o `troca.resultado aguarda` já entregue). Prints `npc-dar-03-inventario-pedido-enviado.png`, `npc-dar-04-mochila-do-npc-pelo-inventario.png`.
- **(B) o "Dar a…" da ficha de uma jogadora a um NPC (`9e073a04c`):** `e2e/npc-dar-da-ficha-do-jogador.spec.ts`, 2 testes: sem batalha, a Barra da ficha da Lara ("Mochila e equipamento", "Dar a…", o Hector 2 no grupo NPCs, "Dar") sai dela e aparece no cartão Mochila do Hector 2; com a batalha ligada (Lara e Zumbi; o Hector 2 desmarcado em "Iniciar batalha"), a Chave também chega. Vermelha com o grupo NPCs do mapa desligado à mão em `lib/mochila/alvosDoDar.ts` (o Hector 2 caiu em "(modelo)"): `TimeoutError: locator.selectOption: Timeout 15000ms exceeded.` nos 2 testes; verde: com a `npc-dar-pelo-inventario` e a `npc-dar-item-com-aprovacao` da N1, "4 passed (1.0m)" (msedge, workers 1, Vite sem HMR na 1480). Prints `npc-dar-01-ficha-da-jogadora-dar-a-npc.png`, `npc-dar-02-mochila-do-npc-pela-ficha.png`.
- **Balanceador:** nada novo (nenhuma mecânica nova: resposta de rede e um conserto de tela).
- `tsc --noEmit` do client e do `tsconfig.e2e.json`: exit 0, saída vazia. Focados: 6 arquivos, "Tests 126 passed".

**Ficou, com dono:**
- [ ] **Tela, `programador-frontend` (observação, não investigada):** com a batalha ligada, depois de fechar a ficha da Lara aberta pelo cartão do token, o toque de novo em "Lara" na lista "Objetos do mapa" (Cena) só a marca e o cartão do token não abre (nem com Enter); por isso a jornada (B) liga a batalha ANTES de abrir a ficha. Pede reprodução por cliques e teste vermelho antes de mexer (`components/PropertiesPanel.tsx`, `selectedToken`).
- [ ] **Não verificado:** o caminho real do app Tauri (LAN de verdade pelo `server.rs`); as jornadas usam a LAN de mentira. O `dar.devagar` só aparece se a máquina do jogador mandar dois pedidos em menos de 250 ms.

### T2. Sobras de tela do bloco 13 — FEITA (trilha Tela, 03/12)

Do auditor do bloco 13 (`tmp/rel-bloco-14/auditor-do-bloco-13.md`, "Lacunas" e "Para fechar"). Os itens (1) porta trancada e (4) botão da Yume estão no PLANO do laboratório, §6 L11, "FEITA na F3" (b).

- **(2) A pilha de avisos sobre a ficha aberta do mestre (`c23b1f124`).** Depois da T1 ela ficava abaixo das abas, mas cobria "Armas por batalha / Sem limite" (print `npc-item-01`). **Decisão do Claude** (o recomendado entre "ao lado" e "recolhida", os dois): com uma janela que cruza a coluna da pilha, (a) se cabe ao lado da janela (tela larga: a ficha de 1120 px numa tela de 1600 ou mais), a pilha vai inteira para a direita dela; (b) se não cabe (1280 px), os avisos que já estavam na tela recolhem na pílula "Avisos (N)", na margem à direita da janela, fora dela (por cima do trilho, que o véu já apagou); um clique abre a pilha abaixo das abas (a regra da T1) e outro recolhe; o aviso que chega DEPOIS de a janela abrir (a resposta ao que o mestre acabou de fazer nela, como o "Desfazer" do "Usar" da Fase 8) abre a pilha até sair; (c) nem a pílula cabe: a regra da T1. `components/Toast.tsx` (`useLugarDaPilha`, `useRecolherSobAJanela`) e `Toast.css` (`.lb-toastpilula`). Vermelho antes, com o Toast do HEAD: `e2e/npc-entrega-item.spec.ts:153` "os avisos de antes da ficha deveriam recolher na pílula … element(s) not found"; depois "1 passed"; testes do Toast "59 passed". Print `npc-item-01-ficha-do-npc-dar-a.png` (a pílula "3 avisos" na margem, nada sobre a ficha).
- **(3) O `data-dica` fora da batalha (`3df418ff2`).** Reproduzido: entre 700 e 899 px (e deitado até 899) os quatro atalhos da barra ficam só com o ícone também fora da batalha (T1), sem balão, porque o `data-dica` só ia com `barraDaBatalha`. Agora `player/PlayerPanel.tsx` põe o `data-dica` sempre ("Minha ficha" / "Centralizar em mim", "Inventário (I)", "Documentos (D)", "Ficha de personagem") e `player/player.css` só mostra o balão onde o botão é só ícone: a barra da batalha e, fora dela, a mídia da T1. No celular (toque) não há hover e nada muda. Vermelho antes, com o PlayerPanel do HEAD: `PlayerPanel.ficha.test.tsx` "expected [ null, null, null ] to deeply equal [ 'Minha ficha', …(2) ]"; depois PlayerPanel, `pairarDoBotao` e `hudSemColisao`: "194 passed". **Regressão achada e consertada na F5 (04/12, `de7b32b2f`):** o balão, mesmo invisível, passava da borda direita do botão quadrado e subia o `scrollWidth` dele (81 a 130 px num botão de 42), e a jornada `task-hud-do-jogador-sem-sobreposicao` ficou com 9 vermelhos (`:542` e `:561`, "cada rótulo dentro do seu botão"). Nessa mídia o balão agora cresce para a esquerda (`right: 0`); o spec não mudou e deu "29 passed, 2 skipped" (PLANO do laboratório, §6 L11, "FEITA na F5").
- **(5) O print `npc-dar-01` (`b0f1fe23f`).** Refeito com o "Dar a…" aberto e o Hector 2 escolhido em "Para quem" (o `darAoHector` de `e2e/npc-dar-da-ficha-do-jogador.spec.ts` ganhou o `antesDeDar`, que só tira o print; o que o spec confere não mudou): "2 passed". A lista nativa aberta é desenhada pelo sistema fora da página e não sai em print de página; o grupo NPCs segue conferido pelo spec (`:97`).
- **Balanceador:** nada novo (nenhuma mecânica nova: layout, aviso e balão).

**Ficou, com dono:**
- [x] **Tela, `programador-frontend`, prioridade baixa (linha 20 da fila do laboratório):** (a) ver na tela, por uma jornada só de cliques a 1280 px, o "Usar" de um item na ficha aberta do mestre com a pilha recolhida: o aviso novo com o "Desfazer" tem de abrir a pilha sozinho (a regra está no código, `useRecolherSobAJanela`, mas sem jornada: teto de 2 testes por caso); (b) um print da pilha "ao lado" da ficha numa tela de 1600 px ou mais (não visto; a 1280 não cabe); (c) da F5 (04/12, `de7b32b2f`): um print com o mouse em cima de um atalho da barra só com ícone, fora da batalha, a 768 px. O balão agora cresce para a esquerda, da borda direita do botão, e ninguém o viu na tela. **(c) FEITO na T2c (04/12, `23470fd41`; seção "T2c" abaixo): visto na tela, não saía da tela, mas cobria as abas do painel; consertado.** O (a) e o (b) seguem abertos, com o mesmo dono (não eram da T2c). **(a) e (b) FEITOS no bloco 17 (05/12, linha 20 do laboratório, trilha LAB 1, `d5fb103f5`):** a jornada só de cliques `e2e/comigo-usar-abre-a-pilha-recolhida.spec.ts` (o mestre sozinho, disco de mentira, a Lara ferida com 3 Poções Pequenas). (a) A 1280 px: o aviso de antes da ficha (os itens que passaram a morar na mochila) recolhe na pílula; o "Usar" mostra o aviso com o "Desfazer" e abre a pilha; a pílula recolhe; o 2º "Usar" abre a pilha sozinho, abaixo das abas (a regra da T1), com o "Desfazer". (b) A 1920 px: a pilha vai inteira para a direita da ficha, sem pílula. A regra já estava no código: nenhum conserto. Vista vermelha por mutação (o `chegouDepois` de `useRecolherSobAJanela` forçado a falso, desfeito antes do commit): "o aviso do 1º "Usar" deveria aparecer com o Desfazer … element(s) not found"; depois "2 passed" (Vite 1466 sem HMR, Edge). Prints `docs/qualidade-de-vida/depois/t2-01-usar-abre-a-pilha-recolhida-1280.png` (a pílula "3 avisos" na margem, a pilha aberta abaixo das abas, por cima do conteúdo da ficha, como a T1 manda) e `t2-02-pilha-ao-lado-da-ficha-1920.png` (a pilha à direita da ficha, sem cobri-la). Balanceador: nada novo (nenhuma mecânica: aviso e layout).

### Caderno (trilha Tela)

**Q1 FEITA em 02/12/2026** (trilha Tela): `f55dea94f`. Pedido literal, item (4): "pode tirar esse caderno, serve para nada".

Decisão do Claude (o dono não responde perguntas): saem a aba Caderno do Painel do jogador (com "Minhas notas" e "Baixar meu caderno"), o "Guardar meu caderno" do véu de reconexão (`player/ReconnectingOverlay.tsx`) e das telas de fim (sala encerrada, conexão caída, sala que não responde) e a linha "Fica guardado no Caderno do Painel." do cartão do recado (era mentira: os recados não aparecem em lugar nenhum desde 08/10). FICAM o "Anotar" das Marcações e as notas no mapa; apagar uma nota segue pelo toque longo nela. Nenhum dado gravado do jogador foi apagado (a lista `mynotes` continua no host e na tela).

Feito: `player/PlayerPanel.tsx` (abas Jogo, Lugares, Dados, Chat), `player/main.tsx`, `player/ReconnectingOverlay.tsx`, `player/PlayerNoteCard.tsx` (sem o `hint`), `player/PlayerPersonalNotes.tsx` (sem `PersonalNoteList`), `player/personalNotes.ts` (sem `groupNotesByMap`), `player/meuCaderno.ts` (sem o montador do `.html`; sobrou só `lembrarCena`), `player/player.css` (sem `.pp-personal-notes__*`). Testes que só testavam o Caderno saíram (`PlayerPanel.baixarCaderno`, `main.meuCaderno`, `main.meuCaderno.queda`, `meuCaderno`, `PlayerNoteCard.caderno`, e os casos do Caderno em `PlayerPanel.notas`, `main.notas`, `main.lugares`, `PlayerPersonalNotes`, `personalNotes`); os que usavam a aba como caminho passaram a usar Lugares (`PlayerPanel.abas`, antes `PlayerPanel.caderno`; `PlayerPanel.faixa`, `PlayerPanel.chat`, `PlayerPanel.lugares-convivencia`, `toqueDoJogador`, e2e `helpers/ondeFoiParar.ts` e `task-hud-do-jogador-sem-sobreposicao.spec.ts`).

Provas: teste novo visto vermelho antes (`PlayerPanel.lugares-convivencia.test.tsx`, "sem a aba Caderno"): `AssertionError: expected [ 'Jogo', 'Caderno', 'Lugares', …(1) ] to not include 'Caderno'`; depois, 13 arquivos focados do jogador verdes (203 testes), menos 1 vermelho antigo que não é do Caderno (abaixo). Print da barra sem o Caderno: `docs/qualidade-de-vida/depois/caderno-fora-01.png` (1280, Edge, jogadora entrando pela LAN de mentira).

Ficou, com dono:

- [x] **FEITO na N3 (03/12, `821374010`).** **ITENS (dono de `player/playerConnection.ts`):** `knownScenes` (`playerConnection.ts:206` import de `lembrarCena`, `:1038-1041`, `:4680`, `:4732`) e `keptNotebook` (`:1049`, `:4733`, `:6482-6486`) só alimentavam o arquivo do caderno e agora não têm leitor. Recorte: tirar os dois campos do estado e o cálculo deles, apagar `player/meuCaderno.ts` e `player/playerConnection.meuCaderno.test.ts`. São memória da conexão, não dado gravado do jogador.
- [x] **FEITO na Q2 (03/12, `53848e067`).** O teste era velho: desde `06d2b6be4` (26/11) as rolagens ficam na aba Dados também no notebook; agora ele confere a base `display: grid`.
- [x] **Tela (texto): os textos da Dança (`minigames/danca/tela/textos.ts:90-96`, conferidos por `e2e/task-jornada-danca.spec.ts:669`) diziam "anotado no seu caderno". FEITO na Q2 (03/12, `0cf76308d`).** Decisão do Claude: a pista diz "Pista em Minhas pistas, na aba Lugares: …" (é onde `net/dancaNoHost.ts` a põe), o bônus "Bônus: …. O mestre aplica no próximo teste." e a consequência "Penalidade: …. O mestre aplica no próximo teste."; o `task-jornada-danca.spec.ts:669` espera "Penalidade: …". Os comentários de `dancaNoHost.ts` que falavam do caderno também. **Não visto na tela:** o caso (b) da jornada fica vermelho antes, ao abrir a "Dança ao vivo" (o clique pega a peça de chão); dono Tela, no PLANO do laboratório (§6, L11, "Q2 FEITA").
- [x] **Tela (comentário): FEITO na Q2 (03/12, `0cf76308d`), cita a grade padrão de 50 px do `ladoNoChao`.** `texturas/meioTermo/moveis/index.ts:1042` cita `player/meuCaderno.ts:210` (a grade de 50 px), linha que saiu; desde a N3 (`821374010`) o arquivo inteiro saiu. Recorte: citar `ladoNoChao` (`lib/itemNoMapa.ts:196`, os mesmos 50 px de padrão) ou só "a grade padrão de 50 px".

### W1c-b. O tipo do item num módulo puro e a guarda da conversão — FEITA (trilha Itens, 04/12, `8a4e7da71`)

Linha 20d (W1c) da fila do laboratório, parte (b); o recorte é a "Ficou da W1b" (b) do plano do balanceador. O Worker roda a conversão da ficha (`lobby/nuvem/src/fichaDaLuta.ts` importa `lib/itens/conversao/ficha.ts`), mas o `import type` do `ItemDoCatalogo` vinha de `lib/acervoDeItens.ts`, que lê e grava o disco pelo Tauri, e a guarda da pureza segue também o import só de tipo: a conversão não podia ser entrada dela.

- **O tipo mudou de lugar, sem mudar:** `ItemDoCatalogo` e `TiroDaMunicao` moram em `lib/itens/modelo.ts` (o modelo do item, já puro), com os mesmos campos e comentários. `lib/acervoDeItens.ts` reexporta os dois (`export type`), e quem importa de lá não muda. Os três arquivos do fecho da conversão (`itens/conversao/ficha.ts`, `itens/conversao/acervo.ts`, `lib/itemParaDar.ts`) importam o tipo do módulo puro.
- **Decisão do Claude:** o `ItemDoCatalogo` continua `interface` (o resto do `modelo.ts` é `type`, porque a vaga viaja como JSON): trocar para `type` mudaria a regra de atribuição dele, e esta etapa só muda o lugar. Os outros que importam o tipo do `acervoDeItens.ts` dentro de `lib/itens` (`editorDoItem.ts`, `conversao/reparoDosAlvos.ts`) ficaram como estão: não estão no fecho da conversão, e a reexportação vale para eles.
- **Guarda:** `lib/nuvem/pureza.test.ts` ganhou a conversão da ficha nas entradas (`ENTRADAS_DE_FORA`, junto da grade da Arena) e confere que ela está no fecho. **Vista vermelha antes, com o import de hoje:** `"src/lib/acervoDeItens.ts: importa o pacote @tauri-apps/plugin-fs, fora de PACOTES_PERMITIDOS"` (33 problemas no fecho, todos a partir do `acervoDeItens.ts`). Depois: o arquivo inteiro "5 passed" (as 3 da guarda e as 2 do bundle do Worker pelo `wrangler deploy --dry-run`).
- **Executado fora do app:** a conversão (`converterFichas`) empacotada pelo esbuild com `@tauri-apps/*`, `pixi.js`, `react` e `zustand` de fora rodou no Node puro: 0 menções a eles no pacote; a ficha típica (Katana no cartão, a Poção só com o nome) virou 2 vagas ligadas, e a ficha sem mochila nem cartões, com o item do Acervo sem nenhum campo opcional, voltou a MESMA. O arquivo de prova foi apagado.
- `tsc --noEmit` do client e de `lobby/nuvem`: exit 0, saída vazia. Focados: `reparoDosAlvos.test.ts` e `itensRefeitos.nucleo.test.ts`, "4 passed".
- **Balanceador:** nada novo (nenhuma mecânica nova; só o lugar de um tipo). O guarda `lutaAutomatica.igual` não muda: o tipo some na compilação.
- **Não verificado:** nada fora do repo; o Worker não foi publicado (a (c) da 20d, quando o dono pedir).

### T2c. O balão da barra do jogador visto na tela — FEITA (trilha Itens e Tela, 04/12, `23470fd41`)

O "Ficou" (c) da T2: o balão do nome do atalho só com ícone (fora da batalha, de 700 a 899 px e no celular deitado) passou a crescer para a esquerda na F5 (`de7b32b2f`) e ninguém o tinha visto na tela.

- **Visto:** jornada nova `e2e/task-balao-da-barra-do-jogador.spec.ts`, só de gestos. A jogadora entra por cliques, a batalha chega do host pela rede, e o mouse passa de verdade por cima de cada um dos quatro atalhos ("Minha ficha" ou "Centralizar em mim", "Inventário (I)", "Documentos (D)", "Ficha de personagem"). O balão é um `::after` e não tem localizador, então a caixa dele é só lida do estilo calculado. Três casos: 768 x 1024 fora da batalha, 768 na batalha e 1280 x 800 na batalha (a barra da batalha é só ícone acima de 899 px, com o balão de base, que cresce para a direita).
- **Achado:** em nenhum caso o balão saía da tela nem cobria outro atalho da barra. Mas, com o painel aberto, a barra é o cabeçalho dele, e logo abaixo vêm o vão (`--pp-bar-gap`, 14 px) e as abas, com 6 px de respiro da `.pp-tabs` em cima: só 20 px até o botão da aba. O balão (26 px de alto, 8 px abaixo do botão) cobria "Jogo", "Lugares", "Dados" e "Chat". **Vermelho antes, com o CSS do HEAD:** `"Minha ficha": o balão (77..158 x 76..102) cobre button "Lugares" (73..141 x 89..125)`, com 8 achados fora da batalha a 768, 9 na batalha a 768 e 6 na batalha a 1280. No print, o "Minha ficha" tapava o alto de "Lugares". O caso de 1280 é anterior ao bloco 14: o balão da barra da batalha sempre teve essa altura.
- **Conserto (só CSS, `player/player.css`, na regra de base do balão, que vale para as duas barras):** o balão passou a ter uma linha de 14 px e 2 px de cada lado (18 px, `--pp-dica-h`) e fica no meio do vão, com `top: calc(100% + (var(--pp-bar-gap) + 6px - var(--pp-dica-h)) / 2)`. Não cobre botão nenhum. Recolhido o painel, embaixo da barra é o mapa. A âncora (direita na faixa estreita, esquerda na barra da batalha larga), a espera, a entrada de 125 ms e o "sem espera nos vizinhos" não mudaram. **Decisão do Claude** (o recomendado): encolher o balão para caber no vão. As outras saídas eram piores: abrir em cima não cabe (são 25 px até a borda da tela); abrir ao lado cobre o atalho vizinho; afastar as abas 20 px deixaria um buraco no painel por causa de um balão.
- **Provas:** depois do conserto, a jornada nova deu "3 passed" e a `task-hud-do-jogador-sem-sobreposicao` inteira deu "29 passed, 2 skipped", igual a antes. Rodei as duas no Edge, com um worker e o Vite sem HMR na 1481. O `PlayerPanel.ficha.test.tsx`, que lê o `player.css`, deu "6 passed". Prints (só de layout): `docs/qualidade-de-vida/depois/barra-balao-01-fora-da-batalha-768.png`, `barra-balao-02-na-batalha-768.png` e `barra-balao-03-na-batalha-1280.png`. Neles, "Minha ficha" e "Centralizar em mim" ficam entre a barra e as abas, e "Lugares" aparece inteiro.
- `tsc --noEmit` do client e do `tsconfig.e2e.json`: exit 0, saída vazia.
- **Balanceador:** nada novo (nenhuma mecânica nova: só o tamanho e o lugar de um balão). O guarda `lutaAutomatica.igual` não muda.
- **Não verificado:** o app Tauri real (a jornada usa o host de mentira) e o celular deitado (é toque, sem hover; o balão só abre pelo teclado com `:focus-visible`).

## 6. Inventário no painel (04/12)

Pedido do dono de 04/12, por volta das 11h32, com 5 prints (`tmp/inventario-no-painel/pedido-01..05.png`):

- o "Comigo" do painel vira "Inventário", com a tecla I e o expandir;
- o botão "Inventário" sai da barra de cima;
- as opções da tela grande vão para a faixa;
- arrastar o item até o chão larga ele no mapa;
- a grade fica "só ícone, nome ao tocar", com o desenho consertado.

Feito pelo `designer-opus`, direto na main.

**Commits**

- `e65ea315b`: o host do arrasto. A mensagem `mochila.soltar` fica em `net/protocoloDaMochila.ts`; o `protocol.ts` não foi tocado. A regra da casa está em `lib/soltarNaCasa.ts`: a casa dentro do mapa, a até 1 casa da ficha (as 8 vizinhas e a própria, contando o tamanho da ficha) e sem parede ou porta fechada no caminho (`isTokenPathClear`). Depois disso, o item cai pelo caminho do Largar de hoje (`largarDaMochila` com o ponto da casa).
- `4ed0754b1`: as ações da vaga saem da tela grande e vão para `player/AcoesDaVaga.tsx` (`useAcoesDaVaga` + `Actions`). Cobrem Equipar/Guardar, Recarregar, Jogar, Usar, Acender, Dar e Largar, com o pedido pendente e a linha de status. A tela grande e o painel usam o mesmo código (uma coisa, um lugar). O `<img>` do item ganhou `draggable={false}`.
- `60442c11e`: o "Comigo" vira "Inventário".
  - O cabeçalho leva o expandir (`aria-label` "Abrir o inventário", com a tecla I dentro e `aria-keyshortcuts` "I").
  - O botão sai da barra. A tecla I continua abrindo a tela grande.
  - A faixa usa as ações da tela grande.
  - O arrasto ao mapa está em `player/ArrastoAoMapa.tsx` e usa Pointer Events (mouse e dedo).
  - O desenho fica numa caixa fixa no meio do quadrado, nas duas grades.
- `6e955d95c`: a jornada `client/e2e/inventario-no-painel.spec.ts` e as jornadas antigas ajustadas ao nome novo. Também entram o botão desligado da faixa com a pele de desligado, a linha de status alinhada e a nota no `visao-de-jogador` e no INDEX.

**Causa da cópia deslocada (pedido-05):** era o fantasma nativo do navegador ao arrastar a `<img>` do item. Ele saía deslocado e por cima do painel. O `draggable={false}` e o `-webkit-user-drag: none` tiram esse fantasma; quem arrasta agora é o nosso, que segue o ponteiro. A caixa preta atrás do desenho vinha pintada na própria imagem do Acervo. O `mix-blend-mode: lighten` a funde no fundo escuro do quadrado. A Bala alta saía por baixo do quadro porque a imagem com 100% de altura media a linha pela altura natural dela. Agora o desenho fica numa caixa absoluta (`.pp-comigo__arte`, `inset: 8px`).

**Decisões do Claude**

1. O "Ver" saiu da faixa: o expandir abre a carta inteira na tela grande.
2. Arrastar um quadrado ×2 de duas vagas larga a vaga da primeira (uma Barra). Uma pilha numa vaga só cai inteira. Para largar uma parte, use o "Largar" da faixa, que pergunta quantos.
3. "Não é parede" foi lido assim: casa dentro do mapa, sem parede nem porta fechada entre o centro da ficha e o centro da casa.
4. O Largar de hoje não tem regra de batalha no host; no host, a batalha só recusa o Recarregar. O soltar segue o mesmo caminho, então não ganhou regra de batalha própria.
5. Soltar fora do mapa (de volta ao painel) cancela em silêncio. O Esc também cancela.
6. O Acender só aparece na ficha DELE, nas duas telas: a emprestada, o host recusa (`handleItemAcender`). Sem as fichas da tela grande, a luz que não está em `acendiveis` vai para uma ficha emprestada.
7. O "Dar" da faixa se chama "Dar a…"; a tela grande segue com "Dar item".
8. A linha de status fica fora da faixa, embaixo, alinhada à grade.
9. A tecla I mora dentro do expandir.
10. O número da pilha fica sempre no canto de cima à direita, numa plaquinha escura. O E de equipado fica sempre embaixo à esquerda.
11. O quadrado leva `touch-action: none`, para o dedo arrastar sem rolar o painel. Limiar de 6 px no mouse e 10 px no dedo.
12. O movimento ficou assim:
    - a cópia segue o ponteiro só por `transform`, a 1,06x;
    - a volta à grade leva 220 ms e o pouso na casa 160 ms, ambos com `cubic-bezier(0.23, 1, 0.32, 1)`;
    - com movimento reduzido, os dois viram só um sumiço de 120 ms;
    - as casas acendem com `@starting-style`.

   Na revisão (`review-animations`) ficou um ponto pequeno: pegar outro item nos 220 ms da volta não faz nada.

**Testes**

- O host (`net/soltarNaCasa.test.ts`) foi visto vermelho antes:
  - "expected undefined to deeply equal { type: 'mochila.resultado', …(2) }";
  - "expected undefined to match object { ok: false, …(1) }".

  Depois: 2 passed.
- O `PlayerBackpack.test.tsx` foi visto vermelho contra o componente antigo:
  - "expected 'Comigo' to be 'Inventário'";
  - "expected [ 'Dar a…', 'Ver' ] to deeply equal ArrayContaining{…}".

  Mais dois vermelhos de texto, do "Dar a…".
- Os testes da área ficaram verdes: 214 passed em 10 arquivos. São eles: PlayerBackpack, itemPegavel.ui, PlayerPanel.ficha, main.inventario, main.visorDoItem, PlayerTradeCard, PlayerInventory, soltarNaCasa, hudSemColisao e inventario.
- Os testes que liam o texto "Comigo" ou o botão da barra agora leem "Inventário" ou o expandir, com o motivo escrito no teste.

**Jornada**

- Vermelha com o componente antigo: "o painel da Bia deveria mostrar o "Inventário"".
- Verde: "1 passed (23.4s)".
- Junto com as antigas, todas no Edge, com 1 worker e o Vite sem HMR na 1484: "9 passed (1.6m)". As antigas são comigo-grade-dar, npc-dar-pelo-inventario, npc-dar-item-com-aprovacao, npc-entrega-item, npc-entrega-sem-ficha e task-balao.
- Os PNGs das jornadas antigas voltaram ao HEAD.
- O `tsc --noEmit` do client e do `tsconfig.e2e.json` saiu com exit 0.

**Prints** (1280x800, em `docs/qualidade-de-vida/depois/`)

- `inventario-painel-01-painel-novo.png`
- `-02-faixa-com-as-opcoes.png`
- `-03-arrasto-com-as-casas.png`
- `-04-tela-grande.png`

**Dado entre telas:** o item largado aparece no chão para todos e é pego pelo cartão do item no chão, como no Largar de hoje. A mochila do painel e a da tela grande são a mesma.

**Ficou com dono**

- O toque de verdade no celular não foi testado. O código é de Pointer Events com `touch-action: none`, e o dono pediu para não testar no celular (24/10).
- O app Tauri real não foi aberto; a jornada usa o host de mentira.
- O "Vai 1 de 2." do Comigo antigo não existe no passo da tela grande. Volta se o dono quiser.

**Bug do Acender (04/12 23h)** — o dono, na 0.6.24: "não consigo mais acender objetos que geram luz" (print `tmp/inventario-no-painel/bug-acender-11.png`: a Tocha só com "Dar a…" e "Largar").
- Causa: a ficha dos jogadores do dono é peça do acervo (`npc: true`) ligada a personagem Jogador. O recorte a marca `emprestada` (`lentNpc`, `lib/fogFilter.ts:5024`), então `editable` é falso, mas o host a conta como dele (`fichasDoPersonagem`, `net/hostSession.ts:7563`) e aceita o `item.acender`. O filtro `character.editable` no Acender (`player/AcoesDaVaga.tsx:396`) escondia o botão.
- Commit culpado: `4ed0754b1` (o `&& character.editable` entrou na tela grande, que antes acendia essa ficha); `60442c11e` levou a mesma regra ao painel. O Comigo antigo (`acendiveis`) já não acendia essa ficha; quem acendia era a tela grande, cujo botão saiu da barra.
- Conserto: `InventoryCharacter.acende`, preenchido em `player/main.tsx` com `editable` ou o token em `personagens.tokens` (a lista que o host manda de `fichasDoPersonagem`, a mesma régua do `acenderItem` de `playerConnection.ts`); o Acender lê `acende ?? editable`. A ficha de NPC emprestado de verdade continua sem o botão.
- Vermelhos: `main.acenderNoInventario.test.tsx` "expected [ 'Dar a…', 'Largar' ] to include 'Acender'" (painel) e o mesmo na tela grande; a jornada `e2e/acender-no-inventario.spec.ts` "a faixa da Tocha deveria oferecer "Acender"". Verdes depois: 3 passed; jornada 1 passed (a Tocha acende, fica "Apagar" depois da volta da mesa, e a tela grande mostra "Apagar").
- ~~Sem tocar: o `emprestada` do recorte para a peça ligada ao Jogador (fica no `lib/fogFilter.ts`, que é do bloco 17) — anotado, não consertado aqui.~~ **FEITO no bloco 18 (05/12, LAB A, `ca1bff244`).** Uma régua só no host, `npcDoMestre` (`net/hostSession.ts`): a ficha `npc` é do mestre, fora a peça ligada a personagem do tipo Jogador. Ela decide `fichasDoPersonagem`, o `token.edit` e o `token.aura` (antes os dois recusavam toda ficha `npc`, então tirar só a marca deixaria a tela oferecer nome, foto e aura que o host desfazia). O snapshot passa ao recorte as fichas de `fichasDoPersonagem` (`PlayerOnlyView.fichasDoPersonagem`, último parâmetro de `filterMapForPlayer`), e `lentNpc` (`lib/fogFilter.ts`) não marca as que estão lá. Sem o conjunto (tela da mesa, recortes de conferência do host), a regra de antes. O NPC emprestado de verdade (sem personagem, ou ligado a personagem NPC, ou a ficha do dono que saiu) continua `emprestada` e recusado. O `acende` do conserto acima continua (agora `editable` também é verdadeiro nessa ficha).
  - Teste `client/src/net/hostSession.pecaDoAcervoDoJogador.test.ts`, 2 casos vistos VERMELHOS antes do conserto: "AssertionError: expected true to be undefined" (a peça da Bia saía `emprestada` no fio dela) e "AssertionError: expected undefined to match object { tokenId: 'peca-bia', …(1) }" (o host recusava renomear a peça dela). Depois: 2 passed; vizinhos verdes (`hostSession.npcEmprestado`, `fogFilter.npcEmprestado`, `hostSession.personagem`, `main.acenderNoInventario`, `tokenAura`, `playerConnection.npcEmprestado`, `PlayerPanel.npcEmprestado`: 8 arquivos, 39 passed).
  - Segurança (o recorte é fronteira): no mesmo teste, o Bruno vê a peça da Bia só com o nome, sem `mochila`, `emprestada`, `npc` nem `characterId`; o fio dele não contém "emprestada" nem "Tocha da Bia"; `ownTokens` dele é só o machado; o host recusa dele `token.edit` e `token.aura` na peça da Bia.
  - Sem tela nova: a mudança é a marca do fio; a tela do jogador já lia `emprestada` (nome, foto, aura e o "seu personagem" do painel). Sem jornada nova por isso; o app instalado fica na 20e.

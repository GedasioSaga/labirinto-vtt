# Itens 2 e 3: voltar no tempo e Google Drive

# Voltar no tempo: plano (só leitura; nada editado, nenhum teste rodado)

**Domínio:** desktop (Tauri) + sincronização. **Ideia central:** o Rust guarda cada conteúdo uma vez, por hash, com um manifesto por data. A volta é aplicada **na abertura do app**, antes de qualquer janela ler o disco. O site recebe a ficha antiga como mudança do mestre, pelo `mudadas-no-disco.json`, que já existe.

**Medido na cópia da campanha:** cerca de 70 arquivos `.json`, uns 17,5 MB no total. Maior mapa: 1,70 MB; o hash dele leva cerca de 1 ms (medido em Node). Um Salvar no pior caso (mapa + `adventure.json` + `rpg.json`) soma uns 2,8 MB novos.

## 1. O que entra num ponto
Regra: todo `*.json` dentro das raízes abaixo. A lista fica em **um arquivo só**, `client/src/lib/pontos/escopo.json`, lido pelo Rust (`include_str!`) e pelo teste da campanha.

| Entra (em `<appData>`) | Hoje |
|---|---|
| `maps/**`: `map.json`, `scenes/*/map.json`, `adventure.json` (mesa, donos, névoa, notas), `batalha-em-andamento.json`, `sons.json`, tentativas nas fechaduras | 16,8 MB |
| `pastas/**`: `indice.json`, `rpg.json`, `condicoes.json`, `etiquetas.json`, `migracao-da-mochila.json` | 0,5 MB |
| `itens/`, `tokens/acervo.json`, `documentos/`, `livros/*/catalogo.json`, `sons/sons.json`, `sistemas/`, `puzzles/`, `batalha/regras-do-campo.json`, `cutscenes.json` | 0,2 MB |

**Fica de fora:**
- `nuvem/`: a rev é do servidor. Voltar o `base.json` faria o `desde` trazer a ficha nova de volta.
- `contas/`: credenciais; não podem ir ao Drive nem ressuscitar PIN antigo.
- `preparo/`: já tem cópia própria.
- `chat/`: só acrescenta; voltar perderia conversa.
- `recuperacao/`, `midia/`, imagens, `animacoes/`, `minigames/`, `livros/ia.json`, `livros/jogadores-vistos.json` e o localStorage (mesa de mapa solto).
- Mapa aberto fora de `<appData>/maps`: avisar uma vez.

**Imagens: o app apaga, em 3 lugares.** `deleteMap` apaga a pasta inteira com as imagens (`mapFileIO.ts:574`). O acervo apaga a foto do token (`tokenLibrary.ts:687`). As cutscenes apagam o vídeo (`cutscenesStore.ts:217`). Não achei limpeza que apague as imagens de `midia/<hash>`.
- **Solução:** os 3 lugares passam a **mover** para `<appData>/pontos/lixeira/<carimbo>/<caminho original>` (rename, instantâneo).
- Restaurar devolve da lixeira antes de gravar os JSON. O item só sai da lixeira quando nenhum ponto vivo cita aquela pasta e ele já está lá há 7 dias.
- A lixeira não conta nos 500 MB; a tela mostra o tamanho dela.

## 2. Formato no disco
**Escolhido: objetos por hash + manifesto**, reusando `plano.rs` (`Manifesto`, `caminho_seguro`, `ler_manifesto`, `assinatura`, `carimbo`). Cópia simples rejeitada: 17,5 MB por Salvar enchem 500 MB em 28 pontos. Sem gzip: simplifica, e o objeto local é o mesmo que sobe ao Drive.

```
<appData>/pontos/
  objetos/<sha256>   manifestos/<carimbo>.json   lixeira/
  lidos.json (caminho → mtime, tamanho, hash)
  volta.json (intenção)   ultima-volta.json (resultado)
```
O manifesto é o de hoje mais `motivo`: `salvar`, `abrir` ou `antes-de-restaurar`.

**Poda**, depois de cada ponto:
1. Ficam os últimos 20, o último de cada hora por 48 horas e o último de cada dia por 30 dias.
2. Passou de 500 MB: sai o mais velho dos comuns.
3. Nunca saem: o último, **todos** os `antes-de-restaurar` e os citados em `volta.json`. Se só eles passarem de 500 MB, para de criar e avisa; não apaga.
4. Objeto sem dono sai só se **todos** os manifestos foram lidos. Um ilegível = não varre nada.

## 3. Quando nasce
**Rust, depois que o Salvar terminou.** Em TypeScript, 17,5 MB passariam pela ponte do Tauri e travariam a tela. O Salvar não espera o ponto: acréscimo no clique perto de zero, dentro dos 0,2 s.

**Contam como salvar** (chamam `pedirPonto()`, calmaria de 1 s, para pegar a batalha gravada junto):
- Fim do `persistMap` (`doApp/arquivoDoEditor.tsx:112`): cobre Ctrl+S, botão Salvar e "Salvar e continuar".
- Fim do `editarRpgDaPasta` (`stores/rpgDaPasta.ts:53`): ficha salva pelos Livros ou pelo Carregar Mapa, sem passar pelo `persistMap`.
- **Abrir o app** (`main.tsx`), se a assinatura mudou: cria o primeiro ponto e pega o que chegou do site ou foi salvo logo antes de fechar.

Não conta: gravador leve do Lobby, cópia de recuperação, conversões de abertura.

| Situação | O que acontece |
|---|---|
| Dois salvamentos seguidos | Um ponto só. Se já há um rodando, roda mais um no fim. O Rust confere mtime e tamanho depois de ler; mudou no meio, relê (até 3 vezes) |
| App fecha no meio | O manifesto é gravado por último (`.tmp` + `sync_all` + rename): ponto pela metade não existe. A próxima abertura cria o ponto |
| Disco cheio (menos de 1 GB livre, via `disco.rs`) | O Salvar vale; o ponto não é criado; um aviso por sessão |
| Nada mudou | Mesma assinatura: nenhum ponto novo |

## 4. Restaurar
**Na tela, pela janela `main`:**
1. Sala aberta (`net_room_open`): **recusa** e pede para fechar. Derrubar os jogadores não é decisão do programa.
2. Trabalho não salvo: a pergunta de sempre (`askBeforeReplacingMap`). O Prelúdio grava o dele (`preludioDeixaFechar`).
3. Confere o ponto: manifesto, todos os objetos e hashes.
4. Para o Lobby (seção 5), a cópia de recuperação e a batalha salva. A batalha em andamento não impede: a de agora vai no guardado; a do ponto volta como "Retomar".
5. Cria o ponto `antes-de-restaurar`. **Falhou: cancela e religa tudo.**
6. Grava `mudadas-no-disco.json` e, por último, `volta.json`. Depois `relaunch()` (já existe, `lib/atualizacao.ts:152`; permissão `process:allow-restart` já dada).

**Na abertura:** um plugin Tauri pequeno lê `volta.json`. Plugins iniciam no `build()` e as janelas só no `Ready` (conferido no tauri 2.12.2, `app.rs:2607` e `:1442`); o `.setup()` comum viria tarde demais. Ele devolve pastas da lixeira, troca arquivo por arquivo (`.tmp`, `sync_all`, rename) e apaga a intenção.

**Queda de luz no meio:** `volta.json` continua lá e a próxima abertura termina. Arquivo já certo é pulado. Arquivo preso: 3 tentativas; falhou em 2 aberturas, aplica o guardado e avisa.

Reiniciar vence trocar com o app vivo: dezenas de stores em memória poderiam gravar o estado novo por cima.

**Mapa criado depois do ponto: fica** (recomendado). Nada é apagado e ele aparece em "Fora das pastas". Dentro de uma pasta que o ponto tem, o JSON do escopo que o ponto não tem sai (ex.: batalha que começou depois), só se estiver no guardado.

## 5. O site
**Por que devolveria:** ao abrir, `acertarComAVista` (`acertoDasFichas.ts:153`) faz a vista do Lobby vencer o `rpg.json`.

**Mecanismo:** `mudadas-no-disco.json`, lido por `adotarMudadasNoDisco` (`sincronizador.ts:548`) **antes** do acerto (`reabrir`, `:600`). A diferença antes → agora entra na fila como mudança do mestre. Já há testes disso (`sincronizador.test.ts:492`).

**Mudanças:**
1. `nuvemNoApp.ts`: novo `pausarLobbyParaVoltar()`. Para os laços, roda um `ciclo()` final (até 10 s; sem rede, segue), `esvaziar()`, `fechar()` e tira de `ligadas`. Assim o que os jogadores já mudaram entra no guardado.
2. `mudadasNoDisco.ts`: nova função pura `mudadasDaVolta(rpgDeAgora, rpgDoPonto, pendente)`. `antes` = ficha de agora. Se já houver arquivo sem `feito`, o `antes` dele vence.
3. **Buraco de hoje:** ficha apagada depois do ponto não voltaria (`fichaMudadaDoArquivo:49` exige `antes`; o acerto a tira). Aceitar `antes: null` gera op `criar`; o servidor aceita recriar (`lote.ts:551`).
4. **Outro buraco:** se a adoção falha, o `catch` de `reabrir` (`:602`) segue e o Lobby vence. Com `origem: 'voltar-no-tempo'`, falhou = **não acerta e não liga**, com aviso.
5. Antes do passo 4 da seção 4, conferir com `problemaNasOps`. Ficha que o Lobby recusaria aparece na tela e a volta não começa.

A fila, a base, o diário e o `clienteId` não são tocados: pendentes antigas saem primeiro.

**O jogador vê** a ficha mudar para os valores antigos segundos depois de o app reabrir, como mudança do mestre. O que ele mudou no site enquanto o app estava fora: outro campo fica; o mesmo campo vira "Mudanças para decidir". Ficha de jogador criada depois do ponto **continua** (está no Lobby); a tela avisa.

## 6. Google Drive
**Menor corte:** terceira pasta `pontos` na mesma raiz marcada (`drive.rs:330`), com os **mesmos** `objetos/`. As cópias antigas ficam em `copias/`, com caminhos relativos a `preparo/`: não mudam, e app velho ignora a pasta nova.
- **Subir:** módulo novo `pontos/no_drive.rs`. Uma vez por dia, depois de criar um ponto, com conta conectada: o último de cada dia que falta e os `antes-de-restaurar`. Também no "Copiar agora". Usa a mesma `trava_da_copia`; ocupado, tenta depois.
- **Voltar:** `pontos_trazer(id)` baixa manifesto e objetos para o armazém local, conferindo hashes. Daí é a mesma restauração local: um caminho só.
- O Drive continua sem apagar nada e cresce devagar.

**Drive simulado hoje: não existe.** `drive.rs:531`, `plano.rs:291` e `google.rs:589` só testam lógica pura. Os endereços são constantes (`drive.rs:21-24`) e o cliente só aceita HTTPS (`rede.rs:27`). O molde é `servidor_falso` (`nuvem/testes.rs:61`), que atende um pedido só.

**Fazer:** `Drive` ganha o endereço-base (o `novo` mantém o do Google); só em teste, um token já na memória (`access_token`, `google.rs:314`, o usa antes do cofre); servidor falso com estado em `preludio/drive_de_mentira.rs`, com axum (já é dependência).

**Teste da prova:** `ponto_vai_ao_drive_e_volta_igual`: sobe, apaga o armazém, traz, restaura em pasta vazia e compara byte a byte; segundo envio sobe zero objetos; cópia antiga do preparo ainda é listada e restaurada.

## 7. Tela
Tela **Carregar Mapa** (onde se nota que um mapa sumiu): botão "Voltar no tempo…" ao lado de "Nova pasta", também com a lista vazia. Reusa `EscolhaDaData` (`PainelDaCopia.tsx:360`), extraída para um componente comum com o `copia.css`. O login do Google continua no Prelúdio.

- Linha: "Hoje, 21h40 · ao salvar · 3 arquivos mudaram" / "guardado antes de voltar".
- Confirmação: "Mapas, aventuras e fichas voltam a ser os de 12/12 às 21h40. O de agora fica guardado nesta lista. Mapas criados depois continuam, em Fora das pastas. Ficha de jogador criada depois continua, porque está no Lobby. O Labirinto vai reiniciar."
- Botões: "Voltar para esta data" / "Manter o de agora".
- Sala aberta: "Feche a sala antes de voltar no tempo."
- Depois: "Pronto: a campanha voltou para 12/12 às 21h40."
- Com Drive: linha "No Google Drive", com "Trazer para este PC".

## 8. Fatias
**Passo 0 (thread principal):** commit do `escopo.json` e do contrato: `pontos_criar(motivo)`, `pontos_listar`, `pontos_ler(id, caminho)`, `pontos_preparar_volta(id)`, `pontos_ultima_volta`, `pontos_por_na_lixeira(caminho)`; na onda 2, `pontos_enviar`, `pontos_no_drive`, `pontos_trazer`. Todos só na `main`.

**Onda 1 (3 escritores):**

| Fatia | Arquivos | Nasce vermelho | Comando |
|---|---|---|---|
| **A. Rust** (`programador-rust`) | `src/pontos/{mod,armazem,poda,volta,comandos}.rs`, `lib.rs`; `pub(crate)` em `plano.rs` e `disco.rs` | Queda em cada passo da volta termina na reabertura; poda não apaga protegidos; manifesto ilegível não varre; objeto estragado recusa; pasta volta da lixeira com imagem | `cargo test --manifest-path desktop/src-tauri/Cargo.toml pontos` |
| **B. Lobby** (`programador`) | `net/nuvem/{mudadasNoDisco,sincronizador,nuvemNoApp}.ts`, `servicos/nuvem.ts` | Ficha restaurada não é desfeita; ficha apagada é recriada; mesmo campo vira conflito; adoção que falha não liga | `npx vitest run src/net/nuvem/sincronizador.voltarNoTempo.test.ts` |
| **C. Disco e gatilhos** (`programador`) | `lib/pontos/{ponteDosPontos,pedirPonto}.ts`, `mapFileIO.ts`, `tokenLibrary.ts`, `cutscenesStore.ts`, `arquivoDoEditor.tsx`, `rpgDaPasta.ts`, `main.tsx`, `campanhaInteira.idaEVolta.test.ts` | Todo arquivo gravado pela campanha está no escopo ou na lista "de fora" (pasta nova sem classificar = vermelho); guardar, estragar, devolver e reabrir dá igual | `npx vitest run src/lib/campanhaInteira.idaEVolta.test.ts` |

**Onda 2 (2 escritores):**
- **A2. Drive** (`programador-rust`): `preludio/{drive,google,copia}.rs`, `drive_de_mentira.rs`, `pontos/no_drive.rs`, `lib.rs`. Teste da seção 6; filtro `cargo test … drive`.
- **D. Tela e orquestração** (`programador-frontend`): `components/copia/EscolhaDaData.tsx`, `PainelDaCopia.tsx`, `screens/VoltarNoTempo.tsx`, `LoadMapScreen.tsx` (849 linhas: só o botão), `doApp/voltarNoTempoDoApp.ts`, `telasForaDoEditor.tsx`, `arquivoDoEditor.tsx`, `App.tsx`. A tela recebe tudo por prop e não importa `net/`. Vermelho: guardado que falha = nada gravado e Lobby religado; sala aberta = recusa. `npx vitest run src/doApp/voltarNoTempoDoApp.test.ts`.

**Onda 3 (`testador`, depois `verificador-realidade`):**
- Roteiro do dono por cliques no app real, em build de teste com **outro identificador**, sobre cópia dos dados: apagar sala, mudar ficha, salvar, reabrir, restaurar; cronometrar até 1 min.
- Medir o Salvar do maior mapa antes e depois.
- `tsc`, clippy, guarda, `CLAUDE.md` das pastas, `ARCHITECTURE.md`, diagrama `voltar-no-tempo` e INDEX.

Nada disso roda antes de a suíte atual acabar.

## 9. Riscos de perder dado, em ordem
1. **Lobby devolve a ficha nova.** Ops antes do acerto; falhou, não liga; conferência antes de começar.
2. **Restaurar sem guardado bom.** Sem guardado conferido, não grava `volta.json`.
3. **Queda no meio da troca.** Intenção em disco, retomada na abertura, troca por rename.
4. **App grava o estado velho por cima.** Tudo parado antes, troca só com o app fechado. Não há trava contra dois Labirintos abertos: a fatia A abre um arquivo exclusivo, e a segunda cópia não cria nem aplica ponto.
5. **Poda apaga objeto em uso.** Varre só com todos os manifestos lidos; nunca os protegidos.
6. **Imagem sumiu.** Lixeira nos 3 lugares. **Perdendo o PC inteiro, o Drive devolve os mapas sem as imagens**: consequência do "sem imagens", o dono precisa saber.
7. **Escopo esquecido em recurso novo.** O teste da campanha fica vermelho e trava a publicação.
8. **Ponto de app mais novo em app velho.** `ler_manifesto` recusa formato maior; os arquivos já abrem só para leitura (`formatoDosArquivos.ts`).

## Decisões para o dono (recomendado já aplicado)
- Mapa e ficha de jogador criados depois do ponto: **ficam**.
- Sala aberta: **recusa** em vez de fechar sozinho.
- Prelúdio fora do ponto: **sim**, já tem a cópia dele.
- Lixeira de imagens fora dos 500 MB: **sim**.

## Próximo passo
Thread principal: aprovar as decisões, fazer o passo 0 e, com a suíte encerrada, disparar A, B e C na mesma mensagem, cada um com a sua linha da tabela e as seções 1 a 5. A2 e D só depois dos commits da onda 1.

**Não conferido:** não consultei o grafo (a chamada foi barrada pelo modo automático); usei busca direta. Os tempos do Rust são estimativa; só o hash foi medido.

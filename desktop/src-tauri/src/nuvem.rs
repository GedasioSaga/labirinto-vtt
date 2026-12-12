//! LOBBY DOS JOGADORES: a ponte do app do mestre com a nuvem (fatia R1 de
//! docs/planos/lobby-jogadores-2026-11-05.md, seções 3.2, 5.4, 6 e 8.1).
//!
//! Desenho de segurança (o mesmo do assistente, `ia.rs`):
//! - o Service Token do Cloudflare Access (Client ID e Client Secret) mora no
//!   Credential Manager do Windows, alvo `labirinto-vtt.lobby`, como JSON;
//!   nunca em arquivo do app (o `fs:scope` deixa a webview ler toda a APPDATA),
//!   nunca em log, e nenhum comando o devolve à webview;
//! - o HTTP sai daqui: a webview escolhe uma ROTA de uma lista fechada
//!   ([`PedidoNuvem`]) e os ids dela, nunca a URL nem cabeçalho; a base é fixa
//!   ([`URL_BASE`]), só HTTPS, sem seguir redirecionamento (o Access redireciona
//!   para o login quando recusa o token: segui-lo levaria a credencial embora);
//! - cada pedido tem 15 s no total ([`TEMPO_TOTAL`]); o pedaço de 4 MiB do
//!   vídeo tem 120 s ([`video::PRAZO_DO_PEDACO`]), e o erro de rede diz o prazo que valeu;
//! - a mídia sobe lida do disco por aqui, com o id conferido (forma, tipo pelos
//!   bytes, hash) antes de sair; a webview não manda bytes de imagem;
//! - todos os comandos recusam janela que não seja a `main` (a visão de jogador
//!   roda o mesmo front e não pode falar com a nuvem).
//!
//! CONTRATO COM O TYPESCRIPT (A5, `client/src/net/nuvem/`). O plano não fixa
//! nomes de comando; ficaram estes (o prefixo segue o `ia_` do assistente).
//! Argumentos em camelCase, como o Tauri 2 converte.
//!
//! | comando | argumentos | devolve |
//! |---|---|---|
//! | `nuvem_credencial_estado` | — | `boolean` (há credencial guardada) |
//! | `nuvem_credencial_guardar` | `clientId`, `clientSecret` | `null` |
//! | `nuvem_credencial_apagar` | — | `null` (apagar o que não existe não é erro) |
//! | `nuvem_pedir` | `pedido` (abaixo) | o JSON da resposta (`null` se vazia) |
//! | `nuvem_enviar_midia` | `campanhaId`, `pastaId`, `midiaId` | o JSON da resposta do PUT |
//! | `nuvem_baixar_midia` | `campanhaId`, `midiaId` | `null`; a imagem fica em `<appData>/midia/<midiaId>` |
//! | `nuvem_enviar_video` | `campanhaId`, `videoId`, `titulo`, `progresso` (Channel) | o JSON do "fechar" (cutscene, 14/11/2026) |
//!
//! O vídeo da Galeria (`<sha256>.<mp4|webm>`, até 150 MB) sobe em pedaços de
//! 4 MiB: `PUT /api/c/:id/video/:videoId/parte/:n?tamanho=` e, no fim,
//! `POST /api/c/:id/video/:videoId/fechar` com `{titulo}`. A Galeria também
//! tem rotas do `nuvem_pedir`: `{rota:'galeria', campanhaId}` →
//! `GET /api/c/:id/galeria` e `{rota:'tirarDaGaleria', campanhaId, videoId}` →
//! `POST /api/c/:id/galeria/:videoId/tirar`.
//!
//! `pedido` é um objeto com o campo `rota` (seção 5.4):
//! - `{rota:'eu'}` → `GET /api/eu`
//! - `{rota:'publicar', campanhaId, corpo}` → `POST /api/c/:id/publicar`
//! - `{rota:'membros', campanhaId, corpo}` → `POST /api/c/:id/membros`
//! - `{rota:'ops', campanhaId, corpo}` → `POST /api/c/:id/ops`
//! - `{rota:'desde', campanhaId, rev, limite?}` → `GET /api/c/:id/desde/:rev?limite=` (padrão e teto 500)
//! - `{rota:'exportar', campanhaId, deRev?, ateRev?}` → `GET /api/c/:id/exportar?deRev=&ateRev=`
//! - `{rota:'salaDoChat', campanhaId, desde, limite?}` → `GET /api/c/:id/chat/sala?desde=&limite=`
//!   (v2, fatia C3R: a cópia da sala do chat no disco do mestre; padrão e teto
//!   500, o `LIMITE_DA_ROTA_DA_SALA` do Worker; devolve
//!   `{desde, ate, lista, temMais, cursorAtual}`, só a sala, nunca o privado)
//! - `{rota:'abrirSala', campanhaId, corpo}` → `POST /api/c/:id/sala`
//!   (fatia B3, "Entrar na mesa agora": a sala aberta no app aparece no Lobby).
//!   `corpo` = `{codigo, enderecos:[{tipo:'lan'|'tunel', url}]}`; quem confere
//!   o código e as URLs é o Worker (só `http://<IP privado>:<porta>/player` ou
//!   `https://<rótulo>.trycloudflare.com/player`). A mesma rota é a batida a
//!   cada 4 min: renova o prazo e troca os endereços, mantendo a chave. Devolve
//!   `{chave, agora, expiraEm}` (`agora` é o relógio do Lobby, para o app medir
//!   a diferença do seu). A `chave` é o segredo que assina os bilhetes de
//!   entrada: este módulo só a repassa ao `nuvem_pedir` da janela `main`, sem
//!   guardar, sem imprimir e sem pôr em `ErroNuvem` (o `detalhe` só sai de
//!   resposta que não é 2xx, e a chave só vem em 2xx)
//! - `{rota:'fecharSala', campanhaId}` → `POST /api/c/:id/sala/fechar` (no
//!   `net_stop_room`: o Lobby apaga o registro e a chave). Sem `corpo` vindo da
//!   webview; vai o JSON fixo `{}`, para o POST sair com Content-Length como os
//!   outros. Devolve o que o Worker responder (`null` se vazio)
//!
//! `corpo` é qualquer JSON (até 16 MiB); o formato é do Worker (W1), não daqui.
//! A resposta 2xx volta inteira como JSON (até 32 MiB). Campo a mais no
//! `pedido` ou rota fora da lista é recusado na desserialização do Tauri.
//!
//! Erro: `{codigo, mensagem, status, detalhe}` ([`ErroNuvem`]); `mensagem` vem
//! pronta para o usuário, `detalhe` é o começo do corpo da resposta, sem a
//! credencial. Códigos: `janela`, `credencial_invalida`, `sem_credencial`,
//! `cofre`, `pedido_invalido`, `midia_ausente`, `midia_invalida`, `disco`,
//! `rede` (sem conexão, 15 s estourados ou queda no meio), `acesso_negado`
//! (3xx, 401, 403), `nao_encontrado` (404), `ritmo` (429), `servidor` (5xx),
//! `http` (outro status), `resposta_invalida` (2xx que não é JSON, ou grande
//! demais).
//!
//! Escolhas onde o plano é ambíguo:
//! - id de campanha: 1 a 80 de `[A-Za-z0-9_-]` (vai no caminho da URL; nada de
//!   barra, ponto, `?` ou `%`). O plano não fixa a forma;
//! - `:hash` da mídia na URL é o id inteiro `<sha256>.<ext>` (a extensão é o
//!   que o Worker confere contra os bytes, 6.6); só imagem (webp, png, jpg,
//!   gif), nunca áudio nem SVG;
//! - a mídia sobe lida de `<appData>/pastas/<pastaId>/midia/<id>` (a cópia da
//!   pasta, 3.2) e, se não estiver lá, de `<appData>/midia/<id>` (a mídia da
//!   mesa, onde o app grava toda imagem); as duas são conferidas pelo hash;
//! - o GET da mídia grava em `<appData>/midia` (de onde o app lê toda imagem),
//!   só se os bytes conferem com o id.

use std::path::PathBuf;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, State, WebviewWindow};

use crate::net::media;

mod credencial;
mod http;
mod midia;
mod rotas;
mod video;

pub use rotas::PedidoNuvem;
pub use video::{ProgressoDoVideo, GALERIA_VIDEO_MAX_BYTES};

use credencial::{cofre, ler_credencial, no_cofre, validar_credencial, Credencial};
use http::{corpo_json, pedir_json, Ponte};
use midia::{baixar_imagem, enviar_imagem, ler_imagem_para_enviar};
use rotas::{CampanhaId, IdDeImagem, IdDeVideo};
use video::{enviar_video, titulo_valido};

/// Única janela autorizada a falar com a nuvem.
const ROTULO_MAIN: &str = "main";
/// Nome da credencial no Gerenciador de Credenciais do Windows.
const ALVO_COFRE: &str = "labirinto-vtt.lobby";

/// O site do Lobby, atrás do Cloudflare Access (seção 6.1). Fixo no binário.
pub const URL_BASE: &str = "https://labirintolobby.pages.dev";
const TEMPO_TOTAL: Duration = Duration::from_secs(15);

/// Cabeçalhos do Service Token (docs do Cloudflare Access, "service tokens").
const CABECALHO_CLIENT_ID: &str = "cf-access-client-id";
const CABECALHO_CLIENT_SECRET: &str = "cf-access-client-secret";
const TIPO_JSON: &str = "application/json";
/// O pedaço do vídeo da Galeria.
const TIPO_BINARIO: &str = "application/octet-stream";

/// Forma do Service Token: Client ID = 32 caracteres + `.access`, Client
/// Secret = 64 caracteres. A faixa folga para não recusar uma mudança de
/// tamanho do Cloudflare; o que importa é caber num cabeçalho e não ser lixo.
const SUFIXO_DO_CLIENT_ID: &str = ".access";
const CLIENT_ID_MIN: usize = 16;
const CLIENT_ID_MAX: usize = 64;
const CLIENT_SECRET_MIN: usize = 32;
const CLIENT_SECRET_MAX: usize = 128;

const KIB: usize = 1024;
const MIB: usize = 1024 * KIB;
/// Publicar leva as fichas novas (até 256 KiB cada, 4.7) e o sistema.
const CORPO_MAX_BYTES: usize = 16 * MIB;
/// `desde` com 500 ops; a página que passar disso volta com `limite` menor.
const RESPOSTA_MAX_BYTES: usize = 32 * MIB;
/// Do corpo de uma resposta de erro só se lê o começo, para o `detalhe`.
const CORPO_DE_ERRO_MAX_BYTES: usize = 64 * KIB;
const DETALHE_MAX_CARACTERES: usize = 300;
const MASCARA: &str = "(credencial)";

const DESDE_LIMITE_PADRAO: u32 = 500;
/// Página da cópia da sala (`LIMITE_DA_ROTA_DA_SALA` em `lobby/nuvem/src/chat.ts`).
const SALA_DO_CHAT_LIMITE_PADRAO: u32 = 500;
const ID_DE_CAMPANHA_MAX: usize = 80;

/// `<appData>/pastas/<id>/midia/` (client/src/lib/pastasDeMapas.ts).
const PASTA_DAS_PASTAS: &str = "pastas";
const PASTA_DE_MIDIA_DA_PASTA: &str = "midia";
/// `^pasta_[A-Za-z0-9-]{1,64}$`, a mesma regra de `idDePastaValido` no TS.
const PREFIXO_DO_ID_DE_PASTA: &str = "pasta_";
const ID_DE_PASTA_MAX: usize = 64;

// ---------------------------------------------------------------------------
// Erro que cruza o IPC
// ---------------------------------------------------------------------------

/// Erro devolvido à webview. `codigo` é estável (o TS decide por ele);
/// `mensagem` já vem pronta para o usuário. Nunca carrega a credencial: o
/// `detalhe` passa por [`http::detalhe_seguro`] antes de sair.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErroNuvem {
    pub codigo: &'static str,
    pub mensagem: String,
    pub status: Option<u16>,
    pub detalhe: Option<String>,
}

impl ErroNuvem {
    fn novo(codigo: &'static str, mensagem: impl Into<String>) -> Self {
        Self {
            codigo,
            mensagem: mensagem.into(),
            status: None,
            detalhe: None,
        }
    }

    fn com_http(mut self, status: u16, detalhe: String) -> Self {
        self.status = Some(status);
        self.detalhe = (!detalhe.is_empty()).then_some(detalhe);
        self
    }
}

fn erro_cofre(mensagem: impl Into<String>) -> ErroNuvem {
    ErroNuvem::novo("cofre", mensagem)
}

fn pedido_invalido(mensagem: impl Into<String>) -> ErroNuvem {
    ErroNuvem::novo("pedido_invalido", mensagem)
}

fn erro_credencial(mensagem: impl Into<String>) -> ErroNuvem {
    ErroNuvem::novo("credencial_invalida", mensagem)
}

fn midia_invalida(mensagem: impl Into<String>) -> ErroNuvem {
    ErroNuvem::novo("midia_invalida", mensagem)
}

fn erro_disco(_erro: std::io::Error) -> ErroNuvem {
    ErroNuvem::novo("disco", "Não deu para gravar a imagem na mídia do app.")
}

fn resposta_invalida(mensagem: impl Into<String>) -> ErroNuvem {
    ErroNuvem::novo("resposta_invalida", mensagem)
}

fn exigir_main(window: &WebviewWindow) -> Result<(), ErroNuvem> {
    if window.label() == ROTULO_MAIN {
        Ok(())
    } else {
        Err(ErroNuvem::novo(
            "janela",
            "O Lobby só funciona na janela principal do app.",
        ))
    }
}

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

/// A trava serializa o acesso ao cofre (a crate do Windows avisa que operações
/// na mesma credencial em threads diferentes não saem em ordem garantida) e
/// cobre só ler e gravar, nunca a chamada HTTP. A ponte é criada uma vez e
/// reaproveita a conexão: o app consulta a cada 5 s com a campanha aberta.
#[derive(Default)]
pub struct NuvemEstado {
    trava_cofre: tokio::sync::Mutex<()>,
    ponte: tokio::sync::OnceCell<Ponte>,
}

impl NuvemEstado {
    async fn ponte(&self) -> Result<&Ponte, ErroNuvem> {
        self.ponte
            .get_or_try_init(|| async { Ponte::producao() })
            .await
    }

    async fn credencial(&self) -> Result<Credencial, ErroNuvem> {
        let _trava = self.trava_cofre.lock().await;
        ler_credencial().await?.ok_or_else(|| {
            ErroNuvem::novo(
                "sem_credencial",
                "Sem a credencial do Lobby. Cole o Service Token em Conta na nuvem.",
            )
        })
    }
}

fn dados_do_app(app: &AppHandle) -> Result<PathBuf, ErroNuvem> {
    app.path()
        .app_data_dir()
        .map_err(|_| ErroNuvem::novo("disco", "Não deu para achar a pasta de dados do app."))
}

// ---------------------------------------------------------------------------
// Comandos
// ---------------------------------------------------------------------------

/// Se há credencial guardada. Nunca devolve a credencial.
#[tauri::command]
pub async fn nuvem_credencial_estado(
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
) -> Result<bool, ErroNuvem> {
    exigir_main(&window)?;
    let _trava = estado.trava_cofre.lock().await;
    Ok(ler_credencial().await?.is_some())
}

/// Guarda o Service Token colado na tela "Conta na nuvem" (substitui o de
/// antes).
#[tauri::command]
pub async fn nuvem_credencial_guardar(
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
    client_id: String,
    client_secret: String,
) -> Result<(), ErroNuvem> {
    exigir_main(&window)?;
    let credencial = validar_credencial(&client_id, &client_secret)?;
    let texto = serde_json::to_string(&credencial)
        .map_err(|_| erro_cofre("Não deu para preparar a credencial para o cofre."))?;
    let _trava = estado.trava_cofre.lock().await;
    no_cofre(move || cofre::gravar(&texto)).await
}

/// Apaga a credencial do cofre (apagar o que não existe não é erro).
#[tauri::command]
pub async fn nuvem_credencial_apagar(
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
) -> Result<(), ErroNuvem> {
    exigir_main(&window)?;
    let _trava = estado.trava_cofre.lock().await;
    no_cofre(cofre::apagar).await
}

/// Um pedido JSON a uma rota da lista. Devolve o JSON da resposta.
#[tauri::command]
pub async fn nuvem_pedir(
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
    pedido: PedidoNuvem,
) -> Result<Value, ErroNuvem> {
    exigir_main(&window)?;
    let (rota, corpo) = pedido.validar()?;
    let corpo = corpo.as_ref().map(corpo_json).transpose()?;
    let credencial = estado.credencial().await?;
    let ponte = estado.ponte().await?;
    pedir_json(ponte, &credencial, &rota, corpo).await
}

/// Sobe a imagem `midiaId` da pasta `pastaId` para a campanha.
#[tauri::command]
pub async fn nuvem_enviar_midia(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
    campanha_id: String,
    pasta_id: String,
    midia_id: String,
) -> Result<Value, ErroNuvem> {
    exigir_main(&window)?;
    let campanha = CampanhaId::validar(&campanha_id)?;
    let midia = IdDeImagem::validar(&midia_id)?;
    let bytes = ler_imagem_para_enviar(&dados_do_app(&app)?, &pasta_id, &midia).await?;
    let credencial = estado.credencial().await?;
    let ponte = estado.ponte().await?;
    enviar_imagem(ponte, &credencial, campanha, midia, bytes).await
}

/// Cutscene: sobe o vídeo `videoId` de `<appData>/midia` para a Galeria da
/// campanha, com o título que aparece no site. O andamento vai por
/// `progresso` (`{enviados, total}`), um aviso por pedaço de 4 MiB.
#[tauri::command]
pub async fn nuvem_enviar_video(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
    campanha_id: String,
    video_id: String,
    titulo: String,
    progresso: tauri::ipc::Channel<ProgressoDoVideo>,
) -> Result<Value, ErroNuvem> {
    exigir_main(&window)?;
    let campanha = CampanhaId::validar(&campanha_id)?;
    let video = IdDeVideo::validar(&video_id)?;
    let titulo = titulo_valido(&titulo)?;
    let pasta_da_mesa = dados_do_app(&app)?.join(media::PASTA_DE_MIDIA);
    let credencial = estado.credencial().await?;
    let ponte = estado.ponte().await?;
    let avisar = move |valor: ProgressoDoVideo| {
        // Janela fechada no meio: a subida segue, só ninguém vê a barra.
        let _ = progresso.send(valor);
    };
    enviar_video(ponte, &credencial, campanha, video, titulo, &pasta_da_mesa, &avisar).await
}

/// Baixa a imagem `midiaId` da campanha para `<appData>/midia` (se ainda não
/// estiver lá).
#[tauri::command]
pub async fn nuvem_baixar_midia(
    app: AppHandle,
    window: WebviewWindow,
    estado: State<'_, NuvemEstado>,
    campanha_id: String,
    midia_id: String,
) -> Result<(), ErroNuvem> {
    exigir_main(&window)?;
    let campanha = CampanhaId::validar(&campanha_id)?;
    let midia = IdDeImagem::validar(&midia_id)?;
    let pasta_da_mesa = dados_do_app(&app)?.join(media::PASTA_DE_MIDIA);
    let credencial = estado.credencial().await?;
    let ponte = estado.ponte().await?;
    baixar_imagem(ponte, &credencial, campanha, midia, &pasta_da_mesa).await
}

// ---------------------------------------------------------------------------
// Testes (sem rede real: servidor HTTP falso em 127.0.0.1, sem o cofre)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes;

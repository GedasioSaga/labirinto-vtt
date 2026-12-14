use std::net::{IpAddr, Ipv4Addr};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use qrcode::render::svg;
use qrcode::QrCode;
use rand::Rng;
use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tokio::sync::Mutex;

use super::animacoes;
use super::minigames;
use super::server::{self, lock, Asset, ClientId, ErroAoLiberar, NetSink, PeerEvent, Room, SendError};
use super::sons::{self, ErroDosSons};
use super::tunnel::{self, CloseReason, SharedChild, TunnelEvent, TUNNEL_EVENT};
use crate::registro_de_quedas;

const CODE_ALPHABET: &[u8] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LEN: usize = 6;
const QR_MIN_PX: u32 = 200;
const HTTP_CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const HTTP_READ_TIMEOUT: Duration = Duration::from_secs(30);

/// Sala ativa (no máximo uma) e o túnel público dela. Registrado com `app.manage`.
#[derive(Default)]
pub struct NetState {
    room: Mutex<Option<OpenRoom>>,
    /// Lock síncrono: nunca é segurado através de `await`, e o `RunEvent::Exit`
    /// precisa dele fora do runtime async.
    tunnel: StdMutex<Option<ActiveTunnel>>,
    /// Serializa `net_start_tunnel`; não bloqueia `net_stop_tunnel`.
    tunnel_start: Mutex<()>,
    /// Muda a cada encerramento: um start em andamento que vê outro valor desiste.
    tunnel_generation: AtomicU64,
}

struct OpenRoom {
    room: Arc<Room>,
    port: u16,
}

struct ActiveTunnel {
    child: SharedChild,
    room: Arc<Room>,
    /// `None` enquanto o link ainda não respondeu.
    info: Option<TunnelInfo>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TunnelInfo {
    url: String,
    qr_svg: String,
}

/// Resultado de `NetState::prepare_start`, já com os locks resolvidos.
enum StartPlan<'a> {
    /// Esta sala já tem link pronto: devolve o mesmo.
    Ready(TunnelInfo),
    /// Subir um túnel novo. `_starting` mantém os starts serializados.
    Launch { _starting: tokio::sync::MutexGuard<'a, ()>, room: Arc<Room>, port: u16, generation: u64 },
}

impl NetState {
    /// Mata o `cloudflared` sem esperar e tira o nome do túnel da sala. Seguro
    /// para chamar em `RunEvent::Exit`. Devolve se havia túnel. Conta como
    /// encerramento: um start em andamento desiste.
    pub fn kill_tunnel_now(&self) -> bool {
        self.remove_tunnel(true)
    }

    /// Como `kill_tunnel_now`, mas sem mudar a geração: limpa sobra sem engolir
    /// um stop que o start atual ainda precisa enxergar.
    fn discard_leftover_tunnel(&self) -> bool {
        self.remove_tunnel(false)
    }

    fn remove_tunnel(&self, bump_generation: bool) -> bool {
        let removed = {
            let mut slot = lock(&self.tunnel);
            if bump_generation {
                self.tunnel_generation.fetch_add(1, Ordering::SeqCst);
            }
            slot.take()
        };
        let Some(active) = removed else {
            return false;
        };
        tunnel::kill_now(&active.child);
        active.room.clear_tunnel_host();
        true
    }

    fn generation(&self) -> u64 {
        self.tunnel_generation.load(Ordering::SeqCst)
    }

    fn ready_tunnel(&self, room: &Arc<Room>) -> Option<TunnelInfo> {
        lock(&self.tunnel).as_ref().filter(|t| Arc::ptr_eq(&t.room, room)).and_then(|t| t.info.clone())
    }

    /// Geração vista na entrada do comando, antes de qualquer espera.
    fn start_ticket(&self) -> u64 {
        self.generation()
    }

    /// Entra na fila de starts e decide o que fazer. `generation` é o
    /// `start_ticket` tirado na entrada do comando: se um stop (ou nova sala)
    /// chegou durante a espera pelos locks, o start desiste sem subir nada.
    async fn prepare_start(&self, generation: u64) -> Result<StartPlan<'_>, StartError> {
        let starting = self.tunnel_start.lock().await;
        let open = {
            let slot = self.room.lock().await;
            slot.as_ref().map(|open| (open.room.clone(), open.port))
        };
        if self.generation() != generation {
            return Err(StartError::Cancelled);
        }
        let (room, port) = open.ok_or_else(|| StartError::Failed("abra a sala antes".to_owned()))?;
        if let Some(info) = self.ready_tunnel(&room) {
            return Ok(StartPlan::Ready(info));
        }
        // Sobra de túnel de outra sala ou de um start que falhou: some antes, sem
        // mexer na geração. Um stop que chegue daqui em diante muda a geração e é
        // visto por `start_tunnel`.
        self.discard_leftover_tunnel();
        Ok(StartPlan::Launch { _starting: starting, room, port, generation })
    }

    /// Chamado pelo vigia quando o processo sai sozinho. Tira o túnel do estado
    /// só se ainda for aquele processo; devolve se tirou.
    fn take_exited_tunnel(&self, watched: &SharedChild) -> bool {
        let removed = {
            let mut slot = lock(&self.tunnel);
            if slot.as_ref().is_some_and(|t| Arc::ptr_eq(&t.child, watched)) {
                slot.take()
            } else {
                None
            }
        };
        let Some(active) = removed else {
            return false;
        };
        active.room.clear_tunnel_host();
        true
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomInfo {
    code: String,
    urls: Vec<String>,
    qr_svg: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    warning: Option<String>,
}

/// Payload de `net:message`. `clientId` vai como string decimal: o contrato com
/// o TS é string (u64 não cabe com segurança num `number` do JS).
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MessagePayload {
    client_id: String,
    msg: Value,
}

impl MessagePayload {
    pub fn new(client_id: ClientId, msg: Value) -> Self {
        Self { client_id: client_id.to_string(), msg }
    }
}

/// Payload de `net:peer`; `clientId` também como string decimal.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PeerPayload {
    client_id: String,
    event: PeerEvent,
    #[serde(skip_serializing_if = "Option::is_none")]
    name: Option<String>,
}

impl PeerPayload {
    pub fn new(client_id: ClientId, event: PeerEvent, name: Option<&str>) -> Self {
        Self { client_id: client_id.to_string(), event, name: name.map(str::to_owned) }
    }
}

struct TauriSink<R: Runtime>(AppHandle<R>);

impl<R: Runtime> NetSink for TauriSink<R> {
    fn on_message(&self, client_id: ClientId, msg: Value) {
        let _ = self.0.emit("net:message", MessagePayload::new(client_id, msg));
    }

    fn on_peer(&self, client_id: ClientId, event: PeerEvent, name: Option<&str>) {
        let _ = self.0.emit("net:peer", PeerPayload::new(client_id, event, name));
    }
}

/// Converte o `clientId` string do TS para o id interno. Só aceita a forma
/// decimal canônica (sem sinal, espaço ou zero à esquerda).
pub fn parse_client_id(raw: &str) -> Result<ClientId, String> {
    raw.parse::<ClientId>()
        .ok()
        .filter(|id| id.to_string() == raw)
        .ok_or_else(|| format!("clientId inválido: {raw:?} (esperado inteiro decimal)"))
}

/// Núcleo de `net_send`, sem `State` do Tauri (testável).
pub fn send_to(room: &Room, client_id: &str, msg: &Value) -> Result<(), String> {
    if !msg.is_object() {
        return Err("msg precisa ser um objeto JSON".into());
    }
    let id = parse_client_id(client_id)?;
    room.send(id, msg).map_err(send_error)
}

/// Núcleo de `net_kick`, sem `State` do Tauri (testável).
pub fn kick(room: &Room, client_id: &str) -> Result<(), String> {
    let id = parse_client_id(client_id)?;
    room.kick(id).map_err(send_error)
}

/// Só a `main` fala com os jogadores. Comando do app vale para toda janela no
/// Tauri 2, e a janela do Prelúdio guarda segredo: se ela pudesse chamar
/// `net_send`, um texto torto lá dentro mandaria segredo à mesa.
fn exigir_main<R: Runtime>(window: &tauri::WebviewWindow<R>) -> Result<(), String> {
    if window.label() == "main" {
        Ok(())
    } else {
        Err("só a janela principal fala com a mesa".to_owned())
    }
}

#[tauri::command]
pub async fn net_start_room<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    state: State<'_, NetState>,
) -> Result<RoomInfo, String> {
    exigir_main(&window)?;
    close_tunnel_quietly(&app, &state);
    let mut slot = state.room.lock().await;
    if let Some(old) = slot.take() {
        old.room.shutdown();
    }

    // Nunca 0.0.0.0: só as interfaces de LAN privada + loopback do mestre.
    let private = private_ipv4s();
    let warning = private
        .is_empty()
        .then(|| "nenhum IP de rede local encontrado; a sala só está acessível nesta máquina (127.0.0.1)".to_owned());
    let mut bind_ips: Vec<IpAddr> = private.iter().copied().map(IpAddr::V4).collect();
    bind_ips.push(IpAddr::V4(Ipv4Addr::LOCALHOST));
    let listeners = server::bind_all(&bind_ips, server::DEFAULT_PORT, server::PORT_ATTEMPTS)
        .await
        .map_err(|e| format!("não foi possível abrir a porta {}: {e}", server::DEFAULT_PORT))?;
    let port = listeners
        .first()
        .ok_or("nenhum listener aberto")?
        .local_addr()
        .map_err(|e| e.to_string())?
        .port();

    let resolver_app = app.clone();
    let assets: server::AssetSource = Arc::new(move |path: &str| {
        resolver_app
            .asset_resolver()
            .get(path.to_owned())
            .map(|a| Asset { bytes: a.bytes, mime_type: a.mime_type })
    });
    let code = generate_code();
    let room = Room::new(code.clone(), Arc::new(TauriSink(app.clone())), assets);
    // Sem pasta de dados do app, a sala abre igual: só as imagens por URL
    // (`/media`) e as animações do pacote (`/animacoes`) ficam de fora.
    if let Ok(dados) = app.path().app_data_dir() {
        room.set_media_dir(dados.join(super::media::PASTA_DE_MIDIA));
        room.set_animacoes(super::animacoes::Pacote::oficial(&dados));
        for jogo in minigames::JOGOS {
            if let Some(pacote) = minigames::Pacote::oficial(&dados, jogo) {
                room.set_minigame(pacote);
            }
        }
    }
    for listener in listeners {
        let sala = server::serve(listener, room.clone());
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            // Sem isto, a sala que para de atender some calada: o app segue aberto e ninguém entra.
            if let Err(erro) = sala.await {
                registro_de_quedas::anotar_sala(&app, &erro);
            }
        });
    }
    *slot = Some(OpenRoom { room, port });

    let urls = player_urls(&private, port);
    let qr_svg = urls.first().map(|url| qr_svg(url)).transpose()?.unwrap_or_default();
    Ok(RoomInfo { code, urls, qr_svg, warning })
}

/// Só leitura: há sala de jogo aberta agora? A tela inicial pergunta antes de
/// oferecer atualização, porque instalar fecha o app e derrubaria os jogadores.
/// A fonte é este estado, não o React: voltar ao menu não fecha a sala.
#[tauri::command]
pub async fn net_room_open(state: State<'_, NetState>) -> Result<bool, String> {
    Ok(state.room.lock().await.is_some())
}

#[tauri::command]
pub async fn net_stop_room<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    state: State<'_, NetState>,
) -> Result<(), String> {
    exigir_main(&window)?;
    close_tunnel_quietly(&app, &state);
    if let Some(open) = state.room.lock().await.take() {
        open.room.shutdown();
    }
    Ok(())
}

/// Encerra o túnel (se houver ou se um start estiver em andamento) e avisa o
/// front com `closed/stopped`; sem túnel nenhum, não emite nada.
fn close_tunnel_quietly<R: Runtime>(app: &AppHandle<R>, state: &NetState) {
    let starting = state.tunnel_start.try_lock().is_err();
    if state.kill_tunnel_now() || starting {
        emit_tunnel(app, TunnelEvent::Closed { reason: CloseReason::Stopped });
    }
}

fn emit_tunnel<R: Runtime>(app: &AppHandle<R>, event: TunnelEvent) {
    let _ = app.emit(TUNNEL_EVENT, event);
}

#[derive(Debug)]
enum StartError {
    Cancelled,
    Failed(String),
}

/// Torna a sala aberta pública via Quick Tunnel. Se já há túnel pronto para
/// esta sala, devolve o mesmo link.
#[tauri::command]
pub async fn net_start_tunnel<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    state: State<'_, NetState>,
) -> Result<TunnelInfo, String> {
    exigir_main(&window)?;
    // Antes de qualquer `await`: um stop que chegue enquanto este start espera
    // na fila precisa ser visto.
    let ticket = state.start_ticket();
    let (_starting, room, port, generation) = match state.prepare_start(ticket).await {
        Ok(StartPlan::Ready(info)) => return Ok(info),
        Ok(StartPlan::Launch { _starting: guard, room, port, generation }) => (guard, room, port, generation),
        Err(StartError::Cancelled) => return Err(tunnel::CANCELLED.to_owned()),
        Err(StartError::Failed(message)) => return Err(message),
    };
    match start_tunnel(&app, &state, room, port, generation).await {
        Ok(info) => Ok(info),
        Err(StartError::Failed(message)) if state.generation() == generation => {
            // O túnel é deste start (a fila está com ele): limpar sem mexer na
            // geração, para não cancelar o próximo start já enfileirado.
            state.discard_leftover_tunnel();
            emit_tunnel(&app, TunnelEvent::Error { message: message.clone() });
            Err(message)
        }
        // Stop (ou nova sala) chegou no meio: quem encerrou já avisou o front.
        Err(StartError::Failed(_) | StartError::Cancelled) => Err(tunnel::CANCELLED.to_owned()),
    }
}

async fn start_tunnel<R: Runtime>(
    app: &AppHandle<R>,
    state: &NetState,
    room: Arc<Room>,
    port: u16,
    generation: u64,
) -> Result<TunnelInfo, StartError> {
    let client = reqwest::Client::builder()
        .connect_timeout(HTTP_CONNECT_TIMEOUT)
        .read_timeout(HTTP_READ_TIMEOUT)
        .build()
        .map_err(|e| StartError::Failed(format!("não foi possível preparar o cliente HTTP: {e}")))?;
    let cancelled = || state.generation() != generation;

    let exe = tunnel::ensure_cloudflared(
        app,
        &client,
        |progress| emit_tunnel(app, TunnelEvent::Downloading { progress }),
        cancelled,
    )
    .await
    .map_err(StartError::Failed)?;
    if cancelled() {
        return Err(StartError::Cancelled);
    }

    emit_tunnel(app, TunnelEvent::Connecting);
    let spawned = tunnel::spawn_tunnel(&exe, port, cancelled).await.map_err(StartError::Failed)?;
    let host = tunnel::tunnel_host(&spawned.url)
        .map(str::to_owned)
        .ok_or_else(|| StartError::Failed(format!("endereço do túnel inválido: {}", spawned.url)))?;
    {
        let mut slot = lock(&state.tunnel);
        if cancelled() {
            tunnel::kill_now(&spawned.child);
            return Err(StartError::Cancelled);
        }
        room.set_tunnel_host(host.clone());
        *slot = Some(ActiveTunnel { child: spawned.child.clone(), room: room.clone(), info: None });
    }
    watch_tunnel(app.clone(), spawned.child.clone());

    let child = spawned.child.clone();
    tunnel::wait_ready(&client, &host, || lock(&child).is_some(), cancelled).await.map_err(StartError::Failed)?;

    let info = TunnelInfo {
        qr_svg: qr_svg(&format!("{}/player", spawned.url)).map_err(StartError::Failed)?,
        url: format!("{}/player", spawned.url),
    };
    {
        let mut slot = lock(&state.tunnel);
        if cancelled() {
            return Err(StartError::Cancelled);
        }
        match slot.as_mut().filter(|t| Arc::ptr_eq(&t.child, &spawned.child)) {
            Some(active) => active.info = Some(info.clone()),
            None => {
                return Err(StartError::Failed(
                    "o cloudflared encerrou antes de o link público ficar pronto".to_owned(),
                ))
            }
        }
    }
    emit_tunnel(app, TunnelEvent::Ready { url: info.url.clone(), qr_svg: info.qr_svg.clone() });
    Ok(info)
}

/// Quando o `cloudflared` cai sozinho: tira o túnel do estado e avisa `exited`.
fn watch_tunnel<R: Runtime>(app: AppHandle<R>, child: SharedChild) {
    let watched = child.clone();
    tunnel::spawn_watcher(child, move || {
        if app.state::<NetState>().take_exited_tunnel(&watched) {
            emit_tunnel(&app, TunnelEvent::Closed { reason: CloseReason::Exited });
        }
    });
}

/// Encerra o link público. Idempotente: sem túnel, só confirma `closed`.
#[tauri::command]
pub async fn net_stop_tunnel<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    state: State<'_, NetState>,
) -> Result<(), String> {
    exigir_main(&window)?;
    state.kill_tunnel_now();
    emit_tunnel(&app, TunnelEvent::Closed { reason: CloseReason::Stopped });
    Ok(())
}

/// `liberar` (SONS AO VIVO): os áudios que esta mensagem entrega a esta
/// conexão, liberados em `/sons/{id}` no mesmo passo do envio. Ausente ou
/// vazio, o `net_send` é o de sempre.
#[tauri::command]
pub async fn net_send(
    window: tauri::WebviewWindow,
    state: State<'_, NetState>,
    client_id: String,
    msg: Value,
    liberar: Option<Vec<String>>,
) -> Result<(), String> {
    exigir_main(&window)?;
    let room = active_room(&state).await?;
    send_to_liberando(&room, &client_id, &msg, liberar.as_deref().unwrap_or_default())
}

/// Núcleo de `net_send` com `liberar`, sem `State` do Tauri (testável).
pub fn send_to_liberando(room: &Room, client_id: &str, msg: &Value, liberar: &[String]) -> Result<(), String> {
    if liberar.is_empty() {
        return send_to(room, client_id, msg);
    }
    if !msg.is_object() {
        return Err("msg precisa ser um objeto JSON".into());
    }
    let id = parse_client_id(client_id)?;
    room.send_liberando(id, msg, liberar).map_err(|erro| match erro {
        ErroAoLiberar::Envio(envio) => send_error(envio),
        ErroAoLiberar::Sons(sons) => sons.texto().to_owned(),
    })
}

/// SONS AO VIVO: a pasta de onde `/sons/{id}` lê — a biblioteca de sons
/// global (`<dados>/sons`, desde 29/10/2026) ou a pasta de uma aventura;
/// `null` = nenhuma (a rota só dá 404).
#[tauri::command]
pub async fn net_sons_aventura<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    state: State<'_, NetState>,
    pasta: Option<String>,
) -> Result<(), String> {
    exigir_main(&window)?;
    // Sem a pasta de dados, só a pasta de aventura passa, como antes da biblioteca global.
    let dados = app.path().app_data_dir().ok();
    sons_aventura_no_estado(&state, pasta, dados).await
}

async fn sons_aventura_no_estado(state: &NetState, pasta: Option<String>, dados: Option<PathBuf>) -> Result<(), String> {
    let room = state
        .room
        .lock()
        .await
        .as_ref()
        .map(|open| open.room.clone())
        .ok_or_else(|| ErroDosSons::SemSala.texto().to_owned())?;
    definir_aventura_dos_sons_com(&room, pasta, move |pasta| sons::raiz_dos_sons(pasta, dados.as_deref())).await
}

/// Núcleo de `net_sons_aventura` só com a pasta de aventura. Pasta recusada
/// também tira a de antes: a sala nunca segue servindo a aventura que o
/// mestre deixou.
pub async fn definir_aventura_dos_sons(room: &Room, pasta: Option<String>) -> Result<(), String> {
    definir_aventura_dos_sons_com(room, pasta, sons::raiz_da_aventura).await
}

/// `conferir` é `sons::raiz_da_aventura`; o teste troca por uma que espera.
/// Cada chamada pega a sua vez ANTES da conferência (que pode demorar numa
/// pasta de rede): só a vez mais nova muda a raiz, inclusive contra um `None`
/// dado depois. A chamada velha devolve o resultado da pasta dela, sem aplicar.
async fn definir_aventura_dos_sons_com<F>(room: &Room, pasta: Option<String>, conferir: F) -> Result<(), String>
where
    F: FnOnce(&Path) -> Result<PathBuf, ErroDosSons> + Send + 'static,
{
    let vez = room.nova_vez_dos_sons();
    let Some(pasta) = pasta else {
        room.definir_aventura_dos_sons(vez, None);
        return Ok(());
    };
    let conferida = tokio::task::spawn_blocking(move || conferir(Path::new(&pasta)))
        .await
        .unwrap_or(Err(ErroDosSons::PastaInvalida));
    match conferida {
        Ok(raiz) => {
            room.definir_aventura_dos_sons(vez, Some(raiz));
            Ok(())
        }
        Err(erro) => {
            room.definir_aventura_dos_sons(vez, None);
            Err(erro.texto().to_owned())
        }
    }
}

#[tauri::command]
pub async fn net_kick(window: tauri::WebviewWindow, state: State<'_, NetState>, client_id: String) -> Result<(), String> {
    exigir_main(&window)?;
    let room = active_room(&state).await?;
    kick(&room, &client_id)
}

// --- Pacote de animações (ver `animacoes.rs`) -------------------------------

fn pacote_de_animacoes<R: Runtime>(app: &AppHandle<R>) -> Result<animacoes::Pacote, String> {
    let dados = app.path().app_data_dir().map_err(|e| format!("pasta de dados do app indisponível: {e}"))?;
    Ok(animacoes::Pacote::oficial(&dados))
}

/// Procura pacote novo no GitHub e instala se for o caso. Rede e pacote ruim
/// voltam como `estado`; só falha de disco local vira erro.
#[tauri::command]
pub async fn animacoes_atualizar<R: Runtime>(app: AppHandle<R>) -> Result<animacoes::ResultadoDaAtualizacao, String> {
    let pacote = pacote_de_animacoes(&app)?;
    let fonte = animacoes::GitHub::novo().map_err(|e| e.to_string())?;
    let versao = &app.package_info().version;
    pacote.atualizar(&fonte, (versao.major, versao.minor, versao.patch)).await.map_err(|e| e.to_string())
}

/// O índice instalado, com a assinatura reconferida; `None` se não houver ou
/// não conferir.
#[tauri::command]
pub async fn animacoes_ler_indice<R: Runtime>(app: AppHandle<R>) -> Option<String> {
    let pacote = pacote_de_animacoes(&app).ok()?;
    pacote.ler_indice().await.ok().map(|verificado| verificado.texto)
}

/// Os bytes crus de um módulo do pacote (`ArrayBuffer` no TS, não array JSON).
#[tauri::command]
pub async fn animacoes_ler_arquivo<R: Runtime>(app: AppHandle<R>, nome: String) -> Result<tauri::ipc::Response, String> {
    let pacote = pacote_de_animacoes(&app)?;
    let bytes = pacote.ler_arquivo(&nome).await.map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(bytes))
}

// --- Pacote de minigames (ver `minigames.rs`) -------------------------------

fn pacote_de_minigame<R: Runtime>(app: &AppHandle<R>, jogo: &str) -> Result<minigames::Pacote, String> {
    let dados = app.path().app_data_dir().map_err(|e| format!("pasta de dados do app indisponível: {e}"))?;
    minigames::Pacote::oficial(&dados, jogo).ok_or_else(|| "minigame desconhecido".to_owned())
}

/// Procura o pacote do `jogo` no GitHub e instala se for o caso; o progresso
/// do download vai por `progresso` (`{ baixado, total }`). Rede e pacote ruim
/// voltam como `estado`; só falha de disco local (ou jogo desconhecido) vira erro.
#[tauri::command]
pub async fn minigames_atualizar<R: Runtime>(
    app: AppHandle<R>,
    jogo: String,
    progresso: tauri::ipc::Channel<minigames::Progresso>,
) -> Result<minigames::ResultadoDaAtualizacao, String> {
    let pacote = pacote_de_minigame(&app, &jogo)?;
    let fonte = minigames::GitHub::novo().map_err(|e| e.to_string())?;
    let versao = &app.package_info().version;
    let avisar = move |valor: minigames::Progresso| {
        // Janela fechada no meio: o download segue, só ninguém vê a barra.
        let _ = progresso.send(valor);
    };
    pacote.atualizar(&fonte, (versao.major, versao.minor, versao.patch), &avisar).await.map_err(|e| e.to_string())
}

/// O índice instalado do `jogo`, com a assinatura reconferida; `None` se não
/// houver, não conferir ou o jogo for desconhecido.
#[tauri::command]
pub async fn minigames_ler_indice<R: Runtime>(app: AppHandle<R>, jogo: String) -> Option<String> {
    let pacote = pacote_de_minigame(&app, &jogo).ok()?;
    pacote.ler_indice().await.ok().map(|verificado| verificado.texto)
}

/// O vídeo que entrou na mídia da mesa (`midia_importar_video`).
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoNaMidia {
    /// `<sha256>.<mp4|webm>`, o nome em `<appData>/midia`.
    id: String,
    tamanho: u64,
    mime: &'static str,
}

/// CUTSCENE (14/11/2026): copia o vídeo que o mestre escolheu no diálogo para
/// `<appData>/midia/<sha256>.<ext>` em pedaços (`media::importar_video`), sem
/// passar os bytes pela webview nem carregar o arquivo na memória. Só a janela
/// `main` (a Visão de jogador roda o mesmo front). `caminho` vem do diálogo
/// nativo: qualquer arquivo é escolha legítima do mestre; o que entra é só
/// mp4/webm pela assinatura, até 500 MB.
#[tauri::command]
pub async fn midia_importar_video<R: Runtime>(
    app: AppHandle<R>,
    window: tauri::WebviewWindow<R>,
    caminho: String,
) -> Result<VideoNaMidia, String> {
    if window.label() != "main" {
        return Err("só a janela principal importa vídeo".to_owned());
    }
    let pasta = app.path().app_data_dir().map_err(|_| "não deu para achar a pasta de dados do app".to_owned())?.join(super::media::PASTA_DE_MIDIA);
    let sufixo = rand::rng().random::<u64>();
    let origem = PathBuf::from(caminho);
    let importado = tauri::async_runtime::spawn_blocking(move || super::media::importar_video(&origem, &pasta, sufixo))
        .await
        .map_err(|_| "a cópia do vídeo parou no meio".to_owned())?;
    match importado {
        Ok(video) => Ok(VideoNaMidia { id: video.id, tamanho: video.tamanho, mime: video.tipo.mime() }),
        Err(super::media::ErroDeImportacao::Origem) => Err("não deu para abrir o arquivo escolhido".to_owned()),
        Err(super::media::ErroDeImportacao::GrandeDemais) => Err("o vídeo passa de 500 MB".to_owned()),
        Err(super::media::ErroDeImportacao::NaoEVideo) => Err("o arquivo não é um vídeo mp4 nem webm".to_owned()),
        Err(super::media::ErroDeImportacao::Disco) => Err("não deu para gravar o vídeo na pasta do app (disco cheio?)".to_owned()),
    }
}

async fn active_room(state: &NetState) -> Result<Arc<Room>, String> {
    state.room.lock().await.as_ref().map(|open| open.room.clone()).ok_or_else(|| "nenhuma sala aberta".to_owned())
}

fn send_error(e: SendError) -> String {
    match e {
        SendError::UnknownClient => "cliente desconhecido".into(),
        SendError::Backlogged => "fila do cliente cheia".into(),
    }
}

pub fn generate_code() -> String {
    let mut rng = rand::rng();
    (0..CODE_LEN)
        .map(|_| char::from(CODE_ALPHABET[rng.random_range(0..CODE_ALPHABET.len())]))
        .collect()
}

/// URLs da página do jogador; sem IP privado, cai no loopback.
fn player_urls(private: &[Ipv4Addr], port: u16) -> Vec<String> {
    if private.is_empty() {
        return vec![format!("http://{}:{port}/player", Ipv4Addr::LOCALHOST)];
    }
    private.iter().map(|ip| format!("http://{ip}:{port}/player")).collect()
}

/// IPv4 privados (RFC 1918) das interfaces da máquina, sem repetição, com o da
/// rota padrão primeiro.
fn private_ipv4s() -> Vec<Ipv4Addr> {
    let ips: Vec<Ipv4Addr> = local_ip_address::list_afinet_netifas()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(_, ip)| match ip {
            IpAddr::V4(v4) if v4.is_private() => Some(v4),
            _ => None,
        })
        .collect();
    order_lan_ips(ips, default_route_ipv4())
}

/// Ordena e tira repetição, mas põe na frente o IP da rota padrão (a placa que
/// o PC usa para a internet, quase sempre a do Wi-Fi/roteador de casa). Em
/// ordem numérica pura, um adaptador de VPN ou de trabalho (`10.x`) ou o switch
/// virtual do Hyper-V (`172.16-31.x`) vinha antes do `192.168.x` de casa: o
/// site abria esse endereço (o primeiro) e o jogador esperava até o tempo
/// esgotar (relato de 09/11/2026, `http://10.81.0.5:7777`). Também é o que
/// sobra quando o Lobby corta a lista no teto de endereços.
fn order_lan_ips(mut ips: Vec<Ipv4Addr>, preferred: Option<Ipv4Addr>) -> Vec<Ipv4Addr> {
    ips.sort();
    ips.dedup();
    if let Some(pos) = preferred.and_then(|ip| ips.iter().position(|candidate| *candidate == ip)) {
        let ip = ips.remove(pos);
        ips.insert(0, ip);
    }
    ips
}

/// IP de origem que o sistema escolhe para sair à internet. O `connect` de UDP
/// só consulta a tabela de rotas: nenhum pacote sai.
fn default_route_ipv4() -> Option<Ipv4Addr> {
    let socket = std::net::UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    socket.connect((Ipv4Addr::new(8, 8, 8, 8), 53)).ok()?;
    match socket.local_addr().ok()?.ip() {
        IpAddr::V4(v4) if !v4.is_unspecified() => Some(v4),
        _ => None,
    }
}

fn qr_svg(url: &str) -> Result<String, String> {
    let code = QrCode::new(url.as_bytes()).map_err(|e| e.to_string())?;
    Ok(code.render::<svg::Color<'_>>().min_dimensions(QR_MIN_PX, QR_MIN_PX).build())
}

#[cfg(test)]
mod tests;

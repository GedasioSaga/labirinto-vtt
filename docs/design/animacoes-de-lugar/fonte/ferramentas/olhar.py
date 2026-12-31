"""Pinta a lista de passos de uma animação numa placa de vídeo, sem navegador: o mesmo GLSL da página, em quadros parados.
Uso: python olhar.py <roteiro.json> <saida.jpg>. Quem escreve o roteiro é o olhar.mjs. Só Windows (contexto WGL por ctypes), sem pacote novo."""
import base64, ctypes as C, json, sys
from ctypes import wintypes as T
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt

g32, u32, k32, gl = C.WinDLL("gdi32"), C.WinDLL("user32"), C.WinDLL("kernel32"), C.WinDLL("opengl32")
for f in (u32.CreateWindowExW, u32.GetDC, gl.wglCreateContext, gl.wglGetProcAddress, k32.GetModuleHandleW): f.restype = C.c_void_p
u32.CreateWindowExW.argtypes = [T.DWORD, T.LPCWSTR, T.LPCWSTR, T.DWORD, C.c_int, C.c_int, C.c_int, C.c_int, C.c_void_p, C.c_void_p, C.c_void_p, C.c_void_p]
u32.GetDC.argtypes = [C.c_void_p]; gl.wglCreateContext.argtypes = [C.c_void_p]; gl.wglMakeCurrent.argtypes = [C.c_void_p, C.c_void_p]; gl.wglGetProcAddress.argtypes = [C.c_char_p]

class PFD(C.Structure):
    _fields_ = [("n", T.WORD), ("v", T.WORD), ("f", T.DWORD), ("t", C.c_ubyte), ("bits", C.c_ubyte), ("r", C.c_ubyte * 13), ("d", C.c_ubyte), ("s", C.c_ubyte), ("a", C.c_ubyte), ("l", C.c_ubyte), ("re", C.c_ubyte), ("m", T.DWORD * 3)]

def contexto():
    j = u32.CreateWindowExW(0, "STATIC", "olhar", 0, 0, 0, 16, 16, None, None, None, None)
    dc = u32.GetDC(j)
    p = PFD(); p.n, p.v, p.f, p.bits = C.sizeof(PFD), 1, 0x25, 32
    g32.ChoosePixelFormat.argtypes = [C.c_void_p, C.c_void_p]; g32.SetPixelFormat.argtypes = [C.c_void_p, C.c_int, C.c_void_p]
    g32.SetPixelFormat(dc, g32.ChoosePixelFormat(dc, C.byref(p)), C.byref(p))
    gl.wglMakeCurrent(dc, gl.wglCreateContext(dc))

I, U, F, P = C.c_int, C.c_uint, C.c_float, C.c_void_p
ASS = {
    "glCreateShader": (U, U), "glShaderSource": (None, U, I, P, P), "glCompileShader": (None, U), "glGetShaderiv": (None, U, U, P), "glGetShaderInfoLog": (None, U, I, P, P),
    "glCreateProgram": (U,), "glAttachShader": (None, U, U), "glLinkProgram": (None, U), "glGetProgramiv": (None, U, U, P), "glGetProgramInfoLog": (None, U, I, P, P), "glUseProgram": (None, U),
    "glGetUniformLocation": (I, U, C.c_char_p), "glUniform1i": (None, I, I), "glUniform1fv": (None, I, I, P), "glUniform2fv": (None, I, I, P), "glUniform3fv": (None, I, I, P), "glUniform4fv": (None, I, I, P),
    "glGetActiveUniform": (None, U, U, I, P, P, P, P), "glActiveTexture": (None, U), "glGenerateMipmap": (None, U), "glGenFramebuffers": (None, I, P), "glBindFramebuffer": (None, U, U),
    "glFramebufferTexture2D": (None, U, U, U, U, I), "glGenVertexArrays": (None, I, P), "glBindVertexArray": (None, U), "glGenBuffers": (None, I, P), "glBindBuffer": (None, U, U), "glBufferData": (None, U, C.c_ssize_t, P, U),
    "glVertexAttribPointer": (None, U, I, U, C.c_ubyte, I, P), "glEnableVertexAttribArray": (None, U), "glDisableVertexAttribArray": (None, U), "glVertexAttribDivisor": (None, U, U), "glDrawArraysInstanced": (None, U, I, I, I), "glBlendFuncSeparate": (None, U, U, U, U),
}
G = {}
def funcoes():
    for n, (r, *a) in ASS.items(): G[n] = C.WINFUNCTYPE(r, *a)(gl.wglGetProcAddress(n.encode()))
gl.glTexImage2D.argtypes = [U, I, I, I, I, I, U, U, P]; gl.glReadPixels.argtypes = [I, I, I, I, U, U, P]
gl.glGetString.restype = C.c_char_p
T2, RGBA, UB = 0x0DE1, 0x1908, 0x1401

def programa(nome, vs, fs):
    p = G["glCreateProgram"]()
    for tipo, src in ((0x8B31, vs), (0x8B30, fs)):
        s = G["glCreateShader"](tipo); b = C.c_char_p(src.encode()); G["glShaderSource"](s, 1, C.byref(b), None); G["glCompileShader"](s)
        ok = I(); G["glGetShaderiv"](s, 0x8B81, C.byref(ok))
        if not ok.value:
            log = C.create_string_buffer(4000); G["glGetShaderInfoLog"](s, 4000, None, log)
            linhas = src.split("\n"); print(f"ERRO em {nome}:\n{log.value.decode(errors='replace')}")
            import re
            for m in list(dict.fromkeys(re.findall(r"(?:0\(|0:)(\d+)", log.value.decode(errors="replace"))))[:6]: print(m, linhas[int(m) - 1] if int(m) <= len(linhas) else "")
            sys.exit(2)
        G["glAttachShader"](p, s)
    G["glLinkProgram"](p); ok = I(); G["glGetProgramiv"](p, 0x8B82, C.byref(ok))
    if not ok.value: log = C.create_string_buffer(4000); G["glGetProgramInfoLog"](p, 4000, None, log); print("LINK", nome, log.value.decode()); sys.exit(2)
    return p

def textura(w, h, dados, mip=False, repete=False):
    t = U(); gl.glGenTextures(1, C.byref(t)); gl.glBindTexture(T2, t)
    gl.glTexImage2D(T2, 0, 0x8058, w, h, 0, RGBA, UB, dados)
    gl.glTexParameteri(T2, 0x2801, 0x2703 if mip else 0x2601); gl.glTexParameteri(T2, 0x2800, 0x2601)
    m = 0x2901 if repete else (0x8370 if repete is None else 0x812F); gl.glTexParameteri(T2, 0x2802, m); gl.glTexParameteri(T2, 0x2803, m)
    if mip and dados is not None: G["glGenerateMipmap"](T2)
    return [t.value, w, h, mip]

def escrever(e):
    """O letreiro: R = letra, G = distância à borda (0,5 na borda), B = 1 na linha de baixo."""
    w, h = e["w"], e["h"]; cob = Image.new("L", (w, h)); d = ImageDraw.Draw(cob); sub = Image.new("L", (w, h)); ds = ImageDraw.Draw(sub)
    def caber(txt, arq, tam, lim):
        while tam > 8:
            f = ImageFont.truetype("C:/Windows/Fonts/" + arq, int(tam))
            if d.textlength(txt, font=f) <= lim: return f
            tam *= 0.95
        return f
    tem = bool(e["linha"]); alto = h * (0.62 if tem else 0.8)
    f = caber(e["nome"], e["arquivo"], alto * e.get("corpo", 1), w * e.get("largo", 0.88))
    d.text((w / 2, h * (0.39 if tem else 0.5)), e["nome"], font=f, fill=255, anchor="mm")
    if tem: f2 = caber(e["linha"], e["arquivoLinha"], h * 0.2, w * min(0.86, e.get("largo", 0.86))); d.text((w / 2, h * 0.77), e["linha"], font=f2, fill=255, anchor="mm"); ds.text((w / 2, h * 0.77), e["linha"], font=f2, fill=255, anchor="mm")
    c = np.asarray(cob, float) / 255; alc = e["alcance"]
    dist = distance_transform_edt(c > 0.5) - distance_transform_edt(c <= 0.5)
    return np.dstack([c * 255, np.clip(0.5 + dist / (2 * alc), 0, 1) * 255, np.asarray(sub, float), np.full((h, w), 255)]).astype(np.uint8)

def main():
    r = json.load(open(sys.argv[1], encoding="utf8")); contexto(); funcoes()
    if "-v" in sys.argv: print(gl.glGetString(0x1F01).decode(), gl.glGetString(0x1F02).decode())
    tex, progs, fbo = {}, {}, U(); G["glGenFramebuffers"](1, C.byref(fbo)); G["glBindFramebuffer"](0x8D40, fbo)
    vao, vb = U(), (U * 2)(); G["glGenVertexArrays"](1, C.byref(vao)); G["glBindVertexArray"](vao); G["glGenBuffers"](2, vb)
    quad = np.array([0, 0, 1, 0, 0, 1, 1, 1], np.float32); G["glBindBuffer"](0x8892, vb[0]); G["glBufferData"](0x8892, quad.nbytes, quad.ctypes.data, 0x88E4)
    G["glVertexAttribPointer"](0, 2, 0x1406, 0, 0, None); G["glEnableVertexAttribArray"](0); G["glBindBuffer"](0x8892, vb[1])
    for k in range(6): G["glVertexAttribPointer"](1 + k, 4, 0x1406, 0, 96, k * 16); G["glVertexAttribDivisor"](1 + k, 1)
    def carregar(ident, d):
        if d["tipo"] == "arquivo": im = np.asarray(Image.open(d["caminho"]).convert("RGBA")); tex[ident] = textura(im.shape[1], im.shape[0], im.tobytes(), True, None)
        elif d["tipo"] == "crua": tex[ident] = textura(d["w"], d["h"], base64.b64decode(d["b64"]), False, None)
        elif d["tipo"] == "letreiro": a = escrever(d); tex[ident] = textura(d["w"], d["h"], a.tobytes(), True)
        else: tex[ident] = textura(d["w"], d["h"], None, d.get("mip", False), d.get("repete", False))
    for ident, d in r["texturas"].items(): carregar(ident, d)
    W, H = r["W"], r["H"]; tex["_tela"] = textura(W, H, None); tex["_volta"] = textura(W, H, None)
    def passo(p):
        alvo = tex[p.get("para") or "_tela"]; aw, ah = alvo[1], alvo[2]
        G["glFramebufferTexture2D"](0x8D40, 0x8CE0, T2, alvo[0], 0); gl.glViewport(0, 0, aw, ah)
        if p.get("limpa"): gl.glClearColor(F(0), F(0), F(0), F(0)); gl.glClear(0x4000)
        nome = p["p"]
        if nome not in progs: progs[nome] = programa(nome, r["verticePeca"] if "s" in p else r["verticeTela"], r["programas"][nome])
        pg = progs[nome]; G["glUseProgram"](pg)
        m = p.get("mistura", "normal"); gl.glEnable(0x0BE2)
        G["glBlendFuncSeparate"](*{"cheia": (1, 0, 1, 0), "normal": (1, 0x303, 1, 0x303), "soma": (1, 1, 0, 1), "multiplica": (0x306, 0, 0, 1)}[m])
        us = {**r["comuns"], **p.get("u", {}), "uTela": [aw, ah] if p.get("para") else [W, H], "uVira": 1, "uArea": p.get("area") or [0, 0, *([aw, ah] if p.get("para") else [W, H])]}
        for k, v in us.items():
            loc = G["glGetUniformLocation"](pg, k.encode())
            if loc < 0: continue
            v = np.atleast_1d(np.array(v, np.float32)); G[f"glUniform{min(4, len(v))}fv" if len(v) <= 4 else "glUniform1fv"](loc, 1 if len(v) <= 4 else len(v), v.ctypes.data)
        for i, (k, ident) in enumerate({**r["texturasComuns"], **p.get("t", {})}.items()):
            loc = G["glGetUniformLocation"](pg, k.encode())
            if loc < 0: continue
            G["glActiveTexture"](0x84C0 + i); gl.glBindTexture(T2, tex[ident][0]); G["glUniform1i"](loc, i)
        G["glActiveTexture"](0x84C0)
        if "s" in p:
            a = np.array(p["s"], np.float32)
            if not a.size: return
            for k in range(6): G["glEnableVertexAttribArray"](1 + k)
            G["glBufferData"](0x8892, a.nbytes, a.ctypes.data, 0x88E0); G["glDrawArraysInstanced"](5, 0, 4, a.size // 24)
        else:
            for k in range(6): G["glDisableVertexAttribArray"](1 + k)
            G["glDrawArraysInstanced"](5, 0, 4, 1)
        if alvo[3]: gl.glBindTexture(T2, alvo[0]); G["glGenerateMipmap"](T2)
        e = gl.glGetError()
        if e: print("GL", hex(e), nome)
    def ler(t="_tela"):
        a = tex[t]; G["glFramebufferTexture2D"](0x8D40, 0x8CE0, T2, a[0], 0); b = np.empty((a[2], a[1], 4), np.uint8); gl.glReadPixels(0, 0, a[1], a[2], RGBA, UB, b.ctypes.data); return b
    for p in r["assados"]: passo(p)
    col, larg = r.get("colunas", 4), r.get("largura", 480); fotos = []
    for q in r["quadros"]:
        if "texturas" in q:
            for ident, d in q["texturas"].items(): carregar(ident, d)
            r["comuns"].update(q.get("comuns", {}))
        for p in q.get("assados", []): passo(p)
        if q.get("ver"): a = ler(q["ver"]); a = (a[..., :3] * 1.0).astype(np.uint8); fotos.append((Image.fromarray(a), q["rotulo"])); continue
        for p in q["passos"]: passo(p)
        fotos.append((Image.fromarray(ler()[..., :3]), q["rotulo"]))
    if len(fotos) == 1 and not r.get("folha"): fotos[0][0].save(sys.argv[2], quality=90); print(sys.argv[2], fotos[0][0].size); return
    alt = max(round(f.height * larg / f.width) for f, _ in fotos); lin = -(-len(fotos) // col); fonte = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
    S = Image.new("RGB", (col * (larg + 6) + 6, lin * (alt + 26) + 6), (24, 22, 20)); d = ImageDraw.Draw(S)
    for i, (f, rot) in enumerate(fotos):
        x, y = 6 + (i % col) * (larg + 6), 6 + (i // col) * (alt + 26); S.paste(f.resize((larg, round(f.height * larg / f.width)), Image.LANCZOS), (x, y)); d.text((x + 4, y + alt + 2), rot, font=fonte, fill=(236, 226, 205))
    S.save(sys.argv[2], quality=88); print(sys.argv[2], S.size)
main()

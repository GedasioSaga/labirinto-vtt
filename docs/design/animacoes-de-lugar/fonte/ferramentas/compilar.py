"""Compila cada programa com o mesmo tradutor do navegador (ANGLE sobre Direct3D 11) e diz quanto cada um demorou, sem abrir navegador.
Uso: python compilar.py <programas.json> [nome,...]. Quem escreve os programas é o compilar.mjs. Só Windows, com a biblioteca que vem no VS Code."""
import ctypes as C
import glob
import json
import os
import sys
import time

U, N, P = C.c_uint, C.c_int, C.c_void_p
PASTA = os.path.dirname(max(glob.glob(os.path.expandvars("%LOCALAPPDATA%/Programs/Microsoft VS Code/*/libEGL.dll"))))


def ligar():
    os.add_dll_directory(os.path.abspath(PASTA))
    C.WinDLL(os.path.join(PASTA, "libGLESv2.dll"))
    egl = C.WinDLL(os.path.join(PASTA, "libEGL.dll"))
    egl.eglGetProcAddress.restype, egl.eglGetProcAddress.argtypes = P, [C.c_char_p]

    def pega(nome, volta, *args):
        return C.WINFUNCTYPE(volta, *args)(egl.eglGetProcAddress(nome.encode()))

    def lista(*v):
        return (N * len(v))(*v)

    tela = pega("eglGetPlatformDisplayEXT", P, U, P, P)(0x3202, None, lista(0x3203, 0x3208, 0x3038))
    assert pega("eglInitialize", U, P, P, P)(tela, None, None), "o ANGLE não ligou"
    pega("eglBindAPI", U, U)(0x30A0)
    config, quantas = P(), N()
    pega("eglChooseConfig", U, P, P, P, N, P)(tela, lista(0x3033, 1, 0x3040, 0x40, 0x3024, 8, 0x3038), C.byref(config), 1, C.byref(quantas))
    contexto = pega("eglCreateContext", P, P, P, P, P)(tela, config, None, lista(0x3098, 3, 0x3038))
    folha = pega("eglCreatePbufferSurface", P, P, P, P)(tela, config, lista(0x3057, 16, 0x3056, 16, 0x3038))
    assert pega("eglMakeCurrent", U, P, P, P, P)(tela, folha, folha, contexto), "sem contexto"
    return pega


def principal():
    pega = ligar()
    print(pega("glGetString", C.c_char_p, U)(0x1F01).decode())
    cria, fonte, compila = pega("glCreateShader", U, U), pega("glShaderSource", None, U, N, P, P), pega("glCompileShader", None, U)
    programa, junta, liga = pega("glCreateProgram", U), pega("glAttachShader", None, U, U), pega("glLinkProgram", None, U)
    estado, recado, recado_s = pega("glGetProgramiv", None, U, U, P), pega("glGetProgramInfoLog", None, U, N, P, P), pega("glGetShaderInfoLog", None, U, N, P, P)
    programas = json.load(open(sys.argv[1], encoding="utf8"))
    so = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    total = 0.0
    for nome, (vs, fs) in programas.items():
        if so and nome.rstrip("+") not in so:
            continue
        t0, p, partes = time.perf_counter(), programa(), []
        for tipo, texto in ((0x8B31, vs), (0x8B30, fs)):
            s = cria(tipo)
            b = C.c_char_p(texto.encode())
            fonte(s, 1, C.byref(b), None)
            compila(s)
            junta(p, s)
            partes.append(s)
        liga(p)
        ok = N()
        estado(p, 0x8B82, C.byref(ok))
        s = time.perf_counter() - t0
        total += s
        print(f"{nome:16s} {s:6.2f} s{'' if ok.value else '  NAO LIGOU'}", flush=True)
        if not ok.value:
            for pega_recado, alvo in [(recado, p)] + [(recado_s, x) for x in partes]:
                b = C.create_string_buffer(3000)
                pega_recado(alvo, 3000, None, b)
                print(b.value.decode(errors="replace")[:1200])
    print(f"tudo: {total:.1f} s")


principal()

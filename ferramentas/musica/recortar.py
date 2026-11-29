# Recorta as faixas geradas em loops por momento (calma/agitada/acelerada/loop), alinhados ao compasso.
# - Escolhe a janela mais estável dentro de cada seção (sem compassos "mortos" de transição)
# - Fecha o loop com crossfade do compasso seguinte no início (volta sem emenda)
# - Arquivo "periódico": [fim do loop][loop][começo do loop] — o atraso de decodificação do mp3 não estala
# uso: python3 recortar.py faixas.json bruto/ saida/ manifesto.json
import sys, json, subprocess, numpy as np
SR = 44100
PAD = 0.25  # segundos de contexto antes/depois do loop no arquivo
faixas = json.load(open(sys.argv[1])); BRUTO, OUT, MANI = sys.argv[2:5]

def ler(p):
    raw = subprocess.run(['ffmpeg','-v','quiet','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32).reshape(-1,2).copy()

def salvar(x, nome):
    subprocess.run(['ffmpeg','-v','quiet','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','128k',f'{OUT}/{nome}.mp3'], input=x.astype(np.float32).tobytes(), check=True)

def rms_db(s): return 20*np.log10(np.sqrt((s**2).mean())+1e-9)

manifesto = {}
for f in faixas:
    try: x = ler(f'{BRUTO}/{f["id"]}.mp3')
    except Exception: continue
    if len(x) == 0: continue
    comp = 240 / f['bpm']; amostrasComp = comp * SR
    # início (em compassos) de cada seção
    pos = 0; secoes = []
    for s in f['secoes']:
        secoes.append((s, pos, pos + s['compassos'])); pos += s['compassos']
    barras = [rms_db(x[int(i*amostrasComp):int((i+1)*amostrasComp)]) for i in range(int(len(x)/amostrasComp))]
    # agrupa seções de loop contíguas com o mesmo momento "loop" (hub: A+B viram um loop só)
    regioes = []
    for s, a, b in secoes:
        if s.get('descartar') or 'momento' not in s: continue
        if regioes and regioes[-1][0] == s['momento'] == 'loop' and regioes[-1][2] == a:
            regioes[-1] = (s['momento'], regioes[-1][1], b)
        else:
            regioes.append((s['momento'], a, b))
    # ganho único por faixa: a seção mais cheia fica em -14 dB RMS (calma continua mais baixa)
    ref = max(np.median(barras[a:b]) for _, a, b in regioes)
    ganho = 10 ** ((-14 - ref) / 20)
    saida = {'bpm': f['bpm'], 'tom': f['tom'], 'momentos': {}}
    for momento, a, b in regioes:
        total = b - a
        n = total if (momento == 'loop' and total >= 48) else (24 if total >= 26 else total)  # 24 compassos; o hub usa A+B inteiro
        med = np.median(barras[a:b])
        melhor = None
        for ini in range(a + (1 if total > n else 0), b - n + 1 - (1 if total > n else 0) + 1):
            if ini + n > b: break
            janela = np.array(barras[ini:ini+n])
            pena = np.clip(med - 5 - janela, 0, None).sum() + 0.05 * abs(ini - a - 1)
            if melhor is None or pena < melhor[0]: melhor = (pena, ini)
        pena, ini = melhor
        A, B = int(round(ini*amostrasComp)), int(round((ini+n)*amostrasComp))
        L = x[A:B].copy()
        xf = int(comp / 8 * SR)  # meio tempo
        if B + xf <= len(x):
            t = np.linspace(0, np.pi/2, xf)[:, None]
            L[:xf] = L[:xf] * np.sin(t) + x[B:B+xf] * np.cos(t)  # crossfade de potência constante
        L *= ganho
        pk = np.abs(L).max()
        if pk > 0.98: L *= 0.98 / pk
        p = int(PAD * SR)
        arquivo = np.concatenate([L[-p:], L, L[:p]])
        nome = f"{f['id']}-{momento}"
        salvar(arquivo, nome)
        saida['momentos'][momento] = {'arquivo': f'{nome}.mp3', 'inicio': PAD, 'duracao': round(len(L)/SR, 5), 'compassos': n}
        print(f"{nome:18s} compassos {ini}-{ini+n} de {a}-{b}  pena={pena:.1f}  dur={len(L)/SR:.1f}s  ganho={20*np.log10(ganho):+.1f}dB")
    manifesto[f['id']] = saida
try: antigo = json.load(open(MANI))
except Exception: antigo = {}
antigo.update(manifesto)
json.dump(antigo, open(MANI,'w'), indent=1, ensure_ascii=False)

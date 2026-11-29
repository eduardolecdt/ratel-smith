# Mostra envelope e transientes de um áudio (pra fatiar passos e conferir efeitos sem ouvir)
import sys, subprocess, numpy as np
def ler(p, sr=22050):
    raw = subprocess.run(['ffmpeg','-v','quiet','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32), sr
for p in sys.argv[1:]:
    x, sr = ler(p)
    hop = int(sr*0.01)
    rms = np.sqrt(np.convolve(x**2, np.ones(hop)/hop, 'same'))[::hop]
    db = 20*np.log10(rms+1e-6)
    pico = db.max()
    # transientes: subida rápida de energia acima de -30dB do pico
    d = np.diff(db, prepend=db[0])
    on = [i for i in range(1,len(db)) if d[i] > 6 and db[i] > pico-30]
    oz=[]; 
    for i in on:
        if not oz or i-oz[-1] > 12: oz.append(i)
    linha = ''.join(' ▁▂▃▄▅▆▇█'[max(0,min(8,int((v-pico+48)/6)))] for v in db[::3])
    print(f'{p.split("/")[-1]}  dur={len(x)/sr:.2f}s pico={pico:.1f}dB  onsets={[round(i/100,2) for i in oz]}')
    print('  ', linha[:220])

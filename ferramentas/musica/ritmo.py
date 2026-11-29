# Mede BPM real, fase da batida e energia por seção de uma faixa gerada (sem ouvir)
import sys, json, subprocess, numpy as np
SR=22050; HOP=256
def ler(p):
    raw=subprocess.run(['ffmpeg','-v','quiet','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32)
def fluxo(x):
    n=1024; w=np.hanning(n); fr=np.lib.stride_tricks.sliding_window_view(x,n)[::HOP]*w
    S=np.log1p(10*np.abs(np.fft.rfft(fr,axis=1)))
    f=np.maximum(0,np.diff(S,axis=0)).sum(1); f=np.concatenate([[0],f])
    f-=np.convolve(f,np.ones(16)/16,'same'); return np.maximum(f,0)
def bpm_local(f, lo=70, hi=180):
    ac=np.correlate(f-f.mean(),f-f.mean(),'full')[len(f)-1:]
    fps=SR/HOP; lags=np.arange(int(fps*60/hi),int(fps*60/lo))
    k=lags[np.argmax(ac[lags])]; return 60*fps/k
def fase(f, bpm, t0, t1):
    fps=SR/HOP; periodo=60/bpm; a,b=int(t0*fps),int(t1*fps); seg=f[a:b]
    melhores=[]
    for off in np.linspace(0,periodo,48,endpoint=False):
        idx=((np.arange(t0+off,t1,periodo))*fps).astype(int)-a; idx=idx[(idx>=0)&(idx<len(seg))]
        melhores.append(seg[idx].mean())
    melhores=np.array(melhores); i=int(np.argmax(melhores))
    return i*periodo/48, melhores.max()/ (seg.mean()+1e-9)
p, bpm, cortes = sys.argv[1], float(sys.argv[2]), json.loads(sys.argv[3])
x=ler(p); f=fluxo(x); fps=SR/HOP
print(f'dur={len(x)/SR:.2f}s  bpm_global≈{bpm_local(f):.1f} (esperado {bpm}, dobro/metade também valem)')
for nome,(t0,t1) in cortes.items():
    a,b=int(t0*SR),int(t1*SR); rms=20*np.log10(np.sqrt((x[a:b]**2).mean())+1e-9)
    off,forca=fase(f,bpm,t0,t1)
    print(f'  {nome:10s} {t0:6.1f}-{t1:6.1f}s  rms={rms:5.1f}dB  bpm≈{bpm_local(f[int(t0*fps):int(t1*fps)]):6.1f}  fase da batida={off*1000:5.0f}ms  nitidez={forca:.2f}')

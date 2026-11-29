# Compara seções: densidade de ataques, brilho (centroide), graves, agudos, dinâmica
import sys, json, subprocess, numpy as np
SR=22050
def ler(p):
    raw=subprocess.run(['ffmpeg','-v','quiet','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32)
x=ler(sys.argv[1]); cortes=json.loads(sys.argv[2])
n=2048; hop=512
for nome,(t0,t1) in cortes.items():
    seg=x[int(t0*SR):int(t1*SR)]
    fr=np.lib.stride_tricks.sliding_window_view(seg,n)[::hop]*np.hanning(n)
    S=np.abs(np.fft.rfft(fr,axis=1)); fq=np.fft.rfftfreq(n,1/SR)
    cent=(S*fq).sum(1)/(S.sum(1)+1e-9)
    grave=20*np.log10(S[:,fq<150].sum(1).mean()+1e-9); agudo=20*np.log10(S[:,fq>6000].sum(1).mean()+1e-9)
    fl=np.maximum(0,np.diff(np.log1p(S),axis=0)).sum(1); fl=fl-np.convolve(fl,np.ones(20)/20,'same')
    picos=((fl[1:-1]>fl[:-2])&(fl[1:-1]>fl[2:])&(fl[1:-1]>np.percentile(fl,85))).sum()/(t1-t0)
    env=np.sqrt(np.convolve(seg**2,np.ones(2205)/2205,'same'))[::2205]; din=20*np.log10(np.percentile(env,95)/(np.percentile(env,10)+1e-9))
    print(f'{nome:10s} ataques/s={picos:4.1f}  brilho={cent.mean():5.0f}Hz  graves={grave:5.1f}  agudos={agudo:5.1f}  dinâmica={din:4.1f}dB')

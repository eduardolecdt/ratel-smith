# Linha do tempo por blocos de 2 compassos: volume e agudos (mostra onde a energia muda)
import sys, subprocess, numpy as np
SR=22050
raw=subprocess.run(['ffmpeg','-v','quiet','-i',sys.argv[1],'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(raw,np.float32); bpm=float(sys.argv[2]); c=60/bpm*4*2
from numpy.fft import rfft, rfftfreq
lin=[]
for i in range(int(len(x)/SR/c)):
    s=x[int(i*c*SR):int((i+1)*c*SR)]; rms=20*np.log10(np.sqrt((s**2).mean())+1e-9)
    S=np.abs(rfft(s[:SR*2])); f=rfftfreq(SR*2,1/SR); hi=20*np.log10(S[f>5000].mean()+1e-9)
    lin.append((rms,hi))
r=np.array(lin)
print('vol ', ''.join(' ▁▂▃▄▅▆▇█'[int(np.clip((v-r[:,0].max()+12)/1.5,0,8))] for v in r[:,0]))
print('agud', ''.join(' ▁▂▃▄▅▆▇█'[int(np.clip((v-r[:,1].max()+16)/2,0,8))] for v in r[:,1]))
print('     ', ''.join('|' if i in (1,13,25,37) else ' ' for i in range(len(r))))

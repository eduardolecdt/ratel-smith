# Sons de objetos (moeda, caixa, apito): mesmo tratamento do preparar.py
# uso: python3 preparar-objetos.py bruto-objetos/ ../../public/sons/ratel
# Corta silêncio, fatia passos, nivela volume e exporta mp3 mono pro jogo
import sys, subprocess, numpy as np, os
BRUTO, OUT = sys.argv[1], sys.argv[2]
SR = 44100
def ler(n):
    raw = subprocess.run(['ffmpeg','-v','quiet','-i',f'{BRUTO}/{n}.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32).copy()
def salvar(x, nome):
    p = subprocess.run(['ffmpeg','-v','quiet','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','96k',f'{OUT}/{nome}.mp3'],input=x.astype(np.float32).tobytes())
def env(x, ms=10):
    h=int(SR*ms/1000); return np.sqrt(np.convolve(x**2,np.ones(h)/h,'same'))
def aparar(x, limiar_db=-40, pad=0.012, fim=0.03):
    e=env(x); thr=e.max()*10**(limiar_db/20); idx=np.where(e>thr)[0]
    a=max(0,idx[0]-int(pad*SR)); b=min(len(x),idx[-1]+int(fim*SR)); return x[a:b]
def nivelar(x, alvo_db):
    e=env(x,20); ativo=e[e>e.max()*0.1]
    rms=np.sqrt((ativo**2).mean()); g=10**(alvo_db/20)/(rms+1e-9)
    y=x*g; pk=np.abs(y).max(); lim=10**(-1/20)
    if pk>lim: y*=lim/pk
    return y
def fades(x, ent=0.003, sai=0.02):
    x=x.copy(); a=int(ent*SR); b=min(len(x)//2,int(sai*SR))
    x[:a]*=np.linspace(0,1,a); x[-b:]*=np.linspace(1,0,b); return x
def processar(fonte, nome, alvo, limiar=-40):
    salvar(fades(nivelar(aparar(ler(fonte),limiar),alvo)), nome); return nome
def fatiar_passos(fontes, nome, alvo, juntar, maxlen, por_arquivo):
    k=1
    for f in fontes:
        x=ler(f); e=env(x,5); db=20*np.log10(e+1e-7); pico=db.max()
        hop=int(SR*0.005); d=db[::hop]; dd=np.diff(d,prepend=d[0])
        on=[i*hop for i in range(1,len(d)) if dd[i]>4 and d[i]>pico-26]
        grupos=[]
        for i in on:
            if not grupos or i-grupos[-1] > juntar*SR: grupos.append(i)
        cortes=[]
        for j,g in enumerate(grupos[1:-1],1):
            a=max(0,g-int(0.012*SR)); b=min(grupos[j+1]-int(0.01*SR), a+int(maxlen*SR))
            c=x[a:b]; cortes.append((np.abs(c).max(),c))
        cortes.sort(key=lambda t:-t[0])
        for _,c in cortes[:por_arquivo]:
            salvar(fades(nivelar(c,alvo),0.002,0.04), f'{nome}-{k}'); k+=1
    return k-1

SFX={'moeda':['moeda_1','moeda_2','moeda_3'],'caixa-quebra':['caixa-quebra_1','caixa-quebra_2','caixa-quebra_3'],
 'moeda-espantada':['moeda-espantada_1','moeda-espantada_2'],'apito':['apito_1','apito_2']}
for nome,lista in SFX.items():
    for i,f in enumerate(lista,1): processar(f,f'{nome}-{i}',-18,-50)
    print(nome,len(lista))

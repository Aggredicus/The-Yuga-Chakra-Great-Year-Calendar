"""Make offline mean poles and B1875 sky boundaries."""
import numpy as np, erfa, json, astropy
from pathlib import Path
data=Path(astropy.__file__).parent/'coordinates/data'
y=np.arange(-25020,29021,10)
e=erfa.ltpecl(2000.)
rot=np.array([[1,0,0],[0,e[2],-e[1]],e])
samples=np.column_stack((erfa.ltpequ(y)@rot.T,erfa.ltpecl(y)@rot.T))
mat=erfa.ltp(erfa.epj(*erfa.epb2jd(1875)))@rot.T
table=np.genfromtxt(data/'constellation_data_roman87.dat',dtype=None,encoding='utf-8')
Path('poles.json').write_text(json.dumps([samples.round(11).tolist(),mat.tolist(),[list(r) for r in table]],separators=(',',':')))

"""Independent synthetic reference. Uses only NumPy and Python's standard library."""
import json
from pathlib import Path
import numpy as np

# Separate linear amplitudes from shape parameters. Search log-shape space
# by refining a local grid, independently of the app's equations and solver.
def reference(name, x, design, shape, coefficients, unpack, weighted=False):
    def basis(t):
        return np.column_stack(design(x, *np.exp(t)))

    sd = 0.02 + 0.03 * np.arange(x.size) / x.size
    y = basis(np.log(shape)) @ coefficients + sd * np.cos(np.arange(x.size) * 2.35)
    w = 1 / sd if weighted else np.ones_like(x)

    def estimate(t):
        A = basis(t)
        b = np.linalg.lstsq(A * w[:, None], y * w, rcond=None)[0]
        e = y - A @ b
        return np.linalg.norm(w * e), b, e

    t = np.zeros(len(shape))
    if len(t):
        offsets = np.indices([3] * len(t)).reshape(len(t), -1).T - 1
        # Broad scan, then refine until log spacing < 1e-9.
        grid = np.indices([17] * len(t)).reshape(len(t), -1).T / 2 - 6
        t = min(grid, key=lambda z: estimate(z)[0])
        for j in range(1, 31):
            for _ in range(500):
                step = offsets * 0.5 ** j
                best = min(t + step, key=lambda z: estimate(z)[0])
                if np.array_equal(best, t):
                    break
                t = best
            else:
                raise RuntimeError(name)
    _, b, e = estimate(t)
    a = unpack(*b, *np.exp(t))
    n, k = len(y), len(a) + 1
    mse = np.mean(e**2)
    dev = -2 * np.sum(-0.5 * np.log(2*np.pi*mse) - e**2 / (2*mse))
    metrics = dict(SSE=e@e, MAE=np.abs(e).mean(), RMSE=np.sqrt(mse),
                   R2=1-mse/y.var(), adjusted=1-e@e/((n-k+1)*y.var(ddof=1)))
    if not weighted:
        metrics.update(AIC=dev+2*k, AICc=dev+2*k+2*k*(k+1)/(n-k-1), BIC=dev+k*np.log(n))
    return dict(name=name, x=x.tolist(), y=y.tolist(), sd=sd.tolist(),
                weighted=weighted, parameters=a, metrics=metrics)

x = np.geomspace(.12, 96, 32)
direct = lambda *a: list(a)
mix = lambda slow, fast, s, f: [slow+fast, fast/(slow+fast), s, f-s]
def ordered(fn):
    return lambda x, s, f: [fn(x*min(s,f)), fn(x*max(s,f))]
def rates(u,v,s,f):
    return mix(u,v,min(s,f),max(s,f))
pfo = lambda x, k: [1-np.exp(-x*k)]
cases = [
    reference("PFO",x,pfo,[.18],[8],direct),
    reference("PSO",x,lambda x,h:[x/(x+h)],[3],[10],lambda q,h:[q,1/(q*h)]),
    reference("TRA-PFO",x,ordered(lambda t:1-np.exp(-t)),[.04,1.1],[5,7],rates),
    reference("TRA-PSO",x,ordered(lambda t:1-1/(1+t)),[.04,1.1],[5,7],rates),
    reference("Elovich",x,lambda x,h:[np.log(1+x/h)],[.5],[2],lambda b,h:[b/h,1/b]),
    reference("Weber-Morris",x,lambda x:[x**.5,x**0],[],[1.2,.45],direct),
    reference("Langmuir",x,lambda x,h:[1/(1+h/x)],[5],[10],lambda q,h:[q,1/h]),
    reference("Freundlich",x,lambda x,m:[np.exp(m*np.log(x))],[.55],[2],direct),
    reference("Sips",x,lambda x,h,m:[1/(1+(h/x)**m)],[4,.7],[11],lambda q,h,m:[q,1/h,m]),
    reference("Temkin",x,lambda x:[np.log(x),x**0],[],[1.5,4],lambda b,c:[b,np.exp(c/b)]),
    reference("Redlich-Peterson",x,lambda x,a,g:[1/(1/x+a*x**(g-1))],[.4,.72],[4],direct),
    reference("Henry",x,lambda x:[x],[],[.3],direct),
    reference("PFO",x,pfo,[.18],[8],direct,True)
]
Path(__file__).with_name("reference.json").write_text(json.dumps(cases,indent=2)+"\n",encoding="utf8")

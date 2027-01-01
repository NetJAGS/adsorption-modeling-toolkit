# Scientific methodology

## Batch balance

Use a closed, well mixed, constant volume batch. Assume no sampling loss, reaction, evaporation, vessel adsorption or change in dry adsorbent mass. Calculate dissolved concentrations from the supplied measurements before fitting. Correct blanks and sampling losses separately when appropriate.

- Initial concentration C0 > 0, measured concentration C >= 0 (Ct at time t or Ce at independently established equilibrium), both in mg/L.
- Solution volume V > 0 L, dry adsorbent mass m > 0 g, dose D = m/V in g/L.
- Uptake q = (C0 − C)V/m in mg/g. Use qt for time series and qe for equilibrium. Removal = 100(1 − C/C0) percent. Negative uptake remains visible.
- Rearrangements give C0 = C + qD, C = C0 − qD, V = qm/(C0 − C), m = (C0 − C)V/q or DV. Undefined divisions are rejected.
- Convert mL to L and mg to g by dividing by 1000. Multiply kg by 1000 for g. Convert µg/L and ng/L to mg/L by dividing by 1000 and 10^6 respectively. Multiply g/L by 1000 for mg/L. One mg/g equals 1000 µg/g or 1000 mg/kg. Divide seconds by 3600 or minutes by 60, or multiply days by 24, to obtain hours. Fit settings and reported coefficients always use the canonical units. Figure units change presentation only.

## Kinetics

Time t is in h. Q is a fitted asymptote in mg/g, not evidence that equilibrium was reached. The first five curves start at zero uptake.

| Model | qt | Parameters |
| --- | --- | --- |
| PFO | Q(1 − exp(−kt)) | k in 1/h |
| PSO | Q²kt/(1 + Qkt) | k in g/(mg h) |
| TRA-PFO | Q[f F((s+b)t) + (1−f) F(st)] | F(z) = 1 − exp(−z) |
| TRA-PSO | Same additive form | F(z) = z/(1+z) |
| Elovich | ln(1 + αβt)/β | α in mg/(g h), β in g/mg |
| Weber-Morris | K√t + I | K in mg/(g h^0.5), I in mg/g |

The two TRA labels are local conventions. They combine independent fast and slow contributions of capacities fQ and (1−f)Q. The fraction f lies between 0 and 1. Slow rate s and nonnegative gap b both have units 1/h. Ordering avoids arbitrary component exchange. For PSO, each effective rate is its component PSO coefficient multiplied by its component capacity. Do not compare these rates directly with single PSO coefficients. Vanishing components or a small gap make decomposition unreliable. The double exponential and additive PSO literature below motivate these forms. No mechanistic interpretation or exact replication of another implementation is implied.

Integrating dq/dt = α exp(−βq) from zero gives the stated Elovich expression, retaining the 1 even at early times. Elovich and diffusion curves need not plateau. Interpret diffusion slopes only within an appropriate region. A nonzero intercept or straight line does not establish a unique transport process.

Linear mode is separate. PFO regresses ln(1 − qt/Q) on t through zero with an independently supplied positive Q above every qt. The negative slope estimates k. PSO regresses t/qt on t with positive inputs. Q = 1/slope and k = slope²/intercept. Transformations change errors and leverage. No likelihood ranking, bounds or intervals apply in this mode.

## Isotherms

C denotes Ce in mg/L. Never infer Ce from the final kinetic sample. Use comparable temperature, chemistry and adsorbent preparation. Each dose is analyzed separately. The simple regression treats C as exact even though it also enters qe. Measurement error can bias estimates.

| Model | qe (mg/g) | Coefficients |
| --- | --- | --- |
| Henry | KC | K in L/g |
| Langmuir | QKC/(1 + KC) | Q in mg/g, K in L/mg |
| Freundlich | K C^m | K in (mg/g)(L/mg)^m, dimensionless m = 1/n |
| Sips | Q(KC)^m/(1 + (KC)^m) | Q in mg/g, K in L/mg, m dimensionless |
| Temkin | B ln(AC) | B in mg/g, A in L/mg, C > 0 |
| Redlich-Peterson | KC/(1 + a C^g) | K in L/g, a in (L/mg)^g, dimensionless g in [0,1] |

Henry is the low concentration linear limit of Langmuir with slope QK. Sips conventions differ in the placement of the exponent. Temkin uses a capacity scale and is not a calorimetric estimate. Avoid extending these curves beyond the measured domain.

## Estimation and diagnostics

Each eligible row contributes once. Endpoints are inclusive. Check duplicates, experimental independence and the exclusion record. Replicates are grouped by dose group, exact x and exact C0 within the fit. A sample label identifies a row, not a separate study. Split different adsorbents or conditions into separate imports. Repeated observations from a single vessel can be correlated.

Dose grouping uses a relative roundoff test. Sort distinct doses in g/L and compare each dose d with the smallest member a of the current group. Include d when |d − a| ≤ 8ε max(|a|, |d|), where ε = 2⁻⁵². A fixed anchor prevents a chain of nearby values from merging distant endpoints. The shortest original numeric representation labels the group. Selection, exclusions and fitting use the same groups. The processed table retains each original calculated dose. This tolerance is for floating-point arithmetic only. It does not represent experimental uncertainty.

The bounded Levenberg-Marquardt implementation scales parameters and uses a finite difference Jacobian J, damped normal equations and an SVD solve from ml-matrix. Five deterministic starts multiply the last starting coefficient by 1, 0.1, 10, 100 or 0.01 and clip to bounds. Each allows 250 iterations. Coordinates at a bound are held fixed for a step when the descent direction points outside the allowed interval. Accepted steps reduce loss. A small projected gradient or near-zero scaled loss is required. Keep the lowest converged objective. Convergence is local. Check sensitivity to starting points, limits and measurement range.

Default starts use X = largest fitted x, Y = largest fitted q, Q = 1.1Y. See core.js models() for the complete per-model scaling and the parameter table for actual guesses. Default lower limits are zero except the diffusion intercept (−5Y). Upper limits are one million times the initial default, except fractions and g (1) and m (10). These numerical search limits are not physical priors.

Use ordinary least squares by default. Inverse variance minimizes Σ(e/SD)² using independently justified positive uptake SD values in mg/g. The solver multiplies residuals by min(SD)/(SD × Y), where Y is maximum fitted uptake. The common factor leaves the optimum unchanged. Avoid estimated weights from tiny replicate groups. All displayed errors use original uptake units. Residual e = observed − fitted. Let n be row count, p the number of fitted coefficients, k = p + 1 including error variance.

- Arithmetic mean = Σq/n. Sample SD = √[Σ(q − mean)²/(n−1)], SE = SD/√n, RSD = 100 SD/abs(mean). Dispersion requires at least two rows and RSD requires a nonzero mean.
- SSE = Σe², RMSE = √(SSE/n), MAE = Σabs(e)/n. R² = 1 − SSE/Σ(q − mean)². Adjusted R² = 1 − (1−R²)(n−1)/(n−p). These are descriptive for nonlinear fits. Both R² measures are unavailable when the observed range is at most 8ε times the largest absolute response or the computed total sum of squares is zero. The threshold is relative so low concentration alone does not suppress R². Errors such as SSE and RMSE remain available. Means and sums of squares use offsets from the midpoint of the observed range. Exactly repeated values retain their common mean and have zero sample SD for n ≥ 2.
- Under independent normal errors with a common variance, deviance D = n[ln(2π) + 1 + ln(SSE/n)]. AIC = D + 2k, AICc = AIC + 2k(k+1)/(n−k−1) for n > k+1, BIC = D + k ln(n). Compare only identical responses, rows, units and likelihoods within one analysis. Suppress for transformed, weighted, effectively exact, boundary or ill-conditioned fits. Lower scores favor a model under those assumptions. Inspect residual structure and physical plausibility.
- Approximate marginal 95% intervals use Student t with n−p degrees of freedom and the diagonal of SSE/(n−p) times inverse(JᵀJ), undoing parameter and residual scaling. They require independent, constant-variance normal errors and local linearity. They are withheld for n <= 2p+1, missing likelihood metrics or intervals crossing bounds. Scaled Jacobian rank deficiency or condition number above 10^6 triggers a warning. These heuristics cannot guarantee identifiability. N/A means unavailable.
- The curve grid spans the observed x range and includes measured coordinates. Dashed extensions are outside the observed fit span. Internal omissions leave the curve continuous. Error bars show one sample SD for included rows only. Individual measurements with the same coordinates may overlap.

## References and scope

- [Lignocellulosic Byproducts as Bio-Adsorbents for Lead Removal](https://pmc.ncbi.nlm.nih.gov/articles/PMC12113607/), batch balance and conventional kinetic forms. AdsorbLab uses the integrated Elovich form instead of the large-time approximation.
- [Adsorption models and parameter conventions](https://pmc.ncbi.nlm.nih.gov/articles/PMC7906430/), equilibrium and kinetic examples.
- [University of Strathclyde, section 2.22.4.1](https://stax.strath.ac.uk/downloads/dv13zt62f?locale=en#page=135), double exponential kinetics.
- [Modeling two-rate adsorption kinetics of contaminants in aqueous solutions using pseudo-second-order rate laws](https://doi.org/10.1088/2631-8695/aec6f0), additive PSO basis.
- [NIST, weighted least squares](https://www.itl.nist.gov/div898/handbook/pmd/section1/pmd143.htm) and [R statistics, AIC and BIC](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/AIC.html), statistical assumptions and comparisons.

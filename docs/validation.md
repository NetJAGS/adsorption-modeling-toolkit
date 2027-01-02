# AdsorbLab validation record

## 0.1.1 (unreleased)

Local Windows checks used the working tree based on commit `92870f7`, Node.js 26.15.1, NumPy 2.3.5 and headless Microsoft Edge. All test data were synthetic. The candidate updates version metadata and documentation. The application code and numerical fixtures are unchanged from that commit.

| Check | Observed result |
| --- | --- |
| `npm run build` | TypeScript passed. The rebuilt `bundle.js` matched the tracked file. |
| `node --test tests/core.test.js` | 43 passed, 0 failed, 0 skipped. |
| Independent reference | A temporary copy of `tests/reference.py` regenerated all 13 cases. Parsed JSON matched the stored reference exactly. |
| `node tests/browser.cjs` | All eight configurations passed. Each exercised English, Indonesian and Traditional Chinese. |
| `npm audit` | No known vulnerabilities reported at the time of the check. |

The browser suite used local files and loopback HTTP at 320, 375, 900 and 1280 CSS pixels. The reference comparison checks reproducibility of the benchmark data. The Node tests separately compare fitted results with the numerical references using tolerances.

These results apply to the local candidate. Hosted CI for 0.1.1 and a published release archive have not been tested. The checks do not establish experimental validity or prove that every fit finds a global optimum.

[Draft release notes](../RELEASE_NOTES.md) · [Changelog](../CHANGELOG.md)

## 0.1.0 baseline

The local Windows run used Node.js 26 and Microsoft Edge. All examples were synthetic.

| Check | Result |
| --- | --- |
| node --test tests/core.test.js | 43 passed, 0 failed |
| npm run build | TypeScript data module checked and browser bundle built |
| Browser checks | 8 passed across local files and a loopback HTTP project path at 320, 375, 900 and 1280 CSS pixels |

A manual reference case gives (10 − 5) mg/L × 0.1 L / 0.2 g = 2.5 mg/g and 50% removal. Separate expected values check each model at x = 1. For example, at equal fractions, rates 1 and 3 per hour and Q = 4 mg/g, the two-rate PSO prediction is 2(1/2 + 3/4) = 2.5 mg/g.

Tests cover model recovery on noiseless arrays, noisy PFO and PSO intervals, supplied weights, invalid domains, inverse calculations, grouped statistics, range selection, CSV and XLSX round trips. The browser harness checks labels, page width, example recovery, model output, plot modes, missing data, invalid range, exclusion reasons, export invalidation, CSV, PNG and workbook generation. Screenshots use synthetic data.

### Independent numerical check

The original noiseless tests reuse the application model functions. The additional [Python reference](../tests/reference.py) imports no application code. It generates 32 positive, logarithmically spaced inputs from 0.12 to 96 and adds deterministic cosine perturbations with varying amplitude. For each candidate shape, NumPy 2.3.5 solves the linear coefficients by least squares. A coarse log grid followed by 30 refinements estimates the remaining shape parameters. This differs from the damped Jacobian iterations in the application.

Use Python with NumPy to run `python tests/reference.py` from the project root to regenerate [reference.json](../tests/reference.json). Run `node --test tests/core.test.js` to compare the browser engine against the saved values. Regeneration is optional. Small changes in the last digits can occur across numerical libraries.

| Fit | Largest absolute relative parameter difference |
| --- | ---: |
| PFO | 1.500e-9 |
| PSO | 1.363e-9 |
| TRA-PFO | 4.775e-9 |
| TRA-PSO | 4.495e-9 |
| Elovich | 1.880e-10 |
| Weber-Morris | 1.391e-9 |
| Langmuir | 1.726e-9 |
| Freundlich | 1.618e-9 |
| Sips | 1.535e-9 |
| Temkin | 2.166e-10 |
| Redlich-Peterson | 8.058e-8 |
| Henry | 1.310e-14 |
| PFO, inverse variance | 6.183e-10 |

The parameter threshold was 1e-6 relative to each nonzero reference value. The largest absolute discrepancy across SSE, RMSE, MAE, R², adjusted R² and applicable AIC, AICc and BIC was below 9e-10. The metric threshold was 1e-8 times the larger of 1 and the absolute reference value.

Two stress tests exposed solver defects. A common SD multiplier of 1e16 previously changed the weighted PFO rate from 0.18011744 to 0.20833333 per hour. Normalizing the weights now preserves estimates for multipliers of 1e-16 and 1e16. With PFO capacity capped at 7 mg/g the old fit failed to converge. Holding the active coordinate fixed gives a rate of 0.231461548 per hour, within 5e-10 of a scalar derivative root obtained by bisection. Boundary fits suppress intervals and likelihood scores.

### Interface and scope

The browser checks include dose switching, exclusion records in CSV, linear controls, empty time windows, log domains, axis resets, SVG content, PNG aspect ratio and a full 144 h chart at each width. See the [desktop](preview-1280.png) and [mobile](preview-375.png) captures. Wide tables still scroll horizontally.

These benchmarks cover selected synthetic conditions. They do not verify real experiments, global optimality, interval coverage or agreement with a commercial package. Physical mobile devices, Firefox, Safari and public deployment were outside this run.

### Roundoff regressions

- The ratios 30 mg / 100 mL, 105 mg / 350 mL and 210 mg / 700 mL all represent 0.3 g/L. All three records now belong to one group. A separate 30.000001 mg / 100 mL record stays distinct. Tests also cover reversed input order, chaining, very small doses and exclusion reasons.
- For Ce values of 1, 2 and 3 mg/L and constant qe of 0.1 mg/g, the least squares Henry slope is 3/70 L/g and SSE is 3/700 (mg/g)². Both R² measures are undefined. The former result of approximately −7.42 × 10³⁰ was a rounding artifact. Tests also check repeated negative and zero responses, roundoff near 0.3 and genuine variation at a scale of 1e-12.
- Browser tests in all three interface languages verify dose selection, replicate counts, preservation of per-row dose in the processed CSV, localized unavailable values and empty R² fields in the comparison CSV. The independent NumPy fixtures were regenerated in memory and matched all 13 saved cases.

### Language switching

The Edge harness tests English, Indonesian and Traditional Chinese in each of the eight browser configurations above. It checks the default language, accessible document language, selected interface labels, kinetic and equilibrium views, batch results, localized SVG axes, missing input, invalid intervals and preservation of an exclusion reason that matches a dictionary entry. The synthetic model comparison CSV must be identical after refitting in each language. Language switching does not trigger a new fit or enable exports for invalid inputs. These tests sample interface text and do not constitute an independent linguistic review.

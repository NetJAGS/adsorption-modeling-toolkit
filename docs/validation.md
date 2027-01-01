# Validation record for 0.1.0

The local Windows run used Node.js 26 and Microsoft Edge. All examples were synthetic.

| Check | Result |
| --- | --- |
| node --test tests/core.test.js | 23 passed, 0 failed |
| npm run build | TypeScript data module checked and browser bundle built |
| npm audit | 0 known vulnerabilities reported at test time |
| Browser checks | 8 passed across local files and a loopback HTTP project path at 320, 375, 900 and 1280 CSS pixels |

A manual reference case gives (10 − 5) mg/L × 0.1 L / 0.2 g = 2.5 mg/g and 50% removal. Separate expected values check each model at x = 1. For example, at equal fractions, rates 1 and 3 per hour and Q = 4 mg/g, the two-rate PSO prediction is 2(1/2 + 3/4) = 2.5 mg/g.

Tests cover model recovery on noiseless arrays, noisy PFO and PSO intervals, supplied weights, invalid domains, inverse calculations, grouped statistics, range selection, CSV and XLSX round trips. The browser harness checks labels, page width, example recovery, model output, plot modes, missing data, invalid range, exclusion reasons, export invalidation, CSV, PNG and workbook generation. Screenshots use synthetic data.

The parameter recovery tests reuse the model functions to generate data. They check optimization consistency and do not establish external agreement or field validity. No independent software benchmark, physical mobile device, Firefox, Safari or public deployment was tested.

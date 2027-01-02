# AdsorbLab v0.1.1

**Draft for the first GitHub release** · Based on the internal 0.1.0 baseline.

AdsorbLab helps students and researchers compare six adsorption kinetic models and six equilibrium isotherms in a browser. It includes a batch mass balance calculator, residual plots and data and figure exports.

## What to review when repeating an analysis

- **Dose grouping.** Records for 30 mg in 100 mL and 105 mg in 350 mL belong to the same 0.3 g/L group. If an earlier analysis split those records, recheck the observation count and replicate statistics before comparing fitted parameters.
- **Constant responses.** Both R² fields can be blank in the comparison CSV when variation is indistinguishable from roundoff. Treat these values as undefined. Do not replace them with zero.
- **Constrained fits.** Review parameter bounds and weighting choices. A fit at a boundary can omit uncertainty intervals and likelihood scores.

## Try the synthetic example

1. Extract the complete source archive and open `index.html` in a modern browser. Keep the bundled script and stylesheet alongside the page. No package installation is needed to use the calculator.
2. Choose the kinetic example, select 1 g/L and fit 0 to 48 hours. Check that 26 of 34 observations are included. The full plot extends to 144 hours. Dashed segments indicate extrapolation.
3. Compare residuals using the same observations and weights. Save the fitting interval, dose, exclusions and software version with your exported results.

English is the default. Indonesian and Traditional Chinese are available. Use a decimal point in all languages. Export schemas remain in English.

## Evidence and scope

The [validation record](docs/validation.md) describes synthetic checks and the independent numerical reference. A good fit alone cannot establish a mechanism or demonstrate equilibrium. Establish equilibrium independently before fitting an isotherm. Use trusted input files and review results before applying them to real measurements.

[Methods](docs/methodology.md) · [Change history](CHANGELOG.md) · [Citation](CITATION.cff) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.txt)

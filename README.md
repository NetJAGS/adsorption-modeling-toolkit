# AdsorbLab

For students and researchers comparing adsorption models, the fitting interval is part of the result. Select a time window and inspect the observations outside it before interpreting a fit.

Fit six adsorption kinetic models and six equilibrium isotherms. Compare residuals and export figures, model parameters and data. Calculations run in your browser without an account or data upload.

[![Live Demo for AdsorbLab](docs/live-demo.svg)](https://netjags.github.io/adsorption-modeling-toolkit/) · [Source code](https://github.com/NetJAGS/adsorption-modeling-toolkit) · [Verification](#verification)

![Kinetic fitting with 48 hours of synthetic observations and a 144 hour display](docs/preview-1280.png)

[Mobile view](docs/preview-375.png) | [Bahasa Indonesia](docs/preview-1280-id.png) | [繁體中文](docs/preview-375-zh-Hant.png)

## Interface language

Choose English, Bahasa Indonesia or 繁體中文 (Traditional Chinese) in the header. Each new session starts in English. Switching languages preserves the current measurements, exclusions, fitted results and custom axis titles. Standard figure labels follow the selected language in SVG and PNG exports.

Use a decimal point for numeric inputs in every language. The methodology, template headers, CSV and Excel schemas and generated report text remain in English for reproducibility. Map other column names manually. Sample names and user notes retain their original text.

## Quick start

1. Open index.html directly from the downloaded repository. The included bundle contains the runtime dependencies.
2. Explore the [synthetic kinetics](samples/synthetic-kinetics.csv) or [synthetic equilibrium](samples/synthetic-isotherm.csv) example. In Kinetics, 26 of 34 measurements at 1 g/L fall within 0 to 48 h. Hollow symbols mark omitted observations. Dashed curves extend outside the fitted span.
3. Under Import or edit data, paste a table with a header, or select a trusted CSV or XLSX file. Use Map columns after editing. Check the column mapping and units before applying. The example uses hours, mg/L, mL and mg. For isotherms supply Ce and C0 at independently established equilibrium. Optional SD is uncertainty in uptake (mg/g).
4. Choose one dose, review replicates and record reasons for exclusions. Run analysis after changing inputs. Switching studies or resetting replaces the data. Save your analysis before leaving the page.
5. Compare model errors, residuals, estimates, bounds and approximate intervals. Inspect warnings before interpreting results. Use the workbook for all seven tables or CSV for an individual table. Save a vector SVG or a 3200 pixel wide PNG.

The calculator also solves the batch balance for concentration, volume or mass. The modeling workspace includes PFO, PSO, two additive two-rate variants, Elovich, Weber-Morris, Henry, Langmuir, Freundlich, Sips, Temkin and Redlich-Peterson. Linear PFO and PSO are optional separate analyses.

Equivalent doses that differ only by floating-point roundoff appear together. The processed data retain the calculated dose for each row. For constant responses or differences within numerical roundoff, R² and adjusted R² appear as unavailable and their spreadsheet cells are empty. Use the residuals and absolute errors to inspect the fit.

## Method

Use the [scientific methodology](docs/methodology.md) to review the mass balance, parameter units, assumptions and statistical criteria. Model fit alone cannot establish an adsorption mechanism or confirm equilibrium. The [validation record](docs/validation.md) covers synthetic benchmarks. Routine laboratory use requires separate validation.

## Data and export

Import trusted CSV or XLSX files or paste a table. Save the analysis as CSV or an Excel workbook and export figures as SVG or PNG. Review the [security notes](SECURITY.md) before opening workbooks.

## Synthetic check

Use the synthetic kinetics example at 1 g/L. Select 0 to 48 h and keep the 144 h display. Check that 26 of 34 observations enter the fit. Inspect the residuals and the extrapolated segment separately. Compare errors only on the same observations. See the [numerical checks](docs/validation.md) for reference cases and limitations.

## Verification

The application uses JavaScript, TypeScript, HTML, CSS and SVG. The build uses esbuild. The numerical tests include independent Python and NumPy reference cases.

[Automated tests](tests/core.test.js) cover model fitting, dose grouping and statistical edge cases.

Use Node.js 26 with npm. In Windows PowerShell use npm.cmd if script execution is restricted.

~~~sh
npm ci --ignore-scripts
npm run build
npm test
npm run browser
~~~

The browser test defaults to Microsoft Edge on Windows. Elsewhere set BROWSER_EXE to the absolute path of a Chromium executable. Use node tests/browser.cjs --preview to regenerate synthetic previews.

- core.js contains model definitions, mass balance, statistics and the bounded optimizer.
- data.ts handles tabular input, synthetic examples and workbook export.
- app.js and plot.js manage the dashboard and SVG rendering. Build again after changing source files. Commit the regenerated bundle.js.
- The live demo runs on GitHub Pages. The manual deployment workflow builds and tests the application before publishing the static files.

## Scope

Use one compatible experimental system per import. Inputs are concentration based. Files must be at most 2 MB with up to 1000 data rows and 64 columns. Use plain values in the first worksheet. The interface supports light and dark themes. Figures adapt to narrow screens. Wide tables scroll horizontally. Exclusions and custom parameter settings are retained per dose until data are reapplied or replaced.

Priorities for further work include broader numerical benchmarks for correlated and weakly identifiable data, early-time insets and uncertainty methods for correlated observations.

## Reproduce and cite

Record the Git commit, units, input values and calculation settings alongside your results. See [citation metadata](CITATION.cff) for the software author and repository.

For calculation issues, include a minimal synthetic input, expected result with units, actual output and browser version. For a proposed fix, include a regression test. Never post private measurements or credentials.

[MIT license](LICENSE) · [Bundled dependency notices](THIRD_PARTY.txt)

[Joy Anjora Ginting](https://github.com/NetJAGS) · [Portfolio](https://netjags.github.io/) · Environmental lab tools

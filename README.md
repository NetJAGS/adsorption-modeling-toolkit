# AdsorbLab

[![Live Demo for AdsorbLab](docs/live-demo.svg)](https://netjags.github.io/adsorption-modeling-toolkit/)

Environmental lab tools · Joy Anjora Ginting · [NetJAGS](https://github.com/NetJAGS)

Analyze batch adsorption measurements, fit kinetic and equilibrium models, and export figures and calculation records. The application runs locally in a modern browser. No account, server or data upload is required.

![Kinetic fitting with 48 hours of synthetic observations and a 144 hour display](docs/preview-1280.png)

[Mobile view](docs/preview-375.png) | [Bahasa Indonesia](docs/preview-1280-id.png) | [繁體中文](docs/preview-375-zh-Hant.png) | [Scientific methodology and references](docs/methodology.md) | [Validation record](docs/validation.md)

## Interface language

Choose English, Bahasa Indonesia or 繁體中文 (Traditional Chinese) in the header. Each new session starts in English. Switching languages preserves the current measurements, exclusions, fitted results and custom axis titles. Standard figure labels follow the selected language in SVG and PNG exports.

Use a decimal point for numeric inputs in every language. The methodology, template headers, CSV and Excel schemas and generated report text remain in English for reproducibility. Map other column names manually. Sample names and user notes retain their original text.

## Run an analysis

1. Open index.html directly from the downloaded repository. The included bundle contains the runtime dependencies.
2. Explore the [synthetic kinetics](samples/synthetic-kinetics.csv) or [synthetic equilibrium](samples/synthetic-isotherm.csv) example. In Kinetics, 26 of 34 measurements at 1 g/L fall within 0 to 48 h. Hollow symbols mark omitted observations. Dashed curves extend outside the fitted span.
3. Under Import or edit data, paste a table with a header, or select a trusted CSV or XLSX file. Use Map columns after editing. Check the column mapping and units before applying. The example uses hours, mg/L, mL and mg. For isotherms supply Ce and C0 at independently established equilibrium. Optional SD is uncertainty in uptake (mg/g).
4. Choose one dose, review replicates and record reasons for exclusions. Run analysis after changing inputs. Switching studies or resetting replaces the data. Save your analysis before leaving the page.
5. Compare model errors, residuals, estimates, bounds and approximate intervals. Inspect warnings before interpreting results. Use the workbook for all seven tables or CSV for an individual table. Save a vector SVG or a 3200 pixel wide PNG.

The calculator also solves the batch balance for concentration, volume or mass. The modeling workspace includes PFO, PSO, two additive two-rate variants, Elovich, Weber-Morris, Henry, Langmuir, Freundlich, Sips, Temkin and Redlich-Peterson. Linear PFO and PSO are optional separate analyses.

Equivalent doses that differ only by floating-point roundoff appear together. The processed data retain the calculated dose for each row. For constant responses or differences within numerical roundoff, R² and adjusted R² appear as unavailable and their spreadsheet cells are empty. Use the residuals and absolute errors to inspect the fit.

## Development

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

[MIT license](LICENSE) · [Bundled dependency notices](THIRD_PARTY.txt)

# Changelog

## 0.1.1 (unreleased)

The first planned GitHub release includes the capabilities of the internal 0.1.0 baseline. See the [release notes](RELEASE_NOTES.md) for usage and limitations.

### Fixed

- Group numerically equivalent adsorbent doses consistently in selection, fitting and replicate statistics while preserving distinct doses.
- Preserve the mean and zero dispersion of identical replicates. Report both R² measures as unavailable when the response varies only within floating-point roundoff.
- Correct bounded and weighted fitting behavior. Suppress intervals and likelihood scores for boundary fits.

### Added

- Indonesian and Traditional Chinese interfaces alongside English, with responsive figures and localized axes.
- Independent NumPy reference cases and regression tests for dose grouping, constant responses and multilingual exports.
- Software citation metadata and a worked example for reproducing a selected time window.

## 0.1.0

- Added a batch calculator and concentration-based data import.
- Added six kinetic and six equilibrium models, range controls and residual diagnostics.
- Added synthetic examples, statistical tables and CSV, XLSX, SVG and PNG export.

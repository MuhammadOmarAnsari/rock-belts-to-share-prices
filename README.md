# rock-belts-to-share-prices

Technical report for **From Rock Belts to Share Prices: Himalayan hydropower,
Gondwana coal, and their transmission to Indian GDP and equities**
(Report 5, Version 1.0, December 2026).

- `rock-belts-to-share-prices-technical-report.pdf` — the 37-page report
- `main.tex` — LaTeX source
- `main.pdf` — build output, identical to the named report PDF
- `report-style.sty` — shared report style
- `figures/` — the seven report figures
- `code/` — selected analysis code for method inspection

## Build

```bash
tectonic -X compile main.tex
```

The output is `main.pdf`. Copy it to
`rock-belts-to-share-prices-technical-report.pdf` after a successful build.

## Scope

This is a technical report, not a peer-reviewed publication. It is a research
synthesis of two companion author working papers on Himalayan hydropower
outage risk and on the transmission of Gondwana coal and Himalayan geology to
Indian GDP and listed equities. The empirical results are retrospective and
descriptive and do not establish causal GDP shares or a uniform equity premium.

## Data and code availability

The underlying hydropower panel, scored station-level forecast windows, and
companion model and issuer code are not publicly redistributed. `code/`
contains selected scripts for method inspection only:

- `run.mjs` is the complete event-study analysis script. It requires
  `event_prices.csv` and `reference_results.json` beside it, neither of which
  is included, and writes `results.json`.
- `verify_equity_independently.py` recomputes the primary and sensitivity
  estimates and the exchange spot checks, but requires the withheld price
  panel, results, and spot-check inputs.
- `verify_hydro_summary.py` checks the arithmetic and internal consistency of
  the hydropower summary tables; it requires the withheld summary-table
  extracts.

None of those inputs is in this repository, and the scripts are not expected
to run without them. The public materials do not contain a plant-level refit.

## AI assistance

OpenAI's ChatGPT and Codex assisted with source discovery, extraction,
analysis, figure preparation, drafting, and integration. The companion studies
are author working papers. The integrated manuscript is a research synthesis
and has not undergone independent peer review.

## Links

- Report PDF: https://muhammadomaransari.github.io/assets/papers/rock-belts-to-share-prices-technical-report.pdf
- Portfolio: https://muhammadomaransari.github.io/papers.html

## License

Report text, LaTeX source, and figures: CC BY 4.0. See `LICENSE-paper.md`.
Code under `code/`: MIT. See `LICENSE`.

# Vela · Financial calculator

Vela is a browser-based financial calculator for students and anyone planning a loan, savings goal or investment. Change a figure to see the result, chart and schedule update together. Turn on **Student mode** to see how the answer was calculated or practise with a new question.

## Calculators

| Area | Tools |
| --- | --- |
| Planning | Investment growth, loan repayment, savings goal |
| Time value of money | Present value, future value, simple and compound interest, rate conversion, annuities, perpetuities |
| Project appraisal | Net present value, internal rate of return, payback period, bond valuation |
| Accounting | Depreciation and break-even analysis |

The depreciation calculator covers straight-line, diminishing balance, double-declining balance, 150% declining balance, declining balance with a switch to straight-line, sum-of-the-years’ digits, units of production and machine hours.

## Run locally

The application is built with HTML, CSS and JavaScript. All runtime assets are included. From the repository root, start a static server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost on port 8000](http://127.0.0.1:8000/). On Windows, you can also use `py` in place of `python`. Using a web server lets the browser load the local fonts for PDF reports.

## Try it

Select **Depreciation** and enter a cost of R120,000, a residual value of R20,000 and a useful life of five years. Straight-line depreciation gives an annual expense of R20,000. Select year two to see R40,000 accumulated depreciation and a closing book value of R80,000.

Use **Student mode** to see formulas, worked steps, example journal entries for supported transactions and practice questions. Export a PDF report or download the schedule as CSV.

## Run the tests

Use Node.js 22 or later from the repository root. No package installation is required.

```sh
node tests/finance.test.cjs
node tests/methods.test.cjs
node tests/advanced.test.cjs
```

## Data and assumptions

- Saved scenarios and the theme preference stay in the current browser. Clearing site data removes them.
- Rand is the default currency. Changing the currency label does not convert amounts.
- Calculations are estimates for learning and planning. Check the timing and rate assumptions in each tool. Depreciation uses full years. The IRR solver flags repeated cash-flow sign changes.

## Credits

Built by [Mlando Zulu](https://github.com/mlandodev). Vela uses [Lucide icons](dist/lucide-license.txt), [Inter](dist/inter-license.txt), [Manrope](dist/manrope-license.txt), [DejaVu Sans](dist/vendor/font-license.txt), [jsPDF](dist/vendor/pdf-license.txt) and [jsPDF-AutoTable](dist/vendor/table-license.txt). The linked files contain their respective licensing information.

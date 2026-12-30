# ImpactLab
A fictional business case for AI coding tools. Open index.html in a browser. No installation, external requests, accounts or storage.

## Demo
Choose Conservative and 12 months to see a clearly negative capacity result: priced recovered capacity falls short of the cash investment, capacity return is negative, and break-even is not reached within 12 months. Expected at 12 months is the positive base case. Pin the current scenario, change Time put to use or another assumption, and compare the frozen case with the live case for the same horizon. Clear the pin when finished. Horizon buttons keep 12, 24 and 36 month results visible together so a longer accumulation is not read as a better rate of return. Type a team size such as 87 or a cost such as 162000; the case is marked Custom when it leaves a preset. Reset restores the last preset. Hover or touch the chart for monthly detail.

The older Expected capture-10% example is only barely negative at 12 months (−$937.50) and turns positive at 24 months, so it is a weak live demonstration that the case can fail.

## Model
Monthly capacity value = team size × adoption × min(month / ramp, 1) × share of time saved × share put to use × annual cost per engineer / 12. Percentages are fractions here. Costs include onboarding at month zero and all seats each month. Capacity return = net capacity value / investment. Returns represent priced recovered capacity, not cash. Cash impact is not estimated. Gross time saved, recovered FTE, run-rate FTE and unused saved time are reported separately. The first month that covers costs within the chosen horizon is shown as a capacity break-even, not as cash payback.

## Development
Upload these extracted files together at the root of a GitHub repository. Edit index.html for layout, style.css for appearance, app.js for controls and chart, model.js for calculations. Run node test.js with Node installed to check the model.

## Scenario pin
Pin the current scenario. Show its net capacity value and capacity return alongside the live results for the same horizon. Keep everything offline, include a clear button and check the zero-cost case.

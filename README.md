# ImpactLab
A fictional business case for AI coding tools. Open index.html in a browser. No installation, external requests, accounts or storage.

## Demo
Choose Conservative and 12 months to see a clearly negative capacity result: priced recovered capacity falls short of the cash investment, capacity return is negative, and break-even is not reached within 12 months. Expected at 12 months is the positive capacity base case: $90,000 cash investment, $534,375 capacity value, 3.56 average recovered FTE, and 493.75% capacity return. Cash impact stays **Not estimated** until a contractor plan is modelled. Pin the current scenario, change Time put to use or another assumption, and compare the frozen case with the live case for the same horizon. Clear the pin when finished. Horizon buttons keep 12, 24 and 36 month results visible together so a longer accumulation is not read as a better rate of return. Type a team size such as 87 or a cost such as 162000; the case is marked Custom when it leaves a preset. Reset restores the last preset and clears advanced assumptions. Hover or touch the chart for monthly detail.

The older Expected capture-10% example is only barely negative at 12 months (−$937.50) and turns positive at 24 months, so it is a weak live demonstration that the case can fail.

## CFO walkthrough
1. Start on Expected, 12 months. Point out that cash savings, cash ROI and cash payback read **Not estimated**, while cash investment is $90,000.
2. Open **Cash realization plan** and enable contractor reduction. The fictional plan is $40,000 monthly spend, 2 reducible FTEs, $20,000 monthly cash cost per FTE, from month 4. Projected cash savings now appear, still separate from capacity value.
3. Enable avoided hiring: 3 planned hires at $180,000 incremental cash cost from month 7. Avoided cost is shown on its own. Cash ROI does not rise when hiring is added, because hiring is cost avoidance.
4. Note the allocation warning if the combined plan exceeds usable recovered FTEs. Contractors are filled first, then fully covered hires. Headline cash and hiring figures already use that feasible allocation; the warning names unmet demand, not an extra overstatement. Unallocated capacity is not cash.
5. Read the sensitivity strip: adoption, working time saved, capture and licence price each move ±20%, with the actual clamped inputs shown.
6. Use **Print / Save as PDF** for a one-page A4 executive report with the decision headline, capacity status, cash bridge, labelled charts and ranked sensitivity.

Independent check: with sufficient capacity, $90,000 total investment and $10,000 monthly contractor savings from month 4 through month 12 produce $90,000 savings, $0 net cash impact and 0% cash ROI.

## Model
Monthly recovered capacity = team size × adoption × min(month / ramp, 1) × share of total working time saved × share put to use. Percentages are fractions here. Usable capacity subtracts training FTE-months spread across the ramp and extra quality or rework time. Capacity value prices usable FTE at the fully loaded annual cost per engineer / 12.

Cash investment = existing onboarding budget + additional cash onboarding + all-seat licences × month + monthly usage × month. Setup is not charged twice.

Contractor savings start in the first effective month. Monthly savings = min(allocated contractor FTE × monthly cash cost, current monthly contractor spend, reducible FTEs × monthly cash cost). Net cash impact = cumulative contractor savings − cumulative cash investment. Cash ROI = net cash impact / cumulative cash investment × 100, or N/A if investment is zero. Cash payback is the first month cumulative savings cover positive cumulative investment, otherwise “Not reached within horizon”.

Avoided hiring counts only fully covered hires from the planned start month. Avoided cost = covered hires × annual incremental cash cost / 12. Each month’s usable FTEs are allocated once: contractors first, then hires. Capacity value is never added to cash savings or avoided costs.

Capacity return = net capacity value / investment. Capacity break-even is the first month within the chosen horizon when positive cumulative capacity value covers cash cost. It is not cash payback.

Sensitivity varies adoption, productivity gain, capture and licence price one at a time by ±20%, clamped to each input’s valid range.

## Development
Upload these extracted files together at the root of a GitHub repository. Edit index.html for layout, style.css for appearance, app.js for controls and chart, model.js for calculations. Run node test.js with Node installed to check the model.

## Scenario pin
Pin the current scenario. Show its net capacity value and capacity return alongside the live results for the same horizon. Keep everything offline, include a clear button and check the zero-cost case.

# ImpactLab
A fictional business case for AI coding tools. Open index.html in a browser. No installation, external requests, accounts or storage.

## Demo
Choose Expected and 12 months. Set Time put to use to 10% to see a negative return. Try 24 months, then reset the sliders to the last preset. Hover or touch the chart for monthly detail.

## Model
Monthly capacity value = team size × adoption × min(month / ramp, 1) × share of time saved × share put to use × annual cost per engineer / 12. Percentages are fractions here. Costs include onboarding at month zero and all seats each month. ROI = net value / investment. Returns represent capacity, not cash. The first month that covers costs is shown as break-even.

## Development
Upload these extracted files together at the root of a GitHub repository. Edit index.html for layout, style.css for appearance, app.js for controls and chart, model.js for calculations. Run node test.js with Node installed to check the model.

## First task for Grok Build
Add a button to pin the current scenario. Show its net value and ROI alongside the live results for the same horizon. Keep everything offline, include a clear button and check the zero-cost case.

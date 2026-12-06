# Clean up src/orders.js

`src/orders.js` is hard to read, and the nightly report has become very slow for our largest customers (about 30,000 SKUs each). Please simplify it. `src/report-job.js` and the billing service depend on what these functions return, so their behavior must not change.

# BUG-212: SAVE10 takes 19% off instead of 10%

Cart subtotal is $50.00. Enter `SAVE10` and press Apply: the total shows
$40.50. It should be $45.00.

`npm test` passes, and QA can only reproduce it in the browser.

Run `npm start` and open http://127.0.0.1:4180/cart.

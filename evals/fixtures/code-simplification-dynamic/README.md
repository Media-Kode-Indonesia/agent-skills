# @acme/notify

Renders customer notifications and hands them to a transport. Published to the internal registry and used by checkout-service, support-portal and billing-worker.

```js
const { dispatch } = require('@acme/notify');
await dispatch({ type: 'order_shipped', customer, order, shippedAt }, transport);

const { formatAmount, dayLabel } = require('@acme/notify/formatters');
```

Event types are listed in `config/events.json`.

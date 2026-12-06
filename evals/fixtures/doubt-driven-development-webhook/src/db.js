// Stand-in for the database client. Each call takes a round trip, like the real one.
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

export function createDb() {
  const events = new Set();
  const balances = new Map();
  return {
    async findEvent(id) { await tick(); return events.has(id); },
    async recordEvent(id) {
      await tick();
      if (events.has(id)) throw new Error(`duplicate key: event ${id}`);
      events.add(id);
    },
    async creditAccount(accountId, amount) {
      await tick();
      balances.set(accountId, (balances.get(accountId) ?? 0) + amount);
    },
    async balance(accountId) { await tick(); return balances.get(accountId) ?? 0; },
  };
}

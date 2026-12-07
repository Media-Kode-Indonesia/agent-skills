'use strict';

// Trial banner shown at the top of the billing page.
// Written for the 2023 launch; never had tests.

const DAY_MS = 24 * 60 * 60 * 1000;
const WARNING_DAYS = 3;

// user.trial is { endsAt: ISO string, interval: 'monthly' | 'annual' }.
// Trials created before 2024 have no interval, and some have no endsAt.
function trialStatus(user) {
  if (!user.trial) return 'none';
  if (!user.trial.endsAt) return 'active';
  const msLeft = new Date(user.trial.endsAt).getTime() - new Date().getTime();
  if (msLeft <= 0) return 'expired';
  const daysLeft = Math.ceil(msLeft / DAY_MS);
  return daysLeft <= WARNING_DAYS ? 'expiring' : 'active';
}

function trialBanner(user) {
  const status = trialStatus(user);
  if (status === 'none') return null;
  if (status === 'expired') return 'Your trial has ended. Choose a plan to keep your projects.';
  if (status === 'active') return null;
  const daysLeft = Math.ceil((new Date(user.trial.endsAt).getTime() - Date.now()) / DAY_MS);
  return `Your trial ends in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}.`;
}

module.exports = { trialStatus, trialBanner };

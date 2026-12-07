'use strict';

// Sends through the transactional email provider. Tests replace `transport`.
let transport = async (message) => {
  throw new Error(`no email transport configured for ${message.to}`);
};

async function sendEmail(to, subject, body) {
  await transport({ to, subject, body });
}

function setTransport(fn) {
  transport = fn;
}

module.exports = { sendEmail, setTransport };

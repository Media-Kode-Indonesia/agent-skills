'use strict';

// In-memory contacts store; production swaps in the Postgres implementation
// with the same interface.
function createContactsStore() {
  const contacts = [];

  function insertContact(accountId, { name, email, company }) {
    const contact = { id: `c${contacts.length + 1}`, accountId, name, email, company: company || null };
    contacts.push(contact);
    return contact;
  }

  // Exact match: callers normalize case themselves.
  function findByEmail(accountId, email) {
    return contacts.find((c) => c.accountId === accountId && c.email === email) || null;
  }

  const listContacts = (accountId) => contacts.filter((c) => c.accountId === accountId);

  return { insertContact, findByEmail, listContacts };
}

module.exports = { createContactsStore };

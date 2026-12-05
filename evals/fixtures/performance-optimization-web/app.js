'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Promo banner injected after load, above the filters.
  setTimeout(() => {
    document.getElementById('banner').innerHTML = '<p class="promo">Spring sale: 30% off annual plans</p>';
  }, 1500);

  document.getElementById('filter').addEventListener('click', () => {
    const results = document.getElementById('results');
    for (let i = 0; i < 2000; i++) {
      const li = document.createElement('li');
      li.textContent = `Row ${i}`;
      results.appendChild(li);
      results.offsetHeight; // read layout after every write
    }
  });
});

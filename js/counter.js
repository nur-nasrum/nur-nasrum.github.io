export function initCounter() {
  const el = document.getElementById('visit-counter');
  if (!el) return;

  fetch('https://nur-nasrum.goatcounter.com/counter/TOTAL.json')
    .then((r) => r.json())
    .then((d) => {
      el.textContent = `— ${d.count_unique} visits`;
    })
    .catch(() => { });
}

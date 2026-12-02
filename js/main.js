import { initTheme } from './theme.js';
import { initNews } from './news.js';
import { initCounter } from './counter.js';
import { initProofViewer } from './proof-viewer.js';
import { initNav } from './nav.js';
import { initLowPower } from './aod.js';
import { initActivities } from './activities.js';
import { initJourney } from './journey.js';

initTheme();
initNews();
initCounter();
initProofViewer();
initNav();
initLowPower();
initActivities();
initJourney();

// Footer year follows the calendar
const year = document.getElementById('footer-year');
if (year) year.textContent = new Date().getFullYear();

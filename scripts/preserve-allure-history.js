// Copies allure-report/history into allure-results/history before `allure generate --clean`
// runs, so trend / history graphs survive across runs instead of being wiped every time.
const fs = require('fs');
const path = require('path');

const from = path.join(process.cwd(), 'allure-report', 'history');
const to = path.join(process.cwd(), 'allure-results', 'history');

if (fs.existsSync(from)) {
  fs.cpSync(from, to, { recursive: true });
  console.log('Allure history carried over from previous report.');
} else {
  console.log('No previous Allure history found - starting fresh.');
}

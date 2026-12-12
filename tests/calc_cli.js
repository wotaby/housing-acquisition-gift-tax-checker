const c = require('../calc.js');
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  const cases = JSON.parse(s);
  console.log(JSON.stringify(cases.map(p => c.calculate(p))));
});

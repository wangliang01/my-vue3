import utils from './utils.js';
const a = 1

utils.registerErrorHandler((error) => {
  console.error('Global error handler:', error);
});

utils.foo(() => {
  a = 2
  console.log('callback called', a);
});
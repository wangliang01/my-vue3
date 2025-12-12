import {h} from 'vue';

export default {
  render() {
    return h('div', {onClick: handler}, 'Hello, Vue 3!');
  }
};
function handler() {
  alert('Div clicked!');
}
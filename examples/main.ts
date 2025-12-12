import { effect, reactive } from "../packages/reactivity/src/index2";
const a = reactive({ value: 10 });
let b;

effect(() => {
  b = a.value + 10;
  console.log("b has been updated:", b);
});

a.value = 30; // This should trigger the effect and update 'b'
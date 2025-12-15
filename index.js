const data = { text: "Hello World" };
const bucket = new Set(); // 存储副作用函数的桶
let activeEffect;

function effect(fn) {
  activeEffect = fn;
  fn();
}

const obj = new Proxy(data, {
  get(target, key) {
    if (activeEffect) {
      bucket.add(activeEffect);
    }
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    bucket.forEach((fn) => fn());
    return true;
  },
});

function init() {
  effect(() => {
    console.log("effect run");
    document.body.innerText = obj.text;
  });

  setTimeout(() => {
    // obj.text = "Hello Vue3";
    obj.notExist = "Hello Vue3";
  }, 1000);
}

init();

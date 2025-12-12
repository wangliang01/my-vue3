const data = { text: "Hello World" };
const bucket = new Set(); // 存储副作用函数的桶

function effect() {
  // effect函数在执行时会读取obj.text
  document.body.innerText = obj.text;
}

const obj = new Proxy(data, {
  get(target, key) {
    bucket.add(effect);
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    bucket.forEach((fn) => fn());
    return true;
  },
});

function init() {
  effect();

  setTimeout(() => {
    obj.text = "Hello Vue3";
  }, 1000);
}

init()

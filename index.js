const data = { text: "Hello World" };
// const bucket = new Set(); // 存储副作用函数的桶
// 解决副作用函数即使是一个匿名函数，也能够被正确地收集到桶中，引入了activeEffect
// 为了解决不存在的key更新，也触发了副作用函数，引入了新的数据结构
// 对get，set函数中的逻辑进行封装到track, trigger函数中
const targetMap = new WeakMap();
let activeEffect;

function effect(fn) {
  activeEffect = fn;
  fn();
}

const obj = new Proxy(data, {
  get(target, key) {
    track(target, key);
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    trigger(target, key);
  },
});

// 我们将get拦截函数中把副作用收集到桶中的这部分逻辑，封装到一个track函数中，函数track也表达了追踪的含义
function track(target, key) {
  if (!activeEffect) return;
  let depsMap = targetMap.get(target);
  if (!depsMap) {
    targetMap.set(target, (depsMap = new Map()));
  }
  let deps = depsMap.get(key);
  if (!deps) {
    depsMap.set(key, (deps = new Set()));
  }

  deps.add(activeEffect);
}

// 我们将set拦截函数中触发更新的副作用函数的逻辑，也封装到一个trigger函数中
function trigger(target, key) {
  let depsMap = targetMap.get(target);
  if (!depsMap) return;
  let deps = depsMap.get(key);
  deps && deps.forEach((effect) => effect());
}

function init() {
  effect(() => {
    console.log("effect run");
    document.body.innerText = obj.text;
  });

  setTimeout(() => {
    obj.text = "Hello Vue3";
    obj.notExist = "Hello Vue3";
  }, 1000);
}

init();

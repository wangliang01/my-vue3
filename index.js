const data = { text: "Hello World" };
// const bucket = new Set(); // 存储副作用函数的桶
// 解决副作用函数即使是一个匿名函数，也能够被正确地收集到桶中，引入了activeEffect
// 为了解决不存在的key更新，也触发了副作用函数，引入了新的数据结构
const targetMap = new WeakMap();
let activeEffect;

function effect(fn) {
  activeEffect = fn;
  fn();
}

const obj = new Proxy(data, {
  get(target, key) {
    if (activeEffect) {
      // bucket.add(activeEffect);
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
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    // bucket.forEach((fn) => fn());
    let depsMap = targetMap.get(target);
    if (!depsMap) {
      return 
    }
    let deps = depsMap.get(key);
    if (!deps) {
     return
    }
    deps && deps.forEach((effect) => effect());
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

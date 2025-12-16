const data = { ok: true, text: "Hello World" };
// const bucket = new Set(); // 存储副作用函数的桶
// 1. 解决副作用函数即使是一个匿名函数，也能够被正确地收集到桶中，引入了activeEffect
// 2. 为了解决不存在的key更新，也触发了副作用函数，引入了新的数据结构
// 3. 对get，set函数中的逻辑进行封装到track, trigger函数中
// 4. 分支切换与cleanup
const targetMap = new WeakMap();
let activeEffect;

function effect(fn) {
  const effectFn = () => {
    // 调用cleanup函数完成清除工作
    cleanup(effectFn);
    activeEffect = effectFn;
    fn();
  };
  // activeEffect.deps用来存储所有与该副作用相关的依赖集合
  effectFn.deps = [];
  effectFn();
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

  // deps就是一个与当前作用函数存在联系的依赖集合
  activeEffect.deps.push(deps);

  console.log(targetMap);
}

// 我们将set拦截函数中触发更新的副作用函数的逻辑，也封装到一个trigger函数中
function trigger(target, key) {
  let depsMap = targetMap.get(target);
  if (!depsMap) return;
  let deps = new SetdepsMap.get(key);
  // deps && deps.forEach((effect) => effect());

  const effectsToRun = new Set(deps)
  effectsToRun.forEach(effectFn => effectFn())
}

function cleanup(effectFn) {
  // 遍历effectFn.deps数组
  console.log("cleanup:", effectFn.deps);
  for (let i = 0; i < effectFn.deps.length; i++) {
    const deps = effectFn.deps[i]
    deps.delete(effectFn)
  }
  // 最后需要重置effectFn.deps数组
  effectFn.deps.length = 0
}

function init() {
  effect(() => {
    console.log("effect run");
    document.body.innerText = obj.ok ? obj.text : "not";
  });

  setTimeout(() => {
    // obj.text = "Hello Vue3";
    // obj.notExist = "Hello Vue3";
    obj.ok = false;
  }, 1000);

  setTimeout(() => {
    obj.text = "Hello Vue3";
  }, 3000);
}

init();

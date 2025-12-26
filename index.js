/**
 * 1. 响应式数据与副作用函数
 *    - 什么是副作用函数: 直接或者间接影响其他函数的执行的函数
 *    - 什么是响应式数据：数据发生变化，能自动执行副作用的数据，称作响应式数据
 * 2. 响应式数据的基本实现
 * 3. 设计一个完善的响应系统
 *    - 硬编码了副函数的名字(effect)（activeEffect）
 *    - 如果在副作用函数中读取不存在属性(或者任意属性)时，都会触发副作用函数的执行(重新设计副作用的数据结构WeakMap -> Map -> Set)
 *    - 对代码进行封装， 将追踪依赖的代码封装成track函数， 将触发更新的代码封装成trigger函数
 * 4. 分支切换与cleanup
 *    - 什么是分支切换： 在副作用中存在条件判断（三元表达式， if)，根据判断条件（判断条件是一个响应式数据）会执行不同的分支代码，判断条件发生变化，代码执行的分支也会跟着变化，这就是所谓的分支切换
 *    - 分支切换可能会遗留副作用函数
 *    - cleanup函数
 *    - 产生无限循环的问题，怎么解决
 * 5. 嵌套的effect与effect栈
 *    - effect(() => {
 *        ...
 *        effect(() => {...})
 *      })
 *      Vue中的渲染函数，就是一个嵌套的effect函数
 * 6. 避免无限递归循环
 * 7. 调度执行
 * 8. 计算属性computed与lazy
 * 9. watch的实现原理
 * 10. 立即执行的watch与回调执行时机
 * 11. 过期的副作用
 */

const data = { ok: true, text: "Hello World", foo: 1, bar: 2 };

// effect这是一个副作用函数，会影响DOM操作
function effect(fn, options = {}) {
  // console.log("执行了副作用函数")
  // document.body.innerHTML = obj.text;
  // activeEffect = fn;
  // fn();
  // activeEffect = null;
  const effectFn = () => {
    activeEffect = effectFn;
    effectStack.push(effectFn);
    cleanup(effectFn);
    const res = fn();
    effectStack.pop();
    activeEffect = effectStack[effectStack.length - 1];

    return res;
  };

  // 设置effectFn的依赖
  effectFn.deps = [];

  effectFn.options = options;

  if (!options.lazy) {
    effectFn();
  }

  return effectFn;
}

function cleanup(effectFn) {
  for (let i = 0; i < effectFn.deps.length; i++) {
    const deps = effectFn.deps[i];
    deps.delete(effectFn);
  }

  effectFn.deps.length = 0;
}

// 定义一个桶，用来收集副作用函数
// const bucket = new Set();
let activeEffect;
let targetMap = new WeakMap();
const effectStack = [];

// 收集依赖
function track(target, key) {
  if (!activeEffect) return;
  let depsMap = targetMap.get(target);
  if (!depsMap) {
    // targetMap.set(target, (depsMap = new Map()));
    targetMap.set(target, (depsMap = new Map()))
  }
  let deps = depsMap.get(key);
  if (!deps) {
    depsMap.set(key, (deps = new Set()));
  }
  deps.add(activeEffect);
  activeEffect.deps.push(deps);
}

// 触发更新
function trigger(target, key) {
  let depsMap = targetMap.get(target);
  if (!depsMap) return;
  let effects = depsMap.get(key);
  const effectToRun = new Set();
  effects &&
    effects.forEach((effectFn) => {
      // 如果trigger触发执行的副作用函数与当前正在执行的副作用函数相同，则不触发执行
      if (effectFn !== activeEffect) {
        effectToRun.add(effectFn);
      }
    });
  effectToRun.forEach((effectFn) => {
    if (effectFn.options.scheduler) {
      effectFn.options.scheduler(effectFn);
    } else {
      effectFn();
    }
  });
}

function computed(getter) {
  let value;
  let dirty = true;
  const effectFn = effect(getter, {
    lazy: true,
    scheduler() {
      if (!dirty) {
        dirty = true;
        trigger(obj, "value");
      }
    },
  });

  const obj = {
    get value() {
      if (dirty) {
        value = effectFn();
        dirty = false;
      }
      track(obj, "value");
      return value;
    },
  };

  return obj;
}

function watch(source, cb, options = {}) {
  let getter;
  if (typeof source === "function") {
    getter = source;
  } else {
    getter = () => traverse(source);
  }

  let newValue, oldValue;

  let cleanup;

  const onInvalidate = (fn) => {
    cleanup = fn;
  };

  const job = () => {
    newValue = effectFn();
    if (cleanup) {
      cleanup();
    }
    cb(newValue, oldValue, onInvalidate);
    oldValue = newValue;
  };
  const effectFn = effect(() => getter(), {
    lazy: true,
    scheduler() {
      if (options.flush === "post") {
        const p = Promise.resolve();
        p.then(job);
      } else {
        job();
      }
    },
  });

  if (options.immediate) {
    job();
  } else {
    oldValue = effectFn();
  }
}

function traverse(value, seen = new Set()) {
  if (typeof value !== "object" || value == null || seen.has(value)) return;
  seen.add(value);
  for (const k in value) {
    traverse(value[k], seen);
  }

  return value;
}

// 响应式数据
const obj = new Proxy(data, {
  get(target, key) {
    // bucket.add(effect)
    // if (activeEffect) {
    //   bucket.add(activeEffect);
    // }
    track(target, key);
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    // bucket.forEach((fn) => fn());
    trigger(target, key);
    return true;
  },
});

const jobQueue = new Set();
let p = Promise.resolve();

let isFlushing = false;

function flushJob() {
  if (isFlushing) return;
  isFlushing = true;
  p.then(() => {
    jobQueue.forEach((job) => job());
  }).finally(() => {
    isFlushing = false;
  });
}

function init() {
  // effect(
  //   () => {
  //     console.log("执行了副作用函数", obj.foo);
  //     document.body.innerHTML = obj.ok ? obj.text : "not";
  //   },
  //   {
  //     scheduler(effectFn) {
  //       // console.log("调度执行")
  //       // Promise.resolve().then(effectFn)
  //       jobQueue.add(effectFn);
  //       flushJob();
  //     },
  //   }
  // );

  // obj.foo++;
  // obj.foo++;

  // const x = computed(() => {
  //   console.log("computed 中...");
  //   return obj.foo + obj.bar;
  // });

  // effect(() => {
  //   console.log("x", x.value);
  // });

  // obj.foo++;
  let finalData;

  watch(
    obj,
    async (newValue, oldValue, onInvalidate) => {
      let expired = false;

      onInvalidate(() => {
        expired = true;
      });

      const res = await myFetch("/apth/to/request");

      if (!expired) {
        finalData = res;
      }

      console.log("finalData", finalData);
    },
    {}
  );

  obj.foo++;

  setTimeout(() => {
    obj.foo++;
  }, 100);
}

function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

function myFetch(path) {
  return new Promise((resolve) => {
    const timeout = random(2000, 10000);
    console.log(timeout);
    setTimeout(() => {
      resolve(
        {
          success: true,
          data: obj.foo,
          code: 200,
          path,
        },
        timeout
      );
    });
  });
}

init();

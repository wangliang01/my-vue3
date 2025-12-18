// const data = { ok: true, text: "Hello World" };
const data = { foo: 1, bar: 2 };
// const bucket = new Set(); // 存储副作用函数的桶
// 1. 解决副作用函数即使是一个匿名函数，也能够被正确地收集到桶中，引入了activeEffect
// 2. 为了解决不存在的key更新，也触发了副作用函数，引入了新的数据结构
// 3. 对get，set函数中的逻辑进行封装到track, trigger函数中
// 4. 分支切换与cleanup
// 5. 嵌套的effect与effect栈
// 6. 避免无那递归循环
// 7. 调度执行
// 8. computed与lazy
// 9. watch的实现原理
const targetMap = new WeakMap();
let activeEffect;
const effectStack = [];

// 定义两个全局变量
let temp1, temp2;

/**
 * effect(function effectFn1() {
 *  effect(function effectFn2() {
 *    ...
 *  })
 * })
 *
 *  Vuejs的渲染函数就是在一个effect中执行的
 *
 *  Foo组件
 *  const Foo = {
 *    render() {
 *      return ...
 *    }
 *  }
 *
 * effect(() => {
 *  Foo.render()
 * })
 *
 *
 * 当组件发生嵌套，例如Foo组件渲染了Bar组件
 * Bar组件
 * const Bar = {
 *   render() {
 *      ...
 *   }
 * }
 *
 * const Foo = {
 *  render() {
 *    return <Bar/> jsx语法
 *  }
 * }
 *
 * 此时就生了effect嵌套，它相当于
 * effect(() => {
 *  Foo.render()
 *  effect(() => {
 *    Bar.render()
 *  })
 * })
 */

function effect(fn, options = {}) {
  const effectFn = () => {
    // 调用cleanup函数完成清除工作
    cleanup(effectFn);
    activeEffect = effectFn;
    effectStack.push(effectFn);
    const res = fn();
    effectStack.pop();
    activeEffect = effectStack[effectStack.length - 1];
    return res;
  };
  effectFn.options = options;
  // activeEffect.deps用来存储所有与该副作用相关的依赖集合
  effectFn.deps = [];
  if (!options.lazy) {
    effectFn();
  }

  return effectFn;
}

function computed(getter) {
  // value用来缓存上一次计算的值
  let value;
  // dirty标志，用来标识是否需要重新计算值，为true则意味着脏，需要计算
  let dirty = true;
  // 把getter作为副作用函数，创建一个lazy的effect
  const effectFn = effect(getter, {
    lazy: true,
    // 添加调度器，在调度器中将dirty重置为true
    scheduler() {
      dirty = true;
      // 当计算属性依赖响应式数据变化时，手动调用trigger函数触发响应式
      trigger(obj, "value");
    },
  });

  const obj = {
    // 当读取value时才执行effectFn
    get value() {
      if (dirty) {
        console.log("重新计算");
        value = effectFn();
        dirty = false;
      }
      // 当读取value时，手动调用track函数进行追踪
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

  function onInvalidate(fn) {
    cleanup = fn;
  }

  const job = () => {
    newValue = effectFn();
    if (cleanup) {
      cleanup()
    }
    cb(newValue, oldValue, onInvalidate);
    oldValue = newValue;
  };
  const effectFn = effect(
    // 触发读取操作，从而建立联系
    // () => source.foo, // 这里是硬编码
    () => getter(),
    {
      lazy: true,
      scheduler: () => {
        if (options.flush === "post") {
          const p = Promise.resolve();
          p.then(job);
        } else {
          job();
        }
      },
    }
  );

  if (options.immediate) {
    job();
  } else {
    oldValue = effectFn();
  }
}

function traverse(value, seen = new Set()) {
  // 如果要读取的数据是原始数据，或者已经读取过了，那什么也不要做
  if (!typeof value !== "object" || value === null || seen.has(value)) return;
  // 将数据添加到seen中，代表已经遍历读取过了，避免循环引用引起的死循环
  seen.add(value);
  for (const k in value) {
    if (Object.hasOwn(value, key)) {
      traverse(value[key], seen);
    }
  }

  return value;
}

const obj = new Proxy(data, {
  get(target, key) {
    track(target, key);
    return Reflect.get(target, key);
  },
  set(target, key, value) {
    Reflect.set(target, key, value);
    trigger(target, key);
    return true;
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
}

// 我们将set拦截函数中触发更新的副作用函数的逻辑，也封装到一个trigger函数中
function trigger(target, key) {
  let depsMap = targetMap.get(target);
  if (!depsMap) return;
  let effects = depsMap.get(key);
  const effectsToRun = new Set(effects);

  effects &&
    effects.forEach((effectFn) => {
      if (effectFn !== activeEffect) {
        effectsToRun.add(effectFn);
      }
    });

  effectsToRun.forEach((effectFn) => {
    if (effectFn.options.scheduler) {
      effectFn.options.scheduler(effectFn);
    } else {
      effectFn();
    }
  });
}

function cleanup(effectFn) {
  // 遍历effectFn.deps数组
  for (let i = 0; i < effectFn.deps.length; i++) {
    const deps = effectFn.deps[i];
    deps.delete(effectFn);
  }
  // 最后需要重置effectFn.deps数组
  effectFn.deps.length = 0;
}

function init() {
  // const jobQueue = new Set();
  // const p = Promise.resolve();

  // let isFlushing = false;

  // function flushJob() {
  //   if (isFlushing) return;
  //   isFlushing = true;
  //   p.then(() => {
  //     jobQueue.forEach((job) => job());
  //   }).finally(() => {
  //     isFlushing = false;
  //   });
  // }

  // const effectFn = effect(() => obj.foo + obj.bar, {
  // scheduler(fn) {
  // setTimeout(fn);
  // jobQueue.add(fn);
  // flushJob();
  // },
  // lazy: true,
  // });

  // const value = effectFn();

  // const sumRes = computed(() => obj.foo + obj.bar);

  // effect(() => {
  //   console.log(sumRes.value);
  // });

  // obj.foo++;

  watch(
    () => obj.foo,
    (newValue, oldValue) => {
      console.log("数据变化了", newValue, oldValue);
    }
  );

  obj.foo++;
}

init();

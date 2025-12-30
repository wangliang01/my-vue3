/**
 * 第5章 非原始值的响应式方案
 * 1. 理解Proxy和Reflect
 * Reflect.get 接收第三个参数receiver, 你可以理解它为函数调用过程中的this
 */
// const obj = { foo: 1 };

// const p = new Proxy(obj, {
//   get() {
//     // ...
//   },
//   set() {
//     // ...
//   },
// });

// const fn = (name) => {
//   console.log("我是: ", name);
// };

// // fn()

// // 因为函数也是对象，我们也可以通过Proxy来进行拦截
// const p2 = new Proxy(fn, {
//   apply(target, thisArgs, argsArray) {
//     target.apply(thisArgs, argsArray);
//   },
// });

// p2("hcy");

// Proxy只能拦截对一个对象的基本操作。什么是非基本操作呢，其实调用对象下方法就是典型的非基本操作，我们叫它复合操作
// obj.fn()
// 调用一个对象下的方法，是由两个基本语义组成的。第一个基本语义是get, 即先通过get操作得到obj.fn属性。第二个基本语义是函数调用，即通过get得到
// obj.fn的值后再调用它，也就是我们上面说的apply。理解Proxy只能够代理对象的基本语义很重要，后续我们讲解如何实现对数组Map， Set等数据类型的代理时，都利用了Proxy的这个特点。

// 理解了Proxy, 我们再来讨论Reflect, Reflect是一个全局对象，其下有许多方法
// Reflect.get()
// Reflect.set()
// Reflect.apply()

// Reflect还接收第三个参数receiver, 你可以把它理解为函数调用过程中的this

// const obj = {
//   _value: 1,
//   get foo() {
//     return this._value;
//   },
// };
// console.log(Reflect.get(obj, "foo", { _value: 2 })); // ？ 这里与书中所述不一致，书中说输出为2，实际为1

// 什么时候receiver会起作用并输出2？

// target对象必须包含一个getter，并且getter在执行时会利用this来获取receiver中的属性

// 上节代码
let activeEffect;
let targetMap = new WeakMap();
let effectStack = [];

function effect(fn, options = {}) {
  const effectFn = () => {
    activeEffect = effectFn;
    effectStack.push(effectFn);
    cleanup(effectFn);
    const res = fn();

    effectStack.pop();
    activeEffect = effectStack[effectStack.length - 1];
    return res;
  };

  effectFn.deps = [];
  effectFn.options = options;

  if (options.immediate) {
    effectFn();
  }

  return effectFn;
}

function cleanup(effectFn) {
  for (let i = 0; i < effectFn.deps.length; i++) {
    const deps = effectFn.deps[i];
    if (deps.has(effectFn)) {
      deps.delete(effectFn);
    }
  }
  effectFn.deps.length = 0;
}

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

  activeEffect.deps.push(deps);
}

function trigger(target, key, type) {
  let depsMap = targetMap.get(target);
  if (!depsMap) return;
  let effects = depsMap.get(key);

  const effectsToRun = new Set();

  effects &&
    effects.forEach((effectFn) => {
      if (effectFn !== activeEffect) {
        effectsToRun.add(effectFn);
      }
    });
  if (type === "ADD" || type === "DELETE") {
    // 取得与ITERATE_KEY相关联的副作用函数
    const iterateEffects = depsMap.get(ITERATE_KEY);
    iterateEffects &&
      iterateEffects.forEach((effectFn) => {
        if (effectFn !== activeEffect) {
          effectsToRun.add(effectFn);
        }
      });
  }

  effectsToRun.forEach((effectFn) => {
    // 2. 调度函数名字
    if (effectFn.options.scheduler) {
      effectFn.options.scheduler(effectFn);
    } else {
      effectFn();
    }
  });
}

// const obj = {
//   foo: 1,
//   get bar() {
//     return this.foo;
//   },
// };

// const p = new Proxy(obj, {
//   get(target, key, receiver) {
//     track(target, key);
//     // return target[key]
//     return Reflect.get(target, key, receiver)
//   },
//   set(target, key, value) {
//     target[key] = value
//     trigger(target, key);
//     return true;
//   },
// });

// (function () {

//   const effectFn = effect(() => {
//     console.log(p.bar);
//   });

//   effectFn()

//  setTimeout(() => {
//   p.foo++
//  }, 1000)
// })();

// 常规对象和异质对象
// ECMAScript规范中使用[[xxx]]来表示内部方法或者内部槽

// 对于表5-1列出的内部方法，必须使用ECMA规范10.1.x节给出的定义实现
// [[GetPrototypeof]], [[SetPrototypeof]], [[isExtensible]], [[PerventExtensions]], [GetOwnProperty]]
// [[DefineOwnProperty]], [[HasProperty]], [[Get]], [[Set]], [[Delete]], [[OwnPropertyKeys]]

// 对于内部方法[[Call]],必须使用ECMA 10.2.1节给出的定义实现
// 对于内部方法[[Construct]]， 必须使用ECMA规范10.2.2给出的定义实现

// 如何区分一个对象是普通对象还是函数呢？
// 通过内部方法和内部槽来区分， 函数对象会部署内部方法[[Call]]

// 响应式系统应该拦截一切读取操作，以便当数据变化时，能够正确地触发响应。下面列出了对一个对象的所有可能的读取操作：
// 访问属性： obj.foo
// 判断对象或原型上是否存在给定的key: key in obj
// 使用for...in循环遍历对象： for (const key in obj) {}

// const obj = { foo: 1 };
const ITERATE_KEY = Symbol();

// const p = new Proxy(obj, {
//   // 访问属性: obj.foo
//   get(target, key, receiver) {
//     track(target, key);
//     return Reflect.get(target, key, receiver);
//   },
//   // 属性判断: ｆoo in obj
//   has(target, key) {
//     track(target, key);
//     return Reflect.has(target, key);
//   },
//   // for in 循环属性 for (const key in obj) {}
//   ownKeys(target) {
//     track(target, ITERATE_KEY);
//     return Reflect.ownKeys(target);
//   },
//   set(target, key, newValue, receiver) {
//     // 如果属性不存在，则说明是在添加新属性，否则是设置已有属性
//     const type = Reflect.has(target, key) ? "SET" : "ADD";

//     // 设置属性值
//     const res = Reflect.set(target, key, newValue, receiver);

//     // 将type作为第三个参数传递给trigger函数
//     trigger(target, key, type);

//     return res;
//   },
//   defineProperty(target, key) {
//     // 检查被操作的属性是否是对象自己的属性
//     const hadKey = Object.prototype.hasOwnProperty.call(target, key);
//     // 使用Reflect.deleteProperty完成属性的删除
//     const res = Reflect.defineProperty(target, key);

//     if (res && hadKey) {
//       // 只有当被删除的属性是对象自己的属性并且成功删除时，才触发更新
//       trigger(target, key, "DELETE");
//     }

//     return res;
//   },
// });

// function* EnumrateObjectProperties(obj) {
//   const visited = new Set();
//   for (const key of Reflect.ownKeys(obj)) {
//     if (typeof key === "symbol") continue;
//     const desc = Reflect.getOwnPropertyDescriptor(obj, key);
//     if (desc) {
//       visited.add(key);
//       if (desc.enumerable) yield key;
//     }
//   }

//   const proto = Reflect.getPrototypeOf(obj);
//   if (proto === null) return;
//   for (const protopKey of EnumrateObjectProperties(proto)) {
//     if (visitid.propKey) {
//       if (!visited.has(protoKey)) yield protopKey;
//     }
//   }
// }

/**
 * 5.4 合理地触发响应
 * 我们在上一节通过引入type, 对ADD, SET, DELETE作了区分，就是为了合理的触发响应
 *
 * 但这还不够，我们还有许多工作要做
 * 第一个问题，即当值没有发生变化时，应该不需要触发响应才对
 */

// const obj = { foo: 1 };
// const ITERATE_KEY = Symbol();

// const p = new Proxy(obj, {
//   // 访问属性: obj.foo
//   get(target, key, receiver) {
//     track(target, key);
//     return Reflect.get(target, key, receiver);
//   },
//   // 属性判断: ｆoo in obj
//   has(target, key) {
//     track(target, key);
//     return Reflect.has(target, key);
//   },
//   // for in 循环属性 for (const key in obj) {}
//   ownKeys(target) {
//     track(target, ITERATE_KEY);
//     return Reflect.ownKeys(target);
//   },
//   set(target, key, newValue, receiver) {
//     // 如果属性不存在，则说明是在添加新属性，否则是设置已有属性
//     const type = Reflect.has(target, key) ? "SET" : "ADD";
//     console.log(target, key, type, newValue, target[key])
//     const oldValue = target[key]
//     // 设置属性值
//     const res = Reflect.set(target, key, newValue, receiver);

//     // 比较新值与旧值，只要当不全等的时候才触发响应, 然而，仅仅进行全等比较是有缺陷的，这体现在对NaN的处理上，我们知道NaN与NaN进行全等比较总会得到false， 所以条件得再加一条，并且都不是NaN的时候才触发响应
//     if (oldValue !== newValue && (oldValue === oldValue || newValue === newValue)) {
//       trigger(target, key, type);
//     }

//     return res;
//   },
//   defineProperty(target, key) {
//     // 检查被操作的属性是否是对象自己的属性
//     const hadKey = Object.prototype.hasOwnProperty.call(target, key);
//     // 使用Reflect.deleteProperty完成属性的删除
//     const res = Reflect.deleteProperty(target, key)
//     if (res && hadKey) {
//       // 只有当被删除的属性是对象自己的属性并且成功删除时，才触发更新
//       trigger(target, key, "DELETE");
//     }

//     return res;
//   },
// });

// // 设置p.foo的值，但值没有变化
// p.foo = 1

// 仅仅处理NaN的问题还不够，接下来，我们讨论一种从原型上继承属性的情况，为了后续讲解方便，我们需要封装一个reactive函数，该函数接收一个对象作为参数，并返回其创建的响应式数据
function reactive(obj) {
  return new Proxy(obj, {
    // 访问属性: obj.foo
    get(target, key, receiver) {
      if (key === "raw") {
        return target;
      }
      track(target, key);
      console.log("[[Get]]", target, key);
      const res = Reflect.get(target, key, receiver);

      if (typeof res === "object" && res !== null) {
        return reactive(res);
      }
      return res;
    },
    // 属性判断: ｆoo in obj
    has(target, key) {
      track(target, key);
      return Reflect.has(target, key);
    },
    // for in 循环属性 for (const key in obj) {}
    ownKeys(target) {
      track(target, ITERATE_KEY);
      return Reflect.ownKeys(target);
    },
    set(target, key, newValue, receiver) {
      // 如果属性不存在，则说明是在添加新属性，否则是设置已有属性
      const type = Reflect.has(target, key) ? "SET" : "ADD";
      const oldValue = target[key];
      // 设置属性值
      const res = Reflect.set(target, key, newValue, receiver);

      console.log("[[Set]]: ", target, key, newValue, oldValue);
      // target === receiver.raw说明receiver就是target的代理对象
      if (target === receiver.raw) {
        // 比较新值与旧值，只要当不全等的时候才触发响应, 然而，仅仅进行全等比较是有缺陷的，这体现在对NaN的处理上，我们知道NaN与NaN进行全等比较总会得到false， 所以条件得再加一条，并且都不是NaN的时候才触发响应
        if (
          oldValue !== newValue &&
          (oldValue === oldValue || newValue === newValue)
        ) {
          trigger(target, key, type);
        }
      }

      return res;
    },
    deleteProperty(target, key) {
      // 检查被操作的属性是否是对象自己的属性
      const hadKey = Object.prototype.hasOwnProperty.call(target, key);
      // 使用Reflect.deleteProperty完成属性的删除
      const res = Reflect.deleteProperty(target, key);
      if (res && hadKey) {
        // 只有当被删除的属性是对象自己的属性并且成功删除时，才触发更新
        trigger(target, key, "DELETE");
      }

      return res;
    },
    setPrototypeOf(target, v) {
      const res = Reflect.setPrototypeOf(target, v);
      trigger(target, "__proto__");
      return res;
    },
  });
}

// 可以看到, reactive函数只是对Proxy进行了一层封装。接下来，我们基于reactive创建一个例子
// const obj = {};
// const proto = { bar: 1 };

// const child = reactive(obj);
// const parent = reactive(proto);

// // 设置原型
// Object.setPrototypeOf(child, parent);

// effect(
//   () => {
//     console.log(child.bar);
//   },
//   { immediate: true }
// );

// child.bar = 2

/**
 * 如果对象自身不存在该属性，那么会获取对象的原型，并调用原型的[[Get]]方法得到最终的结果。
 *
 * 当读取child.bar属性值时，由于child代理的对象obj没有bar属性，因此会获取对象obj的原型
 * child的set拦截函数
 * set(target, key, value, receiver) {
 *    target是原始对象obj
 *    receiver是代理对象child
 * }
 *
 *
 *
 * parent的set拦截函数
 * set(target, key, value, receiver) {
 *     target是原始对象proto
 *     recevier是child
 * }
 */

/**
 * 5.5 浅响应与深响应
 */

const obj = reactive({ foo: { bar: 1 } });

effect(
  () => {
    console.log(obj.foo.bar);
  },
  { immediate: true }
);

// 修改obj.foo.bar的值，并不能触发响应
obj.foo.bar = 2;

function createReactive(obj, isShllow = false, isReadonly = false) {
  return new Proxy(obj, {
    get(target, key, receiver) {
      if (key === "raw") {
        return target;
      }

      if (!isReadonly) {
        track(target, key)
      }

      const res = Reflect.get(target, key, receiver);

      if (isShllow) {
        return res;
      }

      if (typeof res === "object" && res !== null) {
        return isReadonly ? createReactive(res, false, true) : createReactive(res);
      }

      return res;
    },
    set(target, key, value, receiver) {
      // 如果是只读的，则打印警告信息并返回
      if (isReadonly) {
        console.warn(`属性${key}是只读的`);
        return true;
      }

      // 如果属性不存在，则说明是在添加新属性，否则是设置已有属性
      const type = Reflect.has(target, key) ? "SET" : "ADD";
      const oldValue = target[key];
      // 设置属性值
      const res = Reflect.set(target, key, newValue, receiver);

      console.log("[[Set]]: ", target, key, newValue, oldValue);
      // target === receiver.raw说明receiver就是target的代理对象
      if (target === receiver.raw) {
        // 比较新值与旧值，只要当不全等的时候才触发响应, 然而，仅仅进行全等比较是有缺陷的，这体现在对NaN的处理上，我们知道NaN与NaN进行全等比较总会得到false， 所以条件得再加一条，并且都不是NaN的时候才触发响应
        if (
          oldValue !== newValue &&
          (oldValue === oldValue || newValue === newValue)
        ) {
          trigger(target, key, type);
        }
      }

      return res;
    },
    deleteProperty(target, key) {
      if (isReadonly) {
        console.warn(`属性${key}是只读的`);
        return true;
      }
      // 检查被操作的属性是否是对象自己的属性
      const hadKey = Object.prototype.hasOwnProperty.call(target, key);
      // 使用Reflect.deleteProperty完成属性的删除
      const res = Reflect.deleteProperty(target, key);
      if (res && hadKey) {
        // 只有当被删除的属性是对象自己的属性并且成功删除时，才触发更新
        trigger(target, key, "DELETE");
      }

      return res;
    },
    // ...省略其他拦截函数
  });
}

function creative(obj) {
  return createReactive(obj);
}

function shallowReactive(obj) {
  return createReactive(obj, true);
}

function readonly(obj) {
  return createReactive(obj, false, true)
}

function shallowReadonly(obj) {
  return createReactive(obj, true, true)
}

/**
 * 只读与浅只读
 */

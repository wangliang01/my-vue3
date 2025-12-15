// 我们这里解释一下为什么要使用WeakMap
// 因为WeakMap对key是弱引用，不影响垃圾回收器的工作，一旦key被垃圾回收器回收，那么对应的键和值就访问不到了，所以WeakMap经常用于存储那些只有当key所引用的对象存在时才有价值的信息

const map = new Map();
const weakMap = new WeakMap();
(function () {
  const foo = { foo: 1 };
  const bar = { bar: 2 };

  map.set(foo, 1);
  weakMap.set(bar, 2);
})();



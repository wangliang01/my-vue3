let activeEffect = null;
let targetMap = new WeakMap();
export function effect(fn){
  activeEffect = fn;
  fn();
  activeEffect = null;
}

function track(target, key){
  if(!activeEffect) return;
  let depsMap = targetMap.get(target);
  if(!depsMap){
    depsMap = new Map();
    targetMap.set(target, depsMap);
  }
  let dep = depsMap.get(key);
  if(!dep){
    dep = new Set();
    depsMap.set(key, dep);
  }
  dep.add(activeEffect);
}

function trigger(target, key){
  let depsMap = targetMap.get(target);
  if(!depsMap) return;
  let dep = depsMap.get(key);
  if(dep){
    dep.forEach(effect => effect());
  }
}

export function reactive(raw){
  return new Proxy(raw, {
    get(target,key){
      // 依赖收集
      track(target, key);
      return Reflect.get(target,key);
    },
    set(target,key,value){
      let result = Reflect.set(target,key,value);
      trigger(target, key);
      return result;
    }
  });
}
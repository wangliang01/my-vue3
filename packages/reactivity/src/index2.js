let acctiveEffect = null;
let targetMap = new WeakMap();

export function effect(fn){
  acctiveEffect = fn;
  fn();
  acctiveEffect = null;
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
      // 触发更新
      trigger(target, key);
      return result;
    }
  });
}


function track(target, key){
  if(!acctiveEffect) return;
  let dep  = getDep(target, key);
  dep.add(acctiveEffect);
}

function trigger(target, key){
  let dep = getDep(target, key);
  dep.forEach(effect => effect());
}

function getDep(target, key){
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
  return dep;
}

class Dep {
  constructor(){
    this.effects = new Set();
  }
  depend(){
    if(acctiveEffect){
      this.effects.add(acctiveEffect);
    }
  }
  notify(){
    this.effects.forEach(effect => effect());
  }
}
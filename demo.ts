// function foo(val: any) {
//   return val
// }

// const res = foo("bar")
// console.log(res)


function foo<T extends any>(val: T): T {
  return val
}

const res = foo<string>("bar")
console.log(res)
const MyComponent = () => {
  return {
    tag: 'div',
    props: {
      onClick: () => alert('Hello World')
    },
    children: 'Click Me!'
  }
}


// 组件的返回值也是虚拟DOM， 它代表组件要渲染的内容

const vnode = {
  tag: MyComponent
}


function renderer(vnode, container) {
  if (typeof vnode.tag === 'string') {
   // 如果是标签元素
   mountElement(vnode, container)
  } else if (typeof vnode.tag === 'function') {
    // 如果是组件
   mountComponent(vnode, container)
  }

}


function mountElement(vnode, container) {
  const el = document.createElement(vnode.tag)

  // 处理props
  for(const key in vnode.props) {
    if (key.startsWith('on')) {
      const eventName = key.slice(2).toLowerCase()
      el.addEventListener(eventName, vnode.props[key])
    } else {
      el.setAttribute(key, vnode.props[key])
    }
  }

  // 处理children
  if (typeof vnode.children === 'string') {
    el.appendChild(document.createTextNode(vnode.children))
  } else if (Array.isArray(vnode.children)) {
    vnode.children.forEach(child => mountElement(child, el))
  }

  container.appendChild(el)
}

function mountComponent(vnode, container) {
  const subTree = vnode.tag()
  renderer(subTree, container)
}

const app = document.querySelector('#app')

renderer(vnode, app)
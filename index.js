const vnode = {
  tag: "div",
  props: {
    onClick: () => alert("Div clicked!"),
  },
  children: "Click Me!",
};

function render(vnode, container) {
  // 处理tag: 创建元素， 将vnode.tag作为标签名来创建DOM元素
  const el = document.createElement(vnode.tag);
  // 处理props: 为元素添加属性和事件， 遍历vnode.props对象，如果属性名以'on'开头， 把字符on截取掉后再调用toLowerCase函数将事件名称小写化，得到合法的事件名称，再使用addEventListener将其作为事件处理函数绑定到元素上； 否则， 将其作为普通属性添加到元素上
  for (const key in vnode.props) {
    if (key.startsWith("on")) {
      // 事件处理： 以'on'开头的属性
      const event = key.slice(2).toLowerCase();
      el.addEventListener(event, vnode.props[key]);
    } else {
      // 普通属性
      el.setAttribute(key, vnode.props[key]);
    }
  }
  // 处理children: 如果children是字符串， 将其作为文本内容添加到元素中； 如果children是数组， 遍历数组， 递归调用render函数将每个子节点渲染并添加到当前元素中, 注意，此时我们要把刚刚创建的元素作为容器传递进去
  if (typeof vnode.children === "string") {
    // 文本节点
    el.appendChild(document.createTextNode(vnode.children));
  } else if (Array.isArray(vnode.children)) {
    // 子节点数组
    vnode.children.forEach((child) => {
      render(child, el);
    });
  }

  container.appendChild(el);
}

render(vnode, document.getElementById("app"));

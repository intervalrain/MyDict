export const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
};
export const button = (label, onclick, className = '') => Object.assign(el('button', className, label), { onclick });

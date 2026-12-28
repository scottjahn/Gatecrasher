/** Makes an element with a class, inside another. */
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  parent.append(element);
  return element;
}

export function makeButton(parent: HTMLElement, className: string, label: string, press: () => void): HTMLButtonElement {
  const button = make('button', className, parent);
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', press);
  return button;
}

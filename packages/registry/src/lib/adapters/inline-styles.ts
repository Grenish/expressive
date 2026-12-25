/** `paddingTop` → `padding-top`. Custom properties stay as they are. */
export const cssName = (property: string) =>
  property.startsWith("--") ? property : property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * Remember the inline styles an animation is about to overwrite. Returns a
 * function that puts them back, for engines that leave the final keyframe on
 * the element.
 */
export function keepStyles(element: Element, properties: string[]): () => void {
  const { style } = element as HTMLElement;
  const before = properties.map(cssName).map((name) => [name, style.getPropertyValue(name)] as const);
  return () => {
    for (const [name, value] of before) {
      if (value) style.setProperty(name, value);
      else style.removeProperty(name);
    }
  };
}

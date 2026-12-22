import { isValidElement, type ReactNode } from "react";

/** The props of the first element of this type in a rendered tree. */
export function propsOf(node: ReactNode, type: unknown): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = propsOf(child, type);
      if (found) return found;
    }
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  return node.type === type ? node.props : propsOf(node.props.children, type);
}

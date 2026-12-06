import { readFile } from 'node:fs/promises';
import {
  filter,
  isElementNode,
  isTextNode,
  parse,
  type TNode,
} from 'txml/txml';

export type XmlElement = TNode;

export async function readXml(file: string): Promise<(TNode | string)[]> {
  const text = await readFile(file, 'utf8');
  return parse(text, { decodeEntities: true });
}

export const elementsNamed = (
  nodes: (TNode | string)[],
  tagName: string,
): XmlElement[] => filter(nodes, (node) => node.tagName === tagName);

export const childElements = (
  element: XmlElement,
  tagName: string,
): XmlElement[] =>
  element.children
    .filter(isElementNode)
    .filter((child) => child.tagName === tagName);

export const childElement = (
  element: XmlElement,
  tagName: string,
): XmlElement | undefined => childElements(element, tagName).at(0);

export const hasChild = (element: XmlElement, tagName: string): boolean =>
  childElement(element, tagName) !== undefined;

export const textOf = (element: XmlElement): string =>
  element.children.filter(isTextNode).join('');

export function childText(element: XmlElement, tagName: string): string | null {
  const child = childElement(element, tagName);
  if (child === undefined) return null;
  return textOf(child);
}

export const attributeOf = (element: XmlElement, name: string): string | null =>
  element.attributes[name] ?? null;

export const numberAttribute = (element: XmlElement, name: string): number =>
  Number(attributeOf(element, name) ?? 0);

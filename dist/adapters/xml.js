import { readFile } from 'node:fs/promises';
import { filter, isElementNode, isTextNode, parse, } from 'txml/txml';
export async function readXml(file) {
    const text = await readFile(file, 'utf8');
    return parse(text, { decodeEntities: true });
}
export const elementsNamed = (nodes, tagName) => filter(nodes, (node) => node.tagName === tagName);
export const childElements = (element, tagName) => element.children
    .filter(isElementNode)
    .filter((child) => child.tagName === tagName);
export const childElement = (element, tagName) => childElements(element, tagName).at(0);
export const hasChild = (element, tagName) => childElement(element, tagName) !== undefined;
export const textOf = (element) => element.children.filter(isTextNode).join('');
export function childText(element, tagName) {
    const child = childElement(element, tagName);
    if (child === undefined)
        return null;
    return textOf(child);
}
export const attributeOf = (element, name) => element.attributes[name] ?? null;
export const numberAttribute = (element, name) => Number(attributeOf(element, name) ?? 0);

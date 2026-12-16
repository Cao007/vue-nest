export interface TreeSource {
  id: number;
  parentId: number;
  sort?: number;
  children?: unknown;
}

/**
 * 通用「扁平列表 -> 树」转换，按 sort 升序。
 * 找不到父节点的数据会被提升为根节点，避免脏数据导致整棵树丢失。
 * 注意：会原地写入每个节点的 children 字段，传入的对象会被修改。
 */
export function buildTree<T extends TreeSource>(items: T[], rootId = 0): T[] {
  const map = new Map<number, T>();
  items.forEach((item) => {
    item.children = [];
    map.set(item.id, item);
  });

  const roots: T[] = [];
  items.forEach((item) => {
    const parent = item.parentId !== rootId ? map.get(item.parentId) : undefined;
    if (parent) {
      (parent.children as T[]).push(item);
    } else {
      roots.push(item);
    }
  });

  const sortNodes = (nodes: T[]): void => {
    nodes.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    nodes.forEach((node) => sortNodes(node.children as T[]));
  };
  sortNodes(roots);

  return roots;
}

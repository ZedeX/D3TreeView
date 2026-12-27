import { HierarchyNode } from "d3";
import { TreeNode } from "../utils/treeData";

export interface Point {
    x: number;
    y: number;
}

export interface Item extends Point {
    node: HierarchyNode<TreeNode>;
}

export interface Link {
    source: Item;
    target: Item;
}

import * as d3 from "d3";
import { TreeRecord } from "../utils/treeData";
import { Item, Point } from "./treeTypes";

export function descendantIds(records: ReadonlyMap<string, TreeRecord>, ancestorId: string): Set<string> {
    const children = new Map<string, string[]>();
    for (const record of records.values()) {
        if (record.parentId !== undefined) {
            const siblings = children.get(record.parentId) ?? [];
            siblings.push(record.id);
            children.set(record.parentId, siblings);
        }
    }
    const result = new Set<string>();
    const pending = [ancestorId];
    while (pending.length > 0) {
        const id = pending.pop()!;
        if (!result.has(id)) {
            result.add(id);
            for (const childId of children.get(id) ?? []) {
                pending.push(childId);
            }
        }
    }
    return result;
}

export function findDropTarget(items: Item[], point: Point, excluded: ReadonlySet<string>, maxDistance: number): Item | undefined {
    let best: Item | undefined;
    let bestDistance = maxDistance;
    for (const candidate of items) {
        if (excluded.has(candidate.node.data.id)) {
            continue;
        }
        const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
        if (distance <= bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }
    return best;
}

interface DragOptions {
    items: Item[];
    recordMap: ReadonlyMap<string, TreeRecord>;
    contentNode: SVGGElement;
    nodeRadius: number;
    linkPath: (source: Point, target: Point) => string;
    createPath: () => SVGPathElement | null;
    highlight: (target?: Item) => void;
    hideTooltip: () => void;
    onReparent: (childId: string, parentId: string) => void;
}

export function createNodeDrag(options: DragOptions) {
    let tempPath: SVGPathElement | null = null;
    let source: Item | undefined;
    let excluded = new Set<string>();
    let highlighted: Item | undefined;

    const highlight = (target?: Item): void => {
        if (target !== highlighted) {
            highlighted = target;
            options.highlight(target);
        }
    };
    const targetAt = (event: MouseEvent | TouchEvent): Item | undefined => {
        const [x, y] = d3.pointer(event, options.contentNode);
        return findDropTarget(options.items, { x, y }, excluded, options.nodeRadius * 3);
    };

    return d3.drag<SVGGElement, Item>()
        .on("start", (_event, item) => {
            options.hideTooltip();
            source = item;
            excluded = descendantIds(options.recordMap, item.node.data.id);
            tempPath = options.createPath();
        })
        .on("drag", event => {
            if (!source || !tempPath) {
                return;
            }
            const [x, y] = d3.pointer(event.sourceEvent, options.contentNode);
            d3.select(tempPath).attr("d", options.linkPath(source, { x, y }));
            highlight(findDropTarget(options.items, { x, y }, excluded, options.nodeRadius * 3));
        })
        .on("end", event => {
            if (source) {
                const target = targetAt(event.sourceEvent);
                const childId = source.node.data.id;
                const currentParent = options.recordMap.get(childId)?.parentId;
                if (target && target.node.data.id !== currentParent) {
                    options.onReparent(childId, target.node.data.id);
                }
            }
            tempPath?.remove();
            tempPath = null;
            source = undefined;
            highlight(undefined);
        });
}

import { descendantIds, findDropTarget } from "./treeDrag";

jest.mock("d3", () => {
    const path = require("path");
    return jest.requireActual(path.join(path.dirname(path.dirname(require.resolve("d3"))), "dist", "d3.min.js"));
});

it("excludes the dragged node and all descendants, including hidden nodes and cycles", () => {
    const records = new Map([
        ["root", { id: "root", parentId: "leaf" }],
        ["child", { id: "child", parentId: "root" }],
        ["leaf", { id: "leaf", parentId: "child" }],
        ["other", { id: "other" }]
    ]);

    expect(descendantIds(records, "root")).toEqual(new Set(["root", "child", "leaf"]));
});

it("finds the nearest eligible drop target and preserves tie ordering", () => {
    const item = (id, x, y) => ({ node: { data: { id } }, x, y });
    const items = [item("self", 0, 0), item("child", 1, 0), item("left", -3, 0), item("right", 3, 0)];
    const excluded = new Set(["self", "child"]);

    expect(findDropTarget(items, { x: 0, y: 0 }, excluded, 3)).toBe(items[3]);
    expect(findDropTarget(items, { x: 0, y: 0 }, excluded, 2)).toBeUndefined();
    expect(findDropTarget(items, { x: -2, y: 0 }, excluded, 3)).toBe(items[2]);
});

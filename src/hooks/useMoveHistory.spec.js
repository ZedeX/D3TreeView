import { act, renderHook } from "@testing-library/react";
import { useMoveHistory } from "./useMoveHistory";

it("retains a pending move through an unavailable reference and reconciles it after refresh", () => {
    const items = [{ id: "root" }, { id: "child" }, { id: "target" }, { id: "other" }];
    const nodes = { status: "available", items };
    const reference = (childStatus, childParent) => ({
        get: item => ({
            status: item.id === "child" ? childStatus : "available",
            value: item.id === "root" ? undefined : { id: item.id === "child" ? childParent : "root" }
        })
    });

    const clearError = jest.fn();
    const { result, rerender } = renderHook(
        ({ currentNodes, parentReference, editable }) =>
            useMoveHistory(currentNodes, parentReference, "root", editable, clearError),
        { initialProps: { currentNodes: nodes, parentReference: reference("available", "root"), editable: true } }
    );

    act(() => result.current.onReparent("child", "target"));
    expect(result.current.history.overrides.get("child")).toBe("target");
    rerender({ currentNodes: nodes, parentReference: reference("unavailable", "root"), editable: false });
    expect(result.current.history.undo).toHaveLength(1);
    act(() => result.current.onUndo());
    expect(result.current.history.overrides.get("child")).toBe("target");

    rerender({
        currentNodes: { status: "available", items: items.filter(item => item.id !== "other") },
        parentReference: reference("available", "root"),
        editable: true
    });
    expect(result.current.history.undo).toHaveLength(0);
    expect(result.current.history.overrides.get("child")).toBe("target");

    rerender({
        currentNodes: { status: "available", items: items.filter(item => item.id !== "other") },
        parentReference: reference("available", "target"),
        editable: true
    });
    expect(result.current.history.overrides.size).toBe(0);
});

it.each(["child", "target"])("discards only the move involving removed %s", removedId => {
    const items = ["root", "child", "target", "other", "otherTarget"].map(id => ({ id }));
    const reference = { get: item => ({
        status: "available",
        value: item.id === "root" ? undefined : { id: "root" }
    }) };
    const clearError = jest.fn();
    const { result, rerender } = renderHook(
        ({ nodes }) => useMoveHistory(nodes, reference, "root", true, clearError),
        { initialProps: { nodes: { status: "available", items } } }
    );
    act(() => {
        result.current.onReparent("child", "target");
        result.current.onReparent("other", "otherTarget");
    });
    rerender({ nodes: { status: "loading", items: [] } });
    expect(result.current.history.overrides.size).toBe(2);
    rerender({ nodes: { status: "available", items: items.filter(item => item.id !== removedId) } });

    expect(result.current.history.overrides).toEqual(new Map([["other", "otherTarget"]]));
    expect(result.current.history.undo).toHaveLength(0);
    expect(result.current.discardedChanges).toBe(true);
    act(() => result.current.onReparent("other", "root"));
    expect(result.current.discardedChanges).toBe(false);
});

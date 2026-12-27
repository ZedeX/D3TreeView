import { StrictMode, createElement } from "react";
import { act, renderHook } from "@testing-library/react";
import { useSaveChanges } from "./useSaveChanges";

it("reports attribute validation, then executes a confirmed save only once", () => {
    const items = [{ id: "child" }, { id: "parent" }];
    const records = items.map(item => ({ ...item, name: item.id, key: item.id }));
    const overrides = new Map([["child", "parent"]]);
    const changesAttribute = { status: "available", value: "", readOnly: false, setValue: jest.fn() };
    const saveAction = { canExecute: true, isExecuting: false, execute: jest.fn() };
    const props = {
        nodes: { status: "available", items },
        nodeKeyAttr: { get: item => ({ status: "available", value: item.id }) },
        changesAttribute,
        saveAction
    };
    const { result, rerender } = renderHook(useSaveChanges, {
        initialProps: props,
        wrapper: ({ children }) => createElement(StrictMode, null, children)
    });

    act(() => result.current.save(records, overrides));
    const payload = JSON.stringify([{ nodeKey: "child", parentKey: "parent" }]);
    expect(changesAttribute.setValue).toHaveBeenCalledWith(payload);
    expect(result.current.pendingSave).toBe(payload);
    rerender({ ...props, changesAttribute: { ...changesAttribute, validation: "Invalid changes" } });
    expect(result.current.saveError).toBe("Invalid changes");
    expect(result.current.pendingSave).toBeUndefined();
    expect(saveAction.execute).not.toHaveBeenCalled();

    rerender(props);
    act(() => result.current.save(records, overrides));
    rerender({ ...props, changesAttribute: { ...changesAttribute, value: payload } });
    expect(saveAction.execute).toHaveBeenCalledTimes(1);
    expect(result.current.pendingSave).toBeUndefined();
});

it.each([
    ["child", "available"],
    ["parent", "available"],
    ["parent", "loading"]
])("cancels a pending save if %s disappears while the attribute is %s", (removedId, attributeStatus) => {
    const items = [{ id: "child" }, { id: "parent" }];
    const records = items.map(item => ({ ...item, name: item.id, key: item.id }));
    const changesAttribute = { status: "available", value: "", readOnly: false, setValue: jest.fn() };
    const saveAction = { canExecute: true, isExecuting: false, execute: jest.fn() };
    const props = {
        nodes: { status: "available", items },
        nodeKeyAttr: { get: item => ({ status: "available", value: item.id }) },
        changesAttribute,
        saveAction
    };
    const { result, rerender } = renderHook(useSaveChanges, { initialProps: props });
    act(() => result.current.save(records, new Map([["child", "parent"]])));
    const payload = JSON.stringify([{ nodeKey: "child", parentKey: "parent" }]);
    rerender({
        ...props,
        nodes: { status: "available", items: items.filter(item => item.id !== removedId) },
        changesAttribute: { ...changesAttribute, status: attributeStatus, value: payload }
    });
    expect(result.current.pendingSave).toBeUndefined();
    expect(result.current.saveError).toContain("save was cancelled");
    expect(saveAction.execute).not.toHaveBeenCalled();
});

it("waits for the datasource to reload before executing a pending save", () => {
    const items = [{ id: "child" }, { id: "parent" }];
    const records = items.map(item => ({ ...item, name: item.id, key: item.id }));
    const changesAttribute = { status: "available", value: "", readOnly: false, setValue: jest.fn() };
    const saveAction = { canExecute: true, isExecuting: false, execute: jest.fn() };
    const props = {
        nodes: { status: "available", items },
        nodeKeyAttr: { get: item => ({ status: "available", value: item.id }) },
        changesAttribute,
        saveAction
    };
    const { result, rerender } = renderHook(useSaveChanges, { initialProps: props });
    act(() => result.current.save(records, new Map([["child", "parent"]])));
    const payload = JSON.stringify([{ nodeKey: "child", parentKey: "parent" }]);
    const confirmedAttribute = { ...changesAttribute, value: payload };
    rerender({ ...props, nodes: { status: "loading" }, changesAttribute: confirmedAttribute });
    expect(saveAction.execute).not.toHaveBeenCalled();
    rerender({ ...props, changesAttribute: confirmedAttribute });
    expect(saveAction.execute).toHaveBeenCalledTimes(1);
});

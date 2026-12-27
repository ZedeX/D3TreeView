import { createElement } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import * as d3 from "d3";
import { TreeViewReact } from "./TreeViewReact";

jest.mock("d3", () => {
    const path = require("path");
    return jest.requireActual(path.join(path.dirname(path.dirname(require.resolve("d3"))), "dist", "d3.min.js"));
});

it("shows an in-widget warning only when the loaded datasource is empty", () => {
    const props = {
        nodes: { status: "loading", items: [] },
        nameAttr: { get: item => ({ status: "available", value: item.id }) },
        parentReference: { get: () => ({ status: "available", value: undefined }) },
        showTopParent: true,
        verticalTreeView: true,
        nodeRadius: 5,
        duration: 0,
        viewerWidth: 200,
        viewerHeight: 200
    };
    const { container, rerender } = render(createElement(TreeViewReact, props));
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(createElement(TreeViewReact, { ...props, nodes: { status: "unavailable", items: [] } }));
    expect(screen.queryByRole("alert")).toBeNull();

    rerender(createElement(TreeViewReact, { ...props, nodes: { status: "available", items: [] } }));
    const warning = screen.getByRole("alert");
    expect(warning).toHaveTextContent("No tree objects could be loaded.");
    expect(warning).toHaveClass("alert", "alert-warning");
    expect(warning.parentElement).toBe(container.querySelector(".d3tv-viewer"));
    expect(warning.nextElementSibling).toHaveClass("d3tv-canvas");

    rerender(createElement(TreeViewReact, { ...props, nodes: { status: "loading", items: [] } }));
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(createElement(TreeViewReact, { ...props, nodes: { status: "available", items: [{ id: "node" }] } }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelectorAll(".d3tv-node")).toHaveLength(1);
});

it.each([
    ["available", false],
    ["unavailable", false],
    ["available", true],
    ["unavailable", true]
])("moves a node when the root reference is %s and zoom enabled is %s", async (rootStatus, zoomEnabled) => {
    const items = [{ id: "child" }, { id: "target" }, { id: "root" }];
    const changesAttribute = { status: "available", value: "", readOnly: false, setValue: jest.fn() };
    const props = {
        nodes: { status: "available", items },
        nameAttr: { get: item => ({ status: "available", value: item.id }) },
        nodeKeyAttr: { get: item => ({ status: "available", value: item.id }) },
        classNameAttr: { get: item => ({ status: "available", value: item.id }) },
        parentReference: {
            get: item => ({
                status: item.id === "root" ? rootStatus : "available",
                value: item.id === "root" ? undefined : { id: "root" }
            })
        },
        dragDropEnabled: true,
        zoomEnabled,
        recenterEnabled: true,
        showTopParent: true,
        verticalTreeView: true,
        nodeRadius: 5,
        duration: 0,
        viewerWidth: 200,
        viewerHeight: 200,
        changesAttribute,
        saveAction: { canExecute: true, isExecuting: false, execute: jest.fn() },
        saveButtonText: { value: "Save" }
    };
    const { container, rerender } = render(createElement(TreeViewReact, props));
    expect(screen.queryByRole("button", { name: /^Undo/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Redo/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    const child = container.querySelector("g.d3tv-node.child");
    fireEvent.mouseDown(child, { view: window, button: 0, clientX: 40, clientY: 40 });
    fireEvent.mouseMove(window, { view: window, clientX: 40, clientY: 60 });
    fireEvent.mouseUp(window, { view: window, clientX: 40, clientY: 60 });

    expect(container.querySelector("g.d3tv-node.child .d3tv-unsaved-marker")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Recenter" })).toBeNull();
    expect(screen.getByRole("button", { name: "Undo (1)" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /^Redo/ })).toBeNull();
    if (zoomEnabled) {
        expect(Array.from(container.querySelector(".d3tv-corner-topRight").children)).toEqual([
            screen.getByRole("group", { name: "Zoom controls" }),
            screen.getByRole("group", { name: "Undo and redo controls" }),
            screen.getByRole("button", { name: "Save" })
        ]);
        expect(screen.getByRole("group", { name: "Undo and redo controls" }))
            .toContainElement(screen.getByRole("button", { name: "Undo (1)" }));
    }
    await new Promise(resolve => setTimeout(resolve, 0));
    fireEvent.click(screen.getByRole("button", { name: "Undo (1)" }));
    expect(container.querySelector("g.d3tv-node.child .d3tv-unsaved-marker")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Undo/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Redo (1)" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Redo (1)" }));
    expect(screen.getByRole("button", { name: "Undo (1)" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /^Redo/ })).toBeNull();
    rerender(createElement(TreeViewReact, { ...props, nodeKeyAttr: undefined }));
    fireEvent.click(screen.getByText("Save"));
    const error = screen.getByRole("alert");
    const viewer = container.querySelector(".d3tv-viewer");
    expect(error).toHaveTextContent("Configure a node key attribute for saving to work");
    expect(error.parentElement).toBe(viewer);
    expect(error.nextElementSibling).toHaveClass("d3tv-canvas");
    expect(viewer).toHaveStyle({ width: "200px" });
    rerender(createElement(TreeViewReact, props));
    fireEvent.click(screen.getByText("Save"));
    expect(changesAttribute.setValue).toHaveBeenCalledWith(
        JSON.stringify([{ nodeKey: "child", parentKey: "target" }])
    );
});

it.each([true, false])("does not mistake an unavailable child for the root (drag enabled: %s)", dragDropEnabled => {
    const items = [{ id: "child" }, { id: "root" }, { id: "target" }];
    const parentReference = childStatus => ({
        get: item => ({
            status: item.id === "child" ? childStatus : "available",
            value: item.id === "root" || (item.id === "child" && childStatus === "unavailable")
                ? undefined : { id: "root" }
        })
    });
    const props = {
        nodes: { status: "available", items },
        parentReference: parentReference("unavailable"),
        nameAttr: { get: item => ({ status: "available", value: item.id }) },
        classNameAttr: { get: item => ({ status: "available", value: item.id }) },
        dragDropEnabled,
        showTopParent: true,
        verticalTreeView: true,
        nodeRadius: 5,
        duration: 0,
        viewerWidth: 200,
        viewerHeight: 200
    };
    const { container, rerender } = render(createElement(TreeViewReact, props));
    expect(screen.getByRole("alert")).toHaveTextContent("parent reference could not be loaded");
    expect(container.querySelector(".d3tv-node.root")).not.toBeNull();
    expect(container.querySelector(".d3tv-node.child")).toBeNull();
    expect(d3.select(container.querySelector(".d3tv-node.target")).on("mousedown.drag")).toBeUndefined();

    rerender(createElement(TreeViewReact, { ...props, parentReference: parentReference("available") }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector(".d3tv-node.child")).not.toBeNull();
    const handler = d3.select(container.querySelector(".d3tv-node.target")).on("mousedown.drag");
    if (dragDropEnabled) {
        expect(handler).toBeDefined();
    } else {
        expect(handler).toBeUndefined();
    }
});

it("reports ambiguous unavailable parents without showing a guessed tree", () => {
    const items = [{ id: "child" }, { id: "root" }, { id: "target" }];
    const { container } = render(createElement(TreeViewReact, {
        nodes: { status: "available", items },
        parentReference: { get: item => ({
            status: item.id === "target" ? "available" : "unavailable",
            value: item.id === "target" ? { id: "root" } : undefined
        }) },
        nameAttr: { get: item => ({ status: "available", value: item.id }) },
        dragDropEnabled: true,
        showTopParent: true,
        verticalTreeView: true,
        nodeRadius: 5,
        duration: 0,
        viewerWidth: 200,
        viewerHeight: 200
    }));
    expect(screen.getByRole("alert")).toHaveTextContent("parent reference could not be loaded");
    expect(container.querySelector(".d3tv-node")).toBeNull();
});

it("warns when a pending move is discarded after its target disappears", () => {
    const items = [{ id: "root" }, { id: "child" }, { id: "target" }];
    const props = {
        nodes: { status: "available", items },
        parentReference: { get: item => ({
            status: "available", value: item.id === "root" ? undefined : { id: "root" }
        }) },
        nameAttr: { get: item => ({ status: "available", value: item.id }) },
        classNameAttr: { get: item => ({ status: "available", value: item.id }) },
        dragDropEnabled: true,
        showTopParent: true,
        verticalTreeView: true,
        nodeRadius: 5,
        duration: 0,
        viewerWidth: 200,
        viewerHeight: 200
    };
    const { container, rerender } = render(createElement(TreeViewReact, props));
    const child = container.querySelector(".d3tv-node.child");
    fireEvent.mouseDown(child, { view: window, button: 0, clientX: 40, clientY: 40 });
    fireEvent.mouseMove(window, { view: window, clientX: 40, clientY: 60 });
    fireEvent.mouseUp(window, { view: window, clientX: 40, clientY: 60 });
    expect(screen.getByRole("button", { name: /^Undo/ })).toBeEnabled();

    rerender(createElement(TreeViewReact, { ...props, nodes: { status: "available", items: items.slice(0, 2) } }));
    expect(screen.getByRole("alert")).toHaveClass("alert-warning");
    expect(screen.getByRole("alert")).toHaveTextContent("Some unsaved changes were removed");
    expect(container.querySelector(".d3tv-node.child .d3tv-unsaved-marker")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Undo/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
});

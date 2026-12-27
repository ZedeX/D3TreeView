import { ReactElement } from "react";
import type { Corner, TreeViewProps } from "./TreeView";

interface TreeControlsProps {
    props: TreeViewProps;
    parentIds: ReadonlySet<string>;
    collapsed: ReadonlySet<string>;
    zoomStep: number;
    maxZoomSteps: number;
    hasPanned: boolean;
    collapseAll: () => void;
    expandAll: () => void;
    changeZoom: (change: number) => void;
    recenter: () => void;
}

export function TreeControls({ props, parentIds, collapsed, zoomStep, maxZoomSteps, hasPanned,
    collapseAll, expandAll, changeZoom, recenter }: TreeControlsProps): ReactElement {
    const buttons: Array<{ position: Corner; element: ReactElement }> = [];
    const corners: Corner[] = ["topLeft", "topRight", "bottomLeft", "bottomRight"];
    const addButtonGroups = (
        groupButtons: Array<{ position: Corner; element: ReactElement }>,
        group: "tree" | "history",
        label: string
    ): void => {
        for (const corner of corners) {
            const cornerButtons = groupButtons.filter(button => button.position === corner).map(button => button.element);
            if (cornerButtons.length > 0) {
                buttons.push({
                    position: corner,
                    element: (
                        <div key={group} className={`d3tv-${group}-controls`} role="group" aria-label={label}>
                            {cornerButtons}
                        </div>
                    )
                });
            }
        }
    };
    const treeButtons: Array<{ position: Corner; element: ReactElement }> = [];
    if (props.collapseExpandAllEnabled && Array.from(parentIds).some(id => !collapsed.has(id))) {
        treeButtons.push({
            position: props.collapseAllPosition,
            element: (
                <button key="collapse" className={`mx-button${props.collapseAllText ? "" : " d3tv-icon-only"}`}
                    type="button" onClick={collapseAll}
                    aria-label={props.collapseAllText || "Collapse all"} title={props.collapseAllText || "Collapse all"}>
                    <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M7 12h10" />
                    </svg>
                    {props.collapseAllText}
                </button>
            )
        });
    }
    if (props.collapseExpandAllEnabled && Array.from(parentIds).some(id => collapsed.has(id))) {
        treeButtons.push({
            position: props.expandAllPosition,
            element: (
                <button key="expand" className={`mx-button${props.expandAllText ? "" : " d3tv-icon-only"}`}
                    type="button" onClick={expandAll}
                    aria-label={props.expandAllText || "Expand all"} title={props.expandAllText || "Expand all"}>
                    <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M7 12h10 M12 7v10" />
                    </svg>
                    {props.expandAllText}
                </button>
            )
        });
    }
    addButtonGroups(treeButtons, "tree", "Collapse and expand controls");
    if (props.zoomEnabled) {
        const zoomOutLabel = `Zoom out (${zoomStep})`;
        buttons.push({
            position: props.zoomPosition,
            element: (
                <div key="zoom" className="d3tv-zoom-controls" role="group" aria-label="Zoom controls">
                    <button className="mx-button d3tv-icon-only" type="button" onClick={() => changeZoom(1)}
                        disabled={zoomStep === maxZoomSteps} aria-disabled={zoomStep === maxZoomSteps ? true : undefined}
                        aria-label="Zoom in" title="Zoom in">
                        <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M12 5v14 M5 12h14" />
                        </svg>
                    </button>
                    {zoomStep > 0 && (
                        <button className="mx-button d3tv-dark-button" type="button" onClick={() => changeZoom(-1)}
                            aria-label={zoomOutLabel} title={zoomOutLabel}>
                            <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                <path d="M5 12h14" />
                            </svg>
                            <span aria-hidden="true">({zoomStep})</span>
                        </button>
                    )}
                </div>
            )
        });
        if (props.recenterEnabled && hasPanned) {
            buttons.push({
                position: props.recenterPosition,
                element: (
                    <button key="recenter" className={`mx-button d3tv-recenter-button${props.recenterText ? "" : " d3tv-icon-only"}`}
                        type="button" onClick={recenter}
                        aria-label={props.recenterText || "Recenter"} title={props.recenterText || "Recenter"}>
                        <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <circle cx="12" cy="12" r="7" />
                            <path d="M12 2v4 M12 18v4 M2 12h4 M18 12h4" />
                        </svg>
                        {props.recenterText}
                    </button>
                )
            });
        }
    }
    if (props.dragDropEnabled) {
        const historyButtons: Array<{ position: Corner; element: ReactElement }> = [];
        if (props.undoCount > 0) {
            const undoLabel = `${props.undoText || "Undo"} (${props.undoCount})`;
            historyButtons.push({
                position: props.undoButtonPosition,
                element: (
                    <button key="undo" className="mx-button d3tv-dark-button" type="button" onClick={props.onUndo}
                        disabled={!props.canUndo} aria-disabled={props.canUndo ? undefined : true}
                        aria-label={undoLabel} title={undoLabel}>
                        <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M9 5 4 10l5 5 M4 10h10a5 5 0 0 1 0 10h-2" />
                        </svg>
                        {props.undoText && <span>{props.undoText} </span>}
                        <span aria-hidden="true">({props.undoCount})</span>
                    </button>
                )
            });
        }
        if (props.redoCount > 0) {
            const redoLabel = `${props.redoText || "Redo"} (${props.redoCount})`;
            historyButtons.push({
                position: props.redoButtonPosition,
                element: (
                    <button key="redo" className="mx-button" type="button" onClick={props.onRedo}
                        disabled={!props.canRedo} aria-disabled={props.canRedo ? undefined : true}
                        aria-label={redoLabel} title={redoLabel}>
                        <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="m15 5 5 5-5 5 M20 10H10a5 5 0 0 0 0 10h2" />
                        </svg>
                        {props.redoText && <span>{props.redoText} </span>}
                        <span aria-hidden="true">({props.redoCount})</span>
                    </button>
                )
            });
        }
        addButtonGroups(historyButtons, "history", "Undo and redo controls");
        if (props.hasPendingChanges) {
            buttons.push({
                position: props.saveButtonPosition,
                element: (
                    <button key="save" className={`mx-button d3tv-save-button${props.saveText ? "" : " d3tv-icon-only"}`}
                        type="button" onClick={props.onSave}
                        disabled={!props.dragDropEditable}
                        aria-disabled={props.dragDropEditable ? undefined : true}
                        aria-label={props.saveText ? undefined : "Save"}>
                        <svg className="d3tv-button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M5 3h12l4 4v14H3V3h2 M7 3v6h10V3 M7 21v-8h10v8" />
                        </svg>
                        {props.saveText}
                    </button>
                )
            });
        }
    }
    return (
        <>
            {corners.map(corner => {
                const cornerButtons = buttons.filter(button => button.position === corner).map(button => button.element);
                if (cornerButtons.length === 0) {
                    return null;
                }
                return (
                    <div key={corner} className={`d3tv-corner d3tv-corner-${corner}`}>
                        {cornerButtons}
                    </div>
                );
            })}
        </>
    );
}


import {
    DndContext,
    DragOverlay,
    PointerSensor,
    KeyboardSensor,
    closestCorners,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
} from "@dnd-kit/core";

import { CSS } from "@dnd-kit/utilities";

import {
    CalendarDays,
    FolderKanban,
    UserRound,
    Pencil,
    GripVertical,
} from "lucide-react";

import { useState } from "react";

const columns = [
    { id: "todo", title: "To Do", color: "todo" },
    { id: "in-progress", title: "In Progress", color: "progress" },
    { id: "in-review", title: "In Review", color: "review" },
    { id: "completed", title: "Completed", color: "completed" },
    { id: "blocked", title: "Blocked", color: "blocked" },
];

const label = (value = "") =>
    value
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

const getId = (value) => {
    if (!value) return "";
    if (typeof value === "string") return value;
    return value._id || value.id || "";
};

const formatDate = (value) => {
    if (!value) return "No due date";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

function KanbanBoard({
    tasks,
    onStatusChange,
    onEdit,
    updatingStatusTaskId,
}) {
    const [activeTask, setActiveTask] = useState(null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor)
    );

    const handleDragStart = (event) => {
        const task = tasks.find(
            (item) => item._id === event.active.id
        );

        setActiveTask(task || null);
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;

        setActiveTask(null);

        if (!over) return;

        const task = tasks.find(
            (item) => item._id === active.id
        );

        if (!task) return;

        const nextStatus = String(over.id);

        const validStatus = columns.some(
            (column) => column.id === nextStatus
        );

        if (!validStatus || task.status === nextStatus) return;

        onStatusChange(task, nextStatus);
    };

    const handleDragCancel = () => {
        setActiveTask(null);
    };

    return (
        <div className="kanban-board-wrapper">
            <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
            >
                <div className="kanban-board">
                    {columns.map((column) => {
                        const columnTasks = tasks.filter(
                            (task) => task.status === column.id
                        );

                        return (
                            <KanbanColumn
                                key={column.id}
                                column={column}
                                tasks={columnTasks}
                                onEdit={onEdit}
                                updatingStatusTaskId={updatingStatusTaskId}
                            />
                        );
                    })}
                </div>

                <DragOverlay>
                    {activeTask ? (
                        <TaskCard
                            task={activeTask}
                            isDragging
                        />
                    ) : null}
                </DragOverlay>
            </DndContext>
        </div>
    );
}

function KanbanColumn({
    column,
    tasks,
    onEdit,
    updatingStatusTaskId,
}) {
    const { setNodeRef, isOver } = useDroppable({
        id: column.id,
    });

    return (
        <div
            ref={setNodeRef}
            className={`kanban-column kanban-${column.color} ${isOver ? "kanban-column-over" : ""
                }`}
        >
            <div className="kanban-column-header">
                <div>
                    <span className="kanban-column-dot" />
                    <h3>{column.title}</h3>
                </div>

                <span className="kanban-task-count">
                    {tasks.length}
                </span>
            </div>

            <div className="kanban-column-content">
                {tasks.length === 0 ? (
                    <div className="kanban-empty">
                        Drop tasks here
                    </div>
                ) : (
                    tasks.map((task) => (
                        <DraggableTask
                            key={task._id}
                            task={task}
                            onEdit={onEdit}
                            disabled={
                                updatingStatusTaskId === task._id
                            }
                        />
                    ))
                )}
            </div>
        </div>
    );
}

function DraggableTask({
    task,
    onEdit,
    disabled,
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        isDragging,
    } = useDraggable({
        id: task._id,
        disabled,
    });

    const style = {
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.35 : 1,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="kanban-draggable"
        >
            <TaskCard
                task={task}
                onEdit={onEdit}
                dragAttributes={attributes}
                dragListeners={listeners}
            />
        </div>
    );
}

function TaskCard({
    task,
    onEdit,
    dragAttributes,
    dragListeners,
    isDragging = false,
}) {
    const projectName =
        typeof task.project === "object"
            ? task.project?.name
            : "Project";

    const employeeName =
        typeof task.assignedTo === "object"
            ? task.assignedTo?.name
            : "Employee";

    const progress = Math.min(
        100,
        Math.max(0, Number(task.progress) || 0)
    );

    return (
        <div
            className={`kanban-task-card ${isDragging ? "kanban-task-dragging" : ""
                }`}
        >
            <div className="kanban-task-top">
                <span
                    className={`kanban-priority priority-${task.priority || "medium"}`}
                >
                    {label(task.priority || "medium")}
                </span>

                <button
                    type="button"
                    className="kanban-drag-handle"
                    title="Drag task"
                    {...(dragAttributes || {})}
                    {...(dragListeners || {})}
                >
                    <GripVertical size={17} />
                </button>
            </div>

            <h4>{task.title}</h4>

            <p className="kanban-task-description">
                {task.description || "No description"}
            </p>

            <div className="kanban-task-detail">
                <FolderKanban size={14} />
                <span>{projectName || "Project"}</span>
            </div>

            <div className="kanban-task-detail">
                <UserRound size={14} />
                <span>{employeeName || "Employee"}</span>
            </div>

            <div className="kanban-task-detail">
                <CalendarDays size={14} />
                <span>{formatDate(task.dueDate)}</span>
            </div>

            <div className="kanban-progress-section">
                <div className="kanban-progress-label">
                    <span>Progress</span>
                    <strong>{progress}%</strong>
                </div>

                <div className="kanban-progress-track">
                    <div
                        className="kanban-progress-fill"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            <button
                type="button"
                className="kanban-edit-button"
                onClick={() => onEdit(task)}
                onPointerDown={(event) => event.stopPropagation()}
            >
                <Pencil size={13} />
                Edit Task
            </button>
        </div>
    );
}

export default KanbanBoard;

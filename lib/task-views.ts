export type TaskView = "assign" | "all" | "mine" | "completed" | "pending";

export const TASK_VIEWS: { value: TaskView; label: string; href: string }[] = [
  { value: "assign", label: "Assign Task", href: "/tasks?view=assign" },
  { value: "all", label: "All Task Assigned", href: "/tasks?view=all" },
  { value: "mine", label: "My Task", href: "/tasks?view=mine" },
  { value: "completed", label: "Completed Task", href: "/tasks?view=completed" },
  { value: "pending", label: "Pending Task", href: "/tasks?view=pending" },
];

export const TASK_VIEW_LABELS: Record<TaskView, string> = {
  assign: "Assign Task",
  all: "All Task Assigned",
  mine: "My Task",
  completed: "Completed Task",
  pending: "Pending Task",
};

export function parseTaskView(value: string | null): TaskView {
  if (
    value === "assign" ||
    value === "mine" ||
    value === "completed" ||
    value === "pending"
  ) {
    return value;
  }
  return "all";
}

export function visibleTaskViews(options: {
  canAssign: boolean;
  canViewMyTask: boolean;
}) {
  return TASK_VIEWS.filter((view) => {
    if (view.value === "assign") return options.canAssign;
    if (view.value === "mine") return options.canViewMyTask;
    return true;
  });
}

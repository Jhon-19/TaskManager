import { message, Popconfirm, Tooltip } from "antd";
import { useEffect, useState } from "react";
import styles from "./index.module.less";
import {
  DeleteOutlined,
  HolderOutlined,
  PlusOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { TaskExtend } from "../../../../../bindings/api/services";
import {
  Task as TaskModel,
  TaskGroup as TaskGroupModel,
} from "../../../../../bindings/api/constants/models";
import { useTaskExtendContext } from "../../contexts/TaskExtendContext";
import Task from "../Task";
import EditableText from "@/components/EditableText";
import { DragDropProvider, DragEndEvent } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { produce } from "immer";
import classNames from "classnames";

interface TaskGroupProps {
  taskGroup: TaskGroupModel;
  groupIndex: number;
  onRefresh?: () => void;
  defaultEditing?: boolean;
  hideCompleted?: boolean;
}

function TaskGroup(props: TaskGroupProps) {
  const {
    taskGroup,
    groupIndex,
    onRefresh,
    defaultEditing,
    hideCompleted = false,
  } = props;

  const { selectedDate } = useTaskExtendContext();

  const { id, name, tasks: propTasks } = taskGroup || {};

  const isDefaultGroup = name === "默认任务组";

  const [newTaskId, setNewTaskId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  // 切换日期时重置折叠状态，避免继承的相同分组 ID 跨日期残留折叠态
  useEffect(() => {
    setCollapsed(false);
  }, [selectedDate]);

  // 分组自身可拖（外层 DragDropProvider 在 TaskPanel）
  const { ref: groupRef, isDragging } = useSortable({
    id,
    index: groupIndex,
    disabled: isDefaultGroup,
  });

  // 维护本地任务列表以支持乐观更新
  const [tasks, setTasks] = useState<TaskModel[]>([]);
  useEffect(() => {
    // 稳定分区：未完成在前、已完成在后，形成连续的“已完成区域”
    setTasks(
      Array.isArray(propTasks)
        ? [...propTasks].sort(
            (a, b) => Number(!!a.isCompleted) - Number(!!b.isCompleted)
          )
        : []
    );
  }, [propTasks]);

  const handleAddTask = () => {
    setCollapsed(false);
    TaskExtend.AddTask(selectedDate, id)
      .then((newId: string) => {
        setNewTaskId(newId);
        onRefresh?.();
      })
      .catch((err) => {
        message.error(err?.message);
      });
  };

  const handleUpdateTaskGroup = (newValue: string) => {
    TaskExtend.UpdateTaskGroup(selectedDate, id, newValue)
      .then(() => {
        onRefresh?.();
      })
      .catch((err) => {
        message.error(err?.message);
      });
  };

  const handleDeleteTaskGroup = () => {
    TaskExtend.DeleteTaskGroup(selectedDate, id)
      .then(() => {
        onRefresh?.();
      })
      .catch((err) => {
        message.error(err?.message);
      });
  };

  const handleTaskDragEnd = (event: DragEndEvent) => {
    if (event.canceled) return;
    const source = event.operation.source;
    const target = event.operation.target;
    if (!source) return;

    const from = tasks.findIndex((t) => t.id === source.id);
    if (from === -1) return;

    // 已完成任务整体禁用拖拽，防御性拦截
    if (tasks[from]?.isCompleted) return;

    // OptimisticSortingPlugin 在拖拽过程中会把 target 重置为 source 自身，
    // 因此不能用 sourceId !== targetId 判断是否发生了移动。
    // 真正的新位置由 sortable 的投影 index 给出；未投影时回退到 target 的位置。
    const projectedIndex = (source as any).index;
    let to: number;
    if (typeof projectedIndex === "number" && projectedIndex !== from) {
      to = projectedIndex;
    } else if (target && target.id !== source.id) {
      to = tasks.findIndex((t) => t.id === target.id);
    } else {
      return;
    }
    if (to === -1 || from === to) return;

    const next = produce(tasks, (draft) => {
      const [moved] = draft.splice(from, 1);
      draft.splice(to, 0, moved);
    });

    // 边界校验：禁止未完成任务进入已完成区域。
    // 直接以最终数组形态判定——若已完成段之后仍存在未完成任务，说明越界，拒绝。
    const firstCompletedIdx = next.findIndex((t) => t.isCompleted);
    const invariantBroken =
      firstCompletedIdx !== -1 &&
      next.slice(firstCompletedIdx).some((t) => !t.isCompleted);
    if (invariantBroken) return;

    // 乐观更新
    setTasks(next);
    TaskExtend.UpdateTaskGroupData(selectedDate, id, JSON.stringify(next)).catch(
      (err: any) => {
        message.error(err?.message || "排序保存失败");
        onRefresh?.();
      }
    );
  };

  const handleTaskCompleteChange = (taskId: string, completed: boolean) => {
    // 排序需在 recipe 内对 draft 执行：produce 返回的结果被 immer 深度冻结，
    // 在其上调用原地的 .sort() 会抛 "Attempted to assign to readonly property"
    const next = produce(tasks, (draft) => {
      const t = draft.find((item) => item.id === taskId);
      if (t) t.isCompleted = completed;
      draft.sort(
        (a, b) => Number(!!a.isCompleted) - Number(!!b.isCompleted)
      );
    });

    // 乐观更新（顺序 + 完成态一并持久化）
    setTasks(next);
    TaskExtend.UpdateTaskGroupData(selectedDate, id, JSON.stringify(next)).catch(
      (err: any) => {
        message.error(err?.message || "保存失败");
        onRefresh?.();
      }
    );
  };

  const handleToggleCollapse = () => {
    setNewTaskId(null);
    setCollapsed((prev) => !prev);
  };

  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const activeCount = tasks.length - completedCount;
  const allCompleted = tasks.length > 0 && completedCount === tasks.length;
  const visibleTasks = hideCompleted
    ? tasks.filter((t) => !t.isCompleted)
    : tasks;
  const firstCompletedIndex = visibleTasks.findIndex((t) => t.isCompleted);

  return (
    <section
      ref={groupRef as any}
      className={classNames(styles.taskGroup, { [styles.dragging]: isDragging })}
    >
      <div
        className={classNames(styles.groupHeader, {
          [styles.groupHeaderCollapsed]: collapsed,
        })}
      >
        <div className={styles.headerLeft}>
          {!isDefaultGroup ? (
            <HolderOutlined className={styles.dragHandle} />
          ) : (
            <span className={styles.dragHandlePlaceholder} />
          )}
          <button
            type="button"
            className={styles.collapseButton}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "展开任务组" : "折叠任务组"}
            title={collapsed ? "展开任务组" : "折叠任务组"}
            onClick={handleToggleCollapse}
          >
            <RightOutlined
              className={classNames(styles.collapseIcon, {
                [styles.collapseIconExpanded]: !collapsed,
              })}
            />
          </button>
          <EditableText
            className={styles.groupName}
            value={name}
            onChange={handleUpdateTaskGroup}
            editable={!isDefaultGroup}
            defaultEditing={defaultEditing}
          />
        </div>

        <div className={styles.headerRight}>
          {tasks.length > 0 && (
            <span
              className={classNames(styles.taskCount, {
                [styles.taskCountDone]: allCompleted,
              })}
            >
              {completedCount}/{tasks.length}
            </span>
          )}
          <div className={styles.groupActions}>
            <Tooltip title="新增任务" placement="top">
              <button
                type="button"
                className={styles.headerActionBtn}
                onClick={handleAddTask}
                aria-label="新增任务"
              >
                <PlusOutlined />
              </button>
            </Tooltip>
            {!isDefaultGroup && (
              <Popconfirm
                title="确认删除该分组？"
                description="分组下的所有任务也将一并删除"
                okText="删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
                onConfirm={handleDeleteTaskGroup}
              >
                <Tooltip title="删除分组" placement="top">
                  <button
                    type="button"
                    className={classNames(
                      styles.headerActionBtn,
                      styles.headerActionDanger
                    )}
                    aria-label="删除分组"
                  >
                    <DeleteOutlined />
                  </button>
                </Tooltip>
              </Popconfirm>
            )}
          </div>
        </div>
      </div>

      {!collapsed && (
        <div className={styles.groupBody}>
          <DragDropProvider onDragEnd={handleTaskDragEnd}>
            <div className={styles.taskList}>
              {visibleTasks.map((task, index) => (
                <div key={task.id}>
                  {index === firstCompletedIndex && activeCount > 0 && (
                    <div className={styles.completedDivider}>
                      <span>已完成 · {completedCount}</span>
                    </div>
                  )}
                  <Task
                    task={task}
                    taskGroupId={id}
                    taskIndex={index}
                    defaultEditing={task.id === newTaskId}
                    onRefresh={onRefresh}
                    onCompleteChange={(checked) =>
                      handleTaskCompleteChange(task.id, checked)
                    }
                  />
                </div>
              ))}
            </div>
          </DragDropProvider>

          {visibleTasks.length === 0 && hideCompleted && completedCount > 0 && (
            <div className={styles.allDoneHint}>
              全部 {completedCount} 项任务已完成
            </div>
          )}

          <button
            type="button"
            className={styles.addTaskRow}
            onClick={handleAddTask}
          >
            <PlusOutlined className={styles.addTaskIcon} />
            <span>新增任务</span>
          </button>
        </div>
      )}
    </section>
  );
}

export default TaskGroup;

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTaskExtendContext } from "../../contexts/TaskExtendContext";
import { TaskExtend } from "../../../../../bindings/api/services";
import { TaskGroup as TaskGroupModel } from "../../../../../bindings/api/constants/models";
import { Button, message, Tooltip } from "antd";
import { DragDropProvider, DragEndEvent } from "@dnd-kit/react";
import { produce } from "immer";
import dayjs from "dayjs";
import classNames from "classnames";
import styles from "./index.module.less";
import TaskGroup from "../TaskGroup";
import {
  CheckCircleFilled,
  EyeInvisibleOutlined,
  EyeOutlined,
  FolderAddOutlined,
  PlusOutlined,
} from "@ant-design/icons";

const FULL_WEEKDAYS = [
  "星期日",
  "星期一",
  "星期二",
  "星期三",
  "星期四",
  "星期五",
  "星期六",
];

function TaskPanel() {
  const { selectedDate } = useTaskExtendContext();

  const [taskGroups, setTaskGroups] = useState<TaskGroupModel[]>([]);
  const [newGroupId, setNewGroupId] = useState<string | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);

  const getTaskGroups = useCallback(() => {
    if (!selectedDate) {
      setTaskGroups([]);
      return;
    }
    TaskExtend.GetTaskData(selectedDate)
      .then((res) => {
        setTaskGroups(res || []);
      })
      .catch((err) => {
        console.log(err);
      });
  }, [selectedDate]);

  useEffect(() => {
    setNewGroupId(null);
    if (selectedDate) {
      getTaskGroups();
    } else {
      setTaskGroups([]);
    }
  }, [selectedDate, getTaskGroups]);

  const handleAddGroup = useCallback(() => {
    if (!selectedDate) return;
    TaskExtend.AddTaskGroup(selectedDate, "新的分组")
      .then((createdGroupId: string) => {
        setNewGroupId(createdGroupId);
        getTaskGroups();
      })
      .catch((err: any) => {
        message.error(err?.message || "新增分组失败");
      });
  }, [selectedDate, getTaskGroups]);

  // 快捷键 Cmd+Shift+G 新增分组
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "g") {
        e.preventDefault();
        handleAddGroup();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAddGroup]);

  const handleGroupDragEnd = (event: DragEndEvent) => {
    if (event.canceled) return;
    const source = event.operation.source;
    const target = event.operation.target;
    if (!source) return;

    const from = taskGroups.findIndex((g) => g.id === source.id);
    if (from === -1) return;

    // OptimisticSortingPlugin 在拖拽过程中会把 target 重置为 source 自身，
    // 因此不能用 sourceId !== targetId 判断是否发生了移动。
    // 真正的新位置由 sortable 的投影 index 给出；未投影时回退到 target 的位置。
    const projectedIndex = (source as any).index;
    let to: number;
    if (typeof projectedIndex === "number" && projectedIndex !== from) {
      to = projectedIndex;
    } else if (target && target.id !== source.id) {
      to = taskGroups.findIndex((g) => g.id === target.id);
    } else {
      return;
    }
    if (to === -1 || from === to) return;

    const next = produce(taskGroups, (draft) => {
      const [moved] = draft.splice(from, 1);
      draft.splice(to, 0, moved);
    });

    // 乐观更新
    setTaskGroups(next);
    TaskExtend.UpdateDateTaskData(selectedDate, JSON.stringify(next)).catch(
      (err: any) => {
        message.error(err?.message || "排序保存失败");
        getTaskGroups();
      }
    );
  };

  const dateMeta = useMemo(() => {
    if (!selectedDate) return null;
    const d = dayjs(selectedDate, "YYYYMMDD");
    const today = dayjs().format("YYYYMMDD");
    const yesterday = dayjs().subtract(1, "day").format("YYYYMMDD");
    return {
      title: d.format("M月D日"),
      year: d.format("YYYY"),
      weekday: FULL_WEEKDAYS[d.day()] || "",
      badge:
        selectedDate === today
          ? "今天"
          : selectedDate === yesterday
            ? "昨天"
            : null,
    };
  }, [selectedDate]);

  const stats = useMemo(() => {
    let total = 0;
    let completed = 0;
    taskGroups.forEach((group) => {
      const list = group.tasks || [];
      total += list.length;
      completed += list.filter((t) => t.isCompleted).length;
    });
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, percent };
  }, [taskGroups]);

  return (
    <div className={styles.taskPanel}>
      <header className={styles.taskHeader}>
        <div className={styles.headerLeft}>
          {dateMeta ? (
            <>
              <h1 className={styles.dateTitle}>{dateMeta.title}</h1>
              <span className={styles.dateSub}>
                {dateMeta.weekday}
              </span>
              {dateMeta.badge && (
                <span
                  className={classNames(styles.dateBadge, {
                    [styles.dateBadgeToday]: dateMeta.badge === "今天",
                  })}
                >
                  {dateMeta.badge}
                </span>
              )}
              {stats.total > 0 && (
                <div
                  className={classNames(styles.progressPill, {
                    [styles.progressComplete]: stats.completed === stats.total,
                  })}
                >
                  {stats.completed === stats.total ? (
                    <CheckCircleFilled className={styles.completeIcon} />
                  ) : (
                    <span className={styles.progressTrack}>
                      <span
                        className={styles.progressFill}
                        style={{ width: `${stats.percent}%` }}
                      />
                    </span>
                  )}
                  <span className={styles.progressText}>
                    {stats.completed}/{stats.total}
                  </span>
                </div>
              )}
            </>
          ) : (
            <h1 className={styles.dateTitle}>任务列表</h1>
          )}
        </div>

        <div className={styles.headerRight}>
          {stats.completed > 0 && (
            <Tooltip
              title={hideCompleted ? "显示已完成任务" : "隐藏已完成任务"}
              placement="bottom"
            >
              <button
                type="button"
                className={classNames(styles.toolbarIconBtn, {
                  [styles.toolbarIconBtnActive]: hideCompleted,
                })}
                onClick={() => setHideCompleted((prev) => !prev)}
                aria-label={hideCompleted ? "显示已完成任务" : "隐藏已完成任务"}
              >
                {hideCompleted ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                <span className={styles.toolbarBtnLabel}>
                  {hideCompleted ? "显示已完成" : "隐藏已完成"}
                </span>
              </button>
            </Tooltip>
          )}
          {selectedDate && (
            <Tooltip title="新增分组 (⌘⇧G)" placement="bottomRight">
              <Button
                size="small"
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddGroup}
                className={styles.addGroupBtn}
              >
                新增分组
              </Button>
            </Tooltip>
          )}
        </div>
      </header>

      <div className={styles.contentScroll}>
        {!selectedDate ? (
          <div className={styles.emptyState}>
            <FolderAddOutlined className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>尚未选择任务日期</div>
            <div className={styles.emptyDesc}>
              在左侧选择日期，或点击左上角 + 新建今日任务
            </div>
          </div>
        ) : taskGroups.length === 0 ? (
          <div className={styles.emptyState}>
            <FolderAddOutlined className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>这一天还没有任务分组</div>
            <div className={styles.emptyDesc}>
              创建一个分组开始规划今天的待办事项
            </div>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddGroup}
              className={styles.emptyActionBtn}
            >
              新增分组
            </Button>
          </div>
        ) : (
          <DragDropProvider onDragEnd={handleGroupDragEnd}>
            <div className={styles.taskGroups}>
              {taskGroups.map((taskGroup, index) => (
                <TaskGroup
                  key={taskGroup.id}
                  taskGroup={taskGroup}
                  groupIndex={index}
                  defaultEditing={taskGroup.id === newGroupId}
                  hideCompleted={hideCompleted}
                  onRefresh={getTaskGroups}
                />
              ))}
            </div>
          </DragDropProvider>
        )}
      </div>
    </div>
  );
}

export default TaskPanel;

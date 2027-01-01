import { Checkbox, Drawer, message, Popconfirm, Tooltip } from "antd";
import styles from "./index.module.less";
import { useTaskExtendContext } from "../../contexts/TaskExtendContext";
import EditableText from "@/components/EditableText";
import { TaskExtend } from "../../../../../bindings/api/services";
import { Task as TaskModel } from "../../../../../bindings/api/constants/models";
import {
  CheckOutlined,
  DeleteOutlined,
  FileTextOutlined,
  HolderOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useEffect, useRef, useState } from "react";
import { Events } from "@wailsio/runtime";
import { useSortable } from "@dnd-kit/react/sortable";
import classNames from "classnames";
import MarkdownEditor from "@/components/MarkdownEditor";
import { registerBeforeCloseHandler } from "../../../../biz/beforeClose";

const DETAIL_AUTO_SAVE_DELAY_MS = 500;

interface TaskProps {
  task: TaskModel;
  taskGroupId: string;
  taskIndex: number;
  onRefresh?: () => void;
  defaultEditing?: boolean;
  onCompleteChange?: (checked: boolean) => void;
}

function Task(props: TaskProps) {
  const {
    task,
    taskGroupId,
    taskIndex,
    onRefresh,
    defaultEditing,
    onCompleteChange,
  } = props;

  const { selectedDate } = useTaskExtendContext();

  const { title, id, detail, isCompleted } = task || {};
  const hasDetail = Boolean(detail && detail.trim().length > 0);

  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [detailValue, setDetailValue] = useState(detail ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle"
  );

  // 保存本次打开详情抽屉时的编辑目标与最新快照，避免闭包过期或跨日期误写
  const editTargetRef = useRef<{
    date: string;
    groupId: string;
    taskId: string;
  }>({ date: selectedDate, groupId: taskGroupId, taskId: id });
  const detailValueRef = useRef<string>(detail ?? "");
  const lastSavedDetailRef = useRef<string>(detail ?? "");
  const hasAutoSavedRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const inFlightSaveRef = useRef<Promise<void> | null>(null);

  // 任务项可拖（外层 DragDropProvider 在 TaskGroup）。已完成任务禁用拖拽。
  const { ref, isDragging } = useSortable({
    id,
    index: taskIndex,
    disabled: isCompleted,
  });

  const updateTask = async (key: string, value: any) => {
    try {
      await TaskExtend.UpdateTask(selectedDate, taskGroupId, id, {
        [key]: value,
      } as any);
      onRefresh?.();
    } catch (err: any) {
      message.error(err?.message);
    }
  };

  const deleteTask = () => {
    TaskExtend.DeleteTask(selectedDate, taskGroupId, id)
      .then(() => {
        onRefresh?.();
      })
      .catch((err) => {
        message.error(err?.message);
      });
  };

  const handleTaskCheckedChange = (e: any) => {
    const checked = e.target.checked;
    // 优先走父级回调（会同时重排并持久化顺序 + 完成态），缺省时回退单字段更新
    if (onCompleteChange) {
      onCompleteChange(checked);
    } else {
      updateTask("isCompleted", checked);
    }
  };

  const clearAutoSaveTimer = () => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
  };

  const flushDetailSave = async (options?: {
    silent?: boolean;
    refresh?: boolean;
  }) => {
    const { silent = false, refresh = false } = options || {};
    clearAutoSaveTimer();

    const currentDetail = detailValueRef.current;
    const prevSavedDetail = lastSavedDetailRef.current;

    if (currentDetail === prevSavedDetail) {
      // 若同内容已有在途写盘，等待其完成后再返回，确保关闭握手不会提前放行
      if (inFlightSaveRef.current) {
        await inFlightSaveRef.current;
      }
      if (refresh && hasAutoSavedRef.current) {
        hasAutoSavedRef.current = false;
        onRefresh?.();
      }
      return;
    }

    // 同步更新已提交快照，防止关闭流程中多个事件连续触发重复写盘
    lastSavedDetailRef.current = currentDetail;
    setSaveState("saving");
    const { date, groupId, taskId } = editTargetRef.current;
    const prevInFlight = inFlightSaveRef.current;
    const runSave = () =>
      TaskExtend.UpdateTask(date, groupId, taskId, {
        detail: currentDetail,
      } as any);

    // 无在途写盘时同步发起请求（兼容 beforeunload）；有在途写盘时串行化，避免并发覆写 tasks.json
    const savePromise = (
      prevInFlight ? prevInFlight.then(runSave, runSave) : runSave()
    )
      .then(() => {
        setSaveState("saved");
        if (refresh) {
          hasAutoSavedRef.current = false;
          onRefresh?.();
        } else {
          hasAutoSavedRef.current = true;
        }
      })
      .catch((err: any) => {
        // 仅当期间未被更新的提交覆盖时回滚快照，便于后续重试
        if (lastSavedDetailRef.current === currentDetail) {
          lastSavedDetailRef.current = prevSavedDetail;
        }
        setSaveState("idle");
        if (!silent) {
          message.error(err?.message);
        }
      })
      .finally(() => {
        if (inFlightSaveRef.current === savePromise) {
          inFlightSaveRef.current = null;
        }
      });

    inFlightSaveRef.current = savePromise;
    await savePromise;
  };

  const flushDetailSaveRef = useRef(flushDetailSave);
  flushDetailSaveRef.current = flushDetailSave;

  const scheduleAutoSave = () => {
    clearAutoSaveTimer();
    setSaveState("saving");
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void flushDetailSaveRef.current({ silent: true, refresh: false });
    }, DETAIL_AUTO_SAVE_DELAY_MS);
  };

  const handleOpenDetail = () => {
    const initialDetail = detail ?? "";
    editTargetRef.current = {
      date: selectedDate,
      groupId: taskGroupId,
      taskId: id,
    };
    detailValueRef.current = initialDetail;
    lastSavedDetailRef.current = initialDetail;
    hasAutoSavedRef.current = false;
    setDetailValue(initialDetail);
    setSaveState("idle");
    setDetailDrawerVisible(true);
  };

  const handleDetailChange = (nextValue: string) => {
    detailValueRef.current = nextValue;
    setDetailValue(nextValue);
    scheduleAutoSave();
  };

  const handleDetailClose = () => {
    void flushDetailSave({ silent: false, refresh: true });
    setDetailDrawerVisible(false);
  };

  // 详情抽屉打开期间监听应用/窗口关闭、失焦与隐藏事件，自动刷盘未保存内容
  useEffect(() => {
    if (!detailDrawerVisible) return;

    const flushOnHideOrClose = () => {
      void flushDetailSaveRef.current({ silent: true, refresh: false });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushOnHideOrClose();
      }
    };

    window.addEventListener("beforeunload", flushOnHideOrClose);
    window.addEventListener("pagehide", flushOnHideOrClose);
    window.addEventListener("blur", flushOnHideOrClose);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const unregisterBeforeClose = registerBeforeCloseHandler(() =>
      flushDetailSaveRef.current({ silent: true, refresh: false })
    );

    const offEvents = [
      Events.On(Events.Types.Common.WindowClosing, flushOnHideOrClose),
      Events.On(Events.Types.Common.WindowLostFocus, flushOnHideOrClose),
      Events.On(Events.Types.Mac.WindowShouldClose, flushOnHideOrClose),
      Events.On(Events.Types.Mac.WindowWillClose, flushOnHideOrClose),
      Events.On(Events.Types.Mac.ApplicationWillTerminate, flushOnHideOrClose),
      Events.On(Events.Types.Windows.WindowClosing, flushOnHideOrClose),
      Events.On(Events.Types.Linux.WindowDeleteEvent, flushOnHideOrClose),
    ];

    return () => {
      unregisterBeforeClose();
      window.removeEventListener("beforeunload", flushOnHideOrClose);
      window.removeEventListener("pagehide", flushOnHideOrClose);
      window.removeEventListener("blur", flushOnHideOrClose);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      offEvents.forEach((off) => off?.());
      clearAutoSaveTimer();
      // 兜底：若组件在抽屉打开期间被卸载（如切换路由），保存未提交内容
      void flushDetailSaveRef.current({ silent: true, refresh: false });
    };
  }, [detailDrawerVisible]);

  return (
    <>
      <div
        ref={ref as any}
        className={classNames(styles.task, {
          [styles.completed]: isCompleted,
          [styles.dragging]: isDragging,
        })}
      >
        <HolderOutlined
          className={classNames(styles.dragHandle, {
            [styles.dragHandleDisabled]: isCompleted,
          })}
        />
        <Checkbox
          className={styles.checkbox}
          checked={isCompleted}
          onChange={handleTaskCheckedChange}
        />
        <div className={styles.titleWrapper}>
          <EditableText
            className={classNames(styles.taskTitle, {
              [styles.taskTitleCompleted]: isCompleted,
            })}
            value={title}
            placeholder="输入任务标题..."
            defaultEditing={defaultEditing}
            onChange={(newValue) => {
              updateTask("title", newValue);
            }}
          />
        </div>
        <div className={styles.rowActions}>
          <Tooltip title={hasDetail ? "查看或编辑详情" : "添加详情备注"} placement="top">
            <button
              type="button"
              className={classNames(styles.actionBtn, {
                [styles.hasDetailBtn]: hasDetail,
                [styles.hoverRevealBtn]: !hasDetail,
              })}
              onClick={handleOpenDetail}
              aria-label="任务详情"
            >
              <FileTextOutlined />
            </button>
          </Tooltip>
          <Popconfirm
            title="确认删除该任务？"
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={deleteTask}
          >
            <Tooltip title="删除任务" placement="top">
              <button
                type="button"
                className={classNames(
                  styles.actionBtn,
                  styles.dangerBtn,
                  styles.hoverRevealBtn
                )}
                aria-label="删除任务"
              >
                <DeleteOutlined />
              </button>
            </Tooltip>
          </Popconfirm>
        </div>
      </div>

      <Drawer
        title={
          <div className={styles.drawerTitleRow}>
            <span className={styles.drawerTitleText} title={title || "任务详情"}>
              {title || "任务详情"}
            </span>
            {saveState !== "idle" && (
              <span
                className={classNames(styles.saveStatus, {
                  [styles.saveStatusSaved]: saveState === "saved",
                })}
              >
                {saveState === "saving" ? (
                  <>
                    <LoadingOutlined /> 保存中
                  </>
                ) : (
                  <>
                    <CheckOutlined /> 已自动保存
                  </>
                )}
              </span>
            )}
          </div>
        }
        size={560}
        open={detailDrawerVisible}
        onClose={handleDetailClose}
        destroyOnHidden
        styles={{
          header: {
            padding: "14px 18px",
            borderBottom: "1px solid rgba(15, 23, 42, 0.07)",
          },
          body: {
            padding: 0,
            // 允许 Vditor 工具栏向上的 tooltip 越过 body 顶部完整显示，不被 Header 区域裁切遮挡
            overflow: "visible",
          },
        }}
      >
        <MarkdownEditor
          className={styles.detailEditor}
          value={detailValue}
          onChange={handleDetailChange}
        />
      </Drawer>
    </>
  );
}

export default Task;

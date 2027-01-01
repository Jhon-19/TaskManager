import { useCallback, useEffect, useRef, useState } from "react";
import { Events } from "@wailsio/runtime";
import NavList from "../NavList";
import styles from "./index.module.less";
import { TaskExtend } from "../../../../../bindings/api/services";
import { useTaskExtendContext } from "../../contexts/TaskExtendContext";
import DateTaskModal from "../DateTaskModal";
import { CONFIG_CHANGED_EVENT } from "../../../../constants/events";
import {
  DEFAULT_TASK_CONFIG,
  getTaskConfig,
  loadTaskConfig,
} from "../../../../biz/taskConfig";
import { runStartupAutoExtend } from "../../../../biz/startupAutoExtend";
import { todayStr } from "../../../../biz/extendSource";
import { subscribeAppBeforeClose } from "../../../../biz/beforeClose";

function Layout(props: { children: React.ReactNode }) {
  const { children } = props;

  const [dateList, setDateList] = useState<string[]>([]);
  const { selectedDate, setSelectedDate } = useTaskExtendContext();
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;

  const getTaskList = useCallback(
    (preferredDate?: string) => {
      // 每次拉取时从配置缓存取最新个数，避免闭包旧值
      const dateListCount =
        getTaskConfig()?.dateListCount ?? DEFAULT_TASK_CONFIG.dateListCount;
      TaskExtend.GetDateList(0, dateListCount)
        .then((_dateList: string[] | null) => {
          if (Array.isArray(_dateList)) {
            setDateList(_dateList || []);
            if (preferredDate && _dateList.includes(preferredDate)) {
              setSelectedDate(preferredDate);
              return;
            }
            const current = selectedDateRef.current;
            if (_dateList.length > 0 && (!current || !_dateList.includes(current))) {
              setSelectedDate(_dateList[0] || "");
            } else if (_dateList.length === 0) {
              setSelectedDate("");
            }
          }
        })
        .catch((err) => {
          console.log(err);
        });
    },
    [setSelectedDate]
  );

  useEffect(() => {
    (async () => {
      // 应用启动时判断是否为新的一天并自动继承，再拉取日期列表
      const createdToday = await runStartupAutoExtend();
      getTaskList(createdToday ? todayStr() : undefined);
    })();

    // 配置在设置窗口修改后（后端事件广播），主窗口重拉配置与日期列表
    const offConfigChanged = Events.On(CONFIG_CHANGED_EVENT, () => {
      loadTaskConfig(true).then(() => getTaskList());
    });
    // 监听后端关闭前握手事件，等待未保存内容落盘后再通知后端放行关闭
    const offBeforeClose = subscribeAppBeforeClose();
    // 切回主窗口时兜底重拉（覆盖事件未达的场景）
    const onWindowActive = () => {
      loadTaskConfig(true).then(() => getTaskList());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        onWindowActive();
      }
    };
    window.addEventListener("focus", onWindowActive);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      offConfigChanged?.();
      offBeforeClose?.();
      window.removeEventListener("focus", onWindowActive);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [getTaskList]);

  // 键盘快捷键：Cmd+[ / Cmd+] 切换相邻日期
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key !== "[" && e.key !== "]") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (dateList.length <= 1) return;
      const idx = dateList.indexOf(selectedDateRef.current);
      if (idx === -1) return;
      const nextIdx =
        e.key === "["
          ? Math.max(0, idx - 1)
          : Math.min(dateList.length - 1, idx + 1);
      if (nextIdx !== idx) {
        e.preventDefault();
        setSelectedDate(dateList[nextIdx]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dateList, setSelectedDate]);

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTitleBar}>
          <div className={styles.trafficLightSpacer} />
          <div className={styles.sidebarActions}>
            <DateTaskModal onSuccess={(createdDate) => getTaskList(createdDate)} />
          </div>
        </div>
        <div className={styles.sidebarSectionHeader}>
          <span className={styles.sidebarLabel}>日程记录</span>
          {dateList.length > 0 && (
            <span className={styles.sidebarCount}>{dateList.length}</span>
          )}
        </div>
        <div className={styles.navScroll}>
          <NavList dateList={dateList} />
        </div>
      </aside>
      <main className={styles.mainCanvas}>{children}</main>
    </div>
  );
}

export default Layout;

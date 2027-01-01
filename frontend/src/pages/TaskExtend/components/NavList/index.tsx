import dayjs from "dayjs";
import styles from "./index.module.less";
import { useTaskExtendContext } from "../../contexts/TaskExtendContext";
import classNames from "classnames";
import { CalendarOutlined } from "@ant-design/icons";

const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

interface DayItem {
  date: string;
  day: string;
  weekday: string;
  relativeTag: "今天" | "昨天" | null;
}

const groupDateByMonth = (dateList: string[]) => {
  if (!Array.isArray(dateList)) return { order: [], groups: {} };

  const today = dayjs().format("YYYYMMDD");
  const yesterday = dayjs().subtract(1, "day").format("YYYYMMDD");

  // 用 order 数组显式记录月份出现顺序，避免 Object.keys 对数字字符串键
  // （如 "202610"）按数值升序重排，导致月份与 dateList 顺序不一致。
  const order: string[] = [];
  const groups: Record<string, { label: string; items: DayItem[] }> = {};

  dateList.forEach((date: string) => {
    const dateObj = dayjs(date, "YYYYMMDD");
    const yearMonthKey = dateObj.format("YYYYMM");
    const yearMonthLabel = dateObj.format("YYYY年M月");
    const day = dateObj.format("DD");
    const weekday = WEEKDAY_LABELS[dateObj.day()] || "";
    const relativeTag =
      date === today ? "今天" : date === yesterday ? "昨天" : null;

    if (!groups[yearMonthKey]) {
      groups[yearMonthKey] = { label: yearMonthLabel, items: [] };
      order.push(yearMonthKey);
    }

    groups[yearMonthKey].items.push({ date, day, weekday, relativeTag });
  });

  return { order, groups };
};

function NavList(props: { dateList: string[] }) {
  const { dateList } = props;

  const { selectedDate, setSelectedDate } = useTaskExtendContext();

  const { order, groups: dateGroup } = groupDateByMonth(dateList);

  if (order.length === 0) {
    return (
      <div className={styles.emptyNav}>
        <CalendarOutlined className={styles.emptyIcon} />
        <div className={styles.emptyText}>暂无任务日期</div>
        <div className={styles.emptySubText}>点击右上角 + 创建</div>
      </div>
    );
  }

  return (
    <div className={styles.navList}>
      {order.map((yearMonth: string) => {
        const group = dateGroup[yearMonth];
        if (!group || !Array.isArray(group.items)) return null;

        return (
          <div key={yearMonth} className={styles.monthGroup}>
            <div className={styles.groupTitle}>{group.label}</div>
            <div className={styles.itemList}>
              {group.items.map((dayInfo) => {
                const { date, day, weekday, relativeTag } = dayInfo;
                const isSelected = selectedDate === date;
                return (
                  <button
                    key={date}
                    type="button"
                    className={classNames(styles.groupItem, {
                      [styles.selected]: isSelected,
                    })}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span className={styles.dayMain}>
                      <span className={styles.dayNum}>{day}日</span>
                      <span className={styles.weekday}>{weekday}</span>
                    </span>
                    {relativeTag && (
                      <span
                        className={classNames(styles.relativeTag, {
                          [styles.todayTag]: relativeTag === "今天",
                        })}
                      >
                        {relativeTag}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default NavList;

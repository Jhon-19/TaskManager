import { PlusOutlined } from "@ant-design/icons";
import { Button, DatePicker, message, Modal, Tooltip } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { TaskExtend } from "../../../../../bindings/api/services";
import { loadTaskConfig } from "../../../../biz/taskConfig";
import { resolveExtendDate, todayStr } from "../../../../biz/extendSource";
import styles from "./index.module.less";

interface DateTaskModalProps {
  onSuccess?: (createdDate?: string) => void;
}

function DateTaskModal(props: DateTaskModalProps) {
  const { onSuccess } = props;

  const [visible, setVisible] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [createDate, setCreateDate] = useState<Dayjs | null>(dayjs());
  const [extendDate, setExtendDate] = useState<Dayjs | null>(
    dayjs().subtract(1, "day")
  );

  // 打开弹窗时，根据继承类型设置默认继承日期
  const initExtendDate = useCallback(async () => {
    setCreateDate(dayjs());
    try {
      const config = await loadTaskConfig();
      if (config.extendFrom === "none") {
        setExtendDate(null);
        return;
      }
      if (config.extendFrom === "yesterday") {
        setExtendDate(dayjs().subtract(1, "day"));
        return;
      }
      // last：取日期列表中最近一个有任务的日期（列表倒序，第一个早于今天的即目标）
      const dateList = await TaskExtend.GetDateList(0, config.dateListCount);
      const source = Array.isArray(dateList)
        ? resolveExtendDate("last", dateList, todayStr())
        : null;
      setExtendDate(source ? dayjs(source, "YYYYMMDD") : null);
    } catch (err) {
      console.log(err);
    }
  }, []);

  const openModal = useCallback(() => {
    void initExtendDate();
    setVisible(true);
  }, [initExtendDate]);

  // 快捷键 Cmd+Shift+N 打开新建任务日期
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openModal]);

  const createDateTask = async () => {
    if (!createDate) {
      message.warning("请选择创建任务的日期");
      return;
    }
    setSubmitting(true);
    try {
      const currentDate = createDate.format("YYYYMMDD");
      // 继承日期为空表示不继承，后端会创建默认任务组
      const targetDate = extendDate ? extendDate.format("YYYYMMDD") : "";
      await TaskExtend.CreateDateTask(currentDate, targetDate);
      setVisible(false);
      onSuccess?.(currentDate);
    } catch (err: any) {
      message.error(err?.message || "创建任务失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Tooltip title="新建任务日期 (⌘⇧N)" placement="bottomRight">
        <button
          type="button"
          onClick={openModal}
          className={styles.addDateButton}
          aria-label="新建任务日期"
        >
          <PlusOutlined />
        </button>
      </Tooltip>
      <Modal
        title="新建任务日期"
        open={visible}
        onCancel={() => setVisible(false)}
        width={380}
        style={{ top: 72 }}
        destroyOnHidden
        footer={
          <div className={styles.modalFooter}>
            <Button onClick={() => setVisible(false)} disabled={submitting}>
              取消
            </Button>
            <Button
              type="primary"
              loading={submitting}
              onClick={createDateTask}
            >
              创建
            </Button>
          </div>
        }
      >
        <div className={styles.taskModalBody}>
          <div className={styles.fieldRow}>
            <div className={styles.fieldLabel}>目标日期</div>
            <DatePicker
              className={styles.datePicker}
              value={createDate}
              onChange={(date) => setCreateDate(date)}
              placeholder="选择要创建的日期"
            />
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.fieldLabel}>继承未完成任务自</div>
            <DatePicker
              className={styles.datePicker}
              value={extendDate}
              onChange={(date) => setExtendDate(date)}
              placeholder="不继承（创建空白任务）"
              allowClear
            />
            <div className={styles.fieldHint}>
              {extendDate
                ? `将自动延续 ${extendDate.format("YYYY年M月D日")} 的未完成任务`
                : "留空将仅创建空的默认任务组"}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default DateTaskModal;

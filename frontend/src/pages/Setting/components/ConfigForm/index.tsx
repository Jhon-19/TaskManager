import { Button, Form, InputNumber, message, Segmented, Switch } from "antd";
import { useCallback, useEffect, useState } from "react";
import { useTaskConfig } from "../../../../hooks/useTaskConfig";
import styles from "./index.module.less";

const EXTEND_FROM_OPTIONS = [
  { value: "last", label: "上一个有任务的日期" },
  { value: "yesterday", label: "昨天" },
  { value: "none", label: "不继承" },
];

function ConfigForm() {
  const { config, update } = useTaskConfig();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // 配置加载完成后回填表单
  useEffect(() => {
    if (config) {
      form.setFieldsValue(config);
      setDirty(false);
    }
  }, [config, form]);

  const onFinish = useCallback(
    async (values: any) => {
      setSaving(true);
      try {
        await update({
          extendFrom: values.extendFrom,
          extendOnStart: values.extendOnStart,
          dateListCount: values.dateListCount,
        });
        setDirty(false);
        message.success("设置已保存");
      } catch (err: any) {
        message.error(err?.message || "保存失败");
      } finally {
        setSaving(false);
      }
    },
    [update]
  );

  // 快捷键 Cmd+S 保存设置
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (config && dirty && !saving) {
          form.submit();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [config, dirty, saving, form]);

  const handleReset = () => {
    if (config) {
      form.setFieldsValue(config);
      setDirty(false);
    }
  };

  return (
    <Form
      form={form}
      disabled={!config}
      onFinish={onFinish}
      onValuesChange={() => setDirty(true)}
      className={styles.configForm}
    >
      <div className={styles.section}>
        <div className={styles.sectionTitle}>显示</div>
        <div className={styles.card}>
          <div className={styles.row}>
            <div className={styles.rowInfo}>
              <div className={styles.rowLabel}>日期列表显示个数</div>
              <div className={styles.rowDesc}>
                左侧边栏最多展示的历史任务日期条数（1–100）
              </div>
            </div>
            <Form.Item
              name="dateListCount"
              noStyle
              rules={[
                { required: true, message: "请输入日期列表显示个数" },
                { type: "number", min: 1, message: "至少为 1" },
              ]}
            >
              <InputNumber
                min={1}
                max={100}
                precision={0}
                className={styles.numberInput}
              />
            </Form.Item>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>任务继承</div>
        <div className={styles.card}>
          <div className={styles.rowVertical}>
            <div className={styles.rowInfo}>
              <div className={styles.rowLabel}>默认继承来源</div>
              <div className={styles.rowDesc}>
                新建任务日期时默认从哪个日期延续未完成任务
              </div>
            </div>
            <Form.Item name="extendFrom" noStyle>
              <Segmented block options={EXTEND_FROM_OPTIONS} />
            </Form.Item>
          </div>

          <div className={styles.divider} />

          <div className={styles.row}>
            <div className={styles.rowInfo}>
              <div className={styles.rowLabel}>启动时新一天自动继承</div>
              <div className={styles.rowDesc}>
                应用启动检测到新的一天时，自动创建今日任务并延续未完成项
              </div>
            </div>
            <Form.Item name="extendOnStart" valuePropName="checked" noStyle>
              <Switch />
            </Form.Item>
          </div>
        </div>
      </div>

      <div className={styles.footerBar}>
        <div className={styles.dirtyHint}>
          {dirty ? "有未保存的更改（⌘S 保存）" : "所有更改均已保存"}
        </div>
        <div className={styles.footerActions}>
          {dirty && (
            <Button onClick={handleReset} disabled={saving}>
              还原
            </Button>
          )}
          <Button
            type="primary"
            htmlType="submit"
            loading={saving}
            disabled={!dirty}
          >
            保存设置
          </Button>
        </div>
      </div>
    </Form>
  );
}

export default ConfigForm;

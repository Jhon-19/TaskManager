import { useEffect, useRef, useState } from "react";
import "./index.less";
import { Input } from "antd";
import classNames from "classnames";

export interface EditableTextProps {
  className?: string;
  value?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  editable?: boolean;
  defaultEditing?: boolean;
}

function EditableText(props: EditableTextProps) {
  const {
    className,
    value = "",
    placeholder = "点击输入内容...",
    onChange,
    editable = true,
    defaultEditing = false,
  } = props;

  const [isEditing, setIsEditing] = useState(!!defaultEditing);
  const [innerValue, setInnerValue] = useState(value);
  const inputRef = useRef<any>(null);
  const isCancellingRef = useRef(false);

  useEffect(() => {
    if (!isEditing) {
      setInnerValue(value);
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing) {
      const inputEl = inputRef.current;
      inputEl?.focus?.();
      // 新建项或进入编辑态时全选文本，方便直接替换（符合 macOS 原生重命名体验）
      inputEl?.select?.();
    }
  }, [isEditing]);

  const save = () => {
    if (isCancellingRef.current) {
      isCancellingRef.current = false;
      return;
    }
    setIsEditing(false);
    const trimmed = innerValue.trim();
    // 未修改时不触发无意义的后端写入；清空时回退原值避免出现空标题
    if (!trimmed) {
      setInnerValue(value);
      return;
    }
    if (trimmed !== value) {
      onChange?.(trimmed);
    }
  };

  const cancel = () => {
    isCancellingRef.current = true;
    setIsEditing(false);
    setInnerValue(value);
  };

  const turnOnEditing = () => {
    if (!editable) return;
    isCancellingRef.current = false;
    setInnerValue(value);
    setIsEditing(true);
  };

  return (
    <div
      className={classNames("editable-text", className, {
        "editable-text-editing": isEditing,
        "editable-text-readonly": !editable,
      })}
    >
      {isEditing ? (
        <Input
          size="small"
          className="editable-text-input"
          ref={inputRef}
          value={innerValue}
          placeholder={placeholder}
          onChange={(e) => setInnerValue(e.target.value)}
          onPressEnter={(e) => {
            // 中文输入法 composing 期间的回车不应触发保存
            if (
              e.nativeEvent.isComposing ||
              (e.nativeEvent as any).keyCode === 229
            ) {
              return;
            }
            save();
          }}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
          }}
        />
      ) : (
        <div
          className={classNames("editable-text-value", {
            "editable-text-clickable": editable,
            "editable-text-empty": !value,
          })}
          onClick={turnOnEditing}
          title={editable ? "点击编辑" : undefined}
        >
          {value || placeholder}
        </div>
      )}
    </div>
  );
}

export default EditableText;

import { Events } from "@wailsio/runtime";
import {
  APP_BEFORE_CLOSE_DONE_EVENT,
  APP_BEFORE_CLOSE_EVENT,
} from "../constants/events";

type BeforeCloseHandler = () => void | Promise<void>;

const handlers = new Set<BeforeCloseHandler>();

/**
 * 注册应用关闭前的异步收尾回调（如保存编辑中的任务详情）。
 * 返回注销函数。
 */
export function registerBeforeCloseHandler(
  handler: BeforeCloseHandler
): () => void {
  handlers.add(handler);
  return () => {
    handlers.delete(handler);
  };
}

/**
 * 在主窗口监听后端发出的关闭前事件：等待所有已注册回调完成后立即回发完成事件。
 * 若当前无待处理回调，直接回发以避免拖慢正常关闭。
 */
export function subscribeAppBeforeClose(): () => void {
  return Events.On(APP_BEFORE_CLOSE_EVENT, async () => {
    try {
      await Promise.allSettled(
        Array.from(handlers).map((handler) => Promise.resolve().then(handler))
      );
    } finally {
      void Events.Emit(APP_BEFORE_CLOSE_DONE_EVENT, null);
    }
  });
}
